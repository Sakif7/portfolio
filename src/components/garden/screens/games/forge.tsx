import { useEffect, useRef } from "react";

import type { ForgeState } from "../../engine/game.mjs";
import css from "../../garden.module.css";
import { Key } from "../parts";

const HEAT = {
  cold: "Too cold still",
  right: "Just right",
  hot: "Too hot",
};
const BLOW = { tight: "Right on it", good: "Good", off: "Off the beat" };

const how = (share: number) =>
  share > 0.93
    ? "Without a flaw"
    : share > 0.78
      ? "A fine blade"
      : share > 0.55
        ? "Good steel, a few dents"
        : "A beginner's blade, but it cuts";

/** When to take it out, when to strike, when to cool it, and what it became. */
export function Forge({
  state,
  first,
  onSlots,
  onKey,
}: {
  state: ForgeState;
  /** The first one: then it takes a few more words. */
  first: boolean;
  onSlots: (element: HTMLElement | null) => void;
  onKey: (key: string) => void;
}) {
  const slots = useRef<HTMLDivElement>(null);
  useEffect(() => {
    onSlots(slots.current);
    return () => onSlots(null);
  }, [onSlots]);

  const { phase, round = 0, verdict, beat = 0, how: last } = state;
  return (
    <>
      <div ref={slots} className={css.slots}>
        {phase === "anvil" ? (
          <div className={css.beat} data-how={beat > 0 ? last : undefined}>
            <span aria-hidden />
            <i aria-hidden key={beat} />
          </div>
        ) : null}
      </div>
      {phase === "fire" ? (
        <div className={css.lines} role="status" key={`fire-${round}`}>
          <p className={css.first}>
            Take it out when it glows bright orange: <Key>Space</Key>
          </p>
          {first && round === 0 ? <p>White is too hot, red too cold</p> : null}
        </div>
      ) : phase === "anvil" ? (
        <div className={css.lines} role="status" key={`blow-${round}-${beat}`}>
          <p className={css.first}>
            {beat === 0 ? (
              <>
                {verdict ? `${HEAT[verdict]}. ` : null}Strike when the ring
                closes: <Key>Space</Key>
              </>
            ) : last ? (
              BLOW[last]
            ) : null}
          </p>
        </div>
      ) : phase === "tub" ? (
        <div className={css.lines} role="status" key="tub">
          <p className={css.first}>
            Into the water when it&apos;s cherry red: <Key>Space</Key>
          </p>
        </div>
      ) : phase === "dip" && verdict ? (
        <p className={css.lines} role="status" key="dip">
          <span className={css.first}>{HEAT[verdict]}</span>
        </p>
      ) : phase === "done" ? (
        <div className={`${css.score} ${css.aside}`} role="status">
          <span className={css.time}>{state.name}</span>
          <span>{state.meaning}</span>
          <span className={css.quietly}>
            {how(state.share)}. It hangs on the wall now.
          </span>
          <button type="button" data-enter onClick={() => onKey("enter")}>
            <Key>Enter</Key>
            Forge another one
          </button>
        </div>
      ) : null}
    </>
  );
}
