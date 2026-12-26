// Evening. When the stamp book is full the sun goes down: every surface gets a
// second light, worked out in Blender like the first, and paper lanterns come
// alight on the pond and along the paths. None of it is fetched before it is
// needed.
import * as THREE from "three";
import { colours, read, rows, texture } from "./load.mjs";
import * as S from "./shaders.mjs";

const SHEETS = [
  "house",
  "roof",
  "work",
  "shed",
  "yard",
  "rocks",
  "ground",
  "stands",
  "ways",
];

/** @returns the second light, ready for World.dusk() and Light.dusk() */
export async function loadEvening({
  base,
  meta,
  signal,
  half,
  aniso,
  get = read,
}) {
  const names = [...SHEETS, "pano", "near"];
  const [light, ...files] = await Promise.all([
    get(`${base}evening/light.bin`, undefined, signal),
    ...names.map((n) => get(`${base}evening/${n}.avif`, undefined, signal)),
  ]);
  const pictures = {};
  for (const [i, n] of names.entries()) {
    const whole = n === "pano" || n === "near";
    pictures[n] = await texture(files[i], {
      mip: !whole,
      half: half && !whole,
      aniso,
    });
    signal?.throwIfAborted();
  }
  const { parts, M } = meta.evening;
  const part = (name) =>
    light.slice(parts[name][0], parts[name][0] + parts[name][1]);
  return {
    pictures,
    M,
    corner: colours(part("corner"), meta.mesh.corner.n),
    points: rows(part("points"), 3),
    amb: part("amb"),
    env: part("env"),
  };
}

// Boxes of wood and paper, put together to one shape. A box: middle, size,
// colour, how much it glows, and how much narrower it is at the top.
export function boxes(list) {
  const pos = [];
  const nrm = [];
  const col = [];
  const idx = [];
  for (const [c, s, rgb, glow = 0, narrow = 1, lid = true] of list) {
    const corner = (x, y, z) => {
      const k = z > 0 ? narrow : 1;
      return [
        c[0] + (x * s[0] * k) / 2,
        c[1] + (y * s[1] * k) / 2,
        c[2] + (z * s[2]) / 2,
      ];
    };
    const sides = [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      ...(lid
        ? [
            [0, 0, 1],
            [0, 0, -1],
          ]
        : []),
    ];
    for (const n of sides) {
      const a = n[2] ? [1, 0, 0] : [-n[1], n[0], 0];
      const b = n[2] ? [0, n[2], 0] : [0, 0, 1];
      const at = pos.length / 3;
      for (const [u, v] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        const p = [0, 1, 2].map((k) => n[k] + a[k] * u + b[k] * v);
        pos.push(...corner(...p));
        nrm.push(...n);
        col.push(...rgb, glow);
      }
      idx.push(at, at + 1, at + 2, at, at + 2, at + 3);
    }
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(idx);
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
  return g;
}

const WOOD = [0.3, 0.17, 0.085];
const DARK = [0.16, 0.09, 0.05];
const PAPER = [0.86, 0.74, 0.56];
const posts = (r, h, z, t) =>
  [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([x, y]) => [[x * r, y * r, z + h / 2], [t, t, h], DARK]);

const AFLOAT = [
  [[0, 0, 0.004], [0.25, 0.25, 0.024], WOOD],
  ...posts(0.079, 0.215, 0.016, 0.011),
  [[0, 0, 0.122], [0.158, 0.158, 0.2], PAPER, 1, 0.97, false],
  [[0, 0.08, 0.226], [0.172, 0.011, 0.012], DARK],
  [[0, -0.08, 0.226], [0.172, 0.011, 0.012], DARK],
  [[0.08, 0, 0.226], [0.011, 0.172, 0.012], DARK],
  [[-0.08, 0, 0.226], [0.011, 0.172, 0.012], DARK],
];
const STANDING = [
  [[0, 0, 0.012], [0.21, 0.21, 0.026], DARK],
  ...posts(0.082, 0.35, 0.02, 0.015),
  [[0, 0, 0.195], [0.158, 0.158, 0.27], PAPER, 1, 1, false],
  [[0, 0, 0.2], [0.166, 0.166, 0.008], DARK, 0, 1, false],
  [[0, 0, 0.378], [0.226, 0.226, 0.018], WOOD],
  [[0, 0, 0.394], [0.16, 0.16, 0.016], DARK],
];

/** Lanterns and fireflies. `lit` goes from 0 to 1 while they come alight. */
export class Lanterns {
  constructor(world, { float, path }) {
    this.lit = { value: 0 };
    this.trash = [];
    const make = (parts, list, afloat) => {
      const g = boxes(parts);
      const a = new Float32Array(list.length * 4);
      const b = new Float32Array(list.length * 3);
      list.forEach(([x, y, z = -0.1], i) => {
        a.set([x, y, z, afloat ? 0.92 + ((i * 0.37) % 0.2) : 1], i * 4);
        const when = (i * 0.618 + (afloat ? 0.31 : 0)) % 1;
        b.set([when, afloat ? 1 : 0, i * 1.9 + (afloat ? 0.4 : 0.2)], i * 3);
      });
      g.setAttribute("iA", new THREE.InstancedBufferAttribute(a, 4));
      g.setAttribute("iB", new THREE.InstancedBufferAttribute(b, 3));
      g.instanceCount = list.length;
      const m = world.material(S.lampV, S.lampF, { lit: this.lit });
      this.trash.push(g, m);
      return world.add(g, m);
    };
    this.all = [make(AFLOAT, float, true), make(STANDING, path, false)];
    const n = 80;
    const fly = new THREE.InstancedBufferGeometry();
    fly.index = world.quad.index;
    fly.setAttribute("position", world.quad.attributes.position);
    const at = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      // round the pond and over the lawn, never far from the ground
      const r = (i * 0.61803) % 1;
      const w = i * 2.39996;
      const far = 0.62 + 0.75 * r;
      at.set(
        [
          0.2 + Math.cos(w) * far * 8.2,
          -2.6 + Math.sin(w) * far * 6.2,
          0.45 + ((i * 0.379) % 1) * 1.15,
          (i * 0.7548) % 1,
        ],
        i * 4,
      );
    }
    fly.setAttribute("iA", new THREE.InstancedBufferAttribute(at, 4));
    fly.instanceCount = n;
    const shine = world.material(
      S.flyV,
      S.flyF,
      {},
      {
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      },
    );
    this.trash.push(fly, shine);
    this.all.push(world.add(fly, shine, { layer: 1, order: 9 }));
    this.show(0);
  }

  show(lit) {
    this.lit.value = lit;
    for (const m of this.all) m.visible = lit > 0.01;
  }

  dispose() {
    for (const t of this.trash) t.dispose();
  }
}
