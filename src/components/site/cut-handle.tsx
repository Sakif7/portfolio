"use client";

import type { KeyboardEvent, PointerEvent, RefObject } from "react";

import { gsap } from "@/lib/gsap";

import { GRIP_DOWN, measure, toX } from "./cut";

export interface Pull {
  /** Where the visitor has pulled the cut to, in px from its rest. */
  x: number;
  /** How far it leans after the pointer, and where that is heading. */
  lean: number;
  leanTo: number;
  held: boolean;
}

/** To one side: how far a hand can take the grip, and how far the cut goes. */
interface Way {
  hand: number;
  cut: number;
}

const NOWHERE: Way = { hand: 1, cut: 0 };
const EDGE = 24; // px from the edge of the screen, where the grip has arrived

/** Where the cut is when the grip has been pulled `hand` px. */
function cutOf(hand: number, way: Way): number {
  const t = Math.min(1, hand / way.hand);
  return way.hand * t + (way.cut - way.hand) * t * t;
}

/** The other way round: where the grip has to be for the cut to be there. */
function handOf(cut: number, way: Way): number {
  const ahead = way.cut - way.hand;
  if (Math.abs(ahead) < 1) return cut;
  const root = Math.sqrt(way.hand * way.hand + 4 * ahead * cut);
  return (way.hand * (root - way.hand)) / (2 * ahead);
}

/**
 * The grip on the front's cut: pull it to either side and see all of the
 * other one. A slider for the keyboard too: the arrows move the cut, Home
 * and End take it all the way, Escape puts it back.
 */
export function CutHandle({
  view,
  pull,
  onChange,
}: {
  view: RefObject<HTMLDivElement | null>;
  /** Where the cut has been pulled to; read and changed as it's dragged. */
  pull: () => Pull;
  onChange: () => void;
}) {
  // How far the grip can go to either side of its rest, and how far the cut
  // has to go until that side is all open. At first the cut goes with the
  // grip; then it runs ahead, so that it's off the screen when the grip has
  // come to the edge.
  const reach = () => {
    const root = view.current;
    if (!root) return { left: NOWHERE, right: NOWHERE };
    // The front on its own; pinned, the scenes have no box and the view is it.
    const front = root.querySelector(".cut-scene-front");
    const screen = measure(front?.clientHeight ? front : root);
    const rest = toX("front", screen);
    const grip = rest - screen.slant * GRIP_DOWN * screen.height;
    return {
      left: { hand: Math.max(1, grip - EDGE), cut: rest - toX("left", screen) },
      right: {
        hand: Math.max(1, screen.width - EDGE - grip),
        cut: toX("right", screen) - rest,
      },
    };
  };

  const grab = (event: PointerEvent<HTMLButtonElement>) => {
    if (!view.current || event.button !== 0) return;
    const button = event.currentTarget;
    const p = pull();
    const { left, right } = reach();
    const start =
      event.clientX - (p.x < 0 ? -handOf(-p.x, left) : handOf(p.x, right));
    gsap.killTweensOf(p);
    p.held = true;
    p.leanTo = 0;
    button.setPointerCapture(event.pointerId);
    button.dataset.held = "";
    const move = (e: globalThis.PointerEvent) => {
      const hand = e.clientX - start;
      const to = hand < 0 ? -cutOf(-hand, left) : cutOf(hand, right);
      gsap.to(p, {
        x: to,
        duration: 0.22,
        ease: "power3.out",
        overwrite: true,
        onUpdate: onChange,
      });
    };
    const drop = () => {
      p.held = false;
      delete button.dataset.held;
      button.removeEventListener("pointermove", move);
      button.removeEventListener("pointerup", drop);
      button.removeEventListener("pointercancel", drop);
    };
    button.addEventListener("pointermove", move);
    button.addEventListener("pointerup", drop);
    button.addEventListener("pointercancel", drop);
  };

  const step = (event: KeyboardEvent<HTMLButtonElement>) => {
    const { left, right } = reach();
    const p = pull();
    const by = (left.cut + right.cut) * 0.04;
    const to = {
      ArrowLeft: p.x - by,
      ArrowRight: p.x + by,
      Home: -left.cut,
      End: right.cut,
      Escape: 0,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    gsap.to(p, {
      x: Math.min(right.cut, Math.max(-left.cut, to)),
      duration: 0.5,
      ease: "out-expo",
      overwrite: true,
      onUpdate: onChange,
    });
  };

  return (
    <div data-cut="handle-rail" className="cut-handle-rail">
      <button
        type="button"
        role="slider"
        data-cut="handle"
        aria-label="Move the cut between Saadman and Sakif"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={58}
        onPointerDown={grab}
        onKeyDown={step}
        onDoubleClick={() => {
          gsap.to(pull(), {
            x: 0,
            duration: 0.7,
            ease: "out-expo",
            overwrite: true,
            onUpdate: onChange,
          });
        }}
        className="cut-handle"
      >
        <svg
          viewBox="0 0 30 14"
          aria-hidden
          fill="none"
          stroke="#fff"
          strokeWidth="2"
          className="h-3.5 w-7.5"
        >
          <path d="M8 1 2 7l6 6M22 1l6 6-6 6" />
        </svg>
      </button>
    </div>
  );
}
