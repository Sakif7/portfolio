"use client";

import { ReactLenis, useLenis, type LenisRef } from "lenis/react";
import { MotionConfig } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/gsap";
import { useViewport } from "@/stores/viewport";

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
      options={{
        autoRaf: false,
        smoothWheel: !reducedMotion,
        syncTouch: false,
      }}
    >
      <ScrollTriggerSync />
      <ShadingAttribute />
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </ReactLenis>
  );
}

function ScrollTriggerSync() {
  useLenis(ScrollTrigger.update);
  return null;
}

/** Mirrors the shading mode onto <html data-shading> for CSS. */
function ShadingAttribute() {
  const shading = useViewport((s) => s.shading);
  useEffect(() => {
    document.documentElement.dataset.shading = shading;
  }, [shading]);
  return null;
}
