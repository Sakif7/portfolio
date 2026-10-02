"use client";

import Image from "next/image";
import { useEffect, useEffectEvent, useState } from "react";
import { createPortal } from "react-dom";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import type { Dialogue } from "@/lib/content";
import * as sfx from "@/lib/sfx";
import { useGame } from "@/stores/game";

/** Characters a second: quick enough to keep up with, slow enough to read. */
const SPEED = 45;
const MODIFIERS = new Set(["Shift", "Control", "Alt", "Meta"]);

/**
 * A sign or Sakif speaking, a page at a time, typed out at reading speed.
 * Any key, click or tap shows the rest of the page at once, then moves on;
 * after the last page it closes. Screen readers hear each page whole, from
 * the HUD's live region (`announcer`). With reduced motion pages appear
 * whole.
 */
export function DialogueBox({
  dialogue,
  touch,
  announcer,
}: {
  dialogue: Dialogue;
  touch: boolean;
  announcer: HTMLElement | null;
}) {
  const reducedMotion = useReducedMotion();
  const [page, setPage] = useState(0);
  const [typed, setTyped] = useState(0);
  const [whole, setWhole] = useState(false);
  const text = dialogue.pages[page] ?? "";
  const shown = reducedMotion || whole ? text.length : typed;
  const finished = shown >= text.length;

  useEffect(() => {
    if (reducedMotion || whole) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const count = Math.floor(((now - start) / 1000) * SPEED);
      setTyped(Math.min(text.length, count));
      if (count < text.length) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [text, reducedMotion, whole]);

  const advance = () => {
    if (!finished) {
      setWhole(true);
      return;
    }
    sfx.uiTick();
    if (page + 1 < dialogue.pages.length) {
      setPage(page + 1);
      setTyped(0);
      setWhole(false);
    } else {
      useGame.getState().endDialogue();
    }
  };

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.repeat || MODIFIERS.has(event.key)) return;
    // Space and Enter would also press whatever button has focus.
    event.preventDefault();
    advance();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  return (
    <>
      {/* Anywhere on screen moves the dialogue on, not the player. */}
      <div aria-hidden className="fixed inset-0 z-50" onPointerDown={advance} />
      <div className="fixed inset-x-page bottom-[max(1.5rem,env(safe-area-inset-bottom))] z-50 mx-auto max-w-[44rem]">
        <div
          onPointerDown={advance}
          className="cut-corner flex gap-4 p-5 [--cut-fill:var(--color-dusk)] [--cut:12px] md:gap-5 md:p-6"
        >
          {dialogue.portrait ? (
            <Image
              src="/images/portrait-sakif.webp"
              alt=""
              width={160}
              height={160}
              className="size-14 shrink-0 border border-edge bg-deep md:size-20"
            />
          ) : null}
          <div className="grid min-w-0 flex-1 gap-2">
            <p className="font-display font-bold font-stretch-110%">
              {dialogue.speaker}
            </p>
            {/* The untyped rest holds its space, so lines don't reflow. */}
            <p aria-hidden>
              {text.slice(0, shown)}
              <span className="invisible">{text.slice(shown)}</span>
            </p>
            <p
              className={
                finished
                  ? "justify-self-end text-meta text-muted"
                  : "invisible justify-self-end text-meta"
              }
            >
              {touch ? "Tap to continue" : "Any key to continue"}
            </p>
          </div>
        </div>
      </div>
      {announcer
        ? createPortal(`${dialogue.speaker}: ${text}`, announcer)
        : null}
    </>
  );
}
