"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

import type { ImageAsset } from "@/lib/content";
import { cn } from "@/lib/utils";
import { useScene } from "@/stores/scene";

import { registerAnchor } from "./anchors";

interface SceneAnchorProps {
  /** Matches the `anchor` of a SceneView inside the canvas. */
  id: string;
  className?: string;
  /** Shown instead of the 3D when WebGL is unavailable. */
  poster?: ImageAsset;
  posterSizes?: string;
}

/**
 * A region of the page the persistent canvas draws a 3D view into. It holds
 * no three.js code, so pages that use it keep three.js out of their bundle.
 */
export function SceneAnchor({
  id,
  className,
  poster,
  posterSizes = "50vw",
}: SceneAnchorProps) {
  const ref = useRef<HTMLDivElement>(null);
  const status = useScene((s) => s.status);
  const setAnchorVisible = useScene((s) => s.setAnchorVisible);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const unregister = registerAnchor(id, element);
    // Start drawing a little before the anchor scrolls into view.
    const observer = new IntersectionObserver(
      ([entry]) => setAnchorVisible(id, entry.isIntersecting),
      { rootMargin: "25% 0px" },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      setAnchorVisible(id, false);
      unregister();
    };
  }, [id, setAnchorVisible]);

  return (
    <div ref={ref} className={cn("relative", className)}>
      {status === "posters" && poster ? (
        <Image
          src={poster.src}
          alt={poster.alt}
          fill
          sizes={posterSizes}
          className="object-contain"
        />
      ) : null}
    </div>
  );
}
