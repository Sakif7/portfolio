import type { CSSProperties } from "react";

import type { DuelState } from "../../engine/game.mjs";
import css from "../../garden.module.css";
import { Key } from "../parts";

const SPACE = <Key>Space</Key>;
const ARM = <Key pad={["LT", "L2"]}>R</Key>;
/** What has to be in his arm for a shot out of the palm, and for the cannon. */
const [SHOT, CANNON] = [0.28, 0.9];

/** Who stands there, what is left of its armour and of him, and what to do now. */
export function Duel({
  state,
  onKey,
}: {
  state: DuelState;
  onKey: (key: string) => void;
}) {
  const {
    phase,
    cue,
    wins = 0,
    armour = 0,
    of = 0,
    lives = 0,
    arm = 0,
    shoots = false,
    fresh = false,
  } = state;
  const over = phase === "won" || phase === "lost";
  const film = !["fight", "open"].includes(phase);
  const count = (n: number) => Array.from({ length: n }, (_, i) => i);
  return (
    <div className={css.duel}>
      <div className={css.bars} data-on={film ? "" : undefined} aria-hidden />
      {state.hit ? (
        <div key={state.hit} className={css.hit} aria-hidden />
      ) : null}
      {over || phase === "done" ? null : (
        <div className={css.foe} data-phase={phase}>
          <p>
            {state.name}
            <span>{state.meaning}</span>
          </p>
          <ul aria-label={`Armour: ${armour} of ${of}`}>
            {count(of).map((i) => (
              <li key={i} data-off={i >= armour ? "" : undefined} />
            ))}
          </ul>
          <span
            className={css.balance}
            style={{ "--share": state.balance ?? 0 } as CSSProperties}
            aria-hidden
          />
        </div>
      )}
      {over || phase === "wake" || phase === "done" ? null : (
        <ul className={css.lives} aria-label={`Lives: ${lives}`}>
          {count(3).map((i) => (
            <li key={i} data-off={i >= lives ? "" : undefined} />
          ))}
        </ul>
      )}
      {phase === "fight" || phase === "open" ? (
        <span
          className={css.power}
          data-on={arm < SHOT ? undefined : arm < CANNON ? "shot" : "cannon"}
          style={{ "--share": arm } as CSSProperties}
          aria-hidden
        />
      ) : null}
      {phase === "stand" ? (
        <div className={css.lines} role="status" key={`stand-${cue}`}>
          {cue === "hold" ? (
            <>
              <p className={css.first}>Hold {SPACE}</p>
              {wins < 2 ? (
                <p>Let go the moment it strikes, not before</p>
              ) : null}
            </>
          ) : cue === "wait" ? (
            <p className={css.first}>Wait</p>
          ) : null}
        </div>
      ) : phase === "fight" && cue === "guard" ? (
        <div className={css.lines} role="status" key="guard">
          <p className={css.first}>Hold {SPACE} while it fires</p>
        </div>
      ) : phase === "fight" && (wins < 2 || (shoots && fresh)) ? (
        <div className={`${css.lines} ${css.duelKeys}`}>
          <p data-on={cue === "stop" ? "" : undefined}>
            {SPACE} {shoots ? "cut its shot away" : "stop the blow"}
          </p>
          {wins < 2 ? (
            <>
              <p data-on={cue === "dodge" ? "red" : undefined}>
                <Key>S</Key> away, when it shines red
              </p>
              <p className={css.armKey} data-off={arm < SHOT ? "" : undefined}>
                {ARM} {arm < CANNON ? "blast" : "hold it for the cannon"}
              </p>
            </>
          ) : null}
        </div>
      ) : phase === "open" && cue === "cut" ? (
        <div className={css.lines} role="status" key="open">
          <p className={css.first}>It has lost its balance: {SPACE}</p>
        </div>
      ) : phase === "last" && cue ? (
        <div className={css.lines} role="status" key={`last-${cue}`}>
          <p className={css.first}>
            {cue === "hold" ? (
              <>One last cut. Hold {SPACE}</>
            ) : cue === "wait" ? (
              "Let it come"
            ) : (
              "Now"
            )}
          </p>
        </div>
      ) : over ? (
        <div className={css.score} role="status">
          <span className={css.time}>
            {phase === "won" ? `${state.name} is beaten` : "Beaten, this time"}
          </span>
          <span>
            {phase === "won"
              ? wins === 1
                ? "The first name on the wall of the dojo"
                : `${wins} names on the wall of the dojo now`
              : `${state.name}, ${state.meaning}, waits for you`}
          </span>
          <button type="button" data-enter onClick={() => onKey("enter")}>
            <Key>Enter</Key>
            {phase === "won" ? "Fight the next one" : "Once more"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
