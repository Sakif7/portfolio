// The festival street in front of the garden's great gate, always by night: a
// lane of stalls between old houses, and at its end a round square by the
// river with the drum tower. It has rained, so all of it is there twice.
import * as THREE from "three";
import { OUTSIDE } from "./follow.mjs";
import { Fireworks } from "./fireworks.mjs";
import { Tub } from "./goldfish.mjs";
import { MaskRack } from "./mask-rack.mjs";
import { loadPeople, People } from "./people.mjs";
import { texture } from "./load.mjs";
import { heading } from "./places.mjs";
import { Prizes } from "./prizes.mjs";
import * as S from "./shaders.mjs";
import { Site } from "./site.mjs";
import { Stands } from "./stands.mjs";
import * as P from "./street-shaders.mjs";
import { Town } from "./town.mjs";

const { Vector3: V } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/** What a shot out of his arm looks like when it opens. */
const CRIMSON = [1, 0.03, 0.07];
const WHITE = [1, 0.86, 0.82];
/** The same light it was built in: see Blender. Directions in degrees. */
const LOOK = {
  name: "street",
  sun: { az: 146, el: 40, color: [0.58, 0.74, 1], strength: 0.42 },
  shine: 0.5,
  himGain: 1,
  gain: { petal: 1, air: 1, bush: 0.7, tree: 1, far: 1 },
  petals: 150,
  air: [
    [0.09, 0.05, 0.034],
    [0.05, 0.055, 0.08],
  ],
  haze: {
    thick: 0.0062,
    low: -5.4,
    deep: 1.6,
    sun: [0.1, 0.13, 0.2],
    amb: [0.052, 0.027, 0.018],
  },
  cast: {
    x0: -15,
    x1: 15,
    y0: -15,
    y1: 55,
    z0: -1,
    z1: 11,
    size: [1536, 1536],
  },
  low: 0.03,
  solid: ["paving"],
  sky: P.townF,
  far: 82,
  defines: { FESTIVAL: 1, FIRES: 1 },
  uniforms: () => ({
    /** What the fireworks over the river throw onto everything. */
    flash: { value: new V() },
    /** A fire on the ground: where it is, how strong. */
    fires: { value: [new THREE.Vector4()] },
    /** The lanterns beat with the drum. */
    beat: { value: 1 },
  }),
  film: { glow: 0.1, vig: 0.62, bright: 1.6 },
};
/** Where he comes in, and where he comes out in the garden: x, y, heading. */
const GATE = { in: [0, 50.9, 180], out: [8.35, -11.2, 0] };
/** How far a stall's front stands from the middle of the lane. */
const FRONT = 2.65;
const LANTERN = 0.5;
/** The town from above: straight down on it, near and wide; its walls; what lies beyond. */
const SIGHTS = ["near", "top", "walls", "far"];
/**
 * Between the stalls the lens stays in the lane, for behind their signs it
 * would look over a counter; only when he has a stall at his back it steps in.
 */
const LANE = { from: -19.4, half: 1.85, back: 1.4 };

/** A place at a stall: along it, how far behind its front, the way one looks (0: at the visitor). */
const stall = (side, y, a, b, deg = 0) =>
  side < 0
    ? { x: -FRONT - b, z: y + a, deg: 90 + deg }
    : { x: FRONT + b, z: y - a, deg: 270 + deg };
