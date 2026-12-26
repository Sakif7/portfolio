import { useEffect, useRef } from "react";

import type { KotoState } from "../../engine/game.mjs";
import css from "../../garden.module.css";
import { Key, signs } from "../parts";

const KEYS = "asdfghjkl";

/** A letter on each string he can play, and the one that comes next. */
export function Koto({
  state,
  onSlots,
  onKey,
}: {
  state: KotoState;
  onSlots: (element: HTMLElement | null) => void;
  onKey: (key: string) => void;
}) {
  const slots = useRef<HTMLDivElement>(null);
  useEffect(() => {
    onSlots(slots.current);
    return () => onSlots(null);
  }, [onSlots]);

  const { phase, next, share } = state;
  return (
    <>
      <div ref={slots} className={css.slots}>
        {phase === "play"
          ? Array.from(KEYS, (key, i) => (
              <button
                key={key}
                type="button"
                tabIndex={-1}
                data-key={i}
                data-next={i === next ? "" : undefined}
                className={css.string}
                onPointerDown={() => onKey(key)}
              >
                <span {...signs(key, i === next ? ["A", "\u2715"] : ["", ""])}>
                  <span>{key.toUpperCase()}</span>
                </span>
              </button>
            ))
          : null}
      </div>
      {phase === "done" ? (
        <div className={`${css.score} ${css.aside}`} role="status">
          <span className={css.time}>Sakura</span>
          <span>
            A song about cherry blossom, so old that nobody knows who wrote it.
          </span>
          <button type="button" data-enter onClick={() => onKey("enter")}>
            <Key>Enter</Key>
            Play it again
          </button>
        </div>
      ) : share === 0 ? (
        <div className={css.lines} role="status" key="start">
          <p className={css.first}>Follow the string that glows</p>
          <p>
            or play whatever you like. <Key>Space</Key> finds it for you
          </p>
        </div>
      ) : null}
    </>
  );
}
