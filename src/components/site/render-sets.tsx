"use client";

import Image from "next/image";
import { useRef, useState } from "react";

import type { RenderFrame, RenderSet } from "@/lib/content";
import { cn } from "@/lib/utils";

import { RENDER_QUALITY } from "./render-quality";

/** How many stand side by side: on a phone two, from a tablet on all of them, but never more than four. */
const COLUMNS: Record<number, string> = {
  2: "md:grid-cols-2",
  3: "grid-cols-2 md:grid-cols-3",
  4: "grid-cols-2 md:grid-cols-4",
  6: "grid-cols-2 md:grid-cols-3",
};
const share = (n: number) => (n === 1 ? 100 : n === 2 ? 50 : n === 4 ? 25 : 34);

/**
 * The garden's renders, set by set. The figures were lit so that their dark
 * runs out into the page's black: side by side they stand in one room. Each
 * picture opens over the whole screen, and from there one goes on to the
 * next.
 */
export function RenderSets({
  sets,
  level,
}: {
  sets: RenderSet[];
  /** The level of the sets' headings. */
  level: 3 | 4;
}) {
  const Heading = level === 3 ? "h3" : "h4";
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

  return (
    <>
      <ul className="grid gap-[clamp(5rem,16vh,10rem)]">
        {sets.map((set) => (
          <li key={set.title}>
            <div className="grid gap-x-gutter gap-y-3 md:grid-cols-12">
              <Heading className="text-statement md:col-span-7">
                {set.title}
              </Heading>
              <p className="max-w-[46ch] text-say md:col-span-5 md:pt-2">
                {set.line}
              </p>
            </div>
            <div className="-mx-page mt-8 grid gap-y-8">
              {set.rows.map((row) => (
                <ul
                  key={row[0].src}
                  className={cn("grid gap-y-8", COLUMNS[row.length])}
                >
                  {row.map((frame, i) => (
                    <li
                      key={frame.src}
                      className={cn(
                        // the one too many gets a line of its own
                        row.length === 3 &&
                          i === 0 &&
                          "max-md:col-span-2 max-md:px-[20%]",
                      )}
                    >
                      <button
                        type="button"
                        aria-haspopup="dialog"
                        onClick={() => look(frame)}
                        className="render"
                      >
                        <Image
                          src={frame.src}
                          alt={frame.alt}
                          width={frame.width}
                          height={frame.height}
                          quality={RENDER_QUALITY}
                          sizes={`(min-width: 48rem) ${share(row.length)}vw, ${row.length > 2 ? 50 : 100}vw`}
                          className="h-auto w-full"
                        />
                      </button>
                      {row.length > 1 ? (
                        <p
                          className={cn(
                            "mt-2 text-plain",
                            row.length > 2 ? "text-center" : "px-page",
                          )}
                        >
                          {frame.name}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ))}
            </div>
          </li>
        ))}
      </ul>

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
    </>
  );
}