const keeps = (...a) => ({ role: "keeps", ...stall(...a) });
const guest = (side, y, a, b, deg = 0) => stall(side, y, a, b, 180 + deg);
/** Everybody who is there. x: east, z: north, deg: the way they look. */
const PEOPLE = [
  // behind the stalls
  { ...keeps(-1, 42.4, 0.3, 0.98), move: "keep", mask: "noh", hair: "bun" },
  { ...keeps(-1, 37.6, 1.25, 0.86), move: "keep", mask: "hannya", hair: "bun" },
  { ...keeps(-1, 32.6, 0.35, 0.86), move: "cook", mask: "fox", hair: "band" },
  { ...keeps(-1, 27, -1.72, 0.5, 60), move: "fan", mask: "crow", hat: true },
  {
    ...keeps(-1, 22, -0.5, 1),
    move: "keep",
    mask: "blackfox",
    hair: "tail",
  },
  { ...keeps(1, 42.3, -0.1, 0.84), move: "grill", mask: "oni", hair: "band" },
  { ...keeps(1, 36.8, -1, 1.56), move: "cook", mask: "ashoni", hair: "band" },
  { ...keeps(1, 31.4, 0.3, 0.95), move: "keep", mask: "noh", hair: "tail" },
  { ...keeps(1, 26, 1.75, 0.98, -20), move: "keep", mask: "machine" },
  // before them
  { ...guest(-1, 42.4, -0.7, -0.75), move: "watch" },
  { ...guest(-1, 37.6, 1.2, -0.72, 8), move: "talk" },
  { ...stall(-1, 32.6, -0.95, -0.5), move: "sit", y: -0.045 },
  { ...stall(-1, 32.6, -0.3, -0.5, 12), move: "sit", y: -0.045 },
  { ...guest(-1, 22, 0.75, -0.7, -10), move: "idle", holds: "apple" },
  { ...guest(1, 42.3, 0.85, -0.72), move: "talk" },
  { ...guest(1, 36.8, -1.5, -0.4), move: "eat" },
  { ...guest(1, 36.8, -0.5, -0.4), move: "eat" },
  { ...guest(1, 31.4, -0.45, -0.7), move: "fan" },
  { ...guest(1, 26, -1.6, -0.72, -12), move: "idle" },
  // at the river
  { x: -7.5, z: -11.95, deg: 180, move: "watch" },
  { x: -6.8, z: -11.9, deg: 172, move: "watch", size: 0.9 },
  { x: 8.1, z: -11.7, deg: 185, move: "watch" },
  { x: 9, z: -11.3, deg: 196, move: "fan" },
  { x: -1.85, z: -11.33, deg: 180, move: "sit", y: -0.03 },
  // two who talk before the barrels, two at the wishes
  { x: -6.9, z: 11.1, deg: 250, move: "talk" },
  { x: -7.8, z: 10.8, deg: 70, move: "idle" },
  { x: 6.5, z: 11.35, deg: 0, move: "idle" },
  { x: 7.4, z: 11.3, deg: 12, move: "talk" },
  ...Array.from({ length: 13 }, (_, i) => ({ role: "walks", move: "walk", i })),
  ...Array.from({ length: 18 }, (_, i) => ({
    role: "dances",
    move: "dance",
    angle: (i / 18) * Math.PI * 2,
    late: (i % 3) * 0.05,
    r: 7.36,
  })),
].map((p, i) =>
  p.role === "walks"
    ? {
        ...p,
        dir: i % 2 ? 1 : -1,
        s: i * 11.3,
        holds: [null, "fan", "apple", null][i % 4],
        hat: i % 5 === 0,
      }
    : p,
);
/** The way those who walk about go round. */
const ROUTE = [
  [-1.25, 45],
  [-1.35, 38],
  [-1.2, 30],
  [-1.4, 22],
  [-1.7, 14.4],
  [-4.6, 10.1],
  [-9.2, 5.2],
  [-10.1, -1],
  [-9.3, -4.2],
  [-6.3, -7.9],
  [-3, -9.8],
  [3, -9.8],
  [6.3, -7.9],
  [9.3, -4.2],
  [10.1, -1],
  [9.2, 5.2],
  [4.6, 10.1],
  [1.7, 14.4],
  [1.4, 22],
  [1.2, 30],
  [1.35, 38],
  [1.25, 45],
];

/** Up on the tower the lanterns of the whole street shine from below. */
const SIX = [
  [0.3, 0.16, 0.085],
  [0.3, 0.16, 0.085],
  [0.34, 0.19, 0.11],
  [0.22, 0.12, 0.066],
  [0.24, 0.13, 0.08],
  [0.36, 0.19, 0.1],
];

/** What it needs beside its own files: those who are there. */
export const more = loadPeople;

export default class Street extends Site {
  constructor(R, world, data, mirror, light, tools, people) {
    super(R, world, data, mirror, light, LOOK);
    this.arrive = GATE.in;
    this.back = GATE.out;
    this.film = LOOK.film;
    /** Its wet stones show what stands over them. */
    this.mirrors = true;
    this.places = data.meta.places;
    this.clock = 0;
    this.hangs();
    this.writes();
    this.flags();
    this.river();
    this.people = new People(this, people, PEOPLE, ROUTE);
    // one walks round them, not through them
    this.ground.posts = this.people.all.map((p) => ({
      x: p.at.x,
      z: p.at.z,
      r: 0.2,
      on: true,
    }));
    this.ground.fence = [1, -1].map((x) => [x, 0, 99]);
    this.tub = new Tub(this, this.places.tub);
    const { sound, camera } = tools;
    /** From which side something is heard, -1 to 1. */
    const side = (x, z) => {
      const e = camera.matrixWorld.elements;
      const d = [x - e[12], z - e[14]];
      return (d[0] * e[0] + d[1] * e[2]) / (Math.hypot(...d) + 1);
    };
    this.stands = new Stands(this, ([x, y], far) =>
      sound.chime(side(x, -y) * 0.8, far),
    );
    this.sound = sound;
    this.prizes = new Prizes(this, this.places.shelves);
    this.rack = new MaskRack(this, people, this.places.masks);
    this.works = new Fireworks(this.live, {
      px: this.px,
      sound: (what, { x, z = 60, size, kind }) =>
        sound.shell(what, {
          pan: side(x, z) * 0.7,
          size,
          near: clamp(1 - (z - this.ear) / 90, 0, 1),
          crackles: kind === "willow" || kind === "palm",
        }),
    });
    this.ear = 0;
    /** The light up on the tower, from six sides. */
    this.tower = data.meta.at
      ? this.sixAt("tower")
      : SIX.map((c) => new V(...c));
    /** He plays himself: then the festival's own music is silent. */
    this.own = false;
    /** Nobody lights the fuses just now: then one goes up now and then. */
    this.idle = true;
  }

