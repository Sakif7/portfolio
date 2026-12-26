import { useEffect, useEffectEvent, useRef } from "react";

import css from "../garden.module.css";
import type { GardenPage, PlaceId, RoadStone } from "../types";
import { Close, Key, Stamp } from "./parts";

/**
 * The stamp book, open at one place. Left the stamp, right what the place
 * holds, below all seven: those not found yet are faint, and picking one
 * sends the wind there.
 */
export function Book({
  pages,
  stones,
  at,
  stamps,
  fresh,
  onTurn,
  onFind,
  onLeave,
  onClose,
}: {
  pages: GardenPage[];
  stones: RoadStone[];
  at: PlaceId;
  stamps: PlaceId[];
  /** Just stamped: the mark comes down once more on the page. */
  fresh: boolean;
  onTurn: (id: PlaceId) => void;
  onFind: (id: PlaceId) => void;
  onLeave: (href: string) => void;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const page = pages.find((p) => p.id === at) ?? pages[0];
  const found = pages.filter((p) => stamps.includes(p.id));

  useEffect(() => panel.current?.focus(), []);

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    const step =
      event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step || found.length < 2) return;
    event.preventDefault();
    const now = found.findIndex((p) => p.id === page.id);
    onTurn(found[(now + step + found.length) % found.length].id);
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event);
    addEventListener("keydown", listen);
    return () => removeEventListener("keydown", listen);
  }, []);

  const outside = /^https?:/.test(page.open.href);
  return (
    <div
      ref={panel}
      role="dialog"
      aria-modal="true"
      aria-label={`Stamp book: ${page.place}`}
      tabIndex={-1}
      className={css.panel}
    >
      <Close onClose={onClose} />
      <div className={css.book}>
        <Stamp
          key={`${page.id}-stamp`}
          id={page.id}
          className={`${css.big} ${fresh ? css.fresh : ""}`}
        />
        <div className={css.page} key={page.id}>
          <p className={css.place}>{page.place}</p>
          <h2 className={css.title}>{page.title}</h2>
          {page.text ? <p className={css.text}>{page.text}</p> : null}
          {page.id === "road" ? (
            <ol className={css.stones}>
              {stones.map((stone) => (
                <li key={`${stone.year}-${stone.title}`}>
                  <span className={css.year}>{stone.year}</span>
                  <span>
                    {stone.title}
                    <small>{stone.lines[0]}</small>
                  </span>
                </li>
              ))}
            </ol>
          ) : null}
          <a
            className={css.go}
            href={page.open.href}
            data-enter
            {...(outside ? { target: "_blank", rel: "noreferrer" } : {})}
            onClick={(event) => {
              if (!page.open.href.startsWith("/")) return;
              if (event.metaKey || event.ctrlKey || event.shiftKey) return;
              event.preventDefault();
              onLeave(page.open.href);
            }}
          >
            <Key pad={["A", "\u2715"]}>Enter</Key>
            {page.open.label}
          </a>
          {page.links ? (
            <ul className={css.more}>
              {page.links.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    {...(link.href.startsWith("http")
                      ? { target: "_blank", rel: "noreferrer" }
                      : {})}
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <ul className={css.row}>
          {pages.map((p) => {
            const has = stamps.includes(p.id);
            return (
              <li key={p.id}>
                <button
                  type="button"
                  data-missing={has ? undefined : ""}
                  aria-current={p.id === page.id ? "page" : undefined}
                  aria-label={has ? p.place : `${p.place}, not found yet`}
                  title={has ? p.place : `${p.place}: follow the wind`}
                  onClick={() => (has ? onTurn(p.id) : onFind(p.id))}
                >
                  <Stamp id={p.id} />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
