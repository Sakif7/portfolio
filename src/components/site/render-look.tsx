"use client";

import Image from "next/image";
import { useRef, useState, type ReactNode } from "react";

import type { RenderFrame, RenderSet } from "@/lib/content";

import { RENDER_QUALITY } from "./render-quality";

/**
 * Opens a render over the whole screen, and from there one goes on to the
 * next. Returns what opens one, and the dialog to put on the page.
 */
export function useRenderLook(sets: RenderSet[]): {
  look: (frame: RenderFrame) => void;
  dialog: ReactNode;
} {
  const all = sets.flatMap((set) => set.rows.flat());
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<number | null>(null);
  const shown = open === null ? null : all[open];

  const look = (frame: RenderFrame) => {
    setOpen(all.findIndex((f) => f.src === frame.src));
    dialog.current?.showModal();
  };
  const step = (by: number) =>
    setOpen((i) => (i === null ? i : (i + by + all.length) % all.length));

  return {
    look,
    dialog: (
      <dialog
        ref={dialog}
        aria-label={shown?.name ?? "Picture"}
        className="render-look night"
        onClose={() => setOpen(null)}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") step(1);
          if (event.key === "ArrowLeft") step(-1);
        }}
        onClick={(event) => {
          // beside the picture, or on Close
          if (!(event.target as HTMLElement).closest("[data-keep]"))
            dialog.current?.close();
        }}
      >
        {shown ? (
          <>
            <Image
              key={shown.src}
              data-keep
              src={shown.src}
              alt={shown.alt}
              width={shown.width}
              height={shown.height}
              quality={RENDER_QUALITY}
              sizes="100vw"
              className="render-look-picture"
            />
            <div className="render-look-words" data-keep>
              <p className="text-say" aria-live="polite">
                {shown.name}
              </p>
              <div className="flex gap-6">
                <button
                  type="button"
                  className="site-header-word"
                  onClick={() => step(-1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="site-header-word"
                  onClick={() => step(1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        ) : null}
        <button type="button" className="page-overlay-close">
          Close
        </button>
      </dialog>
    ),
  };
}
