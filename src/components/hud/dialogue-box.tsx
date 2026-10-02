"use client";

import Image from "next/image";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { InkStroke } from "@/components/ui/ink-stroke";
import { Keycap } from "@/components/ui/keycap";
import { SakuraMark } from "@/components/ui/sakura-mark";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { useWipe, WIPE_CLIP } from "@/hooks/use-wipe";
import type { Dialogue } from "@/lib/content";
import * as sfx from "@/lib/sfx";
import { useGame } from "@/stores/game";

/** Characters a second: quick enough to keep up with, slow enough to read. */
const SPEED = 45;
const MODIFIERS = new Set(["Shift", "Control", "Alt", "Meta"]);

/**
 * A sign or Sakif speaking, a page at a time, typed out at reading speed, on
 * a sheet of washi: the speaker's name on an ink stroke, his portrait beside
 * it when it's him. Any key, click or tap shows the rest of the page at
 * once, then moves on; after the last page it closes. Screen readers hear
 * each page whole, from the HUD's live region (`announcer`). With reduced
 * motion pages appear whole.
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
  const box = useRef<HTMLDivElement>(null);
  // Each speaker's box opens along the diagonal, as every panel does.
  useWipe(box);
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
      {/* Room at the top for the name plate, which stands above the sheet:
          the wipe clips to this box. */}
      <div
        ref={box}
        onPointerDown={advance}
        style={{ clipPath: WIPE_CLIP }}
        className="fixed inset-x-page bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-[54rem] items-end pt-6"
      >
        {dialogue.portrait ? (
          // A framed card of his own, standing a little taller than the
          // sheet, as a portrait in a visual novel does.
          <div className="washi relative z-10 -mr-3 hidden shrink-0 p-3 [--cut:0px] [--deckle:6px] sm:block">
            <Image
              src="/images/portrait-sakif.webp"
              alt=""
              width={320}
              height={320}
              className="size-32 border border-ink/70 md:size-40"
            />
          </div>
        ) : null}
        <div className="washi relative min-w-0 flex-1 px-6 pt-10 pb-5 md:px-10 md:pt-11">
          {/* The speaker's name on a stroke of ink across the sheet's top. */}
          {/* The stroke runs on past the name: its body is thick for the
              first half and its tail thins out, so the name sits on the
              body and the tail trails off across the sheet. */}
          <p className="absolute -top-5 left-3 isolate flex items-center gap-2.5 py-3 pr-3 pl-6 md:left-5">
            <InkStroke
              stroke="sweep"
              className="absolute inset-y-0 left-0 -z-10 w-[190%] text-ink"
            />
            <SakuraMark className="size-4 shrink-0" />
            <span className="font-display text-body font-semibold whitespace-nowrap text-washi">
              {dialogue.speaker}
            </span>
          </p>
          {/* The untyped rest holds its space, so lines don't reflow. */}
          <p aria-hidden className="max-w-[46ch] font-display text-lead">
            {text.slice(0, shown)}
            <span className="invisible">{text.slice(shown)}</span>
          </p>
          <p
            className={
              finished
                ? "mt-3 flex items-center justify-end gap-2.5 text-meta"
                : "invisible mt-3 flex items-center justify-end gap-2.5 text-meta"
            }
          >
            {touch ? (
              "Tap to continue"
            ) : (
              <>
                <span className="sr-only">Press any key to continue</span>
                <span aria-hidden className="contents">
                  <Keycap>E</Keycap>
                  Continue
                </span>
              </>
            )}
          </p>
        </div>
      </div>
      {announcer
        ? createPortal(`${dialogue.speaker}: ${text}`, announcer)
        : null}
    </>
  );
}
