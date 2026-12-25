import { useEffect, useRef } from "react";

import type { CuttingNews } from "../engine/game.mjs";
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

const seconds = (t: number) => t.toFixed(2);

function Clock() {
  const text = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const from = performance.now();
    let frame = 0;
    const run = () => {
      if (text.current)
        text.current.textContent = seconds((performance.now() - from) / 1000);
      frame = requestAnimationFrame(run);
    };
    run();
    return () => cancelAnimationFrame(frame);
  }, []);
  return <span ref={text}>0.00</span>;
}

/** The round in the bamboo: the count, the clock, and what still stands. */
export function Round({
  news,
  best,
}: {
  news: CuttingNews;
  best: number | null;
}) {
  if (news.phase === "off") return null;
  if (news.phase === "ready" || news.phase === "count")
    return (
      <p className={css.count} key={news.phase === "count" ? news.n : 3}>
        {news.phase === "count" ? news.n : 3}
      </p>
    );
  if (news.phase === "done")
    return (
      <div className={css.round} role="status">
        <span className={css.time}>{seconds(news.time)} seconds</span>
        <span>
          {best !== null && news.time > best
            ? `Your best is ${seconds(best)}`
            : "Your best so far"}
        </span>
      </div>
    );
  return (
    <div className={css.round}>
      <span className={css.time}>
        <Clock />
      </span>
      <span className={css.poles} aria-label={`${news.left} left`}>
        {Array.from({ length: 8 }, (_, i) => (
          <i key={i} data-cut={i < 8 - news.left ? "" : undefined} />
        ))}
      </span>
    </div>
  );
}
