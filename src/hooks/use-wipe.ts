import type { RefObject } from "react";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { gsap, useGSAP } from "@/lib/gsap";

/**
 * A panel shows up to its own diagonal, from the top-left corner; at 100% the
 * cut line has passed the far corner. The loader opens along the same
 * diagonal, so every panel opens the way the site does. Put this on the
 * panel's style.
 */
export const WIPE_CLIP =
  "polygon(0 0, calc(var(--wipe, 100%) * 2) 0, 0 calc(var(--wipe, 100%) * 2))";

/**
 * Wipes a panel in when it mounts (320 ms, out-expo) and returns a function
 * that wipes it out (200 ms) before calling back. Reduced motion skips both.
 */
export function useWipe(panel: RefObject<HTMLElement | null>) {
  const reducedMotion = useReducedMotion();
  const { contextSafe } = useGSAP(
    () => {
      if (reducedMotion) return;
      gsap.fromTo(
        panel.current,
        { "--wipe": "0%" },
        { "--wipe": "100%", duration: 0.32, ease: "out-expo" },
      );
    },
    { scope: panel },
  );
  return contextSafe((done: () => void) => {
    if (reducedMotion) {
      done();
      return;
    }
    gsap.to(panel.current, {
      "--wipe": "0%",
      duration: 0.2,
      ease: "in-out-quart",
      onComplete: done,
    });
  });
}
