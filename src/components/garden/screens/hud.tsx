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

/** What his sword, his metal arm and his suit can do, by what the garden calls it. */
const ARM: [what: string, key: string, says: string, pad: Pad][] = [
  [
    "skill",
    "1 2 3 4",
    "sword skills",
    ["RT + A B X Y", "R2 + \u2715 \u25cb \u25a1 \u25b3"],
  ],
  ["shot", "R", "blast", ["LT", "L2"]],
  ["ray", "Hold R", "cannon", ["Hold LT", "Hold L2"]],
  ["blade", "V", "blade", ["\u2190", "\u2190"]],
  ["fang", "N", "mask", ["\u2192", "\u2192"]],
  ["fly", "Space twice", "fly", ["A, A", "\u2715, \u2715"]],
];

/** By the men of straw: what he hasn't tried yet. */
export function ArmLines({ tried, suit }: { tried: string[]; suit: boolean }) {
  const left = ARM.filter(
    ([what]) => !tried.includes(what) && (suit || what !== "fly"),
  );
  if (!left.length) return null;
  return (
    <p className={`${css.lines} ${css.hints}`}>
      {left.map(([what, key, says, pad]) => (
        <span key={what}>
          <Key pad={pad}>{key}</Key>
          {says}
        </span>
      ))}
    </p>
  );
}

/** On the platform of the dock, with a suit on: the way up. */
export function DockLines() {
  return (
    <p className={`${css.lines} ${css.hints} ${css.dusk}`}>
      <span>
        <Key pad={["A, A", "\u2715, \u2715"]}>Space twice</Key>
        launch
      </span>
    </p>
  );
}

/** His first flight: what the keys do up there. */
export function FlyLines() {
  return (
    <p className={`${css.lines} ${css.hints}`}>
      <span>
        <Key pad={["A", "\u2715"]}>Space</Key>
        up
      </span>
      <span>
        <Key pad={["B", "\u25cb"]}>C</Key>
        down, and land
      </span>
      <span>
        <Key pad={["RB", "R1"]}>Shift</Key>
        fast
      </span>
      <span>
        <Key pad={["LB", "L1"]}>Right click</Key>
        roll
      </span>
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
