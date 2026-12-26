import type { CSSProperties } from "react";

import type { RamenState } from "../../engine/game.mjs";
import css from "../../garden.module.css";
import { Key, Keys } from "../parts";

/** The broths, and roughly how they look in the bowl. */
const BROTH = [
  { name: "Soy", from: "#a4642a", to: "#4a200b" },
  { name: "Miso", from: "#d69a4e", to: "#9a5f22" },
  { name: "Salt", from: "#ecd091", to: "#bd9348" },
  { name: "Chili", from: "#d2532a", to: "#7a1608" },
];
const TOPS = ["Egg", "Chicken", "Seaweed", "Fish cake", "Spring onion", "Corn"];
const and = (list: string[]) =>
  list.length < 2
    ? list.join("")
    : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`;

/** At the noodle stall: the order, and then hardly a word. */
export function Ramen({
  state,
  onKey,
}: {
  state: RamenState;
  onKey: (key: string) => void;
}) {
  const { phase, broth = 0, tops = [], mark, busy, left = 0, tried } = state;
  if (phase === "order")
    return (
      <div className={`${css.glazes} ${css.order}`}>
        <p>{BROTH[broth].name} ramen</p>
        <div role="radiogroup" aria-label="Broth">
          {BROTH.map(({ name, from, to }, i) => (
            <button
              key={name}
              type="button"
              role="radio"
              aria-checked={i === broth}
              aria-label={name}
              style={{ "--from": from, "--to": to } as CSSProperties}
              onClick={() => onKey(String(i + 1))}
            />
          ))}
        </div>
        <ul className={css.tops} aria-label="On top">
          {TOPS.map((name, i) => (
            <li key={name}>
              <button
                type="button"
                aria-pressed={tops.includes(i)}
                data-mark={i === mark ? "" : undefined}
                onClick={() => onKey("567890"[i])}
              >
                {name}
              </button>
            </li>
          ))}
        </ul>
        <button type="button" data-enter onClick={() => onKey("e")}>
          <Key>E</Key>
          Order
        </button>
      </div>
    );
  if (phase === "done")
    return (
      <div className={`${css.score} ${css.aside}`} role="status">
        <span className={css.time}>Not a drop left</span>
        <span>
          {BROTH[broth].name} ramen
          {tops.length
            ? ` with ${and(tops.map((i) => TOPS[i].toLowerCase()))}`
            : ", plain"}
        </span>
        <Keys
          list={[
            ["E", "get up"],
            ["Enter", "another bowl", ["A", "\u2715"]],
          ]}
          onKey={onKey}
        />
      </div>
    );
  if (busy || phase === "thanks") return null;
  return (
    <div className={css.lines} role="status">
      {phase === "soup" ? (
        <p key="soup" className={css.first}>
          <Key>E</Key> drink it up
        </p>
      ) : !tried ? (
        <p key="eat" className={css.first}>
          <Key>E</Key> eat, before they get soft
        </p>
      ) : (
        <p key={left}>
          <Key>E</Key>
        </p>
      )}
    </div>
  );
}
