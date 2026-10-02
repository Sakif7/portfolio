"use client";

import Image from "next/image";
import { useEffect, useId, useRef, type ReactNode } from "react";

import { Keycap } from "@/components/ui/keycap";
import { SakuraMark } from "@/components/ui/sakura-mark";
import { useWipe, WIPE_CLIP } from "@/hooks/use-wipe";
import * as sfx from "@/lib/sfx";
import { useGame } from "@/stores/game";

import { focusWorld } from "./input-layer";

/**
 * A board, read (or the shrine, rung): what it holds on a sheet of washi
 * beside it while the camera frames it, a blossom branch in its corner. On
 * wide landscape screens it hangs at the top right, as tall as its contents
 * up to the full height; elsewhere it's a sheet over the bottom, up to 58%.
 * The camera keeps the subject in the rest of the screen (follow-camera's
 * freeRegion matches these widths). Esc or Close puts it back.
 */
export function BoardPanel({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const titleId = useId();
  const wipeOut = useWipe(panel);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    sfx.uiOpen();
    // Closing unmounts the dialog, so focus goes back by hand: to the world,
    // where the board was opened from (the prompt that may have opened it is
    // gone while the board is up).
    return focusWorld;
  }, []);

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    sfx.uiClose();
    wipeOut(() => useGame.getState().setPanel(null));
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[58svh] w-full max-w-none overflow-visible bg-transparent p-0 text-paper backdrop:bg-transparent md:landscape:top-4 md:landscape:right-4 md:landscape:bottom-auto md:landscape:left-auto md:landscape:h-auto md:landscape:max-h-[calc(100dvh-2rem)] md:landscape:w-[min(34rem,44vw)]"
    >
      <div
        ref={panel}
        style={{ clipPath: WIPE_CLIP }}
        className="washi flex max-h-[58svh] flex-col md:landscape:max-h-[calc(100dvh-2rem)]"
      >
        {/* The branch reaches in from the corner, under the Close button. */}
        <Image
          src="/images/ui/blossom.webp"
          alt=""
          width={480}
          height={388}
          className="pointer-events-none absolute top-12 right-1 w-32 select-none sm:w-40"
        />
        <button
          type="button"
          onClick={close}
          className="absolute top-5 right-6 z-10 flex items-center gap-2 text-meta font-medium"
        >
          <Keycap className="hidden md:inline-grid">Esc</Keycap>
          <span className="link-underline">Close</span>
        </button>
        <div className="relative grid gap-2 px-7 pt-7 pr-24 pb-5">
          <h2
            id={titleId}
            className="flex items-center gap-3 font-display text-[clamp(1.75rem,1.1rem+1.5vw,2.4rem)] leading-tight font-semibold"
          >
            <SakuraMark className="size-6 shrink-0" />
            {title}
          </h2>
          {description ? (
            <p className="max-w-[34ch] text-meta text-muted">{description}</p>
          ) : null}
        </div>
        <div
          data-lenis-prevent
          // Positioned, so screen-reader text in it scrolls with it.
          className="relative min-h-0 overflow-y-auto overscroll-contain px-7 pb-[max(1.75rem,env(safe-area-inset-bottom))]"
        >
          {children}
        </div>
      </div>
    </dialog>
  );
}
