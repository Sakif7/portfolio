// The hall under the workshop: a nave of black gates, at its end the big
// machine before a round window into the deep of the pond. A place of its own,
// with its own shapes, light and map, fetched when he first goes down.
//
// It stands where the garden stands (never both at once), its floor at 0. The
// hall's own axes: x to the right, y along it from the lift to the machine.
import * as THREE from "three";
import { fish, KOI } from "./games/koi.mjs";
import { Machines } from "./games/arcade.mjs";
import { solid } from "./games/facets.mjs";
import { Ground } from "./ground.mjs";
import { Light } from "./him.mjs";
import { geometry, read, texture } from "./load.mjs";
import { Screens } from "./screens.mjs";
import * as S from "./shaders.mjs";
import { Vault } from "./vault.mjs";

const { Vector3: V, Matrix4: M4 } = THREE;
const SHEETS = [
  "hall",
  "works",
  "rock",
  "giant",
  "floor",
  "vault",
  "vrock",
  "vfloor",
];
const NUMBERS = ["geo", "ground", "amb", "env", "live", "show"];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** Everything the hall is made of. */
export async function loadHall({ base, signal, half, aniso, get = read }) {
  const from = `${base}hall/`;
  const meta = await (await fetch(`${from}meta.json`, { signal })).json();
  const [numbers, files] = await Promise.all([
    Promise.all(NUMBERS.map((n) => get(`${from}${n}.bin`, undefined, signal))),
    Promise.all(SHEETS.map((n) => get(`${from}${n}.avif`, undefined, signal))),
  ]);
  const pictures = {};
  for (const [i, n] of SHEETS.entries()) {
    pictures[n] = await texture(files[i], { half, aniso });
    signal?.throwIfAborted();
  }
  return {
    meta,
    numbers: Object.fromEntries(NUMBERS.map((n, i) => [n, numbers[i]])),
    pictures,
  };
}

// The light behind the window: as far behind it, and as high, as in Blender.
const LAMP = { back: 16, up: 9, near: 15, far: 46 };
/** How far the big machine's lamps burn while nobody sits in it. */
export const ASLEEP = 0.13;
/** What it does to him: its colour, and how strong it is. */
export const BEAM = { color: [0.52, 0.86, 1], strength: 5.2, gain: 1.25 };

