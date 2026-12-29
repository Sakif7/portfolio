// The garden itself: buildings, stones, plants, water, woods. It is built once
// and then only told the time, where the camera is and where he stands.
import * as THREE from "three";
import { Land } from "./land.mjs";
import { outside } from "./outside.mjs";
import * as S from "./shaders.mjs";

const GREEN = [
  [0.82, 0.92, 0.8],
  [1.12, 1.06, 0.92],
];
const LEAVES = [
  [0.032, 0.058, 0.024],
  [0.15, 0.186, 0.1],
];
const v3 = (a) => new THREE.Vector3(...a);

// puts everything outside the box
const NOTHING = new THREE.Matrix4().makeScale(0, 0, 0).setPosition(9, 9, 9);

/** The lanterns at the small gates, in the north-west and in the west, in Blender's axes. */
const LAMPS = [
  [-9.765, 12.74, 1.782],
  [-7.675, 12.74, 1.782],
  [-12.38, 1.555, 1.769],
  [-12.38, 3.645, 1.769],
];
/** How bright they are, in the morning and in the evening. */
const LIT = [0.1, 0.34];

export class World extends Land {
  /**
   * @param meta      meta.json
   * @param numbers   the .bin files, unpacked
   * @param pictures  textures by name
   * @param gain      how bright each kind of plant is
   */
  constructor(meta, numbers, pictures, gain = {}) {
    super({ meta, numbers, pictures, gain });
    this.scene = new THREE.Scene();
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
      /** How much larger than he is what the lens has to see. */
      big: { value: 1 },
      /** A box that is cut out of what stands there; the page's axes to its own. */
      gone: { value: NOTHING.clone() },
      /** The forge's embers: where, and how hard they are blown at, 0 to 1. */
      hearth: { value: new THREE.Vector4(0, -99, 0, 0) },
      hearthTo: { value: new THREE.Vector2(1, 0) },
      /** A shot out of his arm: from where, how bright; and where it ends. */
      shot: { value: new THREE.Vector4(0, -99, 0, 0) },
      shotTo: { value: new THREE.Vector3(0, -99, 0) },
      /** How wet it is, how much snow lies, how hard it rains on the water. */
      wet: { value: 0 },
      snow: { value: 0 },
      rain: { value: 0 },
      /** The lanterns at the two small gates; their light isn't in the pictures. */
      fires: { value: LAMPS.map(([x, y, z]) => new THREE.Vector4(x, z, -y)) },
      /** For someone who flies: how high the lens is, 0 to 1, and the land all round from up there. See wings.mjs. */
      high: { value: 0 },
      highFar: { value: null },
      highFarEve: { value: null },
      /** The heights of all that is solid, seen from above; see skylight(). */
      cover: { value: null },
    };
    this.lamps(0);
    this.solids();
    this.plants();
    this.water();
    this.around();
  }

  solids() {
    const baked = (name, map = name) =>
      this.baked(map, {
        gate: { value: { yard: 1, ground: -1, ways: 2 }[name] ?? 0 },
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
      "ways",
    ]) {
      const m = baked(name);
      if (["rocks", "ground", "ways"].includes(name))
        m.defines = { FIRES: LAMPS.length };
      if (name === "rocks") this.squares(this.shape(name), m);
      else this.add(this.shape(name), m);
    }
    this.hard = [...this.group.children];
    this.boat = this.add(this.shape("boat"), baked("boat", "yard"));
    /** The cage of the lift in the workshop. */
    this.cage = this.add(this.shape("lift"), baked("lift", "work"));
    this.thin = this.squares(
      this.shape("corner"),
      this.material(S.cornerV, S.cornerF),
    );
  }

  plants() {
    const K = this.gain;
    this.grow();
    for (let k = 0; k < 2; k++)
      this.copies(
        "iris",
        this.shape("iris" + k),
        this.leaf(LEAVES, 0.03, K.iris, 4),
        { pick: (i) => i === k },
      );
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
    if (this.meta.points.spray)
      this.copies(
        "spray",
        this.quad,
        this.card(
          "sprays",
          [0, 1],
          0.36,
          K.spray,
          0.045,
          1.1,
          GREEN,
          [0.14, -0.06],
        ),
      );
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
          farMap: { value: this.farMap() },
          skyMap: { value: (this.airs = this.skyMap()) },
        },
        { depthWrite: false },
      ),
    );
    this.dome.frustumCulled = false;
    // last of all that is solid: it only fills what is still empty
    this.dome.renderOrder = 5;
    this.outside = outside(this);
    this.scene.add(this.dome, this.outside.group);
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

  /** The lanterns at the small gates burn brighter the darker it is. */
  lamps(k) {
    for (const f of this.u.fires.value) f.w = LIT[0] + (LIT[1] - LIT[0]) * k;
  }

  /** What they lend the plants around them. name: which; places: x, y, z and a size for each. */
  glow(name, places, light, w = LIT[0]) {
    // blossoms are pale and hang close by
    w *= ["grass", "tall", "bush"].includes(name) ? 2.4 : 0.35;
    for (const [x, y, z] of LAMPS)
      for (let i = 0, j = 0; j < light.length; i += 4, j += 3) {
        const far =
          (places[i] - x) ** 2 +
          (places[i + 1] - y) ** 2 +
          (places[i + 2] - z) ** 2;
        if (far > 20) continue;
        const l = (0.8 * w * (1 - far / 20)) / (1.1 + 0.8 * far);
        light[j] += l;
        light[j + 1] += l * 0.5;
        light[j + 2] += l * 0.2;
      }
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
    this.outside.dusk(pictures, M);
    const color2 = new THREE.BufferAttribute(corner, 4, true);
    for (const m of this.thin) m.geometry.setAttribute("color2", color2);
    for (const { name, from, use, shapes } of this.lots) {
      const c = new Float32Array(use.length * 3);
      use.forEach((i, j) => {
        for (let x = 0; x < 3; x++)
          c[j * 3 + x] = this.light[points[(from + i) * 3 + x]];
      });
      this.glow(name, shapes[0].attributes.iA.array, c, LIT[1]);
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

  see(camera) {
    super.see(camera, this.u.thin.value);
    this.outside.see(camera);
  }

  dispose() {
    super.dispose();
    this.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      for (const m of [o.material].flat()) m.dispose();
    });
    for (const t of Object.values(this.evening ?? {})) t.dispose();
    this.vis.dispose();
    this.cover?.dispose();
  }
}
