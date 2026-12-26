import { useEffect, useRef } from "react";

import css from "../garden.module.css";
import { Key } from "./parts";

const KEYS: [string[], string][] = [
  [["W", "A", "S", "D"], "walk"],
  [["Shift"], "sprint"],
  [["C"], "slow walk, on and off"],
  [["Space"], "jump"],
  [["E"], "use what is near"],
  [["F"], "draw the sword, put it away"],
  [["Click"], "cut"],
  [["H"], "cloak on, hood up, off again"],
  [["G"], "his mask from the festival: to the side, off, on again"],
  [["Q"], "the wind shows the way"],
  [["B"], "stamp book"],
  [["M"], "map"],
  [["P"], "photo mode"],
];

export function Menu({
  sound,
  found,
  evening,
  onResume,
  onBook,
  onMap,
  onPhoto,
  onSound,
  onEvening,
  onLeave,
}: {
  sound: boolean;
  /** Stamps found so far. */
  found: number;
  /** Which light there is; null as long as the book isn't full. */
  evening: boolean | null;
  onResume: () => void;
  onBook: () => void;
  onMap: () => void;
  onPhoto: () => void;
  onSound: () => void;
  onEvening: () => void;
  onLeave: () => void;
}) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(
    () => first.current?.focus({ focusVisible: false } as FocusOptions),
    [],
  );
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      className={css.panel}
    >
      <div className={css.menu}>
        <ul className={css.list}>
          <li>
            <button ref={first} type="button" onClick={onResume}>
              Back to the garden
            </button>
          </li>
          <li>
            <button type="button" onClick={onBook} disabled={found === 0}>
              Stamp book, {found} of 7
            </button>
          </li>
          <li>
            <button type="button" onClick={onMap}>
              Map
            </button>
          </li>
          <li>
            <button type="button" onClick={onPhoto}>
              Photo mode
            </button>
          </li>
          <li>
            <button type="button" aria-pressed={sound} onClick={onSound}>
              Sound {sound ? "on" : "off"}
            </button>
          </li>
          {evening === null ? null : (
            <li>
              <button type="button" onClick={onEvening}>
                {evening ? "Back to the morning" : "On to the evening"}
              </button>
            </li>
          )}
          <li>
            <button type="button" onClick={onLeave}>
              Leave for the site
            </button>
          </li>
        </ul>
        <dl className={css.keys}>
          {KEYS.map(([keys, what]) => (
            <div key={what} style={{ display: "contents" }}>
              <dt>
                {keys.map((key) => (
                  <Key key={key}>{key}</Key>
                ))}
              </dt>
              <dd>{what}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
