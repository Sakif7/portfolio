"use client";

import Image from "next/image";
import { useId, type CSSProperties } from "react";

import type { RenderSet, WallItem, WallRow } from "@/lib/content";
import { cn } from "@/lib/utils";

import { useRenderLook } from "./render-look";
import { RENDER_QUALITY } from "./render-quality";

/**
 * The garden's renders on the front page, row under row, all leaning along
 * the cut: windows onto the pictures, and line-ups whose figures step out of
 * their panels. Each opens its picture over the whole screen.
 */
export function RenderWall({
  rows,
  sets,
}: {
  rows: WallRow[];
  /** All there are, to go on to from an open one. */
  sets: RenderSet[];
}) {
  const { look, dialog } = useRenderLook(sets);
  return (
    <>
      <div className="wall">
        {rows.map((row) => (
          <ul
            key={row.items[0].frame.src}
            className={cn(
              row.kind === "windows" ? "blades blades-low" : "line-up",
              row.kind === "giant" && "line-up-giant",
            )}
            style={{ "--many": row.items.length } as CSSProperties}
          >
            {row.items.map((item, i) =>
              item.figure ? (
                <Stand
                  key={item.title}
                  item={item}
                  figure={item.figure}
                  place={i}
                  giant={row.kind === "giant"}
                  onLook={() => look(item.frame)}
                />
              ) : (
                <li
                  key={item.title}
                  className="blade"
                  style={{ "--place": i } as CSSProperties}
                >
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => look(item.frame)}
                    className="blade-link"
                  >
                    <Image
                      src={item.frame.src}
                      alt={item.frame.alt}
                      width={item.frame.width}
                      height={item.frame.height}
                      quality={RENDER_QUALITY}
                      sizes={`(min-width: 64rem) ${row.items.length > 3 ? 54 : 72}vw, 150vw`}
                      className="blade-picture"
                      style={
                        {
                          "--focus": item.at?.[0] ?? 50,
                          "--level": item.at?.[1] ?? 50,
                          "--wide": item.wide
                            ? `calc(var(--tall) * ${item.wide})`
                            : undefined,
                        } as CSSProperties
                      }
                    />
                    <span className="blade-words">
                      <span className="block text-large">{item.title}</span>
                      <span className="blade-line text-plain">
                        <span>{item.line}</span>
                      </span>
                    </span>
                  </button>
                </li>
              ),
            )}
          </ul>
        ))}
      </div>
      {dialog}
    </>
  );
}

/** A panel, and before it the figure, taller than the panel is. */
function Stand({
  item,
  figure,
  place,
  giant,
  onLook,
}: {
  item: WallItem;
  figure: NonNullable<WallItem["figure"]>;
  /** Which in its row, from 0. */
  place: number;
  giant: boolean;
  onLook: () => void;
}) {
  const id = useId();
  return (
    <li className="stand" style={{ "--place": place } as CSSProperties}>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-labelledby={id}
        onClick={onLook}
        className="stand-pane"
      />
      <Image
        src={figure.src}
        alt={item.frame.alt}
        width={figure.width}
        height={figure.height}
        quality={RENDER_QUALITY}
        sizes={
          giant
            ? "(min-width: 64rem) 70vw, 130vw"
            : "(min-width: 64rem) 30vw, 70vw"
        }
        className="stand-figure"
      />
      <p className="stand-words">
        <span
          id={id}
          className={cn("block", giant ? "text-statement" : "text-large")}
        >
          {item.title}
        </span>
        <span className="line-in text-plain">
          <span>{item.line}</span>
        </span>
      </p>
    </li>
  );
}
