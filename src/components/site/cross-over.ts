import { gsap } from "@/lib/gsap";

import { measure, place, toX } from "./cut";

/**
 * The stroke that leaves the 2D site: the cut comes in from the right and
 * the night closes over the page behind it. Then `done` moves on, with the
 * dark left standing for the next document to open from.
 */
export function crossOver(done: () => void) {
  const cover = document.createElement("div");
  cover.setAttribute("aria-hidden", "true");
  cover.className = "site cross-over";
  cover.innerHTML =
    '<div class="cut-window night"></div><div class="cut-line"></div>';
  document.body.append(cover);
  const window_ = cover.children[0] as HTMLElement;
  const line = cover.children[1] as HTMLElement;
  const screen = measure(cover);
  const at = { x: toX("right", screen) };
  const draw = () => place(at.x, screen, [window_], [line]);
  draw();
  gsap.to(at, {
    x: toX("left", screen),
    duration: 0.8,
    ease: "in-out-quart",
    onUpdate: draw,
    onComplete: done,
  });
  // Coming back with the browser's back button restores the page as it was
  // left: take the cover off it.
  const lift = (event: PageTransitionEvent) => {
    if (!event.persisted) return;
    cover.remove();
    window.removeEventListener("pageshow", lift);
  };
  window.addEventListener("pageshow", lift);
}
