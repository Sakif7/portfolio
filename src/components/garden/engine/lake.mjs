// The lake behind the garden, always by night: the great gate in the water,
// seven stone lanterns that nobody has lit for a long time, an islet with an
// old cherry tree, and the jetty on the garden's side.
import * as THREE from "three";
import { bank } from "./bank.mjs";
import { Boat } from "./boat.mjs";
import { Floats } from "./floats.mjs";
import { OUTSIDE } from "./follow.mjs";
import * as L from "./lake-shaders.mjs";
import { heading } from "./places.mjs";
import { Site } from "./site.mjs";
import { Spray } from "./spray.mjs";
import { Water } from "./water.mjs";

const { Vector3: V, Vector4: V4 } = THREE;
/** After the seven lanterns two more lights: the war machine's jets, and the boat's. */
const JET = 7;
const BOW = 8;
const LIGHTS = 9;
/** The same light it was built in: see Blender. Directions in degrees. */
const FAR = 52; // metres it may go from the middle, where the lake is open
const OPEN = 64; // and a boat
const LOOK = {
  name: "lake",
  sun: { az: 83, el: 20, color: [0.6, 0.76, 1], strength: 1.9 },
  shine: 0.8,
  himGain: 1,
  gain: { petal: 1, air: 1, grass: 1.5, tree: 1.1, far: 1 },
  petals: 0,
  air: [
    [0.03, 0.045, 0.08],
    [0.1, 0.13, 0.19],
  ],
  haze: {
    thick: 0.0042,
    low: -5.5,
    deep: 3.2,
    sun: [0.42, 0.56, 0.8],
    amb: [0.016, 0.025, 0.046],
  },
  farAir: {
    k: [0.01, 0.72, 40],
    side: [0.115, 0.15, 0.215],
    base: [0.04, 0.062, 0.108],
  },
  cast: {
    x0: -46,
    x1: 63,
    y0: -50,
    y1: 38,
    z0: -1,
    z1: 17,
    size: [2048, 1024],
  },
  low: -0.02,
  water: 0,
  solid: ["shore"],
  sky: L.nightF,
  defines: { FIRES: LIGHTS },
  uniforms: () => ({
    fires: {
      value: Array.from({ length: LIGHTS }, () => new V4(0, -99, 0, 0)),
    },
  }),
  film: { glow: 0.1, vig: 0.62 },
};
/** Where he comes in, and where he comes out in the garden: x, y, heading. */
const GATE = { in: [57.7, -32.7, 272], out: [-11.9, 2.6, 90] };
/** How far the lens may go on the bank: to the fences in the east and the north, and as far as the bank goes. */
const BANK = [
  [1, 0, 61.05 - OUTSIDE],
  [0, -1, -22.9 - OUTSIDE],
  [0, 1, 48 - OUTSIDE],
];
/** Where the boat lies: beside the end of the jetty, its bow to the lake. */
const BERTH = { x: 44.35, z: 29.84, yaw: heading(270) };
/** Where he is when he gets out of it: x, z, heading. */
const STEP = [44, 31, heading(0)];

export default class Lake extends Site {
  constructor(R, world, data, mirror, light, { lit = [], floats = [] } = {}) {
    super(R, world, data, mirror, light, LOOK);
    const { places } = data.meta;
    this.arrive = GATE.in;
    this.back = GATE.out;
    this.film = LOOK.film;
    this.ground.fence = BANK;
    this.behind = bank(this);
    /** Its water shows what stands over it. */
    this.mirrors = true;
    this.water = new Water(R, this, {
      rim: places.rim,
      mid: places.mid,
      tone: {
        deep: [0.0016, 0.0032, 0.0062],
        crest: [0.012, 0.03, 0.044],
        foam: [0.5, 0.6, 0.76],
      },
    });
    this.spray = new Spray(this);
    this.clock = 0;
    this.places = places;
    const [ix, iy, ir] = places.islet;
    /** What stands in the water: x, z, how thick. Over the stones it can fly. */
    this.posts = [
      ...places.gate.pillars.map(([x, y, r]) => [x, -y, r]),
      ...places.lanterns.map(({ at: [x, y], r }) => [x, -y, r * 0.75]),
      [ix, -iy, ir],
    ];
    this.stones = places.rocks
      .filter(([, , r]) => r > 0.8)
      .map(([x, y, r]) => [x, -y, r * 0.45 - 0.5]);
    /** The same for a rowing boat, as thick as it is, and the small ones too. */
    this.knobs = [
      ...places.gate.pillars.map(([x, y, r]) => [x, -y, r * 0.95]),
      ...places.lanterns.map(({ at: [x, y], r }) => [x, -y, r * 0.9]),
      ...places.rocks.map(([x, y, r]) => [x, -y, r * 0.8]),
      [ix, -iy, ir],
    ];
    this.lanterns = places.lanterns.map((o, i) => this.lantern(o, i));
    for (const i of lit) this.kindle(i, true);
    this.boat = new Boat(this, data.pictures.boat, BERTH);
    /** Where he stands on the jetty when he gets out of it. */
    this.ashore = STEP;
    this.floats = new Floats(this, floats);
  }

