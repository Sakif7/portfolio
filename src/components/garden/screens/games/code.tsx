import { useEffect, useEffectEvent, useRef, useState } from "react";

import type { CodeState } from "../../engine/game.mjs";
import css from "../../garden.module.css";
import {
  FIRST,
  ROOM,
  THEN,
  type Then,
  WHEN,
  type When,
  type Wish,
  words,
} from "../../wishes";
import { Key } from "../parts";

const WHENS = Object.keys(WHEN) as When[];
const THENS = Object.keys(THEN) as Then[];

// strings red, the rest pale: enough colour to see that it's code
function Line({ code }: { code: string }) {
  return code
    .split(/("[^"]*"|=>)/)
    .map((part, i) =>
      part.startsWith('"') ? (
        <em key={i}>{part}</em>
      ) : part === "=>" ? (
        <i key={i}>{part}</i>
      ) : (
        part
      ),
    );
}

/**
 * The computer's middle screen: sentences whose words can be changed, the same
 * in code under them, and a key that lets them come true.
 */
export function Code({
  state,
  lines,
  onLines,
  onRun,
  onSlots,
  onKey,
}: {
  state: CodeState;
  lines: Wish[];
  onLines: (lines: Wish[]) => void;
  onRun: () => void;
  onSlots: (element: HTMLElement | null) => void;
  onKey: (key: string) => void;
}) {
  const slots = useRef<HTMLDivElement>(null);
  useEffect(() => {
    onSlots(slots.current);
    return () => onSlots(null);
  }, [onSlots]);

  /** Which words are being chosen: 0 and 1 are the first line's, and so on. */
  const [at, setAt] = useState(1);
  const line = Math.min(at >> 1, lines.length - 1);
  const part = at & 1;
  const list: readonly string[] = part ? THENS : WHENS;
  const now = lines[line]?.[part] ?? "";

  const choose = (word: string) =>
    onLines(
      lines.map((l, i) =>
        i === line ? (part ? [l[0], word as Then] : [word as When, l[1]]) : l,
      ),
    );
  const add = () => {
    if (lines.length >= ROOM) return;
    const free = <T extends string>(all: T[], used: string[]) =>
      all.find((w) => !used.includes(w)) ?? all[0];
    onLines([
      ...lines,
      [
        free(
          WHENS,
          lines.map((l) => l[0]),
        ),
        free(
          THENS,
          lines.map((l) => l[1]),
        ),
      ],
    ]);
    setAt(lines.length * 2);
  };
  const remove = (i: number) => {
    const rest = lines.filter((_, k) => k !== i);
    onLines(rest.length ? rest : FIRST);
    setAt(Math.max(0, Math.min(at, rest.length * 2 - 1)));
  };

  const writing = state.phase === "write";
  const listen = useEffectEvent((event: KeyboardEvent) => {
    if (!writing || event.ctrlKey || event.metaKey || event.altKey) return;
    const step = (by: number, of: number, i: number) => (i + by + of) % of;
    const all = lines.length * 2;
    const moves: Record<string, () => void> = {
      ArrowDown: () => choose(list[step(1, list.length, list.indexOf(now))]),
      ArrowUp: () => choose(list[step(-1, list.length, list.indexOf(now))]),
      ArrowRight: () => setAt(step(1, all, at)),
      ArrowLeft: () => setAt(step(-1, all, at)),
      Enter: onRun,
      KeyN: add,
      Delete: () => remove(line),
      Backspace: () => remove(line),
    };
    const move = moves[event.code];
    if (!move) return;
    // a button in focus keeps its own Enter
    if (
      event.code === "Enter" &&
      event.target instanceof Element &&
      event.target.closest("button")
    )
      return;
    event.preventDefault();
    event.stopImmediatePropagation();
    move();
  });
  useEffect(() => {
    const on = (event: KeyboardEvent) => listen(event);
    addEventListener("keydown", on, true);
    return () => removeEventListener("keydown", on, true);
  }, []);

  const { say, code } = words(lines);
  if (state.phase === "show")
    return (
      <>
        <div ref={slots} className={css.slots} />
        {state.line >= 0 ? (
          <div className={css.lines} role="status" key={state.line}>
            <p className={css.first}>{say[state.line]?.join(" ")}</p>
          </div>
        ) : null}
        <button
          type="button"
          data-enter
          className={css.skip}
          onClick={() => onKey("enter")}
        >
          <Key>Enter</Key>
          Back to the desk
        </button>
      </>
    );

  return (
    <div ref={slots} className={css.slots}>
      <div className={css.glass} hidden={!writing}>
        <div className={css.page}>
          <ol className={css.program}>
            {lines.map((l, i) => (
              <li key={i}>
                {[0, 1].map((k) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={line === i && part === k}
                    onClick={() => setAt(i * 2 + k)}
                  >
                    {say[i]?.[k]}
                  </button>
                ))}
                {lines.length > 1 ? (
                  <button
                    type="button"
                    className={css.out}
                    onClick={() => remove(i)}
                    aria-label={`Take out: ${say[i]?.join(" ")}`}
                  >
                    ×
                  </button>
                ) : null}
              </li>
            ))}
          </ol>
          {lines.length < ROOM ? (
            <button type="button" className={css.more} onClick={add}>
              + another line
            </button>
          ) : null}
          <pre className={css.source} aria-label="The same in code">
            {code.map((c, i) => (
              <code key={i} data-now={i === line ? "" : undefined}>
                <Line code={c} />
              </code>
            ))}
          </pre>
        </div>
        <ul className={css.choices} aria-label={part ? "What then" : "When"}>
          {list.map((w) => (
            <li key={w}>
              <button
                type="button"
                aria-pressed={w === now}
                onClick={() => choose(w)}
              >
                {(part ? THEN[w as Then] : WHEN[w as When])[0].replace(
                  /[.,]$/,
                  "",
                )}
              </button>
            </li>
          ))}
        </ul>
        <div className={css.start}>
          <p>
            {state.ran
              ? "It holds now. Take the lift up and try it."
              : "Pick the words, and the garden does it."}
          </p>
          <button type="button" onClick={onRun}>
            <Key>Enter</Key>
            See it happen
          </button>
        </div>
      </div>
    </div>
  );
}
