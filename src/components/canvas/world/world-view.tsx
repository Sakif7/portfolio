"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { Component, Suspense, useEffect, useRef, type ReactNode } from "react";

import { useGame } from "@/stores/game";

import { SceneView } from "../scene-view";
import { CameraRig } from "./camera-rig";
import { Character } from "./character";
import { Environment } from "./environment";

/** The world, drawn full screen into the "world" anchor behind the page. */
export function WorldView() {
  return (
    <SceneView anchor="world" fov={35}>
      <CameraRig />
      <Environment />
      <WorldBoundary>
        <Suspense fallback={null}>
          <Character />
          <ReadySignal />
        </Suspense>
      </WorldBoundary>
    </SceneView>
  );
}

/**
 * A model that fails to download or parse leaves the rest of the canvas
 * running and tells the loader panel, which offers a reload.
 */
class WorldBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    useGame.getState().setPhase("failed");
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * Compiles the world's shaders and draws one frame behind the panel, so the
 * cut reveals it without a hitch, then tells the loader it can offer to draw.
 */
function ReadySignal() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const compiled = useRef(false);

  useEffect(() => {
    let cancelled = false;
    void gl.compileAsync(scene, camera).then(() => {
      if (cancelled) return;
      compiled.current = true;
      invalidate();
    });
    return () => {
      cancelled = true;
    };
  }, [gl, scene, camera, invalidate]);

  // Priority 2 runs after the ViewRenderer (1) has drawn the frame.
  useFrame(() => {
    if (!compiled.current) return;
    const game = useGame.getState();
    if (game.phase === "loading") game.setPhase("ready");
  }, 2);

  return null;
}
