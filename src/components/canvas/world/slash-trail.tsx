"use client";

import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
} from "three";

const SAMPLES = 14;
/**
 * Curve points between two samples. At full speed the tip covers well over
 * a metre a frame, so the blade is swung between samples, not slid.
 */
const STEPS = 8;
/** How long a sample stays on screen, in seconds of swing time. */
const LIFE = 0.1;
const POINTS = (SAMPLES - 1) * STEPS + 1;

/**
 * Across the blade, guard (0) to tip (1): where each row of the ribbon sits
 * and how strongly it shows. Only the outer part of the blade draws, clear at
 * its inner edge and brightest along the tip's path, like a smear of light.
 */
const ROWS = [
  { at: 0.42, alpha: 0 },
  { at: 0.8, alpha: 0.22 },
  { at: 1, alpha: 0.9 },
];
// Warm white, a little over the bloom threshold where it's strongest.
const COLOR = [1.15, 1.05, 0.92];

/**
 * The blade's path over its last few frames. The swing writes samples (guard
 * and tip); the ribbon fades with age. Its clock is the swing's, so a
 * hit-stop holds it on screen with the pose.
 */
class Trail {
  base = Array.from({ length: SAMPLES }, () => new Vector3());
  tip = Array.from({ length: SAMPLES }, () => new Vector3());
  time = new Float32Array(SAMPLES);
  count = 0;
  clock = 0;

  push(base: Vector3, tip: Vector3) {
    if (this.count === SAMPLES) this.drop(1);
    this.base[this.count].copy(base);
    this.tip[this.count].copy(tip);
    this.time[this.count] = this.clock;
    this.count++;
  }

  advance(delta: number) {
    this.clock += delta;
    let expired = 0;
    while (expired < this.count && this.clock - this.time[expired] > LIFE) {
      expired++;
    }
    if (expired > 0) this.drop(expired);
  }

  /** Drops the oldest samples; the arrays are short, so shifting is cheap. */
  private drop(n: number) {
    for (let k = 0; k < n; k++) {
      this.base.push(this.base.shift()!);
      this.tip.push(this.tip.shift()!);
    }
    this.time.copyWithin(0, n);
    this.count -= n;
  }
}

/** The player's sword trail: one sword, so one trail. */
export const swordTrail = new Trail();

const base = new Vector3();
const tip = new Vector3();
const row = new Vector3();
const from = new Vector3();
const to = new Vector3();
const turn = new Quaternion();
const part = new Quaternion();
const IDENTITY = new Quaternion();

/**
 * The ribbon's buffers and material, made once and kept for the page's life
 * like the world itself. Freeing them in an effect's cleanup would also run
 * on Strict Mode's rehearsal unmount, while the world's shaders still compile.
 */
let ribbon: { geometry: BufferGeometry; material: MeshBasicMaterial } | null =
  null;

function makeRibbon() {
  if (ribbon) return ribbon;
  const g = new BufferGeometry();
  const vertices = POINTS * ROWS.length;
  g.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(vertices * 3), 3),
  );
  g.setAttribute(
    "color",
    new BufferAttribute(new Float32Array(vertices * 4), 4),
  );
  const index: number[] = [];
  const r = ROWS.length;
  for (let k = 0; k < POINTS - 1; k++) {
    for (let j = 0; j < r - 1; j++) {
      const a = k * r + j;
      const b = a + r;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  g.setIndex(index);
  g.setDrawRange(0, 0);
  const material = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    fog: false,
  });
  ribbon = { geometry: g, material };
  return ribbon;
}

export function SlashTrail() {
  const trail = swordTrail;
  const { geometry, material } = makeRibbon();

  useFrame(() => {
    const n = trail.count;
    if (n < 2) {
      geometry.setDrawRange(0, 0);
      return;
    }
    const position = geometry.getAttribute("position") as BufferAttribute;
    const color = geometry.getAttribute("color") as BufferAttribute;
    let point = 0;
    for (let i = 0; i < n - 1; i++) {
      const steps = i === n - 2 ? STEPS + 1 : STEPS;
      for (let s = 0; s < steps; s++) {
        const t = s / STEPS;
        swing(trail, i, n, t);
        const age =
          trail.clock -
          (trail.time[i] + (trail.time[i + 1] - trail.time[i]) * t);
        const fade = Math.max(0, 1 - age / LIFE) ** 2;
        ROWS.forEach(({ at, alpha }, j) => {
          row.lerpVectors(base, tip, at);
          const v = point * ROWS.length + j;
          position.setXYZ(v, row.x, row.y, row.z);
          color.setXYZW(v, COLOR[0], COLOR[1], COLOR[2], alpha * fade);
        });
        point++;
      }
    }
    position.needsUpdate = true;
    color.needsUpdate = true;
    geometry.setDrawRange(0, (point - 1) * (ROWS.length - 1) * 6);
  });

  return (
    <mesh
      geometry={geometry}
      material={material}
      frustumCulled={false}
      renderOrder={10}
    />
  );
}

/**
 * The blade between samples i and i + 1: the guard follows a curve through
 * the samples, and the blade turns about it from one direction to the next,
 * so the tip sweeps an arc as a swung sword does. Writes base and tip.
 */
function swing(trail: Trail, i: number, n: number, t: number) {
  catmullRom(trail.base, i, n, t, base);
  from.subVectors(trail.tip[i], trail.base[i]);
  to.subVectors(trail.tip[i + 1], trail.base[i + 1]);
  const length = from.length() + (to.length() - from.length()) * t;
  turn.setFromUnitVectors(from.normalize(), to.normalize());
  part.slerpQuaternions(IDENTITY, turn, t);
  tip.copy(from).applyQuaternion(part).multiplyScalar(length).add(base);
}

/** A point on the uniform Catmull-Rom curve between samples i and i + 1. */
function catmullRom(
  points: Vector3[],
  i: number,
  count: number,
  t: number,
  out: Vector3,
) {
  const p0 = points[Math.max(0, i - 1)];
  const p1 = points[i];
  const p2 = points[i + 1];
  const p3 = points[Math.min(count - 1, i + 2)];
  const t2 = t * t;
  const t3 = t2 * t;
  for (const axis of ["x", "y", "z"] as const) {
    out[axis] =
      0.5 *
      (2 * p1[axis] +
        (-p0[axis] + p2[axis]) * t +
        (2 * p0[axis] - 5 * p1[axis] + 4 * p2[axis] - p3[axis]) * t2 +
        (-p0[axis] + 3 * p1[axis] - 3 * p2[axis] + p3[axis]) * t3);
  }
  return out;
}
