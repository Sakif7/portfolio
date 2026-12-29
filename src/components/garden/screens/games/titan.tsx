import { useEffect, useRef } from "react";

import type { TitanState } from "../../engine/game.mjs";
import css from "../../garden.module.css";
import { Key, Ring, Walk } from "../parts";

const LANTERNS = 7;

/** A stone lantern, small: its fire is on or off. */
function Lantern({ lit }: { lit: boolean }) {
  return (
    <svg viewBox="0 0 20 28" data-lit={lit ? "" : undefined} aria-hidden>
      <path d="M1 11C6 10 8 6 10 3c2 3 4 7 9 8l-2.5 1.5h-13zM5 21h10l1.500 2h-13zM8 23h4v4H8z" />
      <path data-fire d="M6 12.500h8V21H6z" />
    </svg>
  );
}

/** In the war machine: its name, the seven lanterns, and what it can do. */
export function Titan({
  state,
  onSlots,
  onKey,
}: {
  state: TitanState;
  onSlots: (element: HTMLElement | null) => void;
  onKey: (key: string) => void;
}) {
  const slots = useRef<HTMLDivElement>(null);
  useEffect(() => {
    onSlots(slots.current);
    return () => onSlots(null);
  }, [onSlots]);

  const { phase, lit = 0, near = null, tried = [] } = state;
  const free = phase === "free";
  // a few at a time: when one is known the next one comes
  const left = [
    { id: "go", key: <Walk />, what: "wade" },
    { id: "glide", key: <Key>Shift</Key>, what: "glide over the water" },
    { id: "leap", key: <Key>Space</Key>, what: "leap, hold it to fly" },
    {
      id: "blow",
      key: <Key pad={["X", "\u25a1"]}>Click</Key>,
      what: "swing the blade",
    },
    {
      id: "draw",
      key: <Key pad={["\u2190", "\u2190"]}>V</Key>,
      what: "draw the katana out of it",
    },
    {
      id: "fire",
      key: <Key pad={["LT", "L2"]}>R</Key>,
      what: "hold, then let go: its cannons",
    },
    {
      id: "lash",
      key: <Key pad={["\u2191", "\u2191"]}>Q</Key>,
      what: "strike with the tail",
    },
  ]
    .filter(({ id }) => !tried.includes(id))
    .slice(0, 4);
  return (
    <div className={css.titan}>
      <div className={css.bars} data-on={free ? undefined : ""} aria-hidden />
      {phase === "rise" ? (
        <div className={css.called} role="status">
          <p>
            {state.name}
            <span>{state.meaning}</span>
          </p>
        </div>
      ) : null}
      {free || phase === "light" ? (
        <ul
          className={css.seven}
          aria-label={`Lanterns that burn: ${lit} of ${LANTERNS}`}
        >
          {Array.from({ length: LANTERNS }, (_, i) => (
            <li key={i}>
              <Lantern lit={i < lit} />
            </li>
          ))}
        </ul>
      ) : null}
      <div ref={slots} className={css.slots}>
        {free && near !== null ? (
          <button
            key={near}
            type="button"
            tabIndex={-1}
            className={css.near}
            onClick={() => onKey("use")}
          >
            <Ring />
            Light the lantern
          </button>
        ) : null}
      </div>
      {free && left.length > 0 ? (
        <p className={`${css.lines} ${css.steer}`}>
          {left.map(({ id, key, what }) => (
            <span key={id}>
              {key}
              {what}
            </span>
          ))}
        </p>
      ) : phase === "end" ? (
        <div className={css.lines} role="status">
          <p className={css.first}>All seven burn again</p>
          <p>A carp that leaps through the great gate becomes a dragon</p>
        </div>
      ) : null}
    </div>
  );
}
