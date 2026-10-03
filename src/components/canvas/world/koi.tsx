"use client";

import { useFrame } from "@react-three/fiber";
import { use, useLayoutEffect, useRef } from "react";
import { Vector3, type Object3D } from "three";

import { useReducedMotion } from "@/hooks/use-reduced-motion";

import { loadGLTF } from "../gltf";
import { GATE_URL } from "./gate-plaza";
import { MAX_FRAME } from "./rig";

/** Each koi's loop: its radius in metres, seconds a lap, which way round. */
const LOOPS = [
  { radius: 1.1, lap: 28, way: 1 },
  { radius: 0.8, lap: 21, way: -1 },
  { radius: 1.3, lap: 33, way: 1 },
  { radius: 0.9, lap: 25, way: -1 },
];
/** The tail's sway: radians either side, and how fast it beats. */
const SWAY = { angle: 0.14, hz: 0.9 };
/**
 * How far a koi sinks under the lily pads (metres): enough that its back
 * goes under the water, so it swims beneath the pads instead of through
 * them. It starts sinking when its head comes this close (metres) to a
 * pad's rim, and is down by the time it reaches it.
 */
const DIVE = { depth: 0.06, ahead: 0.15 };
/** Points along a koi from its origin (metres): the nose, middle, tail tip. */
const BODY = [0.2, 0, -0.25];

interface Fish {
  node: Object3D;
  x: number;
  y: number;
  z: number;
  phase: number;
}

/** A lily pad on the water: its centre and radius. */
interface Pad {
  x: number;
  z: number;
  radius: number;
}

/**
 * The pond's koi, each swimming slow loops round where the world file put
 * it (the empties koi_<n>, each holding a fish), swaying as it goes, diving
 * under the lily pads (the markers lily_pad_<cluster>_<n>) and rising again
 * in open water. With reduced motion they hold still where they start.
 */
export function Koi() {
  const gltf = use(loadGLTF(GATE_URL));
  const reducedMotion = useReducedMotion();
  const fish = useRef<Fish[]>([]);
  const pads = useRef<Pad[]>([]);
  const time = useRef(0);

  useLayoutEffect(() => {
    const found: (Fish & { index: number })[] = [];
    const lilies: Pad[] = [];
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((node) => {
      const koi = /^koi_(\d+)$/.exec(node.name);
      if (koi) {
        const index = Number(koi[1]);
        found.push({
          node,
          index,
          x: node.position.x,
          y: node.position.y,
          z: node.position.z,
          phase: index * 1.7,
        });
      } else if (/^lily_pad_\d+_\d+$/.test(node.name)) {
        const at = node.getWorldPosition(new Vector3());
        lilies.push({
          x: at.x,
          z: at.z,
          radius: Number(node.userData.radius ?? 1),
        });
      }
    });
    found.sort((a, b) => a.index - b.index);
    fish.current = found;
    pads.current = lilies;
    place(found, lilies, 0);
    return () => {
      // Back to the loops' centres, as the file has them.
      for (const one of found) one.node.position.set(one.x, one.y, one.z);
      fish.current = [];
      pads.current = [];
    };
  }, [gltf]);

  useFrame((_, delta) => {
    if (reducedMotion) return;
    time.current += Math.min(delta, MAX_FRAME);
    place(fish.current, pads.current, time.current);
  });

  return null;
}

/**
 * Puts each koi where its loop has it `time` seconds in, facing the way it
 * swims, and as deep as the lily pads above it say.
 */
function place(fish: Fish[], pads: Pad[], time: number) {
  fish.forEach((one, k) => {
    const loop = LOOPS[k % LOOPS.length];
    const angle = one.phase + (time / loop.lap) * Math.PI * 2 * loop.way;
    const x = one.x + Math.cos(angle) * loop.radius;
    const z = one.z + Math.sin(angle) * loop.radius;
    // The way round, turned into a heading: the fish's nose is its local +Z.
    const dx = -Math.sin(angle) * loop.way;
    const dz = Math.cos(angle) * loop.way;
    one.node.position.x = x;
    one.node.position.z = z;
    one.node.position.y = one.y - DIVE.depth * underPads(pads, x, z, dx, dz);
    // All three angles: a fish turned past 90° in the file loads as (π, y, π),
    // and setting y alone would leave it swimming mirrored.
    one.node.rotation.set(
      0,
      Math.atan2(dx, dz) +
        SWAY.angle * Math.sin(time * Math.PI * 2 * SWAY.hz + one.phase),
      0,
    );
  });
}

/**
 * 1 while any part of a koi (at x, z, heading along dx, dz) is under a lily
 * pad, easing to 0 as it clears their rims.
 */
function underPads(pads: Pad[], x: number, z: number, dx: number, dz: number) {
  let under = 0;
  for (const along of BODY) {
    const px = x + dx * along;
    const pz = z + dz * along;
    for (const pad of pads) {
      const edge = Math.hypot(px - pad.x, pz - pad.z) - pad.radius;
      const t = Math.min(1, Math.max(0, (DIVE.ahead - edge) / DIVE.ahead));
      under = Math.max(under, t * t * (3 - 2 * t));
    }
  }
  return under;
}