  /** Its water needs the picture seen from below. */
  reflect(texture) {
    this.water.u.refl.value = texture;
  }

  // ---- fire

  flame(at, size, kind, tone = [1, 0.5, 0.17]) {
    const u = {
      kind: { value: kind },
      k: { value: 0 },
      seed: { value: Math.random() * 50 },
      tone: { value: new V(...tone) },
      time: this.world.u.time,
    };
    const soft = {
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      toneMapped: false,
    };
    const fire = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        vertexShader: L.flameV,
        fragmentShader: L.flameF,
        uniforms: u,
        side: THREE.DoubleSide,
        ...soft,
      }),
    );
    fire.position.copy(at);
    fire.scale.setScalar(size);
    const h = { size: { value: size * 5 }, k: { value: 0 }, tone: u.tone };
    const glow = new THREE.Mesh(
      fire.geometry,
      new THREE.ShaderMaterial({
        vertexShader: L.haloV,
        fragmentShader: L.haloF,
        uniforms: h,
        ...soft,
      }),
    );
    glow.position.copy(at);
    for (const m of [fire, glow]) {
      m.frustumCulled = false;
      m.renderOrder = 6;
      m.visible = false;
    }
    return { fire, glow, u, h };
  }

  lantern({ at: [x, y], fire: [fx, fy, fz], r, k }, i) {
    const at = this.place(fx, fy, fz);
    const f = this.flame(at.clone().setY(at.y - 0.1 * k), 0.17 * k, 1);
    this.live.add(f.fire, f.glow);
    return { ...f, i, x, y, at, r, k, lit: false, now: 0 };
  }

  /** Lights one of them. at once: it has been burning all the time. */
  kindle(i, atOnce = false) {
    const o = this.lanterns[i];
    if (!o || o.lit) return;
    o.lit = true;
    if (atOnce) o.now = 1;
  }

  burn(dt) {
    const { fires } = this.u;
    for (const o of this.lanterns) {
      if (!o.lit) continue;
      // it flares up, then it burns quietly
      o.t = (o.t ?? (o.now ? 9 : 0)) + dt;
      o.now = Math.min(1, o.t * 1.6) * (1 + 1.5 * Math.exp(-o.t * 1.4));
      const w = this.clock * 7 + o.i * 13;
      const q = 0.9 + 0.07 * Math.sin(w) + 0.05 * Math.sin(w * 2.3 + 1);
      o.fire.visible = o.glow.visible = true;
      o.u.k.value = Math.min(1.6, o.now) * q;
      o.h.k.value = 0.16 * o.now * q;
      fires.value[o.i].set(o.at.x, o.at.y, o.at.z, 2.6 * o.now * q);
    }
  }

  /** The light of what the war machine flies with: red, that is less than nothing. */
  jet(at, k) {
    this.u.fires.value[JET].set(at.x, at.y - 0.4, at.z, -2.8 * k);
  }

  /** The light of the lantern at the boat's bow, or of the big cannons. */
  glim(at, k) {
    this.u.fires.value[BOW].set(at.x, at.y, at.z, k);
  }

  // ---- where something as large as the machine can go

  /** Metres from a point to the bank, over the water. */
  coast(x, z) {
    const { rim, mid } = this.places;
    const a = x - mid[0];
    const b = -z - mid[1];
    const at = ((Math.atan2(a, b) / (2 * Math.PI) + 1) % 1) * rim.length;
    const i = Math.floor(at);
    const [r0, r1] = [rim[i % rim.length], rim[(i + 1) % rim.length]];
    return r0 + (r1 - r0) * (at - i) - Math.hypot(a, b);
  }

  /** The same, but the lake ends where it isn't open any more. */
  shore(x, z) {
    const { mid } = this.places;
    const far = FAR - Math.hypot(x - mid[0], -z - mid[1]);
    return Math.min(this.coast(x, z), far);
  }

  /**
   * For someone who flies: beyond the bank there is only a picture, but for the
   * piece he can walk on. Which way that is, and how far he is over it.
   */
  ends(x, z) {
    if (this.ground.covers(x, z)) return null;
    const [a, b] = this.inward(x, z);
    return [-a, -b, 1.5 - this.coast(x, z)];
  }

  /** The way to where the bank is further away. */
  inward(x, z, how = (a, b) => this.coast(a, b)) {
    const nx = how(x + 0.5, z) - how(x - 0.5, z);
    const nz = how(x, z + 0.5) - how(x, z - 0.5);
    const l = Math.hypot(nx, nz) || 1;
    return [nx / l, nz / l];
  }

  /**
   * How something small that swims has to give way: which way, how far.
   * r: how thick it is
   */
  nudge(x, z, r) {
    const worst = [0, 0, 0];
    const push = (nx, nz, deep) => {
      if (deep > worst[2]) worst.splice(0, 3, nx, nz, deep);
    };
    const round = (a, b, wide) => {
      const d = Math.hypot(x - a, z - b);
      if (d < wide + r && d > 0.01)
        push((x - a) / d, (z - b) / d, wide + r - d);
    };
    for (const k of this.knobs) round(...k);
    const { a: land, b: end, w } = this.places.jetty;
    round(Math.max(end[0], Math.min(land[0], x)), -end[1], w / 2);
    const left = this.coast(x, z) - r;
    if (left < 1.4) push(...this.inward(x, z), 1.4 - left);
    const { mid } = this.places;
    const [a, b] = [x - mid[0], z + mid[1]];
    const far = Math.hypot(a, b);
    if (far > OPEN) push(-a / far, -b / far, far - OPEN);
    return worst;
  }

  /** How far from the great gate, and how far beside its middle. */
  passes(x, z) {
    const { rz } = this.places.gate;
    return [
      Math.abs(x * Math.sin(rz) + z * Math.cos(rz)),
      Math.abs(x * Math.cos(rz) - z * Math.sin(rz)),
    ];
  }

  /** How high above the bottom it may be: the rope of the great gate hangs low. */
  roof(x, z) {
    const [from, beside] = this.passes(x, z);
    return beside < 8 ? 2.2 + 1.5 * Math.max(0, from - 2) : 99;
  }

  /** And how high it has to be to get over it. */
  sill(x, z) {
    const [from, beside] = this.passes(x, z);
    return beside < 11.5 ? 17.4 - 1.4 * Math.max(0, from - 2.6) : 0;
  }

  /**
   * Keeps it off the shore, the pillars and the stones.
   * wide: how thick it is; over: it is above the stones
   */
  keepOff(p, v, wide, over) {
    const push = (nx, nz, deep) => {
      p.x += nx * deep;
      p.z += nz * deep;
      const into = v.x * nx + v.z * nz;
      if (into >= 0) return;
      v.x -= nx * into;
      v.z -= nz * into;
    };
    for (const [x, z, r] of over
      ? this.posts
      : [...this.posts, ...this.stones]) {
      const [a, b] = [p.x - x, p.z - z];
      const d = Math.hypot(a, b);
      if (d < r + wide && d > 0.01) push(a / d, b / d, r + wide - d);
    }
    const left = this.shore(p.x, p.z);
    if (left < 9) {
      const way = this.inward(p.x, p.z, (a, b) => this.shore(a, b));
      push(...way, (9 - left) * 0.5);
    }
  }

  spots() {
    return [
      {
        id: "way-garden",
        at: this.place(61.25, -32.9, 2.6),
        top: this.place(61.2, -32.9, 3.5),
        reach: 1.35,
        goal: [60.55, -32.9, heading(90)],
      },
      {
        id: "boat",
        at: this.place(44.0, -30.5, 1.3),
        top: this.place(44.0, -30.3, 2.1),
        reach: 1.5,
      },
    ].map((s) => ({ ...s, where: this.name }));
  }

  /** A shot goes into the water. k: how hard. */
  splash(at, k) {
    this.water.stir(at.x, at.z, 0.35 + 0.25 * k, 0, 0, 0.7, -26 * k);
    this.spray.splash(at.x, at.z, 0.12 + 0.08 * k, 0.6 + 0.6 * k, 20 + 18 * k);
  }

  see(camera) {
    super.see(camera);
    this.behind.see(camera);
  }

  show(on) {
    super.show(on);
    this.boat?.show(on);
  }

  update(t, dt) {
    this.clock += dt;
    this.burn(dt);
    // on the boat a game says where it goes: see games/boat.mjs
    if (this.boat.moored) this.boat.update(dt);
    this.floats.update(dt);
    this.water.update(dt);
    this.spray.update(dt);
  }

  dispose() {
    this.boat.dispose();
    this.floats.dispose();
    this.water.dispose();
    this.spray.dispose();
    for (const o of this.lanterns) {
      o.fire.geometry.dispose();
      o.fire.material.dispose();
      o.glow.material.dispose();
    }
    super.dispose();
  }
}
