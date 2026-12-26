// Another place out of doors than the garden, fetched when he first goes there:
// the hill with the dojo. It has its own shapes, light, plants, map, sky and
// sun; what grows in it comes from the garden's files.
//
// Axes: x east, y up, z south, its own middle at 0. It lies where the garden
// lies (never both at once).
import * as THREE from "three";
import { Ground } from "./ground.mjs";
import { Light } from "./him.mjs";
import { Land } from "./land.mjs";
import { read, rows, texture } from "./load.mjs";
import * as S from "./shaders.mjs";

const { Vector3: V, Matrix4: M4 } = THREE;
const NUMBERS = ["geo", "points", "ground", "env", "amb"];
const none = () => new THREE.Vector4(0, -999, 0, 0);

/** Fetches a place. name: its folder. */
export async function loadSite({
  base,
  name,
  signal,
  half,
  aniso,
  get = read,
}) {
  const from = `${base}${name}/`;
  const meta = await (await fetch(`${from}meta.json`, { signal })).json();
  const sheets = [...Object.keys(meta.M), ...(meta.more ?? [])];
  const list = meta.far ? [...NUMBERS, "far"] : NUMBERS;
  const [numbers, files] = await Promise.all([
    Promise.all(list.map((n) => get(`${from}${n}.bin`, undefined, signal))),
    Promise.all(sheets.map((n) => get(`${from}${n}.avif`, undefined, signal))),
  ]);
  const pictures = {};
  for (const [i, n] of sheets.entries()) {
    const far = n === "pano";
    pictures[n] = await texture(files[i], {
      half: half && !far,
      mip: !far,
      aniso,
    });
    signal?.throwIfAborted();
  }
  const all = Object.fromEntries(list.map((n, i) => [n, numbers[i]]));
  all.points = rows(all.points, 14, true).buffer;
  return { meta, numbers: all, pictures };
}