  /**
   * A shot out of his arm goes up here and opens over the roofs.
   * @param at   how far the light of it goes, way: which way, k: how strong
   */
  salute(at, way, k) {
    const far = 38 / Math.hypot(way.x, way.z);
    this.works.fire({
      kind: k > 1.2 ? "twin" : "peony",
      x: at.x + way.x * far,
      y: 17 + 5 * k,
      z: at.z + way.z * far,
      tones: k > 1.2 ? [CRIMSON, WHITE] : [CRIMSON, CRIMSON],
      size: 0.45 + 0.4 * k,
      rise: 0.35,
      climb: 7,
    });
  }

  // every sheet knows what the fireworks do to it; the paving mirrors
  baked(map, more = {}) {
    const wet = map === "paving";
    const m = this.material(
      S.bakedV,
      S.bakedF,
      {
        map: { value: this.pictures[map] },
        M: { value: this.meta.M[map] },
        eveMap: { value: null },
        eveM: { value: 1 },
        flashMap: { value: this.pictures[`${map}_flash`] },
        ...(wet
          ? {
              wetMap: { value: this.pictures.wet },
              refl: { value: null },
              wetPx: {
                value: new THREE.Vector2(1, 1).divideScalar(2048),
              },
            }
          : {}),
        ...more,
      },
      wet ? { defines: { SITE: 1, ...LOOK.defines, WETSTONE: 1 } } : undefined,
    );
    if (wet) this.wet = m;
    (this.lit[map] ??= []).push(m);
    return m;
  }

  shapes() {
    super.shapes();
    // what mirrors is not in the mirror itself
    for (const o of this.hard) if (o.material === this.wet) o.layers.set(1);
  }

  /** The wet stones and the river need the picture seen from below. */
  reflect(texture) {
    this.wet.uniforms.refl.value = texture;
    this.flow.uniforms.refl.value = texture;
  }

  // something of which there are many: a shape, and what each of them has of its own
  many(shape, material, at, n, layer = 0) {
    const g = new THREE.InstancedBufferGeometry();
    g.index = shape.index;
    for (const key in shape.attributes)
      g.setAttribute(key, shape.attributes[key]);
    for (const [key, [data, size]] of Object.entries(at))
      g.setAttribute(
        key,
        new THREE.InstancedBufferAttribute(new Float32Array(data), size),
      );
    g.instanceCount = n;
    const o = new THREE.Mesh(g, material);
    o.frustumCulled = false;
    o.matrixAutoUpdate = false;
    o.layers.set(layer);
    this.live.add(o);
    return o;
  }

