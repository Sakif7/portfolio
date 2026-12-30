"use client";

import { useLenis } from "lenis/react";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { cn } from "@/lib/utils";

import { CutHandle, type Pull } from "./cut-handle";
import {
  FAREWELL,
  forgetNight,
  GARDEN,
  GRIP_DOWN,
  measure,
  momentAt,
  NO_NIGHT,
  nightOf,
  place,
  reportNight,
  restOf,
  slitOf,
  STILL,
  strokes,
  through,
  toX,
  type Key,
  type Screen,
} from "./cut";
import { CutWindow } from "./cut-window";

export interface Scene {
  id: string;
  /** What the scene is called, for the region it makes. */
  label: string;
  day: ReactNode;
  night: ReactNode;
  /** Without strokes the night comes first: the way to the garden does. */
  nightFirst?: boolean;
}

/** Room for two sides, and motion is welcome: the strokes run. */
export const PINNED =
  "(min-width: 64rem) and (min-height: 32rem) and (prefers-reduced-motion: no-preference)";

const PLAYS: Record<string, (scenes: number) => Key[]> = {
  front: strokes,
  garden: () => GARDEN,
  farewell: () => FAREWELL,
  still: () => STILL,
};

/**
 * One screen that stays while the scrolling drives a single red cut back and
 * forth over it. Every scene has two sides: day, his work, and night, what's
 * behind it. The cut sweeps left and the night side opens; it sweeps back
 * and the next scene's day is behind it. `play` says which strokes: the front
 * with his projects, the way into the garden, the farewell, or none (still).
 *
 * On a phone, or with reduced motion, nothing is pinned: the front keeps its
 * cut, and the scenes follow one after another, day then night (site.css,
 * under "The stage").
 */
