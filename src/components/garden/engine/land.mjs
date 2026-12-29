// What every place out of doors is made of: shapes with their light in a
// picture or on their corners, and plants and petals by the thousand. The
// garden is one of them (world.mjs), the hill with the dojo another (site.mjs).
import * as THREE from "three";
import { geometry } from "./load.mjs";
import * as S from "./shaders.mjs";

const RECORD = 14; // bytes for one plant or petal
const GRASS = [
  [0.032, 0.058, 0.024],
  [0.15, 0.186, 0.1],
];
const PINK = [
  [0.92, 0.7, 0.76],
  [1.03, 1, 1.01],
];
const v3 = (a) => new THREE.Vector3(...a);
const bright = (i) => 6 * Math.pow(i / 255, 2.2); // a plant's light, from a byte

/** A picture of numbers: each says how far it is from what the ones before it foretell. It's written from the top, the card reads from the bottom. */
function table(file, at, w, h) {
  const n = w * h;
  const from = new Uint8Array(file, at, n * 2);
  const v = new Int32Array(n);
  const to = new Int32Array(n);
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      v[i] = ((from[i] | (from[n + i] << 8)) << 16) >> 16;
      if (x) v[i] += v[i - 1];
      if (y) v[i] += v[i - w];
      if (x && y) v[i] -= v[i - w - 1];
      to[(h - 1 - y) * w + x] = v[i];
    }
  return to;
}
function numbers(to, w, h, format) {
  const t = new THREE.DataTexture(to, w, h, format, THREE.HalfFloatType);
  t.wrapS = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

export class Land {
  /**
   * @param meta      the place's meta.json
   * @param numbers   its .bin files, unpacked
   * @param pictures  its textures by name
   * @param gain      how bright each kind of plant is
   */
  constructor({ meta, numbers, pictures, gain = {} }) {
    Object.assign(this, { meta, numbers, pictures });
    this.gain = {
      grass: 1.2,
      tall: 0.55,
      iris: 1.2,
      bush: 0.6,
      flower: 1.1,
      petal: 1,
      air: 1,
      tree: 0.72,
      far: 1,
      spray: 1,
      lily: 0.55,
      koi: 0.5,
      ...gain,
    };
    // holds everything that is in Blender axes
    this.group = new THREE.Group();
    this.group.rotation.x = -Math.PI / 2;
    /** What has a second picture for the evening, by the picture's name. */
    this.lit = {};
    this.lots = [];
    this.cells = [];
    /** Told to every material: change it once, all of them see it. */
    this.u = {};
    /** Where the plants' own shapes and pictures are: in the garden's files. */
    this.stock = this;
    this.quad = new THREE.PlaneGeometry(2, 2);
  }

  material(vertexShader, fragmentShader, uniforms = {}, options = {}) {
    return new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: { ...this.u, ...uniforms },
      side: THREE.DoubleSide,
      toneMapped: false,
      ...options,
    });
  }

  shape(name) {
    return geometry(this.meta, this.numbers.geo, name);
  }

  /** The material of a solid with its light in a picture. */
  baked(map, more = {}) {
    const m = this.material(S.bakedV, S.bakedF, {
      map: { value: this.pictures[map] },
      M: { value: this.meta.M[map] },
      eveMap: { value: null },
      eveM: { value: 1 },
      ...more,
    });
    (this.lit[map] ??= []).push(m);
    return m;
  }

  // layer 0 is also seen in the water, layer 1 only by the camera
  add(g, m, { layer = 0, order = 0, cull = false } = {}) {
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = cull;
    o.layers.set(layer);
    o.renderOrder = order;
    o.matrixAutoUpdate = false;
    this.group.add(o);
    return o;
  }

  /** A shape that lies all over the place, in squares: those out of sight are not drawn. */
  squares(shape, material, size = 9) {
    const p = shape.attributes.position.array;
    const index = shape.index.array;
    const bins = new Map();
    for (let i = 0; i < index.length; i += 3) {
      const at = index[i] * 3;
      const key =
        Math.floor((p[at] + 45) / size) * 100 +
        Math.floor((p[at + 1] + 45) / size);
      if (!bins.has(key)) bins.set(key, []);
      bins.get(key).push(index[i], index[i + 1], index[i + 2]);
    }
    return [...bins.values()].map((list) => {
      const g = new THREE.BufferGeometry();
      for (const name in shape.attributes)
        g.setAttribute(name, shape.attributes[name]);
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(list), 1));
      const box = new THREE.Box3();
      const v = new THREE.Vector3();
      for (const i of list) box.expandByPoint(v.fromArray(p, i * 3));
      g.boundingBox = box;
      g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      return this.add(g, material, { cull: true });
    });
  }

  // one draw call for all copies of a plant
  copies(name, g, material, { pick, range, layer = 0, order = 0 } = {}) {
    const d = this.meta.points[name];
    const { points } = this.numbers;
    const wide = this.meta.reach ?? 20;
    this.rec ??= new Uint8Array(points);
    this.view ??= new DataView(points);
    this.light ??= new Float32Array(256).map((_, i) => bright(i));
    const { rec, view, light } = this;
    const use = [];
    const [from, count] = range ?? [0, d.n];
    for (let i = from; i < from + count; i++)
      if (!pick || pick(rec[d.at + i * RECORD + 10])) use.push(i);
    const n = use.length;
    const a = new Float32Array(n * 4);
    const b = new Float32Array(n * 4);
    const c = new Float32Array(n * 3);
    use.forEach((i, j) => {
      const q = d.at + i * RECORD;
      for (let x = 0; x < 3; x++) {
        a[j * 4 + x] = (view.getInt16(q + x * 2, true) / 32767) * wide;
        b[j * 4 + x] = (rec[q + 6 + x] / 255) * 6.28319;
        c[j * 3 + x] = light[rec[q + 11 + x]];
      }
      a[j * 4 + 3] = (rec[q + 9] / 255) * 4;
      b[j * 4 + 3] = rec[q + 10] + ((i * 0.61803) % 1);
    });
    this.glow?.(name, a, c);
    const at = {
      iA: new THREE.InstancedBufferAttribute(a, 4),
      iB: new THREE.InstancedBufferAttribute(b, 4),
      iC: new THREE.InstancedBufferAttribute(c, 3),
    };
    const lot = { name, from: d.at / RECORD, use, at };
    this.lots.push(lot);
    const make = (shape) => {
      const ig = new THREE.InstancedBufferGeometry();
      (lot.shapes ??= []).push(ig);
      ig.index = shape.index;
      for (const key in shape.attributes)
        ig.setAttribute(key, shape.attributes[key]);
      for (const key in at) ig.setAttribute(key, at[key]);
      ig.instanceCount = n;
      return ig;
    };
    const mesh = this.add(make(g), material, { layer, order });
    mesh.userData = { n, make };
    return mesh;
  }

  leaf([lo, hi], sway, gain, kind = 0, many = 0) {
    return this.material(S.plantV, S.plantF, {
      lo: { value: v3(lo) },
      hi: { value: v3(hi) },
      sway: { value: sway },
      gain: { value: gain },
      kind: { value: kind },
      many: { value: many },
    });
  }

  petals(gain) {
    this.petal ??= this.leaf(
      [
        [0.8, 0.46, 0.53],
        [0.95, 0.82, 0.85],
      ],
      0,
      gain,
      1,
    );
    return this.petal;
  }

  /** Small pictures that face the camera: blossoms, sprays of leaves. */
  card(map, [row, rows], half, gain, sway, spin, tint, shift = [0, 0]) {
    const picture = this.stock.pictures[map];
    const { width, height } = picture.image;
    return this.material(
      S.cardV,
      S.cardF,
      {
        map: { value: picture },
        texels: { value: new THREE.Vector2(width, height) },
        row: { value: row },
        rows: { value: rows },
        half_: { value: half },
        gain: { value: gain },
        sway: { value: sway },
        spin: { value: spin },
        shift: { value: new THREE.Vector2(...shift) },
        tintA: { value: v3(tint[0]) },
        tintB: { value: v3(tint[1]) },
      },
      { alphaToCoverage: true },
    );
  }

  /** What grows and lies in every place: lawn, high grass, bushes, blossoms, petals. */
  grow() {
    const K = this.gain;
    const P = this.meta.points;
    const shape = (name) => this.stock.shape(name);
    // the lawn, in squares: what is behind the camera is not drawn, and what
    // is far away is drawn thinner and simpler
    const near = [0, 1, 2, 3].map((k) => shape("grass" + k));
    const far = [0, 1].map((k) => shape("grassfar" + k));
    P.grass?.cells.forEach(([from, n, x, y, z], i) => {
      const m = this.leaf(GRASS, 0.018, K.grass, 0, n);
      const mesh = this.copies("grass", near[i % 4], m, {
        range: [from, n],
        layer: 1,
      });
      const close = mesh.geometry;
      const simple = mesh.userData.make(far[i % 2]);
      this.cells.push({
        mesh,
        n,
        close,
        simple,
        ball: new THREE.Sphere(new THREE.Vector3(x, z + 0.1, -y), 2.75),
      });
    });
    const petal = shape("petal0");
    P.pg?.cells.forEach(([from, n, x, y, z]) => {
      const mesh = this.copies("pg", petal, this.petals(K.petal), {
        range: [from, n],
        layer: 1,
      });
      this.cells.push({
        mesh,
        n,
        reach: 15,
        ball: new THREE.Sphere(new THREE.Vector3(x, z, -y), 2.75),
      });
    });
    for (let k = 0; k < 2; k++) {
      if (P.tall)
        this.copies("tall", shape("tall" + k), this.leaf(GRASS, 0.05, K.tall), {
          pick: (i) => i % 2 === k,
        });
      this.copies(
        "bush",
        shape("bush" + k),
        this.leaf(
          [
            [0.012, 0.036, 0.008],
            [0.062, 0.11, 0.02],
          ],
          0,
          K.bush,
          3,
        ),
        { pick: (i) => i % 2 === k },
      );
    }
    const blossom = (row, half, gain) =>
      this.card("blossom", [row, 2], half, gain, 0.02, 6.283, PINK);
    for (const name in P) {
      if (name.startsWith("tree"))
        this.copies(name, this.quad, blossom(0, 0.078, K.tree));
      if (name.startsWith("far"))
        (this.crowns ??= {})[name] = this.copies(
          name,
          this.quad,
          blossom(1, 0.205, K.far),
        );
    }
  }

  /** Decides which squares of the lawn are drawn, and how many tufts in each. */
  see(camera, thin) {
    this.frustum ??= new THREE.Frustum();
    this.pv ??= new THREE.Matrix4();
    this.frustum.setFromProjectionMatrix(
      this.pv.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      ),
    );
    const { x, z } = camera.position;
    for (const c of this.cells) {
      const d = Math.max(
        0,
        Math.hypot(c.ball.center.x - x, c.ball.center.z - z) - 2.55,
      );
      const on =
        this.frustum.intersectsSphere(c.ball) && (!c.reach || d < c.reach);
      c.mesh.visible = on;
      if (!on || c.reach) continue;
      const g = d < 6.5 ? c.close : c.simple;
      if (c.mesh.geometry !== g) c.mesh.geometry = g;
      g.instanceCount = Math.ceil(
        c.n * Math.min(1, Math.max(0.2, 1.06 - (d - thin) / 21)),
      );
    }
  }

  /** How far off everything in the picture of the distance is, if it says so. */
  farMap(name = "far") {
    if (!this.meta[name]) return null;
    const [w, h] = this.meta[name];
    const v = table(this.numbers[name], 0, w, h);
    const to = new Uint16Array(w * h);
    for (let i = 0; i < to.length; i++)
      to[i] = THREE.DataUtils.toHalfFloat(v[i] / 1152 - 3);
    return numbers(to, w, h, THREE.RedFormat);
  }

  /** The sky behind it, where the picture leaves it out: a small table that lies behind the distances. */
  skyMap() {
    if (!this.meta.sky) return null;
    const [w, h] = this.meta.sky;
    const [a, b] = this.meta.far;
    const to = new Uint16Array(w * h * 4);
    for (let k = 0; k < 3; k++) {
      const v = table(this.numbers.far, 2 * (a * b + k * w * h), w, h);
      for (let i = 0; i < v.length; i++)
        to[i * 4 + k] = THREE.DataUtils.toHalfFloat(2 ** (v[i] / 2048 - 12));
    }
    return numbers(to, w, h, THREE.RGBAFormat);
  }

  dispose() {
    this.group.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      for (const m of [o.material].flat()) m.dispose();
    });
    for (const c of this.cells) c.simple?.dispose();
    for (const t of Object.values(this.pictures)) t.dispose();
  }
}
