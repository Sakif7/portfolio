import { useEffect, useRef } from "react";

import css from "../garden.module.css";
import type { Ending } from "../types";
import { Key } from "./parts";

/**
 * The words over the film at the end: that the book is full, who he is, and
 * thanks. The last picture stays until the visitor decides.
 */
export function Film({
  step,
  ending,
  onSkip,
  onStay,
  onLeave,
}: {
  /** -1 before the first words, then 0, 1 and 2. */
  step: number;
  ending: Ending;
  onSkip: () => void;
  onStay: () => void;
  onLeave: () => void;
}) {
  const last = step === 2;
  const stay = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (last)
      stay.current?.focus({
        focusVisible: false,
        preventScroll: true,
      } as FocusOptions);
  }, [last]);
  return (
    <div className={css.film}>
      <span className={css.matte} aria-hidden />
      <span className={css.matte} aria-hidden />
      <div className={css.credits} role="status" key={step}>
        {step === 0 ? (
          <p className={css.first}>You found all seven.</p>
        ) : step === 1 ? (
          ending.lines.map((line) => (
            <p key={line} className={css.first}>
              {line}
            </p>
          ))
        ) : last ? (
          <>
            <p className={css.first}>
              Thank you for walking through my garden.
            </p>
            <p>{ending.availability}</p>
          </>
        ) : null}
      </div>
      {last ? (
        <ul className={css.ways}>
          <li>
            <button ref={stay} type="button" data-enter onClick={onStay}>
              <Key pad={["A", "\u2715"]}>Enter</Key>
              Stay a while
            </button>
          </li>
          <li>
            <a href={`mailto:${ending.email}`}>Write to me</a>
          </li>
          <li>
            <button type="button" onClick={onLeave}>
              Leave for the site
            </button>
          </li>
        </ul>
      ) : (
        <button type="button" className={css.skip} onClick={onSkip}>
          Skip
          <Key>Esc</Key>
        </button>
      )}
      {last ? (
        <p className={css.thanks}>
          Walking and running: recordings from mocap.cs.cmu.edu
        </p>
      ) : null}
    </div>
  );
}