export function CutStage({
  play,
  scenes,
}: {
  play: keyof typeof PLAYS;
  scenes: Scene[];
}) {
  const stage = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const keys = PLAYS[play](scenes.length);
  const length = keys[keys.length - 1].at;
  const front = play === "front";
  // Where a visitor has pulled the cut to on the front, over its rest place.
  const pull = useRef<Pull>({ x: 0, lean: 0, leanTo: 0, held: false });
  const refresh = useRef<() => void>(() => {});

  useGSAP(
    () => {
      const root = view.current;
      const outer = stage.current;
      if (!root || !outer) return;
      const parts = [...root.querySelectorAll<HTMLElement>("[data-scene]")].map(
        (scene) => {
          const find = (selector: string) => [
            ...scene.querySelectorAll<HTMLElement>(selector),
          ];
          return {
            day: find("[data-day]")[0],
            night: find("[data-night]")[0],
            windows: find("[data-cut=window]"),
            dayText: find("[data-day] [data-drift]"),
            nightText: find("[data-night] [data-drift]"),
            pictures: find("[data-picture]"),
            slit: find("[data-slit]")[0],
            slitRed: find("[data-slit-red]")[0],
          };
        },
      );
      const one = (selector: string) =>
        root.querySelector<HTMLElement>(selector);
      const line = one("[data-cut=line]");
      const lines = line ? [line] : [];
      const handle = one("[data-cut=handle]");
      const glow = one("[data-light=red]");
      const daylight = one("[data-light=day]");
      let pinned = false;
      // The screen the cut crosses: the one that stays, or without strokes
      // the front on its own.
      const look = () =>
        measure(
          pinned ? root : (root.querySelector(".cut-scene-front") ?? root),
        );
      let screen: Screen = look();
      let shown = { day: -1, night: -1 };
      let at = 0;

      /** Which scene is up on each side. */
      const show = (day: number, night: number) => {
        if (day === shown.day && night === shown.night) return;
        parts.forEach((part, i) => {
          part.day?.toggleAttribute("data-off", i !== day);
          part.night?.toggleAttribute("data-off", i !== night);
        });
        shown = { day, night };
      };

      /** What stands on a side comes in behind the cut, a little late. */
      const drift = (m: ReturnType<typeof momentAt>) => {
        const reach = screen.width * 0.05;
        const { nightText } = parts[m.night];
        const { dayText } = parts[m.day];
        const move = (elements: HTMLElement[], x: number, scale = "") => {
          for (const element of elements)
            element.style.transform = `translate3d(${x.toFixed(1)}px,0,0)${scale}`;
        };
        move(nightText, (1 - m.opened) * reach);
        move(dayText, -Math.max(0, (m.opened - m.rest) / (1 - m.rest)) * reach);
        // Both copies of a picture move as one, so the cut only colours it.
        for (const part of new Set([parts[m.night], parts[m.day]]))
          move(part.pictures, (0.5 - m.opened) * reach * 0.5, " scale(1.045)");
      };

      /** The front's own: the grip, and the light that falls on him. */
      const drawFront = (x: number, own: number) => {
        // The day side's light reaches him across the cut, and goes with it.
        const near = Math.min(1, Math.max(0, x / (screen.picture * 0.6)));
        if (daylight) daylight.style.opacity = (near * 0.85).toFixed(3);
        if (glow) glow.style.opacity = (1 - near * 0.3).toFixed(3);
        if (!handle) return;
        const down = GRIP_DOWN * screen.height;
        const inset = Math.min(
          screen.width - 44,
          Math.max(44, x - screen.slant * down),
        );
        handle.style.transform = `translate3d(${inset.toFixed(1)}px,0,0)`;
        handle.toggleAttribute("data-off", own < 0.75);
        handle.setAttribute(
          "aria-valuenow",
          String(Math.round(Math.min(1, Math.max(0, x / screen.width)) * 100)),
        );
      };

      const draw = () => {
        if (!pinned && !front) return;
        const m = momentAt(keys, pinned ? at : 0, screen);
        // On the front the cut can be pulled, and leans to the pointer. The
        // first stroke takes it on from wherever it was pulled to.
        const own =
          front && at < 1 ? Math.max(0, 1 - at / (keys[1].at + 0.3)) : 0;
        const { x: pulled, lean } = pull.current;
        const left = toX("left", screen);
        const kept =
          front && at < keys[2].at
            ? (m.x - left) / (toX("front", screen) - left)
            : 0;
        const free = m.x + pulled * kept + lean * own * own * (3 - 2 * own);
        const x = Math.min(toX("right", screen), Math.max(left, free));
        let night = nightOf(x, screen);
        if (pinned) {
          // A side that's all covered is taken away, so nothing of it can
          // glint along an edge.
          show(
            x <= left ? -1 : m.day,
            x >= toX("right", screen) ? -1 : m.night,
          );
          drift(m);
          const { slit, slitRed } = parts[m.night];
          if (slit) {
            const open = through(at, 0.1, 1.1);
            const { inside, around } = slitOf(open, screen);
            slit.style.clipPath = inside;
            slitRed.style.opacity = Math.max(0, 1 - open / 0.03).toFixed(3);
            // The garden is as light as the day, so the header turns with it.
            night = m.opened < 1 ? NO_NIGHT : around;
          }
        }
        place(x, screen, parts[pinned ? m.night : 0].windows, lines);
        if (front) drawFront(x, own);
        reportNight(outer, night);
      };
      refresh.current = draw;

      const mm = gsap.matchMedia();
      mm.add(PINNED, () => {
        pinned = true;
        shown = { day: -1, night: -1 };
        const trigger = ScrollTrigger.create({
          trigger: outer,
          start: "top top",
          end: "bottom bottom",
          onRefresh: (self) => {
            screen = look();
            at = self.progress * length;
            draw();
          },
          onUpdate: (self) => {
            at = self.progress * length;
            if (front && at > 0) settleOpening();
            draw();
          },
        });
        return () => {
          trigger.kill();
          pinned = false;
          screen = look();
          at = 0;
          forgetNight(outer);
          for (const part of parts) {
            part.day?.removeAttribute("data-off");
            part.night?.removeAttribute("data-off");
            for (const element of [
              ...part.dayText,
              ...part.nightText,
              ...part.pictures,
            ])
              element.style.transform = "";
            for (const element of part.windows) element.style.clipPath = "";
            if (part.slit) part.slit.style.clipPath = "";
            if (part.slitRed) part.slitRed.style.opacity = "";
          }
          draw();
        };
      });

      const resize = new ResizeObserver(() => {
        screen = look();
        draw();
      });
      resize.observe(root);

      // The front's cut leans after the pointer.
      const lean = (event: PointerEvent) => {
        if (event.pointerType !== "mouse" || reducedMotion) return;
        pull.current.leanTo = pull.current.held
          ? 0
          : (event.clientX / screen.width - 0.5) * 30;
      };
      const tick = () => {
        const p = pull.current;
        const step = (p.leanTo - p.lean) * 0.08;
        if (Math.abs(step) < 0.01) return;
        p.lean += step;
        draw();
      };
      if (front) {
        root.addEventListener("pointermove", lean);
        gsap.ticker.add(tick);
      }

      return () => {
        mm.revert();
        resize.disconnect();
        root.removeEventListener("pointermove", lean);
        gsap.ticker.remove(tick);
        forgetNight(outer);
      };
    },
    { scope: stage, dependencies: [reducedMotion, scenes.length] },
  );

  const lenis = useLenis();
  useSceneLinks(stage, keys, scenes);

  // A link inside a scene that isn't up: when the keyboard reaches it, its
  // scene comes up.
  const bring = (index: number) => {
    const element = stage.current;
    if (!element || !window.matchMedia(PINNED).matches) return;
    const scene = element.querySelectorAll("[data-scene]")[index];
    const hidden = scene?.querySelector(":focus")?.closest("[data-off]");
    if (!hidden) return;
    const to =
      element.offsetTop +
      (restOf(keys, index) + (hidden.hasAttribute("data-night") ? 1.1 : 0)) *
        window.innerHeight;
    if (lenis) lenis.scrollTo(to, { immediate: true, force: true });
    else window.scrollTo(0, to);
  };

  return (
    <div
      ref={stage}
      className="cut-stage"
      style={{ "--length": length } as CSSProperties}
    >
      <div ref={view} className="cut-stage-view">
        {scenes.map((scene, i) => {
          const first = front && i === 0;
          const off = i === 0 ? undefined : "";
          const day = (
            <div
              key="day"
              data-day
              data-off={off}
              className="cut-scene-day day"
            >
              {scene.day}
            </div>
          );
          const night = (
            <div
              key="night"
              data-night
              data-off={off}
              className="cut-scene-night"
            >
              <CutWindow>{scene.night}</CutWindow>
            </div>
          );
          return (
            <section
              key={scene.id}
              id={scene.id}
              aria-label={scene.label}
              data-scene={i}
              onFocus={() => bring(i)}
              className={cn("cut-scene", first && "cut-scene-front")}
            >
              {/* The header's "Work" lands on the first project. */}
              {front && i === 1 ? <span id="work" /> : null}
              {scene.nightFirst ? [night, day] : [day, night]}
              {i === 0 ? (
                <div data-cut="line" aria-hidden className="cut-line" />
              ) : null}
              {first ? (
                <CutHandle
                  view={view}
                  pull={() => pull.current}
                  onChange={() => {
                    settleOpening();
                    refresh.current();
                  }}
                />
              ) : null}
            </section>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Links to a scene ("#zenhcare", "#work"). While the stage is pinned its
 * scenes all lie in one place, so the browser can't find them by scrolling:
 * this takes them to where the strokes have them.
 */
function useSceneLinks(
  stage: React.RefObject<HTMLDivElement | null>,
  keys: Key[],
  scenes: Scene[],
) {
  const lenis = useLenis();
  const landed = useRef(false);
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const find = (hash: string) => {
      const id = hash.slice(1);
      if (!id || !window.matchMedia(PINNED).matches) return -1;
      return id === "work" && scenes.length > 1
        ? 1
        : scenes.findIndex((scene) => scene.id === id);
    };
    const go = (index: number, immediate: boolean) => {
      const to = element.offsetTop + restOf(keys, index) * window.innerHeight;
      if (lenis) lenis.scrollTo(to, { immediate, duration: 1.8, force: true });
      else window.scrollTo({ top: to });
    };
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      const link = (event.target as Element).closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement) || link.target) return;
      if (link.pathname !== window.location.pathname) return;
      const index = find(link.hash);
      if (index < 0) return;
      event.preventDefault();
      window.history.pushState(null, "", link.hash);
      go(index, false);
    };
    // Ahead of the router's own click handling, which would look for the
    // element and find the wrong place.
    document.addEventListener("click", onClick, true);
    if (!landed.current) {
      landed.current = true;
      const index = find(window.location.hash);
      if (index >= 0) go(index, true);
    }
    return () => document.removeEventListener("click", onClick, true);
  }, [stage, keys, scenes, lenis]);
}

/** Ends the opening stroke early, when a visitor doesn't wait for it. */
function settleOpening() {
  document.querySelector("[data-opening]")?.removeAttribute("data-opening");
}
