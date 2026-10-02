"use client";

import { PerformanceMonitor } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { useEffect, useSyncExternalStore } from "react";
import { NeutralToneMapping, PCFShadowMap } from "three";

import { isWorldOpen, useGame } from "@/stores/game";
import { useScene } from "@/stores/scene";
import { useViewport, type QualityTier } from "@/stores/viewport";

import { TIERS } from "./quality";
import { ViewRenderer } from "./view-renderer";
import { WorldView } from "./world/world-view";

type DrawTier = Exclude<QualityTier, 0>;

/**
 * The persistent canvas: fixed behind the page, mounted once, never remounted.
 * `ceiling` is the detected tier the performance monitor can climb back to.
 */
export function Scene({ ceiling }: { ceiling: DrawTier }) {
  const quality = useViewport((s) => s.quality);
  const setQuality = useViewport((s) => s.setQuality);
  const setStatus = useScene((s) => s.setStatus);
  // The world sits behind the loader panel until it's cut open; until then it
  // draws only the frames it asks for. Views on pages animate when on screen.
  const worldOpen = useGame((s) => isWorldOpen(s.phase));
  // A case study covers the world; its last frame stays up, frozen, behind.
  const overlay = useGame((s) => s.overlay);
  const otherViewVisible = useScene((s) =>
    [...s.visible].some((id) => id !== "world"),
  );
  const pageVisible = useSyncExternalStore(
    subscribeVisibility,
    () => document.visibilityState === "visible",
    () => true,
  );

  useEffect(() => {
    setStatus("ready");
  }, [setStatus]);

  if (quality === 0) return null;
  const settings = TIERS[quality];
  const active = pageVisible && ((worldOpen && !overlay) || otherViewVisible);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
      <Canvas
        // Fixed at mount: the detected tier decides whether shadow maps exist.
        shadows={
          TIERS[ceiling].shadowMapSize > 0 ? { type: PCFShadowMap } : false
        }
        dpr={[1, settings.dpr]}
        frameloop={active ? "always" : "demand"}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
        }}
        onCreated={({ gl }) => {
          // Tier 1 has no composer, so the renderer tone maps (see view-renderer).
          gl.toneMapping = NeutralToneMapping;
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
        <WorldView />
      </Canvas>
    </div>
  );
}

function subscribeVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}