export class Hall {
  /**
   * @param world  the garden: its shaders and what they are told
   * @param data   from loadHall()
   * @param mirror what metal mirrors down here: { env, soft }
   * @param light  the light on him; the hall's writes into the same places
   * @param o      font: for the screens; words: see Screens
   */
  constructor(R, world, { meta, numbers, pictures }, mirror, light, o) {
    Object.assign(this, { world, meta, pictures, mirror, beam: BEAM });
    /** Its floor shows what stands on it. */
    this.mirrors = true;
    this.film = { glow: 0.105, vig: 0.6 };
    this.group = new THREE.Group();
    this.group.visible = false;
    world.scene.add(this.group);
    // the solids came from Blender: x east, y north, z up
    this.solids = new THREE.Group();
    this.solids.rotation.x = -Math.PI / 2;
    this.group.add(this.solids);
    // and what is put in here lies in the hall's own axes: x, up, -y
    const [x, y] = meta.at;
    this.own = new THREE.Group();
    this.own.position.set(x, 0, -y);
    this.own.rotation.y = meta.turn;
    this.group.add(this.own);
    this.group.updateMatrixWorld(true);
    this.sin = Math.sin(meta.turn);
    this.cos = Math.cos(meta.turn);

    const none = new THREE.Data3DTexture(new Uint8Array(1), 1, 1, 1);
    none.format = THREE.RedFormat;
    none.needsUpdate = true;
    this.none = none;
    const [wx, wy, wz] = meta.window.local;
    this.lampAt = this.place(wx, wy + LAMP.back, wz + LAMP.up);
    this.win = this.place(wx, wy, wz);
    /** What its shaders are told, and everything live down here as well. */
    this.u = {
      vis: { value: none },
      eve: { value: 0 },
      envm: { value: mirror.soft.texture },
      envK: { value: 1 },
      low: { value: -0.004 },
      gate: { value: 0 },
      nave: {
        value: new THREE.Vector4(x, -y, -this.sin, -this.cos),
      },
      /** How far the lamps are on, from the lift to the machine. */
      bays: { value: [1, 1, 1, 1, 1] },
      /** How far the window is lit. */
      open_: { value: 1 },
      ember: { value: 1 },
      wakes: { value: 1 },
      facet: { value: 0 },
      /** A wall the lens looks through: which way, how far, from what height. */
      away: { value: new THREE.Vector4(1, 0, -1e5, 0) },
      board: { value: new V(-1e5, 0, 0) },
      lampMap: { value: null },
      lampMat: { value: new M4() },
    };
    this.shapes(numbers.geo);
    this.water(wx, wy, wz, meta.window.r);
    this.panes(wx, wy, wz, meta.window.r);
    this.shadows(R);
    this.screens = new Screens(this, o.font, o.words);
    this.machines = new Machines(this);

    this.ground = new Ground(numbers.ground, meta.ground);
    Object.assign(this.ground, { fence: [], low: 0, name: "hall" });
    this.light = new Light(
      { amb: meta.amb, vis: null },
      numbers,
      BEAM.strength,
    );
    this.light.u = light.u;
    this.light.gain = light.gain;
    this.light.sunAt = (a, b, c) => this.lit(a, b, c);
    // what stands still down here is lit from all sides, not by the beam
    const still = this.light.still.bind(this.light);
    this.light.still = (a, b, c) => still(a, b, c, 0);
    this.fog = new THREE.ShaderMaterial({
      vertexShader: S.fsV,
      fragmentShader: S.hallFogF,
      uniforms: {
        tD: { value: null },
        inv: { value: new M4() },
        cam: { value: new V() },
        frame: { value: 0 },
        more: { value: 1 },
        time: world.u.time,
        lampAt: { value: this.lampAt },
        win: { value: this.win },
        nave: this.u.nave,
        bays: this.u.bays,
        open_: this.u.open_,
        lampMap: this.u.lampMap,
        lampMat: this.u.lampMat,
      },
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    this.start = null;
    /** The dock behind the lift, and what can be shot at there. */
    this.vault = new Vault(this, numbers);
    this.targets = [this.vault.range];
    /** What is at work there, once it's here: see lab.mjs. */
    this.lab = null;
  }

  /** From the hall's axes to the page's. */
  place(x, y, z = 0) {
    const [a, b] = this.meta.at;
    return new V(
      a + x * this.cos - y * this.sin,
      z,
      -(b + x * this.sin + y * this.cos),
    );
  }
  /** Something about the big machine, at so many metres above the floor. */
  dock(x = 0, y = 0, z = 0) {
    return this.place(x, this.meta.dock.y + y, z);
  }

  /** What can be used down here, but for the lift. */
  spots() {
    const [x, y] = this.meta.kit.local;
    const [sx, sy] = this.meta.screen.local;
    return [
      {
        id: "titan",
        at: this.dock(0, -1.9, 1.3),
        top: this.dock(0, -1.75, 2.25),
        reach: 1.75,
      },
      {
        id: "code",
        at: this.place(sx - 0.3, sy, 1.3),
        top: this.place(sx - 0.2, sy, 1.9),
        reach: 1.25,
      },
      {
        id: "kit",
        at: this.place(x + 0.2, y, 1.1),
        top: this.place(x + 0.1, y + 0.1, 1.62),
        reach: 1.3,
      },
      ...this.meta.arcades.map(([ax, ay], i) => ({
        id: ["run-game", "pond-game"][i],
        at: this.place(ax - 0.1, ay, 1.2),
        top: this.place(ax - 0.25, ay, 1.95),
        reach: 0.98,
      })),
    ].map((s) => ({ ...s, where: "hall" }));
  }
  /** Which way something looks that looks along the hall (turn: to its left, in degrees). */
  heading(turn = 0) {
    return Math.atan2(-this.sin, -this.cos) + (turn * Math.PI) / 180;
  }

  /**
   * Takes out of the picture what is further to the left than x and higher
   * than h; and a board that sticks out to x2 between the heights a and b.
   */
  cut(x = null, h = 0, [x2, a, b] = [null, 0, 0]) {
    const o = this.place(0, 0);
    const e = this.place(1, 0).sub(o);
    const { away, board } = this.u;
    const at = (v) => (v === null ? -1e5 : e.x * o.x + e.z * o.z + v);
    away.value.set(e.x, e.z, at(x), h);
    board.value.set(at(x2), a, b);
  }

  material(vertexShader, fragmentShader, uniforms = {}, options = {}) {
    return this.world.material(
      vertexShader,
      fragmentShader,
      { ...this.u, ...uniforms },
      { defines: { HALL: 1 }, ...options },
    );
  }

  add(g, m, { to = this.solids, layer = 0, order = 0 } = {}) {
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = false;
    o.layers.set(layer);
    o.renderOrder = order;
    to.add(o);
    return o;
  }

  shapes(buffer) {
    /** The big machine's own lamps: it sleeps until somebody climbs in. */
    this.rests = { value: ASLEEP };
    const { meta, pictures } = this;
    const baked = (map, more = {}) =>
      this.material(S.bakedV, S.bakedF, {
        map: { value: pictures[map] },
        M: { value: meta.M[map] },
        eveMap: { value: null },
        eveM: { value: 1 },
        ...more,
      });
    const shape = (name) => geometry(meta, buffer, name);
    // the rock is behind everything and never in the way
    this.add(shape("rock"), baked("rock", { gate: { value: -1 } }));
    this.add(shape("hall"), baked("hall"));
    this.add(shape("works"), baked("works"));
    this.giant = this.add(
      shape("giant"),
      baked("giant", {
        gate: { value: -1 },
        wakes: this.rests,
        facet: { value: 0.75 },
      }),
    );
    this.floor = this.add(
      shape("floor"),
      this.material(S.bakedV, S.slabF, {
        map: { value: pictures.floor },
        M: { value: meta.M.floor },
        refl: { value: null },
      }),
      { layer: 1 },
    );
    // the dock behind the lift: its walls, its rock, and a floor that mirrors
    this.add(shape("vault"), baked("vault"));
    this.add(shape("vrock"), baked("vrock", { gate: { value: -1 } }));
    this.add(
      shape("vfloor"),
      this.material(
        S.bakedV,
        S.slabF,
        {
          map: { value: pictures.vfloor },
          M: { value: meta.M.vfloor },
          refl: this.floor.material.uniforms.refl,
          mid: { value: this.place(0, -11.6, 0) },
        },
        { defines: { HALL: 1, ROUND: 1 } },
      ),
      { layer: 1 },
    );
    // the cage brings its own lamp along
    this.cage = this.add(
      shape("cage"),
      baked("hall", { bays: { value: [1.3, 1, 1, 1, 1] } }),
    );
    this.glass = shape("glass").toNonIndexed();
    this.glass.computeVertexNormals();
    this.cases = shape("vglass").toNonIndexed();
    this.cases.computeVertexNormals();
  }

  // the deep of the pond behind the window, and what swims there
  water(x, y, z, r) {
    const water = new THREE.Group();
    water.position.set(x, z, -y);
    this.own.add(water);
    // half a globe of it: the hall is on the other side of the glass
    const dome = new THREE.SphereGeometry(11, 24, 24, Math.PI, Math.PI);
    dome.scale(1, 0.72, 1);
    this.add(
      dome,
      this.material(
        S.deepV,
        S.deepF,
        { hole: { value: r + 0.12 } },
        { side: THREE.DoubleSide },
      ),
      { to: water },
    );
    // the rim of the hole goes a little way into the water
    const rim = this.add(
      new THREE.CylinderGeometry(r + 0.03, r + 0.03, 0.7, 72, 1, true).rotateX(
        Math.PI / 2,
      ),
      new THREE.ShaderMaterial({
        vertexShader: S.deepV,
        fragmentShader:
          "uniform float open_; varying vec3 vP; void main() { float up = clamp(vP.y / 3.9 * .5 + .5, 0., 1.); gl_FragColor = vec4(mix(vec3(.004, .010, .012), vec3(.03, .05, .055), 1. - up) * open_, 1.); }",
        uniforms: { open_: this.u.open_ },
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
      { to: water },
    );
    rim.position.z = -0.35;
    this.koi = [
      // which, how long, how deep behind the glass, how high, how wide it swims, how fast, when
      [0, 1.7, 1.1, 1.5, 6.4, 0.42, 0],
      [2, 1.35, 1.8, -0.9, 6.0, -0.36, 2.4],
      [5, 1.95, 2.6, 0.2, 7.0, 0.3, 4.4],
      [1, 1.15, 1.4, 2.6, 5.6, -0.45, 1.2],
      [4, 1.5, 3.4, -2.2, 6.8, 0.26, 3.4],
      [3, 1.25, 3.9, 1.0, 6.6, -0.3, 5.3],
      [0, 0.95, 4.6, 3.1, 6.2, 0.34, 0.7],
    ].map(([kind, long, deep, high, wide, speed, from], i) => {
      const m = this.add(
        solid(fish(KOI[kind])),
        this.material(S.farKoiV, S.farKoiF, {
          beat: { value: 2.6 + Math.abs(speed) * 4 },
          ph: { value: i * 1.9 },
          away: { value: clamp(0.08 + deep * 0.15, 0, 0.8) },
        }),
        { to: water },
      );
      m.scale.setScalar(long);
      return { m, deep, high, wide, speed, from };
    });
    const quad = new THREE.InstancedBufferGeometry();
    const flat = new THREE.PlaneGeometry(2, 2);
    quad.index = flat.index;
    quad.setAttribute("position", flat.attributes.position);
    const n = 150;
    const at = new Float32Array(n * 4).map((_, i) => {
      const u = ((i * 0.61803) % 1) * 2 - 1;
      return i % 4 === 0
        ? u * 4.4
        : i % 4 === 2
          ? -0.4 - 4.5 * ((i * 0.377) % 1)
          : (i * 0.7548) % 1;
    });
    quad.setAttribute("iA", new THREE.InstancedBufferAttribute(at, 4));
    quad.instanceCount = n;
    this.add(
      quad,
      this.material(
        S.moteV,
        S.moteF,
        {},
        {
          transparent: true,
          depthWrite: false,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneFactor,
        },
      ),
      { to: water, layer: 1, order: 6 },
    );
    this.sea = water;
  }

  panes(x, y, z, r) {
    const clear = (haze, dull = 0) =>
      this.material(
        S.paneV,
        S.paneF,
        { haze: { value: haze }, dull: { value: dull } },
        {
          transparent: true,
          depthWrite: false,
          premultipliedAlpha: true,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneMinusSrcAlphaFactor,
        },
      );
    const round = this.add(new THREE.CircleGeometry(r, 72), clear(0.06), {
      to: this.own,
      layer: 1,
      order: 7,
    });
    round.position.set(x, z, -y);
    this.add(this.glass, clear(0.02), { layer: 1, order: 7 });
    this.add(this.cases, clear(0.012, 1), { layer: 1, order: 8 });
  }

  // What stands in the way of the light from the window: drawn once, seen from
  // the light, and kept here as numbers too, for the light on him.
  shadows(R) {
    const size = 1024;
    const map = new THREE.WebGLRenderTarget(size, size, {
      type: THREE.UnsignedByteType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
    });
    const eye = new THREE.PerspectiveCamera(
      (2 *
        Math.atan(this.meta.window.r / Math.hypot(LAMP.back, LAMP.up)) *
        180 *
        1.06) /
        Math.PI,
      1,
      LAMP.near,
      LAMP.far,
    );
    eye.position.copy(this.lampAt);
    eye.lookAt(this.win);
    eye.updateMatrixWorld(true);
    eye.layers.enable(1);
    const { scene } = this.world;
    const seen = scene.children.filter((o) => o.visible && !o.isLight);
    for (const o of seen) o.visible = false;
    const shown = [];
    this.group.visible = true;
    this.group.traverse((o) => {
      if (
        o.isMesh &&
        (o.material.transparent ||
          o === this.floor ||
          this.sea.getObjectById(o.id))
      ) {
        shown.push(o);
        o.visible = false;
      }
    });
    const depth = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      side: THREE.DoubleSide,
    });
    const clear = R.getClearColor(new THREE.Color());
    const alpha = R.getClearAlpha();
    R.setRenderTarget(map);
    R.setClearColor(0xffffff, 1);
    R.clear();
    scene.overrideMaterial = depth;
    const { enabled } = R.shadowMap;
    R.shadowMap.enabled = false;
    R.render(scene, eye);
    scene.overrideMaterial = null;
    R.shadowMap.enabled = enabled;
    const pixels = new Uint8Array(size * size * 4);
    R.readRenderTargetPixels(map, 0, 0, size, size, pixels);
    R.setRenderTarget(null);
    R.setClearColor(clear, alpha);
    for (const o of [...seen, ...shown]) o.visible = true;
    this.group.visible = false;
    depth.dispose();
    this.map = map;
    this.far = { size, pixels };
    this.u.lampMap.value = map.texture;
    this.u.lampMat.value
      .makeScale(0.5, 0.5, 0.5)
      .setPosition(0.5, 0.5, 0.5)
      .multiply(eye.projectionMatrix)
      .multiply(eye.matrixWorldInverse);
  }

  /** How much of the light from the window reaches a point: 0 or 1. */
  lit(x, y, z) {
    const v = (this.v4 ??= new THREE.Vector4())
      .set(x, y, z, 1)
      .applyMatrix4(this.u.lampMat.value);
    const [a, b, c] = [v.x / v.w, v.y / v.w, v.z / v.w];
    if (v.w < 0 || a < 0 || b < 0 || a >= 1 || b >= 1) return 0;
    const { size, pixels } = this.far;
    const o = (Math.floor(b * size) * size + Math.floor(a * size)) * 4;
    // as the card packs a depth into four bytes
    const d =
      (pixels[o] / 255) * (255 / 256) +
      (pixels[o + 1] / 255) * (255 / 256 / 256) +
      (pixels[o + 2] / 255) * (255 / 256 / 65536) +
      pixels[o + 3] / 255 / 16777216;
    return c < d + 0.0012 ? this.u.open_.value : 0;
  }

  /** From him to the light. */
  toLamp(p, out) {
    return out.subVectors(this.lampAt, p).normalize();
  }

  show(on) {
    this.group.visible = on;
  }

  /** Dark, but for what burns by itself. */
  dark() {
    this.u.bays.value.fill(0);
    this.u.open_.value = 0;
    this.start = null;
  }
  /** One row of lamps after the other, the window last. click(i): each one's sound. */
  wake(click = () => {}) {
    this.start = 0;
    this.click = click;
    this.heard = 0;
  }
  /** All of it at once. */
  bright() {
    this.start = null;
    this.u.bays.value.fill(1);
    this.u.open_.value = 1;
  }

  /** him: where he is. */
  update(t, dt, him) {
    const [ax, ay] = this.meta.arcades[0];
    this.machines.update(dt, him.distanceTo(this.place(ax, ay + 0.5, 0)));
    if (this.start !== null) {
      this.start += dt;
      const { bays, open_ } = this.u;
      const ON = [0, 0.75, 1.35, 1.95, 2.55];
      for (let i = 0; i < 5; i++) {
        const u = this.start - ON[i];
        if (u > 0 && this.heard <= i) {
          this.heard = i + 1;
          this.click(i);
        }
        // a tube: it catches, drops, and stays
        bays.value[i] =
          u <= 0
            ? 0
            : u < 0.05
              ? 0.8
              : u < 0.11
                ? 0.15
                : u < 0.16
                  ? 0.9
                  : u < 0.21
                    ? 0.35
                    : Math.min(1, 0.75 + (u - 0.21) * 0.9);
      }
      const w = this.start - 3.1;
      if (w > 0 && this.heard === 5) {
        this.heard = 6;
        this.click(5);
      }
      open_.value = w <= 0 ? 0 : 1 - Math.exp(-w * 1.5);
      if (this.start > 7) this.bright();
    }
    this.screens.update(this.u.bays.value);
    this.vault.update(t, dt, him);
    const { power, open, reach, chosen } = this.vault;
    const { mid } = this.screens;
    const eye = him.distanceTo(
      mid.mesh.getWorldPosition((this.at ??= new V())),
    );
    const state = { power: power.value, open, reach, ...chosen };
    this.screens.show(dt, state, eye);
    this.lab?.update(dt, him);
    for (const k of this.koi) {
      // across the window, out of sight, and back the other way
      const a = t * k.speed * 0.52 + k.from;
      const turn = Math.sin(a);
      k.m.position.set(
        turn * k.wide,
        k.high + 0.35 * Math.sin(t * 0.21 + k.from * 3),
        -k.deep - 0.7 * Math.cos(a) * Math.sign(k.speed),
      );
      const goes = Math.cos(a) * k.speed;
      k.m.rotation.set(
        0,
        goes > 0 ? 0 : Math.PI,
        0.09 * Math.sin(t * 0.33 + k.from),
      );
      k.m.rotation.y +=
        0.5 *
        Math.PI *
        (1 - Math.min(1, Math.abs(Math.cos(a)) * 3)) *
        (goes > 0 ? 1 : -1);
    }
  }

  dispose() {
    this.screens.dispose();
    this.vault.dispose();
    this.lab?.dispose();
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      o.material.dispose();
    });
    for (const t of Object.values(this.pictures)) t.dispose();
    for (const t of Object.values(this.mirror)) t.dispose();
    this.none.dispose();
    this.map.dispose();
    this.fog.dispose();
  }
}
