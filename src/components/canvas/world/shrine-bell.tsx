"use client";

import { useFrame } from "@react-three/fiber";
import { use, useLayoutEffect, useRef } from "react";
import type { Object3D } from "three";

import { useReducedMotion } from "@/hooks/use-reduced-motion";

import { loadGLTF } from "../gltf";
import { GATE_URL } from "./gate-plaza";

/** When the bell was last rung (performance.now()). */
let rungAt = -Infinity;

/** Rings the shrine's bell: it swings on its cord and settles. */
export function swingBell() {
  rungAt = performance.now();
}

/** Radians out, swings a second, and seconds to die to about a third. */
const SWING = { angle: 0.32, hz: 0.9, decay: 1.6 };
/** Long enough for any swing to have died away. */
const SETTLED = 9;

/**
 * The shrine's bell swinging on its cord when rung, the rope with it, and
 * dying away. It hangs from an empty in the world file (bell) at the top of
 * its cord. With reduced motion it only rings.
 */
export function ShrineBell() {
  const gltf = use(loadGLTF(GATE_URL));
  const bell = useRef<Object3D | null>(null);
  const reducedMotion = useReducedMotion();

  useLayoutEffect(() => {
    bell.current = gltf.scene.getObjectByName("bell") ?? null;
    return () => {
      bell.current = null;
    };
  }, [gltf]);

  useFrame(() => {
    const hanging = bell.current;
    if (!hanging) return;
    const t = (performance.now() - rungAt) / 1000;
    // Side to side across the shrine's front, as a rope swings it.
    hanging.rotation.z =
      reducedMotion || t > SETTLED
        ? 0
        : SWING.angle *
          Math.exp(-t / SWING.decay) *
          Math.sin(2 * Math.PI * SWING.hz * t);
  });

  return null;
}
