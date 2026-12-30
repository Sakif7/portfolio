import { useEffect, useRef } from "react";

import type { Armour, FlightSuit } from "../engine/game.mjs";
import css from "../garden.module.css";
import { ARMOURS, type Pad, Key, Pick, SUITS, Walk } from "./parts";

/** What the keys do on a walk, and which button of a gamepad does the same; null: none. */
const KEYS: [key: string, what: string, pad?: Pad | null][] = [
  ["Shift", "sprint"],
  ["C", "slow walk, on and off", null],
  ["Space", "jump; once more in the air and he flies"],
  ["Space, C", "up and down in the air", ["A, B", "\u2715, \u25cb"]],
  ["E", "use what is near"],
  ["F", "draw the sword, put it away", ["LB", "L1"]],
  ["Click", "cut, again and again; hold it for a heavy one", ["X", "\u25a1"]],
  ["Right click", "dodge", ["B", "\u25cb"]],
  [
    "1, 2, 3, 4",
    "skills of his sword: flying crescent, storm of cuts, leap, dragon",
    ["RT + A, B, X, Y", "R2 + \u2715, \u25cb, \u25a1, \u25b3"],
  ],
  ["R", "a blast out of his metal palm; hold it for the cannon", ["LT", "L2"]],
  [
    "V",
    "his metal arm becomes a blade, and a hand again",
    ["\u2190", "\u2190"],
  ],
  ["T", "another of his armours", ["RS", "R3"]],
  ["H", "cloak on, hood up, off again", ["\u2193", "\u2193"]],
  ["N", "the mask out of his collar, and back in", ["\u2192", "\u2192"]],
  ["Z, Y", "his flight suit, on and off; another one", null],
  ["G", "his mask from the festival: to the side, off, on again", null],
  ["Q", "the wind shows the way", ["\u2191", "\u2191"]],
  ["B", "stamp book", null],
  ["M", "map", ["View", "Create"]],
  ["P", "photo mode", null],
];

export function Menu({
  sound,
  found,
  armour,
  fang,
  suit,
  evening,
  onResume,
  onBook,
  onMap,
  onPhoto,
  onArmour,
  onFang,
  onSuit,
  onSound,
  onEvening,
  onLeave,
}: {
  sound: boolean;
  /** Stamps found so far. */
  found: number;
  /** What he has on. */
  armour: Armour;
  /** Whether the mask is out of his collar. */
  fang: boolean;
  /** Which flight suit he has on. */
  suit: FlightSuit | "off";
  /** Which light there is; null as long as the book isn't full. */
  evening: boolean | null;
  onResume: () => void;
  onBook: () => void;
  onMap: () => void;
  onPhoto: () => void;
  onArmour: (name: Armour) => void;
  onFang: (on: boolean) => void;
  onSuit: (what: FlightSuit | "off") => void;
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
          <li className={css.armour}>
            <Pick
              title="Armour"
              from={ARMOURS}
              now={armour}
              onPick={onArmour}
            />
          </li>
          <li>
            <button
              type="button"
              aria-pressed={fang}
              onClick={() => onFang(!fang)}
            >
              Mask {fang ? "back into his collar" : "out of his collar"}
            </button>
          </li>
          <li className={css.armour}>
            <Pick title="Flight suit" from={SUITS} now={suit} onPick={onSuit} />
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
          <div className={css.pair}>
            <dt>
              <Walk />
            </dt>
            <dd>walk</dd>
          </div>
          {KEYS.map(([key, what, pad]) => (
            <div key={key} className={pad === null ? css.onKeys : css.pair}>
              <dt>
                <Key pad={pad ?? undefined}>{key}</Key>
              </dt>
              <dd>{what}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
