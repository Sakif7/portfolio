"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import {
  BufferGeometry,
  Color,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type InstancedMesh,
} from "three";

/**
 * What a cut shakes loose: leaves from a falling crown, chips of culm, wisps
 * of straw. One instanced mesh draws them all.
 */
export type BitKind = "leaf" | "chip" | "straw";

interface Look {
  color: string;
  /** Width and length, metres. */
  size: [number, number];
  gravity: number;
  /** Air drag per second; leaves float, chips don't. */
  drag: number;
  /** Sideways sway (m/s) as a leaf rocks down. */
  drift: number;
  life: [number, number];
  spin: number;
}

// Colours from the palette's texels: leaves, the cut culm's flesh, straw.
const LOOKS: Record<BitKind, Look> = {
  leaf: {
    color: "#4a8040",
    size: [0.07, 0.15],
    gravity: 2.4,
    drag: 1.8,
    drift: 0.5,
    life: [1.8, 2.6],
    spin: 5,
  },
  chip: {
    color: "#dfdfa7",
    size: [0.035, 0.05],
    gravity: 9.8,
    drag: 0.4,
    drift: 0,
    life: [0.7, 1.1],
    spin: 16,
  },
  straw: {
    color: "#bf9f60",
    size: [0.02, 0.12],
    gravity: 6,
    drag: 1,
    drift: 0.2,
    life: [1.1, 1.6],
    spin: 12,
  },
};

const POOL = 160;
const FADE = 0.4; // seconds of shrinking at the end

interface Bit {
  alive: boolean;
  kind: BitKind;
  position: Vector3;
  velocity: Vector3;
  turn: Quaternion;
  spin: Vector3;
  age: number;
  life: number;
  floor: number;
  sway: number;
  landed: boolean;
}

interface Burst {
  kind: BitKind;
  origin: Vector3;
  spread: number;
  push: Vector3;
  count: number;
  floor: number;
}

const pool: Bit[] = Array.from({ length: POOL }, () => ({
  alive: false,
  kind: "leaf",
  position: new Vector3(),
  velocity: new Vector3(),
  turn: new Quaternion(),
  spin: new Vector3(),
  age: 0,
  life: 1,
  floor: 0,
  sway: 0,
  landed: false,
}));
const bursts: Burst[] = [];
let cursor = 0;

/**
 * Throws `count` bits of a kind from around `origin` (within `spread`
 * metres) along `push`; they come to rest at `floor` (world y).
 */
export function scatterBits(
  kind: BitKind,
  origin: Vector3,
  spread: number,
  push: Vector3,
  count: number,
  floor: number,
) {
  bursts.push({
    kind,
    origin: origin.clone(),
    spread,
    push: push.clone(),
    count,
    floor,
  });
}

const HIDDEN = new Matrix4().makeScale(0, 0, 0);
const matrix = new Matrix4();
const scale = new Vector3();
const step = new Quaternion();
const axis = new Vector3();
const flat = new Euler();
const color = new Color();

/**
 * The bits' shape and material, made once and kept for the page's life like
 * the world (freed in a cleanup, Strict Mode's rehearsal unmount would free
 * them while the world's shaders compile).
 */
let parts: { geometry: BufferGeometry; material: MeshStandardMaterial } | null =
  null;

function makeParts() {
  if (parts) return parts;
  // A flat diamond, long along Y, to read as a leaf or a wisp.
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new Float32BufferAttribute(
      [0, 0.5, 0, -0.5, 0, 0, 0, -0.5, 0, 0, 0.5, 0, 0, -0.5, 0, 0.5, 0, 0],
      3,
    ),
  );
  geometry.computeVertexNormals();
  const material = new MeshStandardMaterial({
    side: DoubleSide,
    flatShading: true,
    roughness: 0.9,
  });
  parts = { geometry, material };
  return parts;
}

export function CutBits() {
  const mesh = useRef<InstancedMesh>(null);
  const { geometry, material } = makeParts();

  // Every slot starts hidden, with a colour, so the shader that reads
  // instance colours is the one compiled while the world loads.
  useEffect(() => {
    const m = mesh.current;
    if (!m) return;
    for (let i = 0; i < POOL; i++) {
      m.setMatrixAt(i, HIDDEN);
      m.setColorAt(i, color.set("#ffffff"));
      pool[i].alive = false;
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, []);

  useFrame((_, delta) => {
    const m = mesh.current;
    if (!m) return;
    const dt = Math.min(delta, 0.05);
    let recoloured = false;
    for (let burst = bursts.shift(); burst; burst = bursts.shift()) {
      for (let k = 0; k < burst.count; k++) {
        launch(burst, cursor);
        m.setColorAt(cursor, color.set(LOOKS[burst.kind].color));
        cursor = (cursor + 1) % POOL;
        recoloured = true;
      }
    }
    if (recoloured && m.instanceColor) m.instanceColor.needsUpdate = true;

    let moved = false;
    for (let i = 0; i < POOL; i++) {
      const bit = pool[i];
      if (!bit.alive) continue;
      moved = true;
      bit.age += dt;
      if (bit.age >= bit.life) {
        bit.alive = false;
        m.setMatrixAt(i, HIDDEN);
        continue;
      }
      const look = LOOKS[bit.kind];
      if (!bit.landed) {
        bit.velocity.y -= look.gravity * dt;
        bit.velocity.multiplyScalar(Math.exp(-look.drag * dt));
        bit.position.addScaledVector(bit.velocity, dt);
        // A leaf rocks from side to side on its way down.
        const rock = Math.sin(bit.age * 5 + bit.sway) * look.drift * dt;
        bit.position.x += rock * Math.cos(bit.sway);
        bit.position.z += rock * Math.sin(bit.sway);
        const rate = bit.spin.length();
        if (rate > 0) {
          step.setFromAxisAngle(axis.copy(bit.spin).normalize(), rate * dt);
          bit.turn.multiply(step);
        }
        if (bit.position.y <= bit.floor) {
          // Down: it lies flat where it fell.
          bit.landed = true;
          bit.position.y = bit.floor + 0.005;
          bit.turn.setFromEuler(flat.set(-Math.PI / 2, 0, bit.sway));
        }
      }
      const shrink = Math.min(1, (bit.life - bit.age) / FADE);
      scale.set(look.size[0], look.size[1], 1).multiplyScalar(shrink);
      m.setMatrixAt(i, matrix.compose(bit.position, bit.turn, scale));
    }
    if (moved) m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, material, POOL]}
      frustumCulled={false}
    />
  );
}

function launch(burst: Burst, slot: number) {
  const bit = pool[slot];
  const look = LOOKS[burst.kind];
  bit.alive = true;
  bit.kind = burst.kind;
  bit.age = 0;
  bit.life = look.life[0] + Math.random() * (look.life[1] - look.life[0]);
  bit.floor = burst.floor;
  bit.sway = Math.random() * Math.PI * 2;
  bit.landed = false;
  bit.position
    .set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
    .multiplyScalar(burst.spread * 2)
    .add(burst.origin);
  bit.velocity
    .set(Math.random() - 0.5, Math.random() * 0.6, Math.random() - 0.5)
    .multiplyScalar(1.2)
    .add(burst.push);
  bit.turn.random();
  bit.spin
    .set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
    .normalize()
    .multiplyScalar(look.spin * (0.5 + Math.random()));
}
