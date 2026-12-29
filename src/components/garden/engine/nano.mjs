// Plates that are not there until he wants them. They come out of his collar
// as splinters, each on its own way, glow where they lock, and are one smooth
// piece in the end. On the way back it runs the other way round.
//
// A file of them: pieces, each on one of his bones and in the axes of that
// bone, with a paint for every face and how open each corner lies. What moves
// by itself, such as an engine, has a joint of its own on one of his bones.
// Written by nano/export_nano.py.
import * as THREE from "three";
import { open, steps } from "./games/drawn.mjs";

const { Vector3: V, Matrix4: M4 } = THREE;
/** How much of the whole time one splinter is on its way. */
const AIR = 0.46;

const srgb = (x) =>
  x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
const byte = (x) => Math.max(0, Math.min(255, Math.round(x * 255)));

/** One pixel for every paint: its colour, how rough and how much metal, its light. */
function paintbox(names, paints) {
  const n = names.length;
  const made = [0, 1, 2].map(() => new Uint8Array(n * 4).fill(255));
  names.forEach((name, i) => {
    const [r, g, b, rough, metal, glow] = paints[name];
    made[0].set(glow ? [6, 0, 0] : [r, g, b].map((v) => byte(srgb(v))), i * 4);
    made[1].set([255, byte(rough), byte(metal)], i * 4);
    made[2].set(glow ? [255, 22, 40].map((v) => v * glow) : [0, 0, 0], i * 4);
  });
  return made.map((data, k) => {
    const t = new THREE.DataTexture(data, n, 1);
    if (k !== 1) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  });
}

const VERTEX = /* glsl */ `
attribute vec3 mid, from, past; attribute vec4 dice;
uniform float k; varying float vHeat; varying vec3 vCorner;
vec3 spun(vec3 v, vec3 a, float t) { float c = cos(t), s = sin(t); return v * c + cross(a, v) * s + a * dot(a, v) * (1. - c); }`;
const PLACE = /* glsl */ `
{
  float at = k * (1. + ${AIR.toFixed(2)}) - dice.x, went = clamp(at / ${AIR.toFixed(2)}, 0., 1.), there = went * went * (3. - 2. * went), up = 1. - there;
  vec3 c = mix(mix(from, past, there), mix(past, mid, there), there);
  vec3 l = spun(position - mid, normalize(dice.yzw * 2. - .99), up * (2.5 + 5. * dice.y)) * mix(.35 + .5 * dice.z, 1., there);
  // what hasn't left yet has no size
  transformed = went <= 0. ? mid : c + l;
  vHeat = went < 1. ? smoothstep(0., .1, went) : exp(-(at - ${AIR.toFixed(2)}) * 9.);
  vHeat *= step(k, .9995);
  int n = gl_VertexID % 3; vCorner = vec3(n == 0, n == 1, n == 2);
}`;
const FRAGMENT = /* glsl */ `
varying float vHeat; varying vec3 vCorner;`;
const LIGHT = /* glsl */ `
{
  vec3 w = fwidth(vCorner), e = smoothstep(vec3(0.), w * 1.6 + .05, vCorner);
  // only their edges burn. Far off they are all edge: then less, or it goes pale
  float edge = mix(1., .10, min(e.x, min(e.y, e.z))) / (1. + 7. * max(w.x, max(w.y, w.z)));
  totalEmissiveRadiance += vec3(2.4, .03, .06) * vHeat * vHeat * edge;
}`;

export class Nano {
  /**
   * @param him     who wears it (him.mjs)
   * @param buffer  the file
   * @param o.cell  the longest side of a splinter, in metres
   * @param o.way   (middle, dice, piece, this) gives when a splinter comes, 0
   *                to 1, where it starts, and by which place it goes; all of it
   *                in the axes of the bone, in metres
   * @param o.slow  many of them: whoever makes it takes the steps of build()
   */
  constructor(him, buffer, { cell, way, slow = false }) {
    this.him = him;
    const { head, bytes } = open(buffer);
    this.head = head;
    const { b } = him.poser;
    /** How large he is in the game, beside the figure these were made for. */
    this.size = b.leg_stretchl.position.length() / head.thigh;
    this.k = { value: 0 };
    /** What moves by itself, by name. As it is made it stands as in the file. */
    this.joints = {};
    for (const [name, { on, p, q }] of Object.entries(head.joints ?? {})) {
      const o = new THREE.Bone();
      o.name = name;
      o.position.fromArray(p).multiplyScalar(this.size);
      o.quaternion.fromArray(q);
      o.userData.q = o.quaternion.clone();
      this.bone(on).add(o);
      this.joints[name] = o;
    }
    const all = this.build(bytes, cell, way);
    if (slow) this.steps = all;
    else for (const _ of all) void _;
  }

  /** One of his bones, or a joint of these pieces. */
  bone(name) {
    return this.joints[name] ?? this.him.poser.b[name];
  }

