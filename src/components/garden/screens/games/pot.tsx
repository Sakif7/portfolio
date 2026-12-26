import type { CSSProperties } from "react";

import type { PotState } from "../../engine/game.mjs";
import css from "../../garden.module.css";
import { Key } from "../parts";

/** What each glaze is called, and roughly how it looks when it's fired. */
const GLAZES = [
  { name: "Celadon", from: "#8fb39a", to: "#5f8a70" },
  { name: "Tenmoku", from: "#6b3a1c", to: "#17100c" },
  { name: "Shino", from: "#efe3cf", to: "#cf8450" },
  { name: "Oxblood", from: "#9c1f16", to: "#3a0d0a" },
  { name: "Cobalt", from: "#5a7fb8", to: "#1a2f63" },
  { name: "Wood ash", from: "#a3984f", to: "#5c5f2c" },
];
const cm = (x: number) => Math.round(x / 100);

/** How the clay is held, which glaze it gets, and what came out of the kiln. */
export function Pot({
  state,
  first,
  onKey,
}: {
  state: PotState;
  /** The first one: then it takes a few more words. */
  first: boolean;
  onKey: (key: string) => void;
}) {
  const { phase, glaze, touched, what, pot } = state;
  if (phase === "shape")
    return touched ? (
      <p className={css.lines} role="status" key="on">
        <span>
          Take your time. When you like it, press <Key>Enter</Key>
        </span>
      </p>
    ) : (
      <div className={css.lines} role="status" key="start">
        <p className={css.first}>
          Hold the mouse button and move his hands: the clay follows
        </p>
        {first ? (
          <p>Pull at the rim to make it taller, push in to make it slim</p>
        ) : null}
      </div>
    );
  if (phase === "glaze")
    return (
      <div className={css.glazes} role="radiogroup" aria-label="Glaze">
        <p>{GLAZES[glaze].name}</p>
        <div>
          {GLAZES.map(({ name, from, to }, i) => (
            <button
              key={name}
              type="button"
              role="radio"
              aria-checked={i === glaze}
              aria-label={name}
              style={{ "--from": from, "--to": to } as CSSProperties}
              onClick={() => onKey(String(i + 1))}
            />
          ))}
        </div>
        <button type="button" data-enter onClick={() => onKey("enter")}>
          <Key>Enter</Key>
          Into the kiln
        </button>
      </div>
    );
  if (phase === "done" && pot)
    return (
      <div className={`${css.score} ${css.aside}`} role="status">
        <span className={css.time}>
          {GLAZES[pot.g].name} {what}
        </span>
        <span>
          {cm(pot.h)} cm high, {cm(2 * Math.max(...pot.r))} cm wide
        </span>
        <span className={css.quietly}>It stands on the shelf now.</span>
        <button type="button" data-enter onClick={() => onKey("enter")}>
          <Key>Enter</Key>
          Throw another one
        </button>
      </div>
    );
  return null;
}
