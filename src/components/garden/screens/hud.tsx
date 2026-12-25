import css from "../garden.module.css";
import type { RoadStone } from "../types";
import { Key } from "./parts";

/** The first few seconds: how to walk. Then never again unless asked. */
export function Hints() {
  return (
    <p className={`${css.lines} ${css.hints}`}>
      <span>
        <Key>W</Key>
        <Key>A</Key>
        <Key>S</Key>
        <Key>D</Key>
        walk
      </span>
      <span>
        <Key>Shift</Key>
        sprint
      </span>
      <span>
        <Key>Q</Key>
        the wind shows the way
      </span>
      <span>
        <Key>H</Key>
        his cloak
      </span>
      <span>
        <Key>Esc</Key>
        menu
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
