import { useEffect, useRef } from "react";

import type { ShootState } from "../../engine/game.mjs";
import css from "../../garden.module.css";
import { By, Key, Keys } from "../parts";

const CORKS = 6;
const NAMES: Record<string, string> = {
  daruma: "a daruma",
  cat: "a lucky cat",
  kokeshi: "a wooden doll",
  bottle: "a bottle of lemonade",
  balloon: "a paper balloon",
  tin: "a tin of sweets",
  caramel: "a box of caramels",
  top: "a spinning top",
  rattle: "a rattle drum",
  fox: "a fox to hug",
  robot: "a war machine of tin",
  kit: "a model kit",
  sword: "a wooden sword",
};
const and = (list: string[]) =>
  list.length < 2
    ? list.join("")
    : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`;

/** At the shooting stall: where he aims, the corks, and what he has won. */
export function Shoot({
  state,
  onSlots,
  onKey,
}: {
  state: ShootState;
  onSlots: (element: HTMLElement | null) => void;
  onKey: (key: string) => void;
}) {
  const slots = useRef<HTMLDivElement>(null);
  const done = state.phase === "done";
  useEffect(() => {
    onSlots(done ? null : slots.current);
    return () => onSlots(null);
  }, [onSlots, done]);

  const { left = 0, ready, tried, won = [], last } = state;
  if (done)
    return (
      <div key="done" className={`${css.score} ${css.beside}`} role="status">
        <span className={css.time}>
          {won.length ? `${won.length} of ${CORKS}` : "Nothing fell"}
        </span>
        <span>
          {won.length
            ? `He takes home ${and([...new Set(won)].map((id) => NAMES[id]))}.`
            : "Aim high: a cork on its head tips a thing over."}
        </span>
        <Keys list={[["Enter", "six more corks"]]} onKey={onKey} />
      </div>
    );
  return (
    <>
      <div ref={slots} className={css.slots}>
        <span className={css.sight} data-ready={ready ? "" : undefined} />
      </div>
      <p className={css.papers} aria-label={`${left} corks left`}>
        {Array.from({ length: CORKS }, (_, i) => (
          <svg
            key={i}
            viewBox="0 0 16 24"
            data-whole={i < left ? "" : undefined}
            aria-hidden
          >
            <path d="M3 2h10l-1.800 20H4.800z" />
          </svg>
        ))}
      </p>
      <div className={css.lines} role="status">
        {last ? (
          <p key={`${last}-${won.length}`} className={css.passing}>
            <span className={css.first}>{last}</span>
          </p>
        ) : !tried ? (
          <div>
            <p className={css.first}>
              Aim with the <By keys="mouse" pad="stick" />, <Key>Click</Key> to
              shoot
            </p>
            <p>What falls off its shelf is yours</p>
          </div>
        ) : null}
      </div>
    </>
  );
}
