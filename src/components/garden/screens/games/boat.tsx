import { type FormEvent, useEffect, useRef, useState } from "react";

import type { BoatState } from "../../engine/game.mjs";
import css from "../../garden.module.css";
import { Key } from "../parts";

const NEAR: Record<string, string> = {
  jetty: "Step onto the jetty",
  islet: "Go ashore",
  lantern: "Light a paper lantern",
};

/** What the visitor writes on a paper lantern: every letter appears on it. */
function Words({
  room,
  onWrite,
  onBack,
}: {
  room: number;
  onWrite: (text: string, done: boolean) => void;
  onBack: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  useEffect(() => input.current?.focus(), []);
  const swim = (event: FormEvent) => {
    event.preventDefault();
    if (text.trim()) onWrite(text, true);
    else input.current?.focus();
  };
  return (
    <form className={css.words} onSubmit={swim}>
      <label>
        Write something on it
        <input
          ref={input}
          value={text}
          maxLength={room}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => {
            setText(event.target.value);
            onWrite(event.target.value, false);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") onBack();
          }}
        />
      </label>
      <p className={css.hints}>
        <button type="submit" data-off={text.trim() ? undefined : ""}>
          <Key>Enter</Key>
          let it swim
        </button>
      </p>
    </form>
  );
}

/** In the rowing boat, and on the islet. */
export function Boat({
  state,
  onSlots,
  onKey,
  onWrite,
}: {
  state: BoatState;
  onSlots: (element: HTMLElement | null) => void;
  onKey: (key: string) => void;
  onWrite: (text: string, done: boolean) => void;
}) {
  const slots = useRef<HTMLDivElement>(null);
  useEffect(() => {
    onSlots(slots.current);
    return () => onSlots(null);
  }, [onSlots]);

  const { phase, near = null, tried = [], room = 60 } = state;
  return (
    <div className={css.boat}>
      <div
        className={css.bars}
        data-on={phase === "set" || phase === "after" ? "" : undefined}
        aria-hidden
      />
      <div ref={slots} className={css.slots}>
        {phase === "row" && near ? (
          <button
            key={near}
            type="button"
            tabIndex={-1}
            className={css.near}
            onClick={() => onKey("use")}
          >
            <span className={css.ring}>E</span>
            {NEAR[near]}
          </button>
        ) : null}
      </div>
      {phase === "row" && !tried.includes("go") ? (
        <p className={`${css.lines} ${css.steer}`}>
          <span>
            {["W", "A", "S", "D"].map((k) => (
              <Key key={k}>{k}</Key>
            ))}
            row
          </span>
          <span>
            <Key>Shift</Key>
            faster
          </span>
        </p>
      ) : phase === "rest" ? (
        <p className={`${css.lines} ${css.steer} ${css.passing}`}>
          <span>
            <Key>E</Key>
            back into the boat
          </span>
        </p>
      ) : phase === "write" ? (
        <Words room={room} onWrite={onWrite} onBack={() => onKey("back")} />
      ) : null}
    </div>
  );
}
