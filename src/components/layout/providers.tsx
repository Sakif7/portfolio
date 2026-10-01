"use client";

import { ReactLenis, useLenis, type LenisRef } from "lenis/react";
import { MotionConfig } from "motion/react";
import { useRef, type ReactNode } from "react";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";

export function Providers({ children }: { children: ReactNode }) {
  const reducedMotion = useReducedMotion();
  const lenisRef = useRef<LenisRef>(null);

  // One clock: GSAP's ticker drives Lenis, so smooth scroll and every
  // ScrollTrigger animation update in the same frame.
  useGSAP(() => {
    const update = (time: number) => lenisRef.current?.lenis?.raf(time * 1000);
    gsap.ticker.add(update);
    gsap.ticker.lagSmoothing(0);
    return () => gsap.ticker.remove(update);
  });

  return (
    <ReactLenis
      root
      ref={lenisRef}
      // Native scrolling on touch, and no smoothing at all for reduced motion.
      // In-page links glide there, or jump with reduced motion.
      options={{
        autoRaf: false,
        smoothWheel: !reducedMotion,
        syncTouch: false,
        anchors: !reducedMotion,
      }}
    >
      <ScrollTriggerSync />
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </ReactLenis>
  );
}

function ScrollTriggerSync() {
  useLenis(ScrollTrigger.update);
  return null;
}
