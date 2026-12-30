import { type CSSProperties, type ReactNode, useId } from "react";

import type { BigSword, FlightSuit } from "../engine/game.mjs";
import css from "../garden.module.css";

/** The same thing on a gamepad: on most of them, and on a PlayStation's. */
export type Pad = [pad: string, ps: string];
const PAD: Record<string, Pad> = {
  Space: ["A", "\u2715"],
  Click: ["A", "\u2715"],
  E: ["Y", "\u25b3"],
  Enter: ["Y", "\u25b3"],
  Q: ["X", "\u25a1"],
  Esc: ["B", "\u25cb"],
  Shift: ["RB", "R1"],
  W: ["\u2191", "\u2191"],
  A: ["\u2190", "\u2190"],
  S: ["\u2193", "\u2193"],
  D: ["\u2192", "\u2192"],
  G: ["\u2192", "\u2192"],
};

/** What goes on an element, so that it shows the gamepad's sign while he's steered with one. */
export const signs = (key: string, own?: Pad) => {
  const pad = own ?? PAD[key];
  return pad ? { "data-pad": pad[0], "data-ps": pad[1] } : undefined;
};

/** A key on the keyboard, as the garden draws it; or the button that does the same. */
export function Key({ children, pad }: { children: string; pad?: Pad }) {
  return (
    <kbd className={css.key} {...signs(children, pad)}>
      <span>{children}</span>
    </kbd>
  );
}

/** Words for the keyboard, and others for a gamepad. */
export function By({ keys, pad }: { keys: ReactNode; pad: ReactNode }) {
  return (
    <>
      <span className={css.onKeys}>{keys}</span>
      <span className={css.onPad}>{pad}</span>
    </>
  );
}

/** The four letters one walks with, or the stick. */
export function Walk() {
  return (
    <By
      keys={["W", "A", "S", "D"].map((key) => (
        <Key key={key}>{key}</Key>
      ))}
      pad={<Key>Left stick</Key>}
    />
  );
}

/** The large sign at something he can use. */
export function Ring() {
  return (
    <span className={css.ring} {...signs("E")}>
      <span>E</span>
    </span>
  );
}

/** What he can do now, each with its key; a click does the same. */
export function Keys({
  list,
  onKey,
}: {
  list: [key: string, what: string, pad?: Pad][];
  onKey: (key: string) => void;
}) {
  return (
    <p className={css.keyrow}>
      {list.map(([key, what, pad]) => (
        <button
          key={key}
          type="button"
          tabIndex={-1}
          onClick={() => onKey(key.toLowerCase())}
        >
          <Key pad={pad}>{key}</Key>
          {what}
        </button>
      ))}
    </p>
  );
}

/** A place's stamp, in the colour of the text around it. */
export function Stamp({ id, className }: { id: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={`${css.stamp} ${className ?? ""}`}
      style={{ "--mark": `url(/garden/stamps/${id}.webp)` } as CSSProperties}
    />
  );
}

/** Out of a panel, back to the garden, or to where he is. */
export function Close({
  to = "garden",
  onClose,
}: {
  to?: string;
  onClose: () => void;
}) {
  return (
    <button type="button" className={css.close} onClick={onClose}>
      Back to the {to}
      <Key>Esc</Key>
    </button>
  );
}

/** His flight suits, as they are called; and none. */
export const SUITS: { name: FlightSuit | "off"; label: string }[] = [
  { name: "off", label: "Off" },
  { name: "oni", label: "Kuro-Oni" },
  { name: "knife", label: "Knife wings" },
  { name: "jet", label: "Jet" },
  { name: "halo", label: "Halo of blades" },
];

/** The big swords that go with them. */
export const SWORDS: { name: BigSword; label: string }[] = [
  { name: "sabre", label: "Long sabre" },
  { name: "frame", label: "Frame blade" },
  { name: "spine", label: "Spine blade" },
  { name: "cleaver", label: "Cleaver" },
];

/** One row to pick from, with its name in front. */
export function Pick<Name extends string>({
  title,
  from,
  now,
  onPick,
}: {
  title: string;
  from: { name: Name; label: string }[];
  now: Name;
  onPick: (name: Name) => void;
}) {
  const id = useId();
  return (
    <>
      <span id={id} className={css.pick}>
        {title}
      </span>
      <ul className={css.poses} aria-labelledby={id}>
        {from.map((p) => (
          <li key={p.name}>
            <button
              type="button"
              aria-pressed={now === p.name}
              onClick={() => onPick(p.name)}
            >
              {p.label}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
