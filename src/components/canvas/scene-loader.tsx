"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

import { useScene } from "@/stores/scene";
import { useViewport } from "@/stores/viewport";

import { forcedTier } from "./quality";

// three.js, R3F and postprocessing live in this chunk, never in the first paint.
const Scene = dynamic(() => import("./scene").then((m) => m.Scene), {
  ssr: false,
});

/**
 * Mounts the persistent WebGL canvas once the page is idle, or switches every
 * scene anchor to its poster when WebGL can't or shouldn't run.
 */
export function SceneLoader() {
  const [load, setLoad] = useState(false);
  const setStatus = useScene((s) => s.setStatus);
  const setQuality = useViewport((s) => s.setQuality);

  useEffect(() => {
    const forced = forcedTier();
    if (forced === 0 || (forced === null && !canRunWebGL())) {
      setQuality(0);
      setStatus("posters");
      return;
    }
    const start = () => setLoad(true);
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(start, { timeout: 2000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(start, 200);
    return () => clearTimeout(timer);
  }, [setQuality, setStatus]);

  return load ? <Scene /> : null;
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
