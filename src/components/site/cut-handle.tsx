"use client";

import type { KeyboardEvent, PointerEvent, RefObject } from "react";

import { gsap } from "@/lib/gsap";

import { measure } from "./cut";

export interface Pull {
  /** Where the visitor has pulled the cut to, in px from its rest. */
  x: number;
  /** How far it leans after the pointer, and where that is heading. */
  lean: number;
  leanTo: number;
  held: boolean;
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
  // How far it goes from its rest: by the picture's width, and to the right
  // on past the picture, to the end of a wider screen.
  const reach = () => {
    const root = view.current;
    if (!root) return { width: 0, right: 0 };
    const { width: screen, picture: width } = measure(root);
    return { width, right: width * 0.56 + screen - width };
  };

  const grab = (event: PointerEvent<HTMLButtonElement>) => {
    if (!view.current || event.button !== 0) return;
    const button = event.currentTarget;
    const p = pull();
    const { width, right } = reach();
    const start = event.clientX - p.x;
    gsap.killTweensOf(p);
    p.held = true;
    p.leanTo = 0;
    button.setPointerCapture(event.pointerId);
    button.dataset.held = "";
    const move = (e: globalThis.PointerEvent) => {
      const to = Math.min(right, Math.max(-width * 0.672, e.clientX - start));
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
    const { width, right } = reach();
    const p = pull();
    const to = {
      ArrowLeft: p.x - width * 0.05,
      ArrowRight: p.x + width * 0.05,
      Home: -width * 0.66,
      End: right,
      Escape: 0,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    gsap.to(p, {
      x: Math.min(right, Math.max(-width * 0.66, to)),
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
