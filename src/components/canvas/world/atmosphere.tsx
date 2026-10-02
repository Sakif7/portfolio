"use client";

import { useFrame } from "@react-three/fiber";
import { use, useEffect, useState } from "react";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshStandardMaterial,
  Points,
  ShaderMaterial,
  Vector3,
  type Object3D,
  type PerspectiveCamera,
} from "three";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import {
  glowFragment,
  glowVertex,
  leafBegin,
  leafFragmentHead,
  leafNormal,
  leafNormalFragment,
  leafVertexHead,
  streakFragment,
  streakVertex,
} from "@/shaders/atmosphere";

import { loadGLTF } from "../gltf";
import { DISSOLVE_MARK, dissolveMarks } from "../ink-effect";
import { GATE_URL } from "./gate-plaza";
import { groundMapOf, heightAt, loadGroundMap } from "./ground-map";
import { rig } from "./rig";
import { windUniforms } from "./wind";

/** Streaks of wind in the air at once, and the segments along each. */
const STREAKS = 8;
const SEGMENTS = 24;
/** Maple leaves on the wind round the player, in a box this big (metres). */
const LEAVES = 44;
const LEAF_BOX = new Vector3(24, 6, 24);
// Lighter than the trees' maples: small and turning, they'd vanish in the dusk.
const LEAF_TINTS = ["#d2452a", "#e05a2c", "#e8782f", "#c93a24", "#eba13a"];
/** How much of its own colour a leaf keeps in shadow. */
const LEAF_GLOW = 0.25;
/** Glow colours, past the bloom threshold where bloom runs. */
const FIREFLY = new Color("#ffd27a").multiplyScalar(2.2);
const EMBER = new Color("#ff4a24").multiplyScalar(2.6);

// What every system follows: the player, and how big a metre is on screen
// (pixels per metre at a metre away, for the glows' point sizes).
const air = {
  uCentre: { value: new Vector3() },
  uScale: { value: 1 },
};
// The leaves' box sits a little above the player: they fall past his head.
const leafCentre = { value: new Vector3() };

function followView(
  player: Vector3,
  camera: PerspectiveCamera,
  pixels: number,
) {
  air.uCentre.value.copy(player);
  leafCentre.value.copy(player).setY(player.y + 2.5);
  air.uScale.value =
    pixels / ((2 * Math.tan((camera.fov * Math.PI) / 360)) / camera.zoom);
}

/**
 * The air at dusk: streaks of wind and maple leaves drifting past, fireflies
 * blinking over the water and the woods' edges, embers rising off the
 * torii's energy veins. Reduced motion keeps the fireflies, still, and
 * nothing else.
 */
export function Atmosphere() {
  const reducedMotion = useReducedMotion();

  useFrame((state) => {
    followView(
      rig.player,
      state.camera as PerspectiveCamera,
      state.size.height * state.gl.getPixelRatio(),
    );
  });

  return (
    <>
      <Fireflies />
      {reducedMotion ? null : (
        <>
          <WindStreaks />
          <Leaves />
          <Embers />
        </>
      )}
    </>
  );
}

function WindStreaks() {
  const [mesh] = useState(() => {
    const positions: number[] = [];
    const index: number[] = [];
    for (let k = 0; k <= SEGMENTS; k++) {
      positions.push(k / SEGMENTS, -1, 0, k / SEGMENTS, 1, 0);
      if (k < SEGMENTS) {
        const a = k * 2;
        index.push(a, a + 1, a + 3, a, a + 3, a + 2);
      }
    }
    const geometry = new InstancedBufferGeometry();
    geometry.setIndex(index);
    geometry.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(positions), 3),
    );
    geometry.setAttribute(
      "aSeed",
      new InstancedBufferAttribute(seeds(STREAKS, 3), 4),
    );
    geometry.instanceCount = STREAKS;
    const material = new ShaderMaterial({
      vertexShader: streakVertex,
      fragmentShader: streakFragment,
      uniforms: {
        uWindTime: windUniforms.uWindTime,
        uWindDir: windUniforms.uWindDir,
        uCentre: air.uCentre,
        uLife: { value: 3.2 },
        uReach: { value: 12 },
        uColor: { value: new Color("#fff1dc") },
        uOpacity: { value: 0.13 },
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      // A ribbon turns to face the camera either way round.
      side: DoubleSide,
    });
    const streaks = new Mesh(geometry, material);
    streaks.frustumCulled = false;
    return streaks;
  });
  useEffect(() => () => dispose(mesh), [mesh]);
  return <primitive object={mesh} />;
}

function Leaves() {
  const [mesh] = useState(() => {
    const geometry = new InstancedBufferGeometry();
    const leaf = leafShape();
    geometry.setIndex(leaf.index);
    geometry.setAttribute("position", leaf.position);
    geometry.setAttribute("normal", leaf.normal);
    geometry.setAttribute(
      "aLeaf",
      new InstancedBufferAttribute(seeds(LEAVES, 5), 4),
    );
    const random = seeded(11);
    const tints = new Float32Array(LEAVES * 3);
    const tint = new Color();
    for (let k = 0; k < LEAVES; k++) {
      tint.set(LEAF_TINTS[Math.floor(random() * LEAF_TINTS.length)]);
      tints.set([tint.r, tint.g, tint.b], k * 3);
    }
    geometry.setAttribute("aTint", new InstancedBufferAttribute(tints, 3));
    geometry.instanceCount = LEAVES;
    const material = new MeshStandardMaterial({
      roughness: 0.85,
      side: DoubleSide,
    });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        uWindTime: windUniforms.uWindTime,
        uWindDir: windUniforms.uWindDir,
        uCentre: leafCentre,
        uBox: { value: LEAF_BOX },
        uLeafSize: { value: 0.17 },
        uDissolveMarks: dissolveMarks,
      });
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\n${leafVertexHead}`)
        .replace("#include <beginnormal_vertex>", leafNormal)
        .replace("#include <begin_vertex>", leafBegin);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\n${leafFragmentHead}`)
        .replace(
          "#include <color_fragment>",
          "#include <color_fragment>\ndiffuseColor.rgb *= vTint;",
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>\ntotalEmissiveRadiance += vTint * ${LEAF_GLOW.toFixed(2)};`,
        )
        .replace("#include <normal_fragment_begin>", leafNormalFragment)
        .replace(
          "#include <dithering_fragment>",
          `#include <dithering_fragment>\ngl_FragColor.a = mix(gl_FragColor.a, ${DISSOLVE_MARK.toFixed(2)}, uDissolveMarks);`,
        );
    };
    material.customProgramCacheKey = () => "leaf";
    const leaves = new Mesh(geometry, material);
    leaves.frustumCulled = false;
    leaves.receiveShadow = true;
    return leaves;
  });
  useEffect(() => () => dispose(mesh), [mesh]);
  return <primitive object={mesh} />;
}

