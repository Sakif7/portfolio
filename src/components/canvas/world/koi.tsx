"use client";

import { useFrame } from "@react-three/fiber";
import { use, useLayoutEffect, useRef } from "react";
import type { Object3D } from "three";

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

interface Fish {
  node: Object3D;
  x: number;
  z: number;
  phase: number;
}

/**
 * The pond's koi, each swimming slow loops round where the world file put
 * it (the empties koi_<n>, each holding a fish), swaying as it goes. With
 * reduced motion they hold still where they start.
 */
export function Koi() {
  const gltf = use(loadGLTF(GATE_URL));
  const reducedMotion = useReducedMotion();
  const fish = useRef<Fish[]>([]);
  const time = useRef(0);

  useLayoutEffect(() => {
    const found: (Fish & { index: number })[] = [];
    gltf.scene.traverse((node) => {
      const match = /^koi_(\d+)$/.exec(node.name);
      if (!match) return;
      const index = Number(match[1]);
      found.push({
        node,
        index,
        x: node.position.x,
        z: node.position.z,
        phase: index * 1.7,
      });
    });
    found.sort((a, b) => a.index - b.index);
    fish.current = found;
    place(found, 0);
    return () => {
      // Back to the loops' centres, as the file has them.
      for (const one of found)
        one.node.position.set(one.x, one.node.position.y, one.z);
      fish.current = [];
    };
  }, [gltf]);

  useFrame((_, delta) => {
    if (reducedMotion) return;
    time.current += Math.min(delta, MAX_FRAME);
    place(fish.current, time.current);
  });

  return null;
}

/** Puts each koi where its loop has it `time` seconds in, facing the way it swims. */
function place(fish: Fish[], time: number) {
  fish.forEach((one, k) => {
    const loop = LOOPS[k % LOOPS.length];
    const angle = one.phase + (time / loop.lap) * Math.PI * 2 * loop.way;
    one.node.position.x = one.x + Math.cos(angle) * loop.radius;
    one.node.position.z = one.z + Math.sin(angle) * loop.radius;
    // The way round, turned into a heading: the fish's nose is its local +Z.
    const dx = -Math.sin(angle) * loop.way;
    const dz = Math.cos(angle) * loop.way;
    one.node.rotation.y =
      Math.atan2(dx, dz) +
      SWAY.angle * Math.sin(time * Math.PI * 2 * SWAY.hz + one.phase);
  });
}
