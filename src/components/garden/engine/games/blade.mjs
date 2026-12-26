// A blade from the first bar of steel to the finished sword, and the pegs on
// the workshop's wall where they hang.
import * as THREE from "three";
import * as S from "../shaders.mjs";
import { live } from "../things.mjs";

const { Vector3: V } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mix = (a, b, k) => a + (b - a) * k;
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};

/** What they are called, and what that means. */
export const NAMES = [
  ["Agnirekha", "the line of fire"],
  ["Chandrahas", "the moon's laugh"],
  ["Meghnad", "the voice of the clouds"],
  ["Jonaki", "the firefly"],
  ["Kuasha", "the mist"],
  ["Ushar Alo", "the light of dawn"],
  ["Dheu", "the wave"],
  ["Srabon", "the rain of July"],
  ["Shorot", "the clear days of autumn"],
  ["Nodir Taan", "the pull of the river"],
  ["Shesh Roshmi", "the last ray"],
  ["Nihshobdo", "the silent one"],
];

const PARTS = 34;
const RING = 6;

/** How long it is, by how far it has grown (0 a bar, 1 a sword). */
export const long = (g) => 0.31 + 0.42 * g;

/**
 * The steel along x from the end that goes into the handle; its edge looks to
 * -y, its back to +y, z is how thick it is.
 */
export class Steel {
  constructor(world, light, p) {
    const n = (PARTS + 1) * RING;
    const g = (this.geometry = new THREE.BufferGeometry());
    // every facet has its own corners, so that the ridge stays sharp
    const many = PARTS * RING * 4 + RING * 2;
    const live_ = (name, size) => {
      const a = new THREE.BufferAttribute(new Float32Array(many * size), size);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    };
    this.at = live_("position", 3);
    this.facing = live_("normal", 3);
    this.uv = live_("uv", 2);
    const index = [];
    for (let i = 0; i < PARTS * RING; i++)
      index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    const cap = PARTS * RING * 4;
    for (const o of [0, RING])
      for (let k = 1; k < RING - 1; k++)
        index.push(cap + o, cap + o + k, cap + o + k + 1);
    g.setIndex(index);
    void n;
    this.u = {
      heat: { value: 0 },
      done: { value: 0 },
      seed: { value: 0 },
    };
    this.material = world.material(S.steelV, S.steelF, {
      ...light.still(p.x, p.y, p.z),
      sunC: live(world, light, p).uniforms.sunC,
      ...this.u,
    });
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(1);
    this.set(0);
  }

  /** Where the middle of it is, u along from its handle's end. */
  line(u, g = this.g) {
    const L = long(g);
    // the edge lies on the outside of the bow
    const bow = -0.036 * soft(g) * 4 * u * (1 - u);
    return new V(u * L, bow, 0);
  }

  set(g) {
    if (g === this.g) return;
    this.g = g;
    const k = soft(g);
    const rings = [];
    for (let i = 0; i <= PARTS; i++) {
      const u = i / PARTS;
      const c = this.line(u, g);
      const tip = clamp((u - 0.93) / 0.07, 0, 1) * soft((g - 0.55) / 0.35);
      // a bar is square and even, a blade narrows towards its tip
      const w = mix(0.017, 0.0165 - 0.0035 * u, k) * (1 - 0.94 * tip ** 1.6);
      const t = mix(0.0085, 0.0036 - 0.0011 * u, k) * (1 - 0.6 * tip);
      const y = c.y + tip * 0.012;
      const edge = mix(1, 0.06, k);
      const back = mix(1, 0.62, k);
      const ridge = mix(0, 0.3, k);
      rings.push([
        [c.x, y + w, t * back],
        [c.x, y + w * ridge, t],
        [c.x, y - w, t * edge],
        [c.x, y - w, -t * edge],
        [c.x, y + w * ridge, -t],
        [c.x, y + w, -t * back],
      ]);
    }
    const p = this.at.array;
    const n = this.facing.array;
    const q = this.uv.array;
    const V3 = (a) => new V(...a);
    let o = 0;
    for (let i = 0; i < PARTS; i++)
      for (let j = 0; j < RING; j++) {
        const l = (j + 1) % RING;
        const f = [
          rings[i][j],
          rings[i + 1][j],
          rings[i + 1][l],
          rings[i][l],
        ].map(V3);
        const side = f[2]
          .clone()
          .sub(f[0])
          .cross(f[3].clone().sub(f[1]))
          .normalize();
        // across the blade: 0 at the back, 1 at the edge
        const across = (m) => [0, 0.35, 1, 1, 0.35, 0][m];
        const us = [i / PARTS, (i + 1) / PARTS, (i + 1) / PARTS, i / PARTS];
        const vs = [across(j), across(j), across(l), across(l)];
        for (let m = 0; m < 4; m++) {
          f[m].toArray(p, o * 3);
          side.toArray(n, o * 3);
          q.set([us[m], vs[m]], o * 2);
          o++;
        }
      }
    for (const [r, s] of [
      [rings[0], -1],
      [rings[PARTS], 1],
    ])
      for (const c of r) {
        p.set(c, o * 3);
        n.set([s, 0, 0], o * 3);
        q.set([s < 0 ? 0 : 1, 0.5], o * 2);
        o++;
      }
    for (const a of [this.at, this.facing, this.uv]) a.needsUpdate = true;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}

const WOOD = [0.42, 0.29, 0.17];
const BAND = [0.05, 0.02, 0.015];

/** Its handle of plain wood, along -x from the blade's end. */
export function haft(Facets) {
  const f = new Facets();
  f.at(
    new THREE.Matrix4()
      .makeRotationZ(Math.PI / 2)
      .premultiply(new THREE.Matrix4().makeScale(1, 1, 0.68)),
  );
  const rings = [
    [0.013, -0.012, BAND],
    [0.0175, -0.01, BAND],
    [0.0175, 0.006, BAND],
    [0.0165, 0.008, WOOD],
    [0.0158, 0.12, WOOD],
    [0.0172, 0.235, WOOD],
    [0.013, 0.243, WOOD],
  ];
  f.turn(rings, 8, WOOD, { closed: true });
  return f.done();
}