  // the paper lanterns, and the cords they hang on
  hangs() {
    const { lamps, strings } = this.meta.places;
    const n = 14;
    const prof = [];
    for (let i = 0; i <= n; i++) {
      const y = i / n;
      prof.push([
        0.62 + 0.38 * Math.sin(Math.PI * (0.08 + 0.84 * y)) ** 0.7,
        y,
      ]);
    }
    const p = [];
    const nrm = [];
    const uv = [];
    const index = [];
    const round = 18;
    const ring = (r, y, v, ny) => {
      for (let k = 0; k <= round; k++) {
        const a = (k / round) * Math.PI * 2;
        p.push(Math.sin(a) * r, y - LANTERN, Math.cos(a) * r);
        nrm.push(Math.sin(a), ny, Math.cos(a));
        uv.push(k / round, v);
      }
    };
    const join = () => {
      const b = p.length / 3 - round - 1;
      const a = b - round - 1;
      for (let k = 0; k < round; k++)
        index.push(a + k, a + k + 1, b + k + 1, a + k, b + k + 1, b + k);
    };
    prof.forEach(([r, y], i) => {
      ring(r, y, y, (y - 0.5) * 0.9);
      if (i) join();
    });
    // its two caps
    for (const [r, y, first] of [
      [0.001, -0.075, 1],
      [0.6, -0.075],
      [0.66, -0.06],
      [0.66, 0.01],
      [0.001, 0.99, 1],
      [0.66, 0.99],
      [0.66, 1.06],
      [0.3, 1.09],
      [0.001, 1.09],
    ]) {
      ring(r, y, 2, y > 0.5 ? 1 : -1);
      if (!first) join();
    }
    const shape = new THREE.BufferGeometry();
    shape.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    shape.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
    shape.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    shape.setIndex(index);
    // how much each swings with its string: most in the middle
    const swing = new Float32Array(lamps.length);
    for (const { first, n: many } of strings)
      for (let i = 0; i < many; i++) {
        const t = (i + 0.5) / many;
        swing[first + i] = 4 * t * (1 - t);
      }
    const iP = lamps.flatMap(([x, y, z, r]) => [x, z, -y, r]);
    const iK = lamps.flatMap(([, , , , h, kind], i) => [
      h,
      kind,
      (i * 0.618) % 1,
      swing[i],
    ]);
    const material = this.material(P.lanternV, P.lanternF, {
      ring: { value: this.ring() },
      word: { value: this.pictures.word },
    });
    this.lantern = { shape, material };
    this.many(shape, material, { iP: [iP, 4], iK: [iK, 4] }, lamps.length);
    const band = new THREE.PlaneGeometry(1, 2, 18, 1).translate(0.5, 0, 0);
    const point = ([x, y, z]) => [x, z, -y];
    this.many(
      band,
      this.material(P.cordV, P.cordF, { px: { value: this.px } }),
      {
        iA: [strings.flatMap((s) => point(s.a)), 3],
        iB: [strings.flatMap((s) => point(s.b)), 3],
        iS: [strings.flatMap((s) => [s.sag, 1]), 2],
      },
      strings.length,
      1,
    );
  }

  /** The town all round, for someone who flies over it. get: (file) => fetches it. */
  async overhead(get, pause) {
    const [shapes, ...files] = await Promise.all(
      ["street/air.bin", ...SIGHTS.map((n) => `street/air-${n}.avif`)].map(get),
    );
    const pictures = {};
    for (const [i, name] of SIGHTS.entries()) {
      const far = name === "far";
      pictures[name] = await texture(files[i], { mip: !far });
      if (far) pictures[name].wrapS = THREE.RepeatWrapping;
      await pause?.();
    }
    this.town = new Town(this, shapes, pictures);
    this.above = [this.town.mesh];
  }

  get px() {
    return (this.pixel ??= new THREE.Vector2(1 / 1920, 1 / 1080));
  }

