import { useEffect, useRef } from "react";

import type { FishState } from "../../engine/game.mjs";
import css from "../../garden.module.css";
import { Key } from "../parts";

const WHY = {
  early: "Too early. Wait until the float goes under.",
  gone: "It got away.",
  snap: "The line broke. Let go while it runs.",
};

/** What to do with the rod, a ring round the float, and what came out. */
export function Fish({
  state,
  before,
  found,
  onSlots,
  onKey,
}: {
  state: FishState;
  /** The longest of its kind until now. */
  before: number | null;
  /** How many kinds came out so far. */
  found: number;
  onSlots: (element: HTMLElement | null) => void;
  onKey: (key: string) => void;
}) {
  const slots = useRef<HTMLDivElement>(null);
  useEffect(() => {
    onSlots(slots.current);
    return () => onSlots(null);
  }, [onSlots]);

  const { phase, runs } = state;
  return (
    <>
      <div ref={slots} className={css.slots}>
        {phase === "back" ? (
          <div key="cast" data-spot="cast" className={css.castMark} />
        ) : phase === "bite" || phase === "fight" ? (
          <div
            key={phase}
            data-spot="float"
            data-runs={phase === "fight" && runs ? "" : undefined}
            className={phase === "bite" ? css.biteMark : css.pullMark}
          >
            <span aria-hidden />
          </div>
        ) : null}
      </div>
      {phase === "ready" || phase === "back" ? (
        <div className={css.lines} role="status" key="ready">
          {state.why && phase === "ready" ? (
            <p className={css.first}>{WHY[state.why]}</p>
          ) : null}
          <p>
            Hold <Key>Space</Key> and let go to cast. Longer goes further.
          </p>
        </div>
      ) : phase === "wait" || phase === "fly" ? (
        found === 0 ? (
          <p className={css.lines} role="status" key="wait">
            <span>
              When the float goes under, press <Key>Space</Key>
            </span>
          </p>
        ) : null
      ) : phase === "bite" ? (
        <p className={css.lines} role="alert" key="bite">
          <span className={css.first}>
            Now! <Key>Space</Key>
          </span>
        </p>
      ) : phase === "fight" ? (
        <p
          className={`${css.lines} ${css.now}`}
          role="alert"
          key="fight"
          data-runs={runs ? "" : undefined}
        >
          <span className={css.first}>
            {runs ? (
              "Let go!"
            ) : (
              <>
                Hold <Key>Space</Key>
              </>
            )}
          </span>
        </p>
      ) : phase === "caught" ? (
        <div className={`${css.score} ${css.aside}`} role="status">
          <span className={css.time}>{state.name}</span>
          <span>{state.says}</span>
          <span className={css.quietly}>
            {state.kind === "disk" ? "" : `${state.cm} cm, `}
            {before === null
              ? `${found} of ${state.of} found`
              : state.kind === "disk"
                ? "You again"
                : state.cm > before
                  ? "the longest of its kind so far"
                  : `the longest was ${before} cm`}
          </span>
          <button type="button" data-enter onClick={() => onKey("enter")}>
            <Key>Space</Key>
            Let it go
          </button>
        </div>
      ) : null}
    </>
  );
}
