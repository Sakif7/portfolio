"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import {
  BackSide,
  CanvasTexture,
  Color,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type DirectionalLight,
  type Mesh,
  type MeshBasicMaterial,
} from "three";

import { skyFragment, skyVertex } from "@/shaders/sky";
import { useViewport } from "@/stores/viewport";

import { TIERS } from "../quality";
import { rig } from "./rig";

// Golden hour: a warm, light haze far off, as distance turns pale in clear
// evening air (not a dark fog, which made the world gloomy).
export const FOG = "#d8bfc4";
/** Where the haze starts and where it's whole, in metres from the camera. */
export const FOG_RANGE = [34, 120] as const;
export const SKY = {
  zenith: "#4d72c6",
  middle: "#a19ad6",
  horizon: "#ffc49a",
  below: FOG,
};

/**
 * Golden hour: a strong, warm sun low in the west-south-west, a bright fill
 * from the blue sky so shadows stay coloured and light, a soft second fill
 * from the north-east, and a pale warm haze in the distance. On tiers with
 * shadow maps the sun's shadows follow the player; tier 1 gets a blob.
 */
export function Environment() {
  const shadowSize = useViewport((s) =>
    s.quality === 0 ? 0 : TIERS[s.quality].shadowMapSize,
  );

  return (
    <>
      <fog attach="fog" args={[FOG, ...FOG_RANGE]} />
      <hemisphereLight args={["#c2d3ff", "#86704e", 1.75]} />
      <Sun shadowSize={shadowSize} />
      <directionalLight
        position={[8, 6, -10]}
        intensity={0.55}
        color="#b6c8ff"
      />
      <Sky />
      {shadowSize === 0 ? <BlobShadow /> : null}
    </>
  );
}

// From the player toward the sun: west-southwest, about 25 degrees up.
export const SUN_OFFSET = new Vector3(-14, 8, 6);
/**
 * Where the sun is drawn: the light's bearing, but setting, 4 degrees up.
 * The light stays higher, or the ground would go dark and the shadows run
 * for ever; the water's glints follow the disc, so they lay a path under it.
 */
export const SUN_DISC = new Vector3(SUN_OFFSET.x, 0, SUN_OFFSET.z)
  .normalize()
  .multiplyScalar(Math.cos((4 * Math.PI) / 180))
  .setY(Math.sin((4 * Math.PI) / 180));

/** The sun, kept over the player so a small shadow map stays sharp. */
function Sun({ shadowSize }: { shadowSize: number }) {
  const light = useRef<DirectionalLight>(null);

  useFrame(() => {
    const sun = light.current;
    if (!sun) return;
    sun.position.copy(rig.player).add(SUN_OFFSET);
    sun.target.position.copy(rig.player);
    sun.target.updateMatrixWorld();
  });

  return (
    <directionalLight
      ref={light}
      intensity={3.0}
      color="#ffcd94"
      castShadow={shadowSize > 0}
      shadow-mapSize={[shadowSize || 512, shadowSize || 512]}
      shadow-camera-left={-16}
      shadow-camera-right={16}
      shadow-camera-top={16}
      shadow-camera-bottom={-16}
      shadow-camera-near={1}
      shadow-camera-far={45}
      shadow-bias={-0.0005}
      shadow-normalBias={0.03}
    />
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
          uSunDir: { value: SUN_DISC },
          uSunCore: { value: new Color("#fff0c8") },
          uSunRim: { value: new Color("#ffa060") },
          // Radians: about twice the real sun, as painted suns are.
          uSunSize: { value: 0.022 },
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
 * A soft dark disc under the player, where there are no shadow maps (tier
 * 1). It lies on the ground he last stood on, the plaza's stones as much as
 * the grass, and stays there through a jump, smaller and fainter with height.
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
    const lift = Math.max(0, rig.player.y - rig.groundY);
    // A little above where he stands: on the road's steps he walks a slope
    // through the middle of the treads, which stand up to 7.5 cm above it.
    mesh.position.set(rig.player.x, rig.groundY + 0.08, rig.player.z);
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
