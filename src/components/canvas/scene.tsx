"use client";

import { PerformanceMonitor } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { getGPUTier } from "detect-gpu";
import { useEffect, useState, useSyncExternalStore } from "react";
import { AgXToneMapping } from "three";

import { useScene } from "@/stores/scene";
import { useViewport, type QualityTier } from "@/stores/viewport";

import { forcedTier, TIERS } from "./quality";
import { ViewRenderer } from "./view-renderer";
import { DefaultCubeView } from "./views/default-cube-view";

type DrawTier = Exclude<QualityTier, 0>;

/** The persistent canvas: fixed behind the page, mounted once, never remounted. */
export function Scene() {
  const quality = useViewport((s) => s.quality);
  const setQuality = useViewport((s) => s.setQuality);
  const setStatus = useScene((s) => s.setStatus);
  const anyVisible = useScene((s) => s.visible.size > 0);
  const pageVisible = useSyncExternalStore(
    subscribeVisibility,
    () => document.visibilityState === "visible",
    () => true,
  );
  // The detected tier is the ceiling the performance monitor can climb back to.
  const [ceiling, setCeiling] = useState<DrawTier | null>(null);

  useEffect(() => {
    let cancelled = false;
    detectTier().then((tier) => {
      if (cancelled) return;
      setQuality(tier);
      if (tier === 0) {
        setStatus("posters");
        return;
      }
      setCeiling(tier);
      setStatus("ready");
    });
    return () => {
      cancelled = true;
    };
  }, [setQuality, setStatus]);

  if (ceiling === null || quality === 0) return null;
  const settings = TIERS[quality];
  const active = anyVisible && pageVisible;

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
      <Canvas
        dpr={[1, settings.dpr]}
        frameloop={active ? "always" : "demand"}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
        }}
        onCreated={({ gl }) => {
          gl.toneMapping = AgXToneMapping;
        }}
      >
        <PerformanceMonitor
          flipflops={3}
          onDecline={() => setQuality(Math.max(1, quality - 1) as DrawTier)}
          onIncline={() =>
            setQuality(Math.min(ceiling, quality + 1) as DrawTier)
          }
          onFallback={() => setQuality(1)}
        />
        <ViewRenderer settings={settings} active={active} />
        <DefaultCubeView anchor="hero" />
      </Canvas>
    </div>
  );
}

function subscribeVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

async function detectTier(): Promise<QualityTier> {
  const forced = forcedTier();
  if (forced !== null) return forced;
  try {
    // Benchmarks are copied into public/ on install, so no CDN request.
    const gpu = await getGPUTier({ benchmarksURL: "/gpu-benchmarks" });
    if (gpu.type === "WEBGL_UNSUPPORTED" || gpu.type === "BLOCKLISTED")
      return 0;
    return Math.max(1, gpu.tier) as QualityTier;
  } catch {
    return 1;
  }
}