  // piece by piece, so that the picture need not stand still for it
  *build(bytes, cell, way) {
    const { him, head } = this;
    const roll = dice(23);
    const out = { position: [], mid: [], from: [], past: [], dice: [] };
    const paint = [];
    const light = [];
    const hangs = [];
    const bones = [];
    for (const piece of head.pieces) {
      const { bone, nv, nt, lo, sp, v, i, m, o } = piece;
      const hung = this.bone(bone);
      if (!bones.includes(hung)) bones.push(hung);
      const own = bones.indexOf(hung);
      const at = [0, 1, 2].map((a) => steps(bytes, v + a * nv * 2, nv));
      const of = [0, 1, 2].map((a) => steps(bytes, i + a * nt * 2, nt));
      const corner = (j) =>
        new V(
          ...[0, 1, 2].map(
            (a) => (lo[a] + (at[a][j] / 65535) * sp[a]) * this.size,
          ),
        );
      const add = (p, open) => {
        // the long ones are cut in two
        const side = [0, 1, 2].map((a) => p[a].distanceTo(p[(a + 1) % 3]));
        const long = side.indexOf(Math.max(...side));
        if (side[long] > cell) {
          const [a, c, d] = [long, (long + 1) % 3, (long + 2) % 3];
          const half = p[a].clone().add(p[c]).multiplyScalar(0.5);
          const lit = (open[a] + open[c]) / 2;
          add([p[a], half, p[d]], [open[a], lit, open[d]]);
          add([half, p[c], p[d]], [lit, open[c], open[d]]);
          return;
        }
        const mid = p[0].clone().add(p[1]).add(p[2]).divideScalar(3);
        const luck = [roll(), roll(), roll(), roll()];
        const [when, from, past] = way(mid, luck, piece, this);
        for (let a = 0; a < 3; a++) {
          out.position.push(...p[a].toArray());
          out.mid.push(...mid.toArray());
          out.from.push(...from.toArray());
          out.past.push(...past.toArray());
          out.dice.push(when, luck[1], luck[2], luck[3]);
          paint.push(add.paint);
          light.push(open[a]);
          hangs.push(own);
        }
      };
      for (let t = 0; t < nt; t++) {
        add.paint = bytes[m + t];
        add(
          [0, 1, 2].map((a) => corner(of[a][t])),
          [0, 1, 2].map((a) => bytes[o + a * nt + t]),
        );
        if (t % 400 === 399) yield;
      }
      yield;
    }
    const n = paint.length;
    const g = new THREE.BufferGeometry();
    const put = (name, array, size, norm = false) =>
      g.setAttribute(name, new THREE.BufferAttribute(array, size, norm));
    for (const name in out)
      put(name, new Float32Array(out[name]), name === "dice" ? 4 : 3);
    const uv = new Float32Array(n * 2);
    const color = new Uint8Array(n * 3);
    const index = new Uint8Array(n * 4);
    const weight = new Uint8Array(n * 4);
    for (let j = 0; j < n; j++) {
      uv.set([(paint[j] + 0.5) / head.mats.length, 0.5], j * 2);
      color.fill(light[j], j * 3, j * 3 + 3);
      index[j * 4] = hangs[j];
      weight[j * 4] = 255;
    }
    put("uv", uv, 2);
    put("color", color, 3, true);
    put("skinIndex", index, 4);
    put("skinWeight", weight, 4, true);
    put("limb", new Uint8Array(n), 1);
    this.boxes = paintbox(head.mats, head.paints);
    const [map, rough, glow] = this.boxes;
    this.material = him.stuff(
      new THREE.MeshStandardMaterial({
        map,
        roughnessMap: rough,
        metalnessMap: rough,
        emissiveMap: glow,
        emissive: 0xffffff,
        roughness: 1,
        metalness: 1,
      }),
      (s) => {
        s.uniforms.k = this.k;
        s.vertexShader = s.vertexShader
          .replace("#include <common>", `#include <common>\n${VERTEX}`)
          .replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>\n${PLACE}`,
          );
        s.fragmentShader = s.fragmentShader
          .replace("#include <common>", `#include <common>\n${FRAGMENT}`)
          .replace(
            "#include <emissivemap_fragment>",
            `#include <emissivemap_fragment>\n${LIGHT}`,
          );
      },
      "nano",
    );
    this.mesh = new THREE.SkinnedMesh(g, this.material);
    this.mesh.bind(
      new THREE.Skeleton(
        bones,
        bones.map(() => new M4()),
      ),
      new M4(),
    );
    this.mesh.layers.set(1);
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    him.hero.add(this.mesh);
  }

  /** How much of it has come, 0 to 1. */
  set(k) {
    if (!this.mesh) return;
    this.k.value = k;
    this.mesh.visible = k > 0;
    this.mesh.castShadow = k > 0.6;
  }

  dispose() {
    for (const o of Object.values(this.joints)) o.removeFromParent();
    this.mesh?.removeFromParent();
    this.mesh?.geometry.dispose();
    this.material?.dispose();
    for (const t of this.boxes ?? []) t.dispose();
  }
}

// always the same dice
function dice(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}
