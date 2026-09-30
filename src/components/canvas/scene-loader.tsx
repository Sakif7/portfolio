"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

import { useScene } from "@/stores/scene";
import { useViewport, type QualityTier } from "@/stores/viewport";

import { forcedTier } from "./quality";

// three.js, R3F and postprocessing live in this chunk, never in the first paint.
const Scene = dynamic(() => import("./scene").then((m) => m.Scene), {
  ssr: false,
});

type DrawTier = Exclude<QualityTier, 0>;

/**
 * Mounts the persistent WebGL canvas once the page has loaded and gone idle,
 * so the 3D never competes with the first paint. The GPU is checked first;
 * when it gets posters, the 3D chunk is never downloaded.
 */
export function SceneLoader() {
  const [ceiling, setCeiling] = useState<DrawTier | null>(null);
  const setStatus = useScene((s) => s.setStatus);
  const setQuality = useViewport((s) => s.setQuality);

  useEffect(() => {
    let cancelled = false;
    const posters = () => {
      setQuality(0);
      setStatus("posters");
    };
    const start = async () => {
      const { detectTier } = await import("./detect-tier");
      const tier = await detectTier();
      if (cancelled) return;
      if (tier === 0) return posters();
      setQuality(tier);
      setCeiling(tier);
    };

    if (forcedTier() === 0 || !canRunWebGL()) {
      posters();
      return;
    }
    let cancelIdle = () => {};
    const whenIdle = () => {
      if ("requestIdleCallback" in window) {
        const id = window.requestIdleCallback(start, { timeout: 3000 });
        cancelIdle = () => window.cancelIdleCallback(id);
      } else {
        // Safari has no requestIdleCallback.
        const id = setTimeout(start, 200);
        cancelIdle = () => clearTimeout(id);
      }
    };
    if (document.readyState === "complete") whenIdle();
    else window.addEventListener("load", whenIdle, { once: true });

    return () => {
      cancelled = true;
      window.removeEventListener("load", whenIdle);
      cancelIdle();
    };
  }, [setQuality, setStatus]);

  return ceiling === null ? null : <Scene ceiling={ceiling} />;
}

function canRunWebGL() {
  const connection = (
    navigator as Navigator & { connection?: { saveData?: boolean } }
  ).connection;
  if (connection?.saveData) return false;
  try {
    return document.createElement("canvas").getContext("webgl2") !== null;
  } catch {
    return false;
  }
}
