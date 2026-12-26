// Clay on the wheel: a profile that hands can press in and pull up, turned
// into a pot; wet at first, glazed and fired at the end.
import * as THREE from "three";
import * as S from "../shaders.mjs";

const { Vector3: V } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** Points of the profile from the foot to the rim. */
export const N = 26;
const SIDES = 44;
const WALL = 0.0075;
export const LOW = 0.07;
export const TALL = 0.31;

/** The glazes: two colours that run into each other, and how much they shine. */
export const GLAZES = [
  { a: [0.19, 0.33, 0.25], b: [0.36, 0.5, 0.4], shine: 0.9 },
  { a: [0.02, 0.018, 0.016], b: [0.16, 0.055, 0.018], shine: 1 },
  { a: [0.62, 0.57, 0.5], b: [0.75, 0.42, 0.24], shine: 0.45 },
  { a: [0.3, 0.02, 0.014], b: [0.07, 0.012, 0.01], shine: 0.8 },
  { a: [0.016, 0.045, 0.16], b: [0.14, 0.24, 0.42], shine: 1 },
  { a: [0.3, 0.26, 0.11], b: [0.13, 0.15, 0.06], shine: 0.7 },
];

/** A lump as it's thrown onto the wheel. */
export const lump = () => ({
  h: 0.115,
  r: Array.from({ length: N }, (_, i) => {
    const u = i / (N - 1);
    return 0.082 * Math.sqrt(Math.max(0.05, 1 - u * u * 0.93));
  }),
});

export class Clay {
  constructor(world, light, p) {
    const rows = 2 * N;
    const g = (this.geometry = new THREE.BufferGeometry());
    const many = rows * (SIDES + 1);
    const make = (name, size) => {
      const a = new THREE.BufferAttribute(new Float32Array(many * size), size);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    };
    this.at = make("position", 3);
    this.facing = make("normal", 3);
    this.uv = make("uv", 2);
    const index = [];
    for (let j = 0; j < rows - 1; j++)
      for (let k = 0; k < SIDES; k++) {
        const o = j * (SIDES + 1) + k;
        const w = SIDES + 1;
        index.push(o, o + 1, o + w + 1, o, o + w + 1, o + w);
      }
    g.setIndex(index);
    this.u = {
      wet: { value: 1 },
      fired: { value: 0 },
      gA: { value: new V() },
      gB: { value: new V() },
      shine: { value: 0.5 },
      seed: { value: Math.random() * 9 },
      key: { value: new V() },
    };
    this.material = world.material(S.clayV, S.clayF, {
      ...light.still(p.x, p.y, p.z),
      sunC: { value: new V(1.6, 1.15, 0.7) },
      ...this.u,
    });
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(1);
  }

  glaze(i) {
    const { a, b, shine } = GLAZES[i];
    this.u.gA.value.set(...a);
    this.u.gB.value.set(...b);
    this.u.shine.value = shine;
  }

  /** shape: { r: [N radii], h }; rough: how strongly the fingers' rings show. */
  set({ r, h }, rough = 1) {
    const p = this.at.array;
    const n = this.facing.array;
    const q = this.uv.array;
    // up the outside, over the rim, and down the inside to its floor
    const line = [];
    for (let i = 0; i < N; i++) {
      const y = (i / (N - 1)) * h;
      line.push([r[i] + rough * 0.0009 * Math.sin(y * 760), y, i / (N - 1)]);
    }
    for (let i = N - 1; i >= 0; i--) {
      const y = Math.max(0.012, (i / (N - 1)) * h - (i === N - 1 ? 0.001 : 0));
      line.push([
        i === 0 ? 0.0004 : Math.max(0.001, r[i] - WALL),
        i === N - 1 ? h - 0.0006 : y,
        1.02 + (1 - i / (N - 1)),
      ]);
    }
    for (let j = 0; j < line.length; j++) {
      const a = line[Math.max(0, j - 1)];
      const b = line[Math.min(line.length - 1, j + 1)];
      let [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const l = Math.hypot(dx, dy) || 1;
      [dx, dy] = [dx / l, dy / l];
      for (let k = 0; k <= SIDES; k++) {
        const w = (k / SIDES) * Math.PI * 2;
        const o = j * (SIDES + 1) + k;
        const [c, s] = [Math.cos(w), Math.sin(w)];
        p.set([line[j][0] * c, line[j][1], line[j][0] * s], o * 3);
        n.set([dy * c, -dx, dy * s], o * 3);
        q.set([k / SIDES, line[j][2]], o * 2);
      }
    }
    for (const a of [this.at, this.facing, this.uv]) a.needsUpdate = true;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}

/**
 * Hands at height y and so far from the middle: the clay beside them gives.
 * @param k  how much of the way, 0 to 1
 */
export function press(shape, y, out, k) {
  const { r } = shape;
  for (let i = 0; i < N; i++) {
    const d = ((i / (N - 1)) * shape.h - y) / 0.03;
    const w = Math.exp(-d * d) * k;
    r[i] += (out - r[i]) * w;
  }
  // it holds together
  for (let n = 0; n < 2; n++)
    for (let i = 1; i < N - 1; i++)
      r[i] += ((r[i - 1] + r[i + 1]) / 2 - r[i]) * 0.06;
  for (let i = 0; i < N; i++) r[i] = clamp(r[i], 0.017, 0.15);
  // no steeper than clay can stand
  const most = (shape.h / (N - 1)) * 2.4;
  for (let i = 1; i < N; i++)
    r[i] = clamp(r[i], r[i - 1] - most, r[i - 1] + most);
}

/** What it has become, by its lines. */
export function kind({ r, h }) {
  const wide = Math.max(...r);
  const neck = Math.min(...r.slice(Math.floor(N * 0.45)));
  const rim = r[N - 1];
  const tall = h / (2 * wide);
  if (tall < 0.34) return "plate";
  if (neck < wide * 0.52 && tall > 0.8)
    return rim > neck * 1.35 ? "vase" : "bottle";
  if (tall < 0.72) return "bowl";
  if (tall < 1.25) return wide > 0.085 ? "jar" : "cup";
  return "vase";
}
