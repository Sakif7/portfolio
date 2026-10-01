"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import {
  BackSide,
  CanvasTexture,
  Color,
  ShaderMaterial,
  SphereGeometry,
  type Mesh,
  type MeshBasicMaterial,
} from "three";

import { skyFragment, skyVertex } from "@/shaders/sky";

import { rig } from "./rig";

// Dusk, in the interface's colour family so panels sit in the world.
export const FOG = "#4a3560";
const SKY = {
  zenith: "#15172e",
  middle: "#3a2c62",
  horizon: "#c27a6c",
  below: FOG,
};

/** Sky, fog, light and ground: a stand-in for the gate until it's built. */
export function Environment() {
  return (
    <>
      <fog attach="fog" args={[FOG, 14, 58]} />
      <hemisphereLight args={["#8a8cd6", "#2b2030", 1.1]} />
      {/* Lantern-warm key from the front left, a cool dusk rim behind. */}
      <directionalLight position={[-3, 5, 4]} intensity={2.2} color="#ffc08a" />
      <directionalLight
        position={[3.5, 3, -4]}
        intensity={2.4}
        color="#9aa4ff"
      />
      <Sky />
      <mesh rotation-x={-Math.PI / 2}>
        <circleGeometry args={[60, 48]} />
        <meshStandardMaterial color="#2a2738" roughness={1} flatShading />
      </mesh>
      <BlobShadow />
    </>
  );
}

function Sky() {
  const [geometry] = useState(() => new SphereGeometry(80, 32, 16));
  const [material] = useState(
    () =>
      new ShaderMaterial({
        vertexShader: skyVertex,
        fragmentShader: skyFragment,
        side: BackSide,
        depthWrite: false,
        uniforms: {
          uZenith: { value: new Color(SKY.zenith) },
          uMiddle: { value: new Color(SKY.middle) },
          uHorizon: { value: new Color(SKY.horizon) },
          uBelow: { value: new Color(SKY.below) },
        },
      }),
  );

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  return <mesh geometry={geometry} material={material} renderOrder={-1} />;
}

/**
 * A soft dark disc under the player, until the world has real shadows. It
 * stays on the ground through a jump, smaller and fainter with height.
 */
function BlobShadow() {
  const blob = useRef<Mesh>(null);
  const [texture] = useState(() => {
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d");
    if (context) {
      const gradient = context.createRadialGradient(
        size / 2,
        size / 2,
        0,
        size / 2,
        size / 2,
        size / 2,
      );
      gradient.addColorStop(0, "rgba(10, 8, 24, 0.55)");
      gradient.addColorStop(1, "rgba(10, 8, 24, 0)");
      context.fillStyle = gradient;
      context.fillRect(0, 0, size, size);
    }
    return new CanvasTexture(canvas);
  });

  useEffect(() => () => texture.dispose(), [texture]);

  useFrame(() => {
    const mesh = blob.current;
    if (!mesh) return;
    const lift = Math.max(0, rig.player.y);
    mesh.position.set(rig.player.x, 0.01, rig.player.z);
    mesh.scale.setScalar(1 / (1 + lift * 0.8));
    (mesh.material as MeshBasicMaterial).opacity = 1 / (1 + lift * 1.5);
  });

  return (
    <mesh ref={blob} rotation-x={-Math.PI / 2} position-y={0.01}>
      <planeGeometry args={[1.7, 1.7]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} />
    </mesh>
  );
}
