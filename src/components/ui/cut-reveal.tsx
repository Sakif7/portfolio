"use client";

import { useRef, type ReactNode } from "react";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { WIPE_CLIP } from "@/hooks/use-wipe";
import { gsap, useGSAP } from "@/lib/gsap";
import { cn } from "@/lib/utils";

/**
 * Shows its content along the cut's diagonal the first time it scrolls into
 * view (900 ms, out-expo), the way the site opens; never again after that.
 * Until the script runs, and with reduced motion, it's simply there.
 */
export function CutReveal({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  useGSAP(
    () => {
      if (reducedMotion) return;
      gsap.fromTo(
        box.current,
        { "--wipe": "0%" },
        {
          "--wipe": "100%",
          duration: 0.9,
          ease: "out-expo",
          scrollTrigger: { trigger: box.current, start: "top 85%", once: true },
        },
      );
    },
    { scope: box, dependencies: [reducedMotion] },
  );

  return (
    <div ref={box} style={{ clipPath: WIPE_CLIP }} className={cn(className)}>
      {children}
    </div>
  );
}
