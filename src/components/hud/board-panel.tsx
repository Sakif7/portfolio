"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

import { useWipe, WIPE_CLIP } from "@/hooks/use-wipe";
import * as sfx from "@/lib/sfx";
import { useGame } from "@/stores/game";

import { focusWorld } from "./input-layer";

/**
 * A board, read (or the shrine, rung): what it holds as a panel beside it
 * while the camera frames it. On wide landscape screens it hangs at the top
 * right, as tall as its contents up to the full height; elsewhere it's a
 * sheet over the bottom, up to 58%. The camera keeps the subject in the rest
 * of the screen (follow-camera's freeRegion matches these widths). Esc or
 * Close puts it back.
 */
export function BoardPanel({
  title,
  children,
}: {
  title: string;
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
      className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[58svh] w-full max-w-none overflow-visible bg-transparent p-0 text-paper backdrop:bg-transparent md:landscape:top-4 md:landscape:right-4 md:landscape:bottom-auto md:landscape:left-auto md:landscape:h-auto md:landscape:max-h-[calc(100dvh-2rem)] md:landscape:w-[min(30rem,42vw)]"
    >
      <div
        ref={panel}
        style={{ clipPath: WIPE_CLIP }}
        className="cut-corner flex max-h-[58svh] flex-col [--cut-fill:var(--color-dusk)] [--cut:12px] md:landscape:max-h-[calc(100dvh-2rem)]"
      >
        <div className="flex items-start justify-between gap-6 px-6 pt-6 pb-4">
          <h2
            id={titleId}
            className="font-display text-heading font-stretch-110%"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={close}
            className="cut-corner shrink-0 px-4 py-2.5 text-meta text-paper hover:[--cut-line:var(--color-muted)]"
          >
            Close
          </button>
        </div>
        <div
          data-lenis-prevent
          // Positioned, so screen-reader text in it scrolls with it.
          className="relative min-h-0 [scrollbar-color:var(--color-raised)_transparent] overflow-y-auto overscroll-contain px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
        >
          {children}
        </div>
      </div>
    </dialog>
  );
}
