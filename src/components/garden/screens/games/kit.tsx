import { useEffect, useRef } from "react";

import type { KitState } from "../../engine/game.mjs";
import css from "../../garden.module.css";
import { By, Key } from "../parts";

const clock = (t: number) =>
  `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

/** A number on every part that's still in its frame, and what he has built. */
export function Kit({
  state,
  first,
  onSlots,
  onKey,
}: {
  state: KitState;
  /** Nothing built yet: then it takes a few more words. */
  first: boolean;
  onSlots: (element: HTMLElement | null) => void;
  onKey: (key: string) => void;
}) {
  const slots = useRef<HTMLDivElement>(null);
  useEffect(() => {
    onSlots(slots.current);
    return () => onSlots(null);
  }, [onSlots]);

  const { phase, taken = [], step, of, wrong, at } = state;
  const building = phase === "pick" || phase === "wrong" || phase === "fly";
  return (
    <>
      <div ref={slots} className={css.slots}>
        {building
          ? Array.from({ length: of }, (_, i) =>
              taken.includes(i) ? null : (
                <button
                  // a wrong part shakes each time, not only the first
                  key={phase === "wrong" && at === i ? `${i}-${wrong}` : i}
                  type="button"
                  tabIndex={-1}
                  data-key={i}
                  data-wrong={phase === "wrong" && at === i ? "" : undefined}
                  className={css.part}
                  aria-label={`Part ${i + 1}`}
                  onClick={() => onKey(String(i + 1))}
                >
                  <span>{i + 1}</span>
                </button>
              ),
            )
          : null}
      </div>
      {building ? (
        <p
          className={css.lines}
          role="status"
          key={phase === "wrong" ? `wrong-${wrong}` : step < 2 ? step : "on"}
        >
          <span className={css.first}>
            {phase === "wrong"
              ? "That one doesn't fit"
              : step === 0
                ? "Which part is the one that glows?"
                : `${step} of ${of}`}
          </span>
          {first && step === 0 && phase !== "wrong" ? (
            <span>
              <By
                keys="Press its number, or click the part"
                pad={
                  <>
                    Go to it, and <Key>Space</Key> takes it
                  </>
                }
              />
            </span>
          ) : null}
        </p>
      ) : phase === "done" ? (
        <div className={`${css.score} ${css.beside}`} role="status">
          <span className={css.time}>{state.name}</span>
          <span>{state.meaning}</span>
          <span className={css.quietly}>
            Number {state.code}, built in {clock(state.time)}
            {wrong
              ? `, ${wrong} wrong ${wrong === 1 ? "part" : "parts"} tried`
              : ", every part right the first time"}
          </span>
          <span className={css.quietly}>It stands in the cabinet now.</span>
          <button type="button" data-enter onClick={() => onKey("enter")}>
            <Key>Enter</Key>
            Build another one
          </button>
        </div>
      ) : null}
    </>
  );
}
