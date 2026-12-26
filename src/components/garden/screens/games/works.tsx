import type { WorksState } from "../../engine/game.mjs";
import css from "../../garden.module.css";
import { Key } from "../parts";

const TONES = ["red", "gold", "ice"];

/** Fireworks over the river: one more, wherever one points. */
export function Works({ state }: { state: WorksState }) {
  const { phase, hint, tone = 0, count = 0 } = state;
  if (phase === "tube" || (!hint && count > 2)) return null;
  return (
    <div className={css.lines} role="status">
      <p className={css.first}>
        <Key>Click</Key> one more, where you point
      </p>
      <p>
        <Key>A</Key> <Key>D</Key> {TONES[tone]}
      </p>
    </div>
  );
}