function Fireflies() {
  const gltf = use(loadGLTF(GATE_URL));
  const pixels = use(loadGroundMap());
  const [points] = useState(() => {
    const map = groundMapOf(gltf.scene, pixels);
    const random = seeded(23);
    const positions: number[] = [];
    for (const swarm of markers(gltf.scene, "fireflies_")) {
      const { radius = 3, count = 6 } = swarm.data;
      for (let k = 0; k < count; k++) {
        const angle = random() * Math.PI * 2;
        const reach = Math.sqrt(random()) * radius;
        const x = swarm.at.x + Math.cos(angle) * reach;
        const z = swarm.at.z + Math.sin(angle) * reach;
        positions.push(x, heightAt(map, x, z) + 0.4 + random() * 1.2, z);
      }
    }
    return glowPoints(positions, {
      size: 0.18,
      rise: 0,
      life: 1,
      color: FIREFLY,
    });
  });
  useEffect(() => () => dispose(points), [points]);
  return <primitive object={points} />;
}

function Embers() {
  const gltf = use(loadGLTF(GATE_URL));
  const [points] = useState(() => {
    const random = seeded(31);
    const positions: number[] = [];
    for (const vein of markers(gltf.scene, "embers_")) {
      const { height = 3 } = vein.data;
      for (let k = 0; k < 14; k++) {
        positions.push(
          vein.at.x + (random() - 0.5) * 0.5,
          vein.at.y + random() * height,
          vein.at.z + (random() - 0.5) * 0.3,
        );
      }
    }
    return glowPoints(positions, {
      size: 0.09,
      rise: 2.4,
      life: 2.6,
      color: EMBER,
    });
  });
  useEffect(() => () => dispose(points), [points]);
  return <primitive object={points} />;
}

/** Glowing points at the given places (fireflies, or embers if they rise). */
function glowPoints(
  positions: number[],
  {
    size,
    rise,
    life,
    color,
  }: { size: number; rise: number; life: number; color: Color },
) {
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(positions), 3),
  );
  const count = positions.length / 3;
  geometry.setAttribute(
    "aSeed",
    new BufferAttribute(seeds(count, rise > 0 ? 7 : 13), 4),
  );
  const material = new ShaderMaterial({
    vertexShader: glowVertex,
    fragmentShader: glowFragment,
    uniforms: {
      uWindTime: windUniforms.uWindTime,
      uWindDir: windUniforms.uWindDir,
      uScale: air.uScale,
      uSize: { value: size },
      uRise: { value: rise },
      uLife: { value: life },
      uColor: { value: color },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

/** The world file's markers whose names start with a prefix. */
function markers(scene: Object3D, prefix: string) {
  scene.updateMatrixWorld(true);
  const found: { at: Vector3; data: Record<string, number> }[] = [];
  scene.traverse((object) => {
    if (!object.name.startsWith(prefix)) return;
    found.push({
      at: object.getWorldPosition(new Vector3()),
      data: object.userData as Record<string, number>,
    });
  });
  return found;
}

/**
 * A maple leaf, flat and 1 m across: five lobes round a centre, the middle
 * one longest, and a stub of stem.
 */
function leafShape() {
  const positions = [0, 0, 0];
  const lobes = [0.5, 0.75, 1, 0.75, 0.5];
  for (let k = 0; k < 10; k++) {
    const angle = (k / 10) * Math.PI * 1.6 + Math.PI * 0.7;
    const reach = k % 2 === 0 ? lobes[k / 2] * 0.5 : 0.2;
    positions.push(Math.cos(angle) * reach, 0, Math.sin(angle) * reach);
  }
  positions.push(0.04, 0, -0.18, -0.04, 0, -0.18);
  const index: number[] = [];
  for (let k = 1; k < 10; k++) index.push(0, k, k + 1);
  index.push(0, 12, 11);
  const normals = new Float32Array(positions.length);
  for (let k = 1; k < normals.length; k += 3) normals[k] = 1;
  return {
    position: new BufferAttribute(new Float32Array(positions), 3),
    normal: new BufferAttribute(normals, 3),
    index: new BufferAttribute(new Uint16Array(index), 1),
  };
}

/** n random vec4 seeds in 0 to 1, from a fixed sequence. */
function seeds(n: number, seed: number) {
  const random = seeded(seed);
  return Float32Array.from({ length: n * 4 }, () => random());
}

function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dispose(object: Mesh | Points) {
  object.geometry.dispose();
  const material = object.material;
  if (Array.isArray(material)) material.forEach((m) => m.dispose());
  else material.dispose();
}
