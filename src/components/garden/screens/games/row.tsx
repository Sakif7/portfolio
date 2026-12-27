import { useEffect, useRef } from "react";

import type { RowState } from "../../engine/game.mjs";
import css from "../../garden.module.css";
import { Key, signs } from "../parts";

const seconds = (t: number) => t.toFixed(2);

/** A key on every stalk, and the line his blade will take. */
export function Row({
  state,
  before,
  onSlots,
  onKey,
}: {
  state: RowState;
  /** The best time until now. */
  before: number | null;
  onSlots: (element: HTMLElement | null) => void;
  onKey: (key: string) => void;
}) {
  const slots = useRef<HTMLDivElement>(null);
  useEffect(() => {
    onSlots(slots.current);
    return () => onSlots(null);
  }, [onSlots]);

  const { phase, keys = [], at = 0 } = state;
  const asked = phase === "keys" || phase === "key";
  const shown = asked || phase === "miss" || phase === "cut";
  return (
    <>
      <div
        ref={slots}
        className={css.slots}
        data-phase={phase === "key" ? "keys" : phase}
      >
        {shown ? <div className={css.stroke} aria-hidden /> : null}
        {shown
          ? keys.map((key, i) => (
              <button
                key={`${state.round}-${state.set}-${i}-${key}`}
                type="button"
                tabIndex={-1}
                data-key={i}
                data-state={
                  i < at
                    ? "done"
                    : i > at
                      ? "wait"
                      : phase === "miss"
                        ? "wrong"
                        : "next"
                }
                className={css.slot}
                onClick={() => onKey(key)}
              >
                <span
                  style={{ animationDelay: `${i * 35}ms` }}
                  {...signs(key.toUpperCase())}
                >
                  <span>{key.toUpperCase()}</span>
                </span>
              </button>
            ))
          : null}
      </div>
      <p className={css.hidden} aria-live="assertive">
        {phase === "keys" ? keys.join(" ") : null}
      </p>
      {phase === "ready" ? (
        <div className={css.lines} role="status" key={state.round}>
          <p className={css.first}>{state.name}</p>
          {state.round === 0 ? (
            <p>Press the keys in order, before the line runs out</p>
          ) : null}
        </div>
      ) : phase === "miss" ? (
        <div className={css.lines} role="status">
          <p className={css.first}>
            {state.why === "late" ? "Too late" : "Not that one"}
          </p>
        </div>
      ) : phase === "done" ? (
        <div className={css.score} role="status">
          <span className={css.time}>{seconds(state.time)} seconds</span>
          <span>
            {before !== null && state.time > before
              ? `Your best is ${seconds(before)}`
              : "Your best so far"}
            {state.slips
              ? `, with ${state.slips} ${state.slips === 1 ? "slip" : "slips"}`
              : ", without a slip"}
          </span>
          <button type="button" data-enter onClick={() => onKey("enter")}>
            <Key>Enter</Key>
            {state.slips ? "Once more" : "Once more, faster"}
          </button>
        </div>
      ) : null}
    </>
  );
}