  // what is on the pale lanterns: a ring in one breath
  ring() {
    const c = document.createElement("canvas");
    [c.width, c.height] = [256, 256];
    const g = c.getContext("2d");
    g.fillStyle = "#000";
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "#fff";
    for (let i = 0; i < 90; i++) {
      const t = i / 90;
      const a = 0.5 + t * 5.5;
      g.lineWidth =
        26 *
        (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.1)) ** 0.6) *
        (1 - 0.5 * t);
      g.beginPath();
      g.arc(128, 128, 84 + 3 * Math.sin(a * 2), a, a + 0.075);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    return t;
  }

  // the short curtains before the stalls: their light is on their corners
  writes() {
    const g = this.shape("signs");
    const m = this.material(P.signV, P.signF, {
      map: { value: this.pictures.signs },
    });
    this.add(g, m);
  }

  // tall banners on bamboo between the stalls
  flags() {
    const { banners } = this.meta.places;
    const cloth = new THREE.PlaneGeometry(1, 1, 5, 16).translate(0.5, 0.5, 0);
    const six = Array.from({ length: 6 }, () => new V());
    const iP = [];
    const iK = [];
    const iL = [];
    const iM = [];
    for (const [x, y, kind] of banners) {
      const side = x < 0 ? 1 : -1;
      iP.push(x + side * 0.02, 3.17, -y, 2.45);
      iK.push(kind, side);
      this.light.sides(x * 0.86, -y, six);
      const l = six[4].clone().add(six[5]).multiplyScalar(0.62);
      const top = six[3].clone().lerp(six[2], 0.5).add(l).multiplyScalar(0.75);
      iL.push(...top.toArray());
      iM.push(...l.toArray());
    }
    this.many(
      cloth,
      this.material(P.bannerV, P.bannerF, {
        map: { value: this.pictures.banners },
      }),
      { iP: [iP, 4], iK: [iK, 2], iL: [iL, 3], iM: [iM, 3] },
      banners.length,
    );
  }

  // the river behind the railing lies in the picture of the distance; what is
  // over it that moves is mirrored here
  river() {
    const g = new THREE.PlaneGeometry(240, 70).rotateX(-Math.PI / 2);
    this.flow = this.material(
      P.riverV,
      P.riverF,
      { refl: { value: null } },
      {
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
      },
    );
    const o = new THREE.Mesh(g, this.flow);
    o.position.set(0, -3.88, 49.5);
    o.layers.set(1);
    // over the picture of the distance, which comes last of what is solid
    o.renderOrder = 6;
    this.live.add(o);
  }

  spots() {
    return [
      {
        id: "way-garden",
        at: this.place(0, 53.2, 2.6),
        top: this.place(0, 53.4, 3.9),
        reach: 1.35,
        goal: [0, -52.6, heading(0)],
      },
      {
        id: "drum",
        at: this.place(0, 6.1, 1.2),
        top: this.place(0, 5.7, 2.1),
        reach: 1.5,
      },
      {
        id: "goldfish",
        at: this.place(-2.5, 27.05, 0.7),
        top: this.place(-2.6, 27.05, 1.25),
        reach: 1.15,
      },
      {
        id: "shoot",
        at: this.place(2.5, 26.1, 1),
        top: this.place(2.7, 26.1, 1.6),
        reach: 1.15,
      },
      {
        id: "ramen",
        at: this.place(2.05, 36.3, 0.7),
        top: this.place(2.2, 36.3, 1.35),
        reach: 0.95,
      },
      {
        id: "works",
        at: this.place(1.45, -11.1, 0.6),
        top: this.place(1.45, -11.5, 1.25),
        reach: 1.35,
      },
      {
        id: "masks",
        at: this.place(-2.5, 37.6, 1),
        top: this.place(-2.72, 37.6, 1.72),
        reach: 1.15,
      },
    ].map((s) => ({ ...s, where: this.name }));
  }

  /** @param free  he goes about: whoever walks into him pushes him aside */
  update(t, dt, him, free) {
    this.clock += dt;
    const beat = this.own ? null : this.sound.beat;
    this.people.beat += (dt * 100) / 60;
    if (beat !== null) {
      // the dancers follow what one hears, without a jump
      const off = beat - this.people.beat;
      const near = off - 64 * Math.round(off / 64);
      this.people.beat +=
        Math.abs(near) > 1.5 ? near : near * Math.min(1, dt * 3);
    }
    if (him) {
      this.hear(him, dt);
      const lane = him.z < LANE.from;
      for (const line of this.ground.fence)
        line[2] = lane
          ? Math.max(LANE.half, him.x * line[0] + LANE.back) - OUTSIDE
          : 99;
    }
    this.people.update(dt, him ?? null);
    this.people.all.forEach(({ at }, i) => {
      const post = this.ground.posts[i];
      [post.x, post.z] = [at.x, at.z];
    });
    // (not on a roof, or in the air over them)
    if (him && free && him.y < this.ground.floor(him.x, him.z) + 1) {
      const [x, z] = this.people.nudge(him.x, him.z, 0.2);
      const k = 1 - Math.exp(-dt * 9);
      if (x || z) this.ground.slide(him, x * k, z * k, 0.2);
    }
    this.rack.update(dt);
    this.stands.update(dt, him ?? null);
    this.tub.update(dt);
    this.works.update(dt, this.idle);
    // it lies over the town for a moment longer than over the river
    const { value } = this.u.flash;
    const k = this.works.light.multiplyScalar(0.72);
    value.lerp(k, 1 - Math.exp(-dt * (k.length() > value.length() ? 30 : 7)));
  }

  // what is near him, a few times a second
  hear(him, dt) {
    this.ear = him.z;
    if ((this.heard = (this.heard ?? 0) - dt) > 0) return;
    this.heard = 0.2;
    const { grill } = this.places;
    let people = 9;
    for (const p of this.people.all)
      people = Math.min(people, Math.hypot(p.at.x - him.x, p.at.z - him.z));
    this.sound.feasting({
      tower: Math.hypot(him.x, him.z),
      people,
      grill: Math.hypot(him.x - grill[0], him.z + grill[1]),
      own: !!this.own,
    });
  }

  dispose() {
    this.people.dispose();
    this.works.dispose();
    this.town?.dispose();
    super.dispose();
  }
}
