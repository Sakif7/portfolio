import css from "../garden.module.css";
import type { RoadStone } from "../types";
import { Key, type Pad, Walk } from "./parts";

/** The first few seconds: how to walk. Then never again unless asked. */
export function Hints() {
  return (
    <p className={`${css.lines} ${css.hints}`}>
      <span>
        <Walk />
        walk
      </span>
      <span>
        <Key>Shift</Key>
        sprint
      </span>
      <span>
        <Key pad={["\u2191", "\u2191"]}>Q</Key>
        the wind shows the way
      </span>
      <span>
        <Key pad={["\u2193", "\u2193"]}>H</Key>
        his cloak
      </span>
      <span>
        <Key pad={["Menu", "Options"]}>Esc</Key>
        menu
      </span>
    </p>
  );
}

/** What his metal arm can do, by what the garden calls it when he does it. */
const ARM: [what: string, key: string, says: string, pad: Pad][] = [
  ["shot", "R", "blast", ["LT", "L2"]],
  ["ray", "Hold R", "cannon", ["Hold LT", "Hold L2"]],
  ["blade", "V", "blade", ["\u2190", "\u2190"]],
];

/** By the men of straw: what he hasn't tried yet on them. */
export function ArmLines({ tried }: { tried: string[] }) {
  return (
    <p className={`${css.lines} ${css.hints}`}>
      {ARM.filter(([what]) => !tried.includes(what)).map(
        ([what, key, says, pad]) => (
          <span key={what}>
            <Key pad={pad}>{key}</Key>
            {says}
          </span>
        ),
      )}
    </p>
  );
}

/** What a milestone says, at the foot of the picture, while he stands by it. */
export function StoneLines({ stone }: { stone: RoadStone }) {
  return (
    <div className={css.lines} role="status">
      <p className={css.first}>
        <span className={css.year}>{stone.year}</span> {stone.title}
      </p>
      <p>{stone.lines[0]}</p>
    </div>
  );
}

/** A line of its own at the foot of the picture. */
export function Line({ children }: { children: string }) {
  return (
    <p className={css.lines} role="status">
      <span className={css.first}>{children}</span>
    </p>
  );
}
