"use client";

import { useFrame } from "@react-three/fiber";
import { use, useEffect, useMemo, useRef, useState } from "react";
import {
  DoubleSide,
  MeshBasicMaterial,
  RingGeometry,
  Vector3,
  type Mesh,
} from "three";

import { useReducedMotion } from "@/hooks/use-reduced-motion";

import { loadGLTF } from "../gltf";
import { GATE_URL } from "./gate-plaza";

/** When hands were last washed (performance.now()). */
let washedAt = -Infinity;

/** Ripples the fountain's basin, as the poured water lands. */
export function rippleBasin() {
  washedAt = performance.now();
}

/** Rings: when each starts after the pour (s), how long it spreads (s). */
const RINGS = [0.15, 0.55, 0.95];
const SPREAD = 1.3;

/**
 * Rings spreading across the fountain's water where a ladle's pour lands,
 * fading as they go (the world file's `basin` marker: the water's centre and
 * how far it reaches). With reduced motion, none.
 */
export function BasinRipple() {
  const gltf = use(loadGLTF(GATE_URL));
  const reducedMotion = useReducedMotion();
  const basin = useMemo(() => {
    const marker = gltf.scene.getObjectByName("basin");
    if (!marker) return null;
    gltf.scene.updateMatrixWorld(true);
    return {
      at: marker.getWorldPosition(new Vector3()),
      reach: Number(marker.userData.radius ?? 0.4),
    };
  }, [gltf]);
  const [geometry] = useState(() => new RingGeometry(0.88, 1, 24, 1));
  const [materials] = useState(() =>
    RINGS.map(
      () =>
        new MeshBasicMaterial({
          color: "#f3fbff",
          transparent: true,
          opacity: 0,
          depthWrite: false,
          side: DoubleSide,
        }),
    ),
  );
  const rings = useRef<(Mesh | null)[]>([]);

  useEffect(
    () => () => {
      geometry.dispose();
      for (const material of materials) material.dispose();
    },
    [geometry, materials],
  );

  useFrame(() => {
    const t = (performance.now() - washedAt) / 1000;
    RINGS.forEach((start, k) => {
      const ring = rings.current[k];
      if (!ring || !basin) return;
      const u = (t - start) / SPREAD;
      const on = !reducedMotion && u > 0 && u < 1;
      ring.visible = on;
      if (!on) return;
      const radius = basin.reach * (0.12 + 0.88 * u);
      ring.scale.set(radius, radius, radius);
      materials[k].opacity = 0.55 * (1 - u) * (1 - u);
    });
  });

  if (!basin) return null;
  return (
    <>
      {RINGS.map((_, k) => (
        <mesh
          key={k}
          ref={(mesh) => {
            rings.current[k] = mesh;
          }}
          geometry={geometry}
          material={materials[k]}
          position={[basin.at.x, basin.at.y + 0.004, basin.at.z]}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
          renderOrder={3}
        />
      ))}
    </>
  );
}