export class Site extends Land {
  /**
   * @param R       the renderer
   * @param world   the garden: what all shaders are told, and its plants
   * @param data    from loadSite()
   * @param mirror  what metal mirrors here: { env, soft }
   * @param light   the light on him; this place's writes into the same numbers
   * @param look    the place's own look, see dojo.mjs
   */
  constructor(R, world, data, mirror, light, look) {
    super({ ...data, gain: look.gain });
    const { meta, numbers, pictures } = data;
    Object.assign(this, { world, mirror, look, name: look.name });
    this.stock = world;
    this.group.visible = false;
    world.scene.add(this.group);
    /** What is put in with the page's own axes. */
    this.live = new THREE.Group();
    this.live.rotation.x = Math.PI / 2;
    this.group.add(this.live);
    const { az, el } = look.sun;
    const [a, e] = [az, el].map((v) => (v * Math.PI) / 180);
    /** From anywhere here to the sun. */
    this.sun = new V(
      Math.sin(a) * Math.cos(e),
      Math.sin(e),
      -Math.cos(a) * Math.cos(e),
    );
    const { color, strength } = look.sun;
    /** What the light on him is told: see enter() in game.mjs. */
    this.beam = { color, strength, gain: look.himGain ?? 0.8 };
    this.u = {
      ...world.u,
      eve: { value: 0 },
      wet: { value: 0 },
      snow: { value: 0 },
      envm: { value: mirror.soft.texture },
      envK: { value: 1 },
      low: { value: look.low ?? -99 },
      gate: { value: 0 },
      gone: { value: new M4().makeScale(0, 0, 0).setPosition(9, 9, 9) },
      hearth: { value: none() },
      sunMap: { value: null },
      sunMat: { value: new M4() },
      sunW: { value: this.sun },
      sunTone: { value: new V(...color).multiplyScalar(look.shine ?? 1) },
      sunC: { value: new V(...color).multiplyScalar(strength / Math.PI) },
      airA: { value: new V(...look.air[0]) },
      airB: { value: new V(...look.air[1]) },
      far_: { value: new V(...(look.farAir?.k ?? [0, 0, 42])) },
      farS: { value: new V(...(look.farAir?.side ?? [0, 0, 0])) },
      farB: { value: new V(...(look.farAir?.base ?? [0, 0, 0])) },
      ...look.uniforms?.(),
    };
    this.shapes();
    this.grow();
    if (look.petals) this.drift(look.petals);
    this.sky(pictures);
    this.shadows(R);

    this.ground = new Ground(numbers.ground, meta.ground);
    Object.assign(this.ground, {
      fence: [],
      low: meta.ground.base,
      name: look.name,
    });
    this.light = new Light({ amb: meta.amb, vis: null }, numbers, strength);
    this.light.u = light.u;
    this.light.gain = light.gain;
    this.light.sunAt = (x, y, z) => this.sunny(x, y, z);
    this.light.toSun = this.sun;
    this.fog = new THREE.ShaderMaterial({
      vertexShader: S.fsV,
      fragmentShader: S.siteFogF,
      uniforms: {
        tD: { value: null },
        inv: { value: new M4() },
        cam: { value: new V() },
        frame: { value: 0 },
        more: { value: 1 },
        thick: { value: look.haze.thick },
        low: { value: look.haze.low },
        deep: { value: look.haze.deep },
        sun: { value: new V(...look.haze.sun) },
        amb: { value: new V(...look.haze.amb) },
        sunMap: this.u.sunMap,
        sunMat: this.u.sunMat,
        sunW: this.u.sunW,
        far_: this.u.far_,
        farS: this.u.farS,
        farB: this.u.farB,
      },
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
  }

  material(vertexShader, fragmentShader, uniforms = {}, options = {}) {
    return super.material(vertexShader, fragmentShader, uniforms, {
      defines: { SITE: 1, ...this.look.defines },
      ...options,
    });
  }

  /**
   * The light from six sides at a single thing that was measured by name: the
   * third mask, the top of the tower. Else that of the map at x, z.
   */
  sixAt(name, i = 0, x = 0, z = 0) {
    const six = Array.from({ length: 6 }, () => new V());
    const row = this.meta.at?.[name]?.[i];
    if (row) six.forEach((v, k) => v.fromArray(row, k * 3));
    else this.light.sides(x, z, six);
    return six;
  }

  /** From the place's Blender axes (x east, y north, z up) to the page's. */
  place(x, y, z = 0) {
    return new V(x, z, -y);
  }

  shapes() {
    const { solid = [] } = this.look;
    this.hard = [];
    for (const name of Object.keys(this.meta.M)) {
      if (name === "pano") continue;
      const m = this.baked(name, {
        // the ground is never in the way of the lens
        gate: { value: solid.includes(name) ? -1 : 0 },
      });
      const list = this.squares(this.shape(name), m, 12);
      this.hard.push(...list);
    }
    this.hard.push(
      ...this.squares(
        this.shape("corner"),
        this.material(S.cornerV, S.cornerF),
        12,
      ),
    );
  }

  /** Petals in the air round him. */
  drift(n) {
    const g = new THREE.InstancedBufferGeometry();
    const petal = this.world.shape("petal0");
    g.index = petal.index;
    for (const key in petal.attributes)
      g.setAttribute(key, petal.attributes[key]);
    const roll = (i, k) =>
      (Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1;
    const a = new Float32Array(n * 4);
    const b = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      a.set(
        [roll(i, 1) * 18, roll(i, 2) * 18, Math.abs(roll(i, 3)) * 6, 1],
        i * 4,
      );
      a[i * 4 + 3] = 0.75 + 0.5 * Math.abs(roll(i, 4));
      b.set([roll(i, 5) * 3, roll(i, 6) * 3, roll(i, 7) * 3], i * 4);
      b[i * 4 + 3] = Math.abs(roll(i, 8));
    }
    g.setAttribute("iA", new THREE.InstancedBufferAttribute(a, 4));
    g.setAttribute("iB", new THREE.InstancedBufferAttribute(b, 4));
    g.instanceCount = n;
    this.flurry = this.add(
      g,
      this.material(S.airV, S.plantF, {
        lo: { value: new V(0.86, 0.55, 0.62) },
        hi: { value: new V(0.97, 0.84, 0.87) },
        gain: { value: this.gain.air },
        kind: { value: 1 },
      }),
      { layer: 1 },
    );
  }

  sky(pictures) {
    const { pano } = pictures;
    const [lo, hi, x, y, z] = this.meta.pano;
    for (const t of [pano, pictures.mask, pictures.sky])
      if (t) t.wrapS = THREE.RepeatWrapping;
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(90, 48, 24),
      this.material(
        S.domeV,
        this.look.sky ?? S.farF,
        {
          map: { value: pano },
          M: { value: this.meta.M.pano },
          view: { value: new THREE.Vector2(lo, hi) },
          from: { value: new THREE.Vector4(x, z, -y, this.look.far ?? 60) },
          farMap: { value: this.farMap() },
          mask: { value: pictures.mask },
          air: { value: pictures.sky },
          airM: { value: this.meta.air ?? 1 },
        },
        { depthWrite: !!this.look.sky },
      ),
    );
    this.dome.frustumCulled = false;
    // a sky of its own costs more: it is drawn last, where nothing stands before it
    this.dome.renderOrder = this.look.sky ? 5 : -10;
    this.group.add(this.dome);
  }

  /** How far off everything in the picture of the distance is, if it says so. */
  farMap() {
    if (!this.meta.far) return null;
    const [w, h] = this.meta.far;
    const n = w * h;
    const from = new Uint8Array(this.numbers.far);
    const v = new Int32Array(n);
    const to = new Uint16Array(n);
    // each number says how far it is from what the ones before it foretell; it's
    // written from the top, the card reads from the bottom
    for (let y = 0, i = 0; y < h; y++)
      for (let x = 0; x < w; x++, i++) {
        v[i] = ((from[i] | (from[n + i] << 8)) << 16) >> 16;
        if (x) v[i] += v[i - 1];
        if (y) v[i] += v[i - w];
        if (x && y) v[i] -= v[i - w - 1];
        to[(h - 1 - y) * w + x] = THREE.DataUtils.toHalfFloat(v[i] / 1152 - 3);
      }
    const t = new THREE.DataTexture(
      to,
      w,
      h,
      THREE.RedFormat,
      THREE.HalfFloatType,
    );
    t.wrapS = THREE.RepeatWrapping;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.unpackAlignment = 1;
    t.needsUpdate = true;
    return t;
  }

  // What stands in the sun's way: drawn once, seen from the sun, and kept here
  // as numbers too, for the light on him.
  shadows(R) {
    const { x0, x1, y0, y1, z0, z1, size } = this.look.cast;
    const eye = new THREE.OrthographicCamera();
    const mid = this.place((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    eye.position.copy(mid).addScaledVector(this.sun, 60);
    eye.lookAt(mid);
    eye.updateMatrixWorld(true);
    // as wide and as high as all of it is, seen from there
    const box = new THREE.Box3();
    for (const x of [x0, x1])
      for (const y of [y0, y1])
        for (const z of [z0, z1])
          box.expandByPoint(
            this.place(x, y, z).applyMatrix4(eye.matrixWorldInverse),
          );
    Object.assign(eye, {
      left: box.min.x,
      right: box.max.x,
      bottom: box.min.y,
      top: box.max.y,
      near: -box.max.z - 30,
      far: -box.min.z + 2,
    });
    eye.updateProjectionMatrix();
    const [w, h] = size;
    const map = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.UnsignedByteType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
    });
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
    R.setRenderTarget(map);
    R.setClearColor(0xffffff, 1);
    R.clear();
    R.render(scene, eye);
    const pixels = new Uint8Array(w * h * 4);
    R.readRenderTargetPixels(map, 0, 0, w, h, pixels);
    R.setRenderTarget(null);
    R.setClearColor(clear, alpha);
    flat.dispose();
    this.map = map;
    this.seen = { w, h, pixels };
    this.u.sunMap.value = map.texture;
    this.u.sunMat.value
      .makeScale(0.5, 0.5, 0.5)
      .setPosition(0.5, 0.5, 0.5)
      .multiply(eye.projectionMatrix)
      .multiply(eye.matrixWorldInverse);
  }

  /** How much of the sun reaches a point: 0 or 1. */
  sunny(x, y, z) {
    const v = (this.v3 ??= new V())
      .set(x, y, z)
      .addScaledVector(this.sun, 0.3)
      .applyMatrix4(this.u.sunMat.value);
    const { w, h, pixels } = this.seen;
    if (v.x < 0 || v.y < 0 || v.x >= 1 || v.y >= 1) return 1;
    const o = (Math.floor(v.y * h) * w + Math.floor(v.x * w)) * 4;
    // as the card packs a depth into four bytes
    const d =
      (pixels[o] / 255) * (255 / 256) +
      (pixels[o + 1] / 255) * (255 / 256 / 256) +
      (pixels[o + 2] / 255) * (255 / 256 / 65536) +
      pixels[o + 3] / 255 / 16777216;
    return v.z < d + 0.0015 ? 1 : 0;
  }

  show(on) {
    this.group.visible = on;
  }

  see(camera) {
    super.see(camera, this.world.u.thin.value);
  }

  dispose() {
    this.group.removeFromParent();
    super.dispose();
    for (const t of Object.values(this.mirror)) t.dispose();
    this.map.dispose();
    this.distant?.dispose();
    this.fog.dispose();
  }
}
