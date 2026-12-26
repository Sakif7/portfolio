import type { CSSProperties, ReactNode } from "react";

import css from "../garden.module.css";

/** A key on the keyboard, as the garden draws it. */
export function Key({ children }: { children: ReactNode }) {
  return <kbd className={css.key}>{children}</kbd>;
}

/** What he can do now, each with its key; a click does the same. */
export function Keys({
  list,
  onKey,
}: {
  list: string[][];
  onKey: (key: string) => void;
}) {
  return (
    <p className={css.keyrow}>
      {list.map(([key, what]) => (
        <button
          key={key}
          type="button"
          tabIndex={-1}
          onClick={() => onKey(key.toLowerCase())}
        >
          <Key>{key}</Key>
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
