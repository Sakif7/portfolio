"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import type { Mesh } from "three";

import { useReducedMotion } from "@/hooks/use-reduced-motion";

import { SceneView } from "../scene-view";

// Blender's default camera, converted from Blender's Z-up to three's Y-up.
const BLENDER_CAMERA: [number, number, number] = [7.3589, 4.9583, 6.9258];

/** Blender's default cube: the placeholder view until the hero model lands. */
export function DefaultCubeView({ anchor }: { anchor: string }) {
  return (
    <SceneView anchor={anchor} fov={28}>
      <DefaultCube />
    </SceneView>
  );
}

function DefaultCube() {
  const camera = useThree((s) => s.camera);
  const cube = useRef<Mesh>(null);
  const reducedMotion = useReducedMotion();

  useLayoutEffect(() => {
    camera.position.set(...BLENDER_CAMERA);
    camera.lookAt(0, 0, 0);
  }, [camera]);

  useFrame((_, delta) => {
    if (cube.current && !reducedMotion) cube.current.rotation.y += delta * 0.2;
  });

  return (
    <>
      <ambientLight intensity={0.6} />
      {/* Blender's default point light position as the key, plus a fill
          from the camera side so the third visible face isn't flat. */}
      <directionalLight position={[4.08, 5.9, -1.0]} intensity={2.4} />
      <directionalLight position={[-2, 1.5, 6]} intensity={0.9} />
      <mesh ref={cube}>
        <boxGeometry args={[2, 2, 2]} />
        <meshStandardMaterial color="#b9b4ac" roughness={0.55} />
      </mesh>
    </>
  );
}
