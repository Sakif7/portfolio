"use client";

import Image from "next/image";

import type { RenderSet } from "@/lib/content";
import { cn } from "@/lib/utils";

import { useRenderLook } from "./render-look";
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
  const { look, dialog } = useRenderLook(sets);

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

      {dialog}
    </>
  );
}
