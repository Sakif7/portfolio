"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { followNight, hasStage, NO_NIGHT, onStage } from "./cut";
import { PINNED } from "./cut-stage";
import { CutWindow } from "./cut-window";

const ALL_NIGHT = "none";

/**
 * The header's night copy, kept to the night on the page; and the header's
 * manners. Over a stage it simply stands there. Over the parts that scroll it
 * makes way going down and comes back going up, on a strip of the page's own
 * colour, so words never run through words.
 */
export function HeaderNight({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const header = box.current?.parentElement;
    const night = box.current?.firstElementChild as HTMLElement | null;
    if (!header || !night) return;
    const pinned = window.matchMedia(PINNED);
    let clip = "";
    const set = (next: string) => {
      if (next === clip) return;
      clip = next;
      night.style.clipPath = next;
    };
    // Without strokes the front is still a stage, while it's up.
    const staged = () =>
      hasStage() &&
      (pinned.matches || window.scrollY < window.innerHeight * 0.5);
    const unfollow = followNight((next) => {
      if (staged()) set(next);
    });

    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const down = y > last + 1;
      const up = y < last - 1;
      last = y;
      const flat =
        y > 8 &&
        (pinned.matches
          ? !onStage()
          : !staged() || y > window.innerHeight * 0.6);
      header.toggleAttribute("data-flat", flat);
      if (!flat) header.removeAttribute("data-away");
      else if (down) header.setAttribute("data-away", "");
      else if (up) header.removeAttribute("data-away");
      // Off the stages the side is whatever lies under the header.
      if (!staged()) {
        const under = document
          .elementFromPoint(window.innerWidth / 2, 28)
          ?.closest(".day, .night");
        if (under)
          set(under.classList.contains("night") ? ALL_NIGHT : NO_NIGHT);
      }
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      unfollow();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);
  return (
    <div ref={box} className="contents">
      <CutWindow hidden className="site-header-pane pointer-events-none">
        {children}
      </CutWindow>
    </div>
  );
}
