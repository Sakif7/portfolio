import { useEffect, useRef } from "react";

import type { DrumState } from "../../engine/game.mjs";
import css from "../../garden.module.css";
import { Key, Keys } from "../parts";

/** As many lanterns as there can be on the cord at once. */
const MANY = 26;
const WHY: Record<string, string> = {
  early: "too early",
  late: "too late",
  other: "the other one",
};

/** A paper lantern on the cord: a round one for the middle, a tall one for the edge. */
function Lantern() {
  return (
    <i>
      <svg viewBox="0 0 64 80" aria-hidden>
        <path
          data-cap
          d="M24 8h16v5H24zM24 67h16v5H24zM31.200 0h1.600v9h-1.600z"
        />
        <g data-round>
          <path d="M20 13h24c12 6 17 16 17 27S56 61 44 67H20C8 61 3 51 3 40s5-21 17-27z" />
          <path data-rib d="M12 20h40M5 30h54M3 40h58M5 50h54M12 60h40" />
          <circle cx="32" cy="40" r="9" />
        </g>
        <g data-tall>
          <path d="M22 13h20c5 7 7 16 7 27s-2 20-7 27H22c-5-7-7-16-7-27s2-20 7-27z" />
          <path
            data-rib
            d="M18 22h28M15.500 31h33M15 40h34M15.500 49h33M18 58h28"
          />
          <circle data-ring cx="32" cy="40" r="8.500" />
        </g>
      </svg>
    </i>
  );
}

/** At the big drum: the cord with its lanterns, the hoop, and how it went. */
export function Drum({
  state,
  onSlots,
  onKey,
}: {
  state: DrumState;
  onSlots: (element: HTMLElement | null) => void;
  onKey: (key: string) => void;
}) {
  const slots = useRef<HTMLDivElement>(null);
  const done = state.phase === "done";
  useEffect(() => {
    onSlots(done ? null : slots.current);
    return () => onSlots(null);
  }, [onSlots, done]);

  const { run = 0, how, hoop = 0, hint, rolled = 0 } = state;
  if (done) {
    const { share = 0, hits = 0, all = 0, longest = 0, before = 0 } = state;
    return (
      <div key="done" className={`${css.score} ${css.beside}`} role="status">
        <span className={css.time}>{share} %</span>
        <span>
          {hits} of {all} strokes, {longest} in a row
        </span>
        {rolled ? <span>{rolled} at the end, as fast as he could</span> : null}
        <span className={css.quietly}>
          {share > before
            ? before
              ? `Better than ever: it was ${before} %.`
              : "The whole street has heard it."
            : `Your best is ${before} %.`}
        </span>
        <Keys list={[["Enter", "once more"]]} onKey={onKey} />
      </div>
    );
  }
  return (
    <div className={css.drum}>
      <svg
        className={css.cord}
        viewBox="0 0 100 10"
        preserveAspectRatio="none"
        aria-hidden
      >
        <path d="M0 0Q50 10 100 0" vectorEffect="non-scaling-stroke" />
      </svg>
      <span key={hoop} className={css.hoop} data-how={how} aria-hidden />
      <div ref={slots} className={css.lane}>
        {Array.from({ length: MANY }, (_, i) => (
          <Lantern key={i} />
        ))}
      </div>
      {run >= 5 ? (
        <span key={`run-${run}`} className={css.run}>
          {run}
        </span>
      ) : how && WHY[how] ? (
        <span key={`why-${hoop}`} className={css.why}>
          {WHY[how]}
        </span>
      ) : null}
      {hint ? (
        <p className={css.sticks}>
          <span data-red>
            <Key pad={["A", "\u2715"]}>F</Key>
            <Key pad={["\u2193", "\u2193"]}>J</Key>
            or click: the middle
          </span>
          <span>
            <Key pad={["X", "\u25a1"]}>D</Key>
            <Key pad={["Y", "\u25b3"]}>K</Key>
            or right click: the edge
          </span>
        </p>
      ) : null}
    </div>
  );
}
