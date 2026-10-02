"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";

import {
  addOrbit,
  addZoom,
  requestTap,
  setStick as moveStick,
} from "@/lib/game/input";

const STICK_RADIUS = 56; // px from the stick's centre to its edge
const TAP_SLOP = 8; // px a tap may drift
const TAP_TIME = 400; // ms a tap may last

const WORLD_ID = "world-surface";

/** Gives the keys back to the world, as a panel does when it closes. */
export function focusWorld() {
  document.getElementById(WORLD_ID)?.focus({ preventScroll: true });
}

type Role = "tap" | "orbit" | "stick";
interface Touch {
  role: Role;
  type: string;
  startX: number;
  startY: number;
  x: number;
  y: number;
  start: number;
}

/**
 * The game's surface over the canvas, which takes no pointer events itself.
 * Mouse: click the ground to walk there, drag with the right button to turn
 * the camera, scroll to zoom. Touch: drag on the left half to move with a
 * floating stick (to its edge to sprint), tap to walk there, drag on the
 * right half to turn the camera, pinch to zoom.
 */
export function InputLayer({ describedBy }: { describedBy: string }) {
  const layer = useRef<HTMLDivElement>(null);
  const touches = useRef(new Map<number, Touch>());
  const pinch = useRef<number | null>(null);
  const [stick, setStick] = useState<{
    x: number;
    y: number;
    dx: number;
    dy: number;
  } | null>(null);

  // Keys reach the game from here once the world opens.
  useEffect(() => {
    layer.current?.focus({ preventScroll: true });
  }, []);

  const releaseStick = () => {
    moveStick(0, 0, false);
    setStick(null);
  };

  const onDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    const isTouch = event.pointerType !== "mouse";
    let role: Role = "tap";
    if (!isTouch) {
      role = event.button === 0 ? "tap" : "orbit";
    } else if (
      touches.current.size === 0 &&
      event.clientX < window.innerWidth / 2
    ) {
      role = "stick";
      setStick({ x: event.clientX, y: event.clientY, dx: 0, dy: 0 });
    } else if (event.clientX >= window.innerWidth / 2) {
      role = "tap"; // becomes an orbit once it drags
    }
    touches.current.set(event.pointerId, {
      role,
      type: event.pointerType,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      start: event.timeStamp,
    });
    if (isTouch && touches.current.size === 2) pinch.current = spread();
  };

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const touch = touches.current.get(event.pointerId);
    if (!touch) return;
    const dx = event.clientX - touch.x;
    const dy = event.clientY - touch.y;
    touch.x = event.clientX;
    touch.y = event.clientY;

    if (touches.current.size === 2 && touch.type !== "mouse") {
      const now = spread();
      if (pinch.current !== null) addZoom(-(now - pinch.current) * 4);
      pinch.current = now;
      return;
    }
    if (touch.role === "stick") {
      let sx = (touch.x - touch.startX) / STICK_RADIUS;
      let sy = (touch.y - touch.startY) / STICK_RADIUS;
      const length = Math.hypot(sx, sy);
      if (length > 1) {
        sx /= length;
        sy /= length;
      }
      moveStick(sx, -sy, length >= 0.95);
      setStick({ x: touch.startX, y: touch.startY, dx: sx, dy: sy });
      return;
    }
    const drifted = Math.hypot(touch.x - touch.startX, touch.y - touch.startY);
    if (touch.role === "tap" && touch.type !== "mouse" && drifted > TAP_SLOP) {
      touch.role = "orbit";
    }
    if (touch.role === "orbit") addOrbit(dx, dy);
  };

  const onUp = (event: PointerEvent<HTMLDivElement>) => {
    const touch = touches.current.get(event.pointerId);
    touches.current.delete(event.pointerId);
    if (touches.current.size < 2) pinch.current = null;
    if (!touch) return;
    if (touch.role === "stick") return releaseStick();
    const drifted = Math.hypot(touch.x - touch.startX, touch.y - touch.startY);
    const quick = event.timeStamp - touch.start < TAP_TIME;
    if (touch.role === "tap" && drifted <= TAP_SLOP && quick) {
      requestTap(
        (event.clientX / window.innerWidth) * 2 - 1,
        -((event.clientY / window.innerHeight) * 2 - 1),
        touch.type === "mouse" ? "pointer" : "touch",
      );
    }
  };

  function spread() {
    const [a, b] = [...touches.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  return (
    <div
      ref={layer}
      id={WORLD_ID}
      role="application"
      aria-label="The world"
      aria-describedby={describedBy}
      tabIndex={-1}
      className="fixed inset-0 z-30 touch-none outline-none select-none"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onWheel={(event) => {
        // Lines (Firefox) and pages count as roughly 16 and 400 pixels.
        const scale =
          event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1;
        addZoom(event.deltaY * scale);
      }}
      onContextMenu={(event) => event.preventDefault()}
    >
      {stick ? (
        <div
          aria-hidden
          className="pointer-events-none absolute size-28 -translate-1/2 rounded-full border border-paper/40"
          style={{ left: stick.x, top: stick.y }}
        >
          {/* Positioned by transform alone: Tailwind's translate utilities
              set the separate `translate` property, which would stack. */}
          <div
            className="absolute top-1/2 left-1/2 size-12 rounded-full bg-paper/70"
            style={{
              transform: `translate(calc(-50% + ${stick.dx * STICK_RADIUS}px), calc(-50% + ${stick.dy * STICK_RADIUS}px))`,
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
