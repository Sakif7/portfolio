import type { GoldfishState } from "../../engine/game.mjs";
import css from "../../garden.module.css";
import { By, Key, Keys } from "../parts";

const PAPERS = 3;
const NAMES = ["red", "red and white", "black", "golden"];

/** A paper hoop, small: whole, or with a hole in it. */
function Hoop({ whole }: { whole: boolean }) {
  return (
    <svg viewBox="0 0 24 34" data-whole={whole ? "" : undefined} aria-hidden>
      <path data-stick d="M12 23v10" />
      <circle cx="12" cy="12" r="10" />
      {whole ? null : (
        <path data-hole d="M8 5l4 3 5-2-1 6 3 4-6 1-3 5-2-6-5-2 5-3z" />
      )}
    </svg>
  );
}

/** At the tub: how many papers are left, how many swim in the bowl. */
export function Goldfish({
  state,
  onKey,
}: {
  state: GoldfishState;
  onKey: (key: string) => void;
}) {
  const {
    phase,
    left = 0,
    count = 0,
    carries,
    torn,
    tried,
    kinds = [],
  } = state;
  if (phase === "done") {
    const list = NAMES.map((name, i) => [
      kinds.filter((k) => k === i).length,
      name,
    ]).filter(([n]) => n);
    return (
      <div className={`${css.score} ${css.aside}`} role="status">
        <span className={css.time}>
          {count === 0
            ? "None this time"
            : count === 1
              ? "One goldfish"
              : `${count} goldfish`}
        </span>
        {count ? (
          <>
            <span>{list.map(([n, name]) => `${n} ${name}`).join(", ")}</span>
            <span className={css.quietly}>
              They live in the pond at home from now on.
            </span>
          </>
        ) : (
          <span className={css.quietly}>
            Wait with the paper under water until one swims over it.
          </span>
        )}
        <Keys list={[["Enter", "once more"]]} onKey={onKey} />
      </div>
    );
  }
  return (
    <>
      <p
        className={css.papers}
        aria-label={`${left} papers left, ${count} goldfish in the bowl`}
      >
        {Array.from({ length: PAPERS }, (_, i) => (
          <Hoop key={i} whole={i < left} />
        ))}
        <span key={count}>{count}</span>
      </p>
      <div className={css.lines} role="status">
        {torn ? (
          <p key="torn">
            {left ? "It tore. The next one" : "It tore. That was the last one"}
          </p>
        ) : carries ? (
          <p key="carry">Quick, over the bowl</p>
        ) : !tried ? (
          <div key="how">
            <p className={css.first}>
              Hold <Key>Space</Key>
              <By keys=" or the mouse button" pad={null} />: the paper goes
              under water
            </p>
            <p>Keep it still, and let go when a fish is over it</p>
          </div>
        ) : null}
      </div>
    </>
  );
}
