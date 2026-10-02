"use client";

import { useEffect, useId, useRef } from "react";

import { useWipe, WIPE_CLIP } from "@/hooks/use-wipe";
import * as sfx from "@/lib/sfx";
import { useGame } from "@/stores/game";

import type { Quest } from "./content";
import { focusWorld } from "./input-layer";
import { QuestList } from "./quest-list";

/**
 * The quest board, read: its notices as a panel beside the board while the
 * camera frames it. Down the right side on wide landscape screens, a sheet
 * over the bottom 58% elsewhere; the camera keeps the board in the rest
 * (follow-camera's freeRegion matches these sizes). Esc or Close puts it
 * back.
 */
export function QuestBoard({ quests }: { quests: Quest[] }) {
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
    wipeOut(() => useGame.getState().setBoard(null));
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[58svh] w-full max-w-none overflow-visible bg-transparent p-0 text-paper backdrop:bg-transparent md:landscape:inset-y-4 md:landscape:right-4 md:landscape:left-auto md:landscape:h-auto md:landscape:max-h-none md:landscape:w-[min(30rem,42vw)]"
    >
      <div
        ref={panel}
        style={{ clipPath: WIPE_CLIP }}
        className="cut-corner flex h-full max-h-[58svh] flex-col [--cut-fill:var(--color-dusk)] [--cut:12px] md:landscape:max-h-none"
      >
        <div className="flex items-start justify-between gap-6 px-6 pt-6 pb-4">
          <h2
            id={titleId}
            className="font-display text-heading font-stretch-110%"
          >
            Quest board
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
          className="min-h-0 [scrollbar-color:var(--color-raised)_transparent] overflow-y-auto overscroll-contain px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
        >
          <QuestList quests={quests} />
        </div>
      </div>
    </dialog>
  );
}
