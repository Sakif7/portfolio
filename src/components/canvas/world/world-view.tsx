"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { Component, Suspense, useEffect, useRef, type ReactNode } from "react";
import type { Mesh } from "three";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { isWorldOpen, useGame, type SpawnPoint } from "@/stores/game";
import { useScene } from "@/stores/scene";

import { exposeWorld } from "../debug";
import { SceneView } from "../scene-view";
import { Atmosphere } from "./atmosphere";
import { CutBits } from "./cut-bits";
import { Cuttables } from "./cuttables";
import { Environment } from "./environment";
import { FollowCamera } from "./follow-camera";
import { GatePlaza } from "./gate-plaza";
import { Grass } from "./grass";
import { HouseFades } from "./house-fade";
import { Koi } from "./koi";
import { Landmarks } from "./landmarks";
import { Player } from "./player";
import { Terrain } from "./terrain";
import { setPlace, type Place } from "./places";
import { MAX_FRAME, rig, setShot, setWalkAreas, type Shot } from "./rig";
import { Water } from "./water";
import { advanceWind } from "./wind";

/** The world, drawn full screen into the "world" anchor behind the page. */
export function WorldView() {
  const open = useGame((s) => isWorldOpen(s.phase));
  // A case study over the world pauses it where it stands.
  const overlay = useGame((s) => s.overlay);

  return (
    <SceneView anchor="world" fov={35}>
      <FollowCamera />
      <Environment />
      <Wind />
      <MoveMarker />
      <DebugHandles />
      <WorldBoundary>
        <Suspense fallback={null}>
          <Physics paused={!open || overlay}>
            <GatePlaza />
            <Cuttables />
            <Player />
          </Physics>
          <Terrain />
          <Grass />
          <Water />
          <HouseFades />
          <Koi />
          <Atmosphere />
          <Landmarks />
          <CutBits />
          <ReadySignal />
        </Suspense>
      </WorldBoundary>
    </SceneView>
  );
}

/** In development, the world's live state on window.__world. */
function DebugHandles() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const advance = useThree((s) => s.advance);
  useEffect(
    () =>
      exposeWorld({
        gl,
        scene,
        camera,
        rig,
        game: useGame,
        stats: useScene,
        // Draws a frame now and returns it as a PNG data URL, transparent
        // where nothing was drawn (for reference renders and posters).
        capture: () => {
          advance(performance.now());
          return gl.domElement.toDataURL("image/png");
        },
        shot: (shot: Shot | null) => setShot(shot),
        // Lets the player go anywhere until the page reloads.
        unbound: () => setWalkAreas([]),
        // Puts the player at a place, as a link into the world does.
        teleport: (place: Place) => {
          setPlace("debug", place);
          useGame.getState().setSpawnAt("debug" as SpawnPoint);
        },
      }),
    [gl, scene, camera, advance],
  );
  return null;
}

/** Moves on the wind that everything swaying shares. */
function Wind() {
  const reducedMotion = useReducedMotion();
  useFrame((_, delta) =>
    advanceWind(Math.min(delta, MAX_FRAME), reducedMotion),
  );
  return null;
}

/** A ring where a click or tap sent the player, until they reach it. */
function MoveMarker() {
  const ring = useRef<Mesh>(null);

  useFrame(() => {
    const mesh = ring.current;
    if (!mesh) return;
    mesh.visible = rig.moveTarget !== null;
    if (rig.moveTarget)
      mesh.position.set(rig.moveTarget.x, 0.02, rig.moveTarget.z);
  });

  return (
    <mesh ref={ring} rotation-x={-Math.PI / 2} visible={false}>
      <ringGeometry args={[0.18, 0.26, 32]} />
      <meshBasicMaterial
        color="#efeae0"
        transparent
        opacity={0.8}
        depthWrite={false}
      />
    </mesh>
  );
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
    // On the next task: in development, Strict Mode runs the world's effects
    // twice, and the first run's cleanups dispose materials whose programs
    // this would already be compiling.
    const start = setTimeout(() => {
      void gl.compileAsync(scene, camera).then(() => {
        if (cancelled) return;
        compiled.current = true;
        invalidate();
      });
    });
    return () => {
      cancelled = true;
      clearTimeout(start);
    };
  }, [gl, scene, camera, invalidate]);

  // Priority 2 runs after the ViewRenderer (1) has drawn the frame.
  useFrame(() => {
    if (!compiled.current) return;
    const game = useGame.getState();
    if (game.phase === "loading") {
      game.setProgress(1);
      game.setPhase("ready");
    }
  }, 2);

  return null;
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
