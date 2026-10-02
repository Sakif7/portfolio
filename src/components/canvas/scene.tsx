"use client";

import { PerformanceMonitor } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { NeutralToneMapping, PCFShadowMap } from "three";

import { isWorldOpen, useGame } from "@/stores/game";
import { useScene } from "@/stores/scene";
import { useViewport, type QualityTier } from "@/stores/viewport";

import { forcedTier, TIERS } from "./quality";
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

  // The monitor's verdicts move the tier a step at a time, between tier 1
  // and the detected ceiling. drei counts every verdict toward its fallback,
  // even an incline at the ceiling, so a fast machine fell back to tier 1
  // after ten seconds; only real reversals count here. After two, the tier
  // settles on the lower of the two it swung between, and stays.
  const swings = useRef({ last: 0, reversals: 0, settled: false });
  const [pinned] = useState(() => forcedTier() !== null);
  const step = (direction: 1 | -1) => {
    const s = swings.current;
    if (pinned || s.settled || quality === 0) return;
    const next = Math.min(ceiling, Math.max(1, quality + direction));
    if (next === quality) return;
    if (s.last === -direction) s.reversals++;
    s.last = direction;
    if (s.reversals >= 2) s.settled = true;
    setQuality((s.settled ? Math.min(quality, next) : next) as DrawTier);
  };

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
          onDecline={() => step(-1)}
          onIncline={() => step(1)}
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
