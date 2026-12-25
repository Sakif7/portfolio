import type { CSSProperties, ReactNode } from "react";

import css from "../garden.module.css";

/** A key on the keyboard, as the garden draws it. */
export function Key({ children }: { children: ReactNode }) {
  return <kbd className={css.key}>{children}</kbd>;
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

/** Out of a panel, back to the garden. */
export function Close({ onClose }: { onClose: () => void }) {
  return (
    <button type="button" className={css.close} onClick={onClose}>
      Back to the garden
      <Key>Esc</Key>
    </button>
  );
}
