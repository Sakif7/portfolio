// The garden itself: buildings, stones, plants, water, woods. It is built once
// and then only told the time, where the camera is and where he stands.
import * as THREE from "three";
import { geometry } from "./load.mjs";
import * as S from "./shaders.mjs";

const RECORD = 14; // bytes for one plant or petal
const GRASS = [
  [0.032, 0.058, 0.024],
  [0.15, 0.186, 0.1],
];
const v3 = (a) => new THREE.Vector3(...a);
const bright = (i) => 6 * Math.pow(i / 255, 2.2); // a plant's light, from a byte

// puts everything outside the box
const NOTHING = new THREE.Matrix4().makeScale(0, 0, 0).setPosition(9, 9, 9);

export class World {
  /**
   * @param meta      meta.json
   * @param numbers   the .bin files, unpacked
   * @param pictures  textures by name
   * @param gain      how bright each kind of plant is
   */
  constructor(meta, numbers, pictures, gain = {}) {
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
    this.scene = new THREE.Scene();
    // holds everything that is in Blender axes
    this.group = new THREE.Group();
    this.group.rotation.x = -Math.PI / 2;
    this.scene.add(this.group);
    const vis = new THREE.Data3DTexture(
      new Uint8Array(numbers.sunvis),
      ...meta.vis.n,
    );
    vis.format = THREE.RedFormat;
    vis.minFilter = vis.magFilter = THREE.LinearFilter;
    vis.unpackAlignment = 1;
    vis.needsUpdate = true;
    this.vis = vis;
    /** What has a second picture for the evening, by the picture's name. */
    this.lit = {};
    this.lots = [];
    const V4 = (list) => list.map((a) => new THREE.Vector4(...a));
    // shared by every material: change it once, all of them see it
    this.u = {
      time: { value: 0 },
      /** 0 in the morning, 1 in the evening. */
      eve: { value: 0 },
      envK: { value: 1 },
      shine: { value: 0 },
      clip: { value: 0 },
      vis: { value: vis },
      visA: { value: v3(meta.vis.lo) },
      visB: { value: v3(meta.vis.hi) },
      shMap: { value: null },
      shMat: { value: new THREE.Matrix4() },
      shOn: { value: 1 },
      res: { value: new THREE.Vector2(1, 1) },
      feet: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(0, -9, 0)) },
      press: { value: new THREE.Vector2(1, 1) },
      footOn: { value: 1 },
      him: { value: new THREE.Vector3(0, 0, -9) },
      det: { value: pictures.detail },
      envm: { value: null },
      kA: { value: V4(S.KINDS.map((k) => k.slice(0, 4))) },
      kB: { value: V4(S.KINDS.map((k) => [k[4], k[5], 0, 0])) },
      thin: { value: 5 },
      drops: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) },
      hull: { value: new THREE.Matrix4() },
      cuts: { value: [0, 1, 2, 3, 4].map(() => new THREE.Vector4()) },
      gate: { value: 0 },
      grain: { value: 0 },
      /** Under this nothing is drawn into a mirror: the water, or a floor. */
      low: { value: -0.1 },
      /** 1 while the lens goes close on purpose: then nothing dissolves. */
      close: { value: 0 },
      chest: { value: new THREE.Vector3(0, -99, 0) },
      /** A box that is cut out of what stands there; the page's axes to its own. */
      gone: { value: NOTHING.clone() },
      /** The forge's embers: where, and how hard they are blown at, 0 to 1. */
      hearth: { value: new THREE.Vector4(0, -99, 0, 0) },
      hearthTo: { value: new THREE.Vector2(1, 0) },
      /** How wet it is, how much snow lies, how hard it rains on the water. */
      wet: { value: 0 },
      snow: { value: 0 },
      rain: { value: 0 },
      /** The heights of all that is solid, seen from above; see skylight(). */
      cover: { value: null },
    };
    this.cells = [];
    this.solids();
    this.plants();
    this.water();
    this.around();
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

  /** A shape that lies all over the garden, in squares: those out of sight are not drawn. */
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

  solids() {
    const baked = (name, map = name) =>
      this.baked(map, {
        gate: { value: { yard: 1, ground: -1 }[name] ?? 0 },
      });
    for (const name of [
      "house",
      "roof",
      "work",
      "shed",
      "yard",
      "rocks",
      "ground",
      "stands",
    ])
      if (name === "rocks") this.squares(this.shape(name), baked(name));
      else this.add(this.shape(name), baked(name));
    this.hard = [...this.group.children];
    this.boat = this.add(this.shape("boat"), baked("boat", "yard"));
    /** The cage of the lift in the workshop. */
    this.cage = this.add(this.shape("lift"), baked("lift", "work"));
    this.thin = this.squares(
      this.shape("corner"),
      this.material(S.cornerV, S.cornerF),
    );
  }

  // one draw call for all copies of a plant
  copies(name, g, material, { pick, range, layer = 0, order = 0 } = {}) {
    const d = this.meta.points[name];
    const { points } = this.numbers;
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
        a[j * 4 + x] = (view.getInt16(q + x * 2, true) / 32767) * 20;
        b[j * 4 + x] = (rec[q + 6 + x] / 255) * 6.28319;
        c[j * 3 + x] = light[rec[q + 11 + x]];
      }
      a[j * 4 + 3] = (rec[q + 9] / 255) * 4;
      b[j * 4 + 3] = rec[q + 10] + ((i * 0.61803) % 1);
    });
    const at = {
      iA: new THREE.InstancedBufferAttribute(a, 4),
      iB: new THREE.InstancedBufferAttribute(b, 4),
      iC: new THREE.InstancedBufferAttribute(c, 3),
    };
    const lot = { from: d.at / RECORD, use, at };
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

  plants() {
    const K = this.gain;
    const P = this.meta.points;
    // the lawn, in squares: what is behind the camera is not drawn, and what
    // is far away is drawn thinner and simpler
    const near = [0, 1, 2, 3].map((k) => this.shape("grass" + k));
    const far = [0, 1].map((k) => this.shape("grassfar" + k));
    P.grass.cells.forEach(([from, n, x, y, z], i) => {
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
    P.pg.cells.forEach(([from, n, x, y, z]) => {
      const mesh = this.copies(
        "pg",
        this.shape("petal0"),
        this.petals(K.petal),
        { range: [from, n], layer: 1 },
      );
      this.cells.push({
        mesh,
        n,
        reach: 15,
        ball: new THREE.Sphere(new THREE.Vector3(x, z, -y), 2.75),
      });
    });
    for (let k = 0; k < 2; k++) {
      this.copies(
        "tall",
        this.shape("tall" + k),
        this.leaf(GRASS, 0.05, K.tall),
        { pick: (i) => i % 2 === k },
      );
      this.copies(
        "iris",
        this.shape("iris" + k),
        this.leaf(GRASS, 0.03, K.iris, 4),
        { pick: (i) => i === k },
      );
      this.copies(
        "bush",
        this.shape("bush" + k),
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
    this.copies(
      "irisf",
      this.shape("irisf0"),
      this.leaf(
        [
          [0.1, 0.045, 0.42],
          [0.3, 0.17, 0.7],
        ],
        0,
        K.flower,
        1,
      ),
    );
    this.copies("pw", this.shape("petal0"), this.petals(K.petal), { layer: 1 });
    this.copies(
      "pa",
      this.shape("petal0"),
      this.material(S.airV, S.plantF, {
        lo: { value: v3([0.86, 0.55, 0.62]) },
        hi: { value: v3([0.97, 0.84, 0.87]) },
        gain: { value: K.air },
        kind: { value: 1 },
      }),
      { layer: 1 },
    );
    const quad = new THREE.PlaneGeometry(2, 2);
    const pink = [
      [0.92, 0.7, 0.76],
      [1.03, 1, 1.01],
    ];
    const green = [
      [0.82, 0.92, 0.8],
      [1.12, 1.06, 0.92],
    ];
    const card = (
      map,
      row,
      rows,
      half,
      gain,
      sway,
      spin,
      tint,
      shift = [0, 0],
    ) => {
      const image = this.pictures[map].image;
      return this.material(
        S.cardV,
        S.cardF,
        {
          map: { value: this.pictures[map] },
          texels: { value: new THREE.Vector2(image.width, image.height) },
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
    };
    for (const name in P) {
      if (name.startsWith("tree"))
        this.copies(
          name,
          quad,
          card("blossom", 0, 2, 0.078, K.tree, 0.02, 6.283, pink),
        );
      if (name.startsWith("far"))
        this.copies(
          name,
          quad,
          card("blossom", 1, 2, 0.205, K.far, 0.02, 6.283, pink),
        );
    }
    if (P.spray)
      this.copies(
        "spray",
        quad,
        card("sprays", 0, 1, 0.36, K.spray, 0.045, 1.1, green, [0.14, -0.06]),
      );
    this.quad = quad;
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

  water() {
    const K = this.gain;
    this.add(
      this.shape("lily"),
      this.material(S.lilyV, S.lilyF, { gain: { value: K.lily } }),
      { layer: 1 },
    );
    this.fish = this.meta.koi.map((f, i) => {
      const m = this.add(
        this.shape("koi" + i),
        this.material(S.koiV, S.koiF, {
          ph: { value: i * 1.7 },
          gain: { value: K.koi },
        }),
        { layer: 1 },
      );
      m.matrixAutoUpdate = true;
      m.userData = {
        x: f[0] * 0.85,
        y: Math.max(f[1] * 0.8 + 0.25, -2.35),
        z: f[2],
        r: f[3],
        w: i % 2 ? 1 : -1,
        s: 0.1 + 0.03 * (i % 4),
      };
      return m;
    });
    const g = new THREE.PlaneGeometry(16, 11, 1, 1);
    g.translate(0, -0.5, -0.1);
    this.pond = this.add(
      g,
      this.material(
        S.waterV,
        S.waterF,
        { refl: { value: null } },
        {
          transparent: true,
          premultipliedAlpha: true,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneMinusSrcAlphaFactor,
          depthWrite: false,
        },
      ),
      { layer: 1, order: 5 },
    );
  }

  around() {
    const pano = this.pictures.pano;
    pano.wrapS = THREE.RepeatWrapping;
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(90, 48, 24),
      this.material(
        S.domeV,
        S.domeF,
        {
          map: { value: pano },
          M: { value: this.meta.M.pano },
          eveMap: { value: pano },
          eveM: { value: 1 },
        },
        { depthWrite: false },
      ),
    );
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    this.scene.add(this.dome);
    const g = new THREE.InstancedBufferGeometry();
    g.index = this.quad.index;
    for (const key in this.quad.attributes)
      g.setAttribute(key, this.quad.attributes[key]);
    g.setAttribute(
      "seed",
      new THREE.InstancedBufferAttribute(
        new Float32Array(16).map((_, i) => i / 16),
        1,
      ),
    );
    g.instanceCount = 16;
    this.add(
      g,
      this.material(
        S.smokeV,
        S.smokeF,
        { org: { value: v3(this.meta.places.shop.spots.vent) } },
        { transparent: true, depthWrite: false },
      ),
      { layer: 1, order: 8 },
    );
  }

  /** Lays the evening's light beside the morning's; `eve` then goes between them. */
  dusk({ pictures, M, corner, points }) {
    this.evening = pictures;
    for (const [name, list] of Object.entries(this.lit))
      for (const m of list) {
        m.uniforms.eveMap.value = pictures[name];
        m.uniforms.eveM.value = M[name];
      }
    pictures.pano.wrapS = THREE.RepeatWrapping;
    const dome = this.dome.material.uniforms;
    dome.eveMap.value = pictures.pano;
    dome.eveM.value = M.pano;
    const color2 = new THREE.BufferAttribute(corner, 4, true);
    for (const m of this.thin) m.geometry.setAttribute("color2", color2);
    for (const { from, use, shapes } of this.lots) {
      const c = new Float32Array(use.length * 3);
      use.forEach((i, j) => {
        for (let x = 0; x < 3; x++)
          c[j * 3 + x] = this.light[points[(from + i) * 3 + x]];
      });
      const iD = new THREE.InstancedBufferAttribute(c, 3);
      for (const g of shapes) g.setAttribute("iD", iD);
    }
  }

  /**
   * Looks down on the garden once and keeps how high everything is: rain and
   * snow stay out from under the roofs by it.
   */
  skylight(R) {
    if (this.cover) return;
    const size = 1024;
    this.cover = new THREE.WebGLRenderTarget(size, size, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
    });
    // x to the right in the picture, and z up in it
    const eye = new THREE.OrthographicCamera(-20, 20, -20, 20, 0, 14);
    eye.position.set(0, 12, 0);
    eye.up.set(0, 0, -1);
    eye.lookAt(0, 0, 0);
    const flat = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      side: THREE.DoubleSide,
    });
    const scene = new THREE.Scene();
    for (const o of this.hard) {
      const m = new THREE.Mesh(o.geometry, flat);
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      m.matrix.makeRotationX(-Math.PI / 2);
      scene.add(m);
    }
    const clear = R.getClearColor(new THREE.Color());
    const alpha = R.getClearAlpha();
    R.setRenderTarget(this.cover);
    R.setClearColor(0xffffff, 1);
    R.clear();
    R.render(scene, eye);
    R.setRenderTarget(null);
    R.setClearColor(clear, alpha);
    flat.dispose();
    this.u.cover.value = this.cover.texture;
  }

  /** Cuts a box out of what stands there. m: from its own axes, where it is 1 each way, to the page's. */
  take(m) {
    if (m) this.u.gone.value.copy(m).invert();
    else this.u.gone.value.copy(NOTHING);
  }

  /** A ring on the water, at a place in Blender axes. */
  ripple(x, y, strength = 1) {
    this.drop = ((this.drop ?? -1) + 1) % 4;
    this.u.drops.value[this.drop].set(x, y, this.u.time.value, strength);
  }

  update(t) {
    this.inside ??= new THREE.Matrix4();
    this.u.time.value = t;
    for (const m of this.fish) {
      const f = m.userData;
      const a = t * f.s * f.w;
      const from = f.r - (Math.PI / 2) * f.w;
      m.position.set(
        f.x + 0.42 * (Math.cos(from + a) - Math.cos(from)),
        f.y + 0.42 * (Math.sin(from + a) - Math.sin(from)),
        f.z,
      );
      m.rotation.z = f.r + a;
    }
    // the boat lies on the water and moves a little with it
    const b = this.meta.places.boat;
    this.boat.position.set(
      b.at[0],
      b.at[1],
      b.at[2] + 0.008 * Math.sin(t * 0.9),
    );
    this.boat.rotation.set(
      0.012 * Math.sin(t * 0.8 + 1),
      0.008 * Math.sin(t * 0.63),
      0.01 * Math.sin(t * 0.31),
    );
    this.boat.updateMatrix();
    this.u.hull.value
      .makeRotationZ(-b.turn)
      .multiply(this.inside.copy(this.boat.matrix).invert());
  }

  /** Decides which squares of the lawn are drawn, and how many tufts in each. */
  see(camera) {
    this.frustum ??= new THREE.Frustum();
    this.pv ??= new THREE.Matrix4();
    this.frustum.setFromProjectionMatrix(
      this.pv.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      ),
    );
    const { x, z } = camera.position;
    const thin = this.u.thin.value;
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

  dispose() {
    this.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      for (const m of [o.material].flat()) m.dispose();
    });
    for (const c of this.cells) c.simple?.dispose();
    for (const t of Object.values(this.pictures)) t.dispose();
    for (const t of Object.values(this.evening ?? {})) t.dispose();
    this.vis.dispose();
    this.cover?.dispose();
  }
}
