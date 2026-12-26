import type { ArcadeState } from "../../engine/game.mjs";
import css from "../../garden.module.css";
import { Key } from "../parts";

/** Which keys the machine has. The score is on its tube. */
export function Arcade({ state }: { state: ArcadeState }) {
  return (
    <>
      {state.phase === "play" ? (
        <p className={`${css.lines} ${css.passing}`} key="keys">
          {state.game === "run" ? (
            <span>
              <Key>Space</Key> jumps, <Key>E</Key> cuts
            </span>
          ) : (
            <span>
              <Key>A</Key> and <Key>D</Key> steer the koi. Mind its tail.
            </span>
          )}
        </p>
      ) : null}
      <p className={css.hidden} role="status">
        {state.phase === "over"
          ? `${state.score} points${state.fresh ? ", the best so far" : ""}. Space for one more.`
          : null}
      </p>
    </>
  );
}
