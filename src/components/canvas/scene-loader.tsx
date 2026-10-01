"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

import { useGame, type NoWorldReason } from "@/stores/game";
import { useScene } from "@/stores/scene";
import { useViewport, type QualityTier } from "@/stores/viewport";

import { preloadFirstScene } from "./assets";
import { forcedTier } from "./quality";

// three.js, R3F and postprocessing live in this chunk, never in the first paint.
const importScene = () => import("./scene").then((m) => m.Scene);
const Scene = dynamic(importScene, { ssr: false });

type DrawTier = Exclude<QualityTier, 0>;

// The progress bar's split: the 3D code and the first scene's files. The
// rest is the warm-up (physics, parsing, shaders), which completes the bar
// when the world reports ready.
const CODE_SHARE = 0.15;
const FILES_SHARE = 0.75;

/**
 * Starts the world once the page has loaded, behind the loader panel: checks
 * the GPU (a small chunk of its own), then downloads the 3D code and the first
 * scene's files side by side and reports their progress. A device that can't
 * run the world never downloads either; the panel offers the quick view.
 */
export function SceneLoader() {
  const [ceiling, setCeiling] = useState<DrawTier | null>(null);
  const setStatus = useScene((s) => s.setStatus);
  const setQuality = useViewport((s) => s.setQuality);

  useEffect(() => {
    let cancelled = false;
    const game = useGame.getState();
    const noWorld = (reason: NoWorldReason) => {
      setQuality(0);
      setStatus("posters");
      game.setNoWorld(reason);
    };

    const start = async () => {
      const { detectTier } = await import("./detect-tier");
      const tier = await detectTier();
      if (cancelled) return;
      if (tier === 0) return noWorld("gpu");
      setQuality(tier);

      let code = 0;
      let files = 0;
      const report = () =>
        game.setProgress(CODE_SHARE * code + FILES_SHARE * files);
      const scene = importScene().then(() => {
        code = 1;
        report();
      });
      const assets = preloadFirstScene((share) => {
        files = share;
        report();
      });
      setCeiling(tier);
      try {
        await Promise.all([scene, assets]);
      } catch {
        if (!cancelled) game.setPhase("failed");
      }
    };

    const reason = blockedReason();
    if (reason) {
      noWorld(reason);
      return;
    }
    if (document.readyState === "complete") void start();
    else window.addEventListener("load", start, { once: true });

    return () => {
      cancelled = true;
      window.removeEventListener("load", start);
    };
  }, [setQuality, setStatus]);

  return ceiling === null ? null : <Scene ceiling={ceiling} />;
}

/** Reasons known before any download: forced off, data saver, no WebGL 2. */
function blockedReason(): NoWorldReason | null {
  if (forcedTier() === 0) return "gpu";
  const connection = (
    navigator as Navigator & { connection?: { saveData?: boolean } }
  ).connection;
  if (connection?.saveData) return "save-data";
  try {
    if (document.createElement("canvas").getContext("webgl2") === null) {
      return "webgl";
    }
  } catch {
    return "webgl";
  }
  return null;
}
