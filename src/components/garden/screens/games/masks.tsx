import type { MasksState } from "../../engine/game.mjs";
import css from "../../garden.module.css";
import { Keys } from "../parts";

const NAMES: Record<string, string> = {
  fox: "White fox",
  blackfox: "Black fox",
  oni: "Red demon",
  ashoni: "Ash demon",
  hannya: "Jealous one",
  crow: "Crow",
  noh: "Quiet face",
  machine: "War machine",
};

/** At the stall with the masks: what this one is, and what he can do with it. */
export function Masks({
  state,
  onKey,
}: {
  state: MasksState;
  onKey: (key: string) => void;
}) {
  const { phase, kind, how = "face" } = state;
  if (phase === "tie") return null;
  return (
    <div className={css.stall} role="status">
      <p className={css.first} key={kind}>
        {NAMES[kind]}
      </p>
      <Keys
        key={phase}
        list={
          phase === "choose"
            ? [["E", "put it on"]]
            : [
                ["E", "keep it"],
                ["G", how === "side" ? "over his face" : "to the side"],
                ["Q", "another one"],
              ]
        }
        onKey={onKey}
      />
    </div>
  );
}
