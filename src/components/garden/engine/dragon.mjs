// An old story: a carp that is strong enough to leap through the great gate
// becomes a dragon. Both are made of light here. The carp comes under water,
// leaps, and on the other side of the gate something much longer comes out,
// flies round it, over the war machine, and up to the moon.
//
// Its body follows its head: wherever that was, the rest comes after.
import * as THREE from "three";
import { Armour } from "./games/armour.mjs";
import { solid } from "./games/facets.mjs";
import { ease } from "./games/keys.mjs";
import { fish, KOI } from "./games/koi.mjs";
import * as L from "./lake-shaders.mjs";

const { Vector3: V, Vector4: V4 } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const RINGS = 100;
const GAP = 0.27; // metres from one ring of its body to the next
const SIDES = 14;
/** Metres: how thick it is, so far behind its head. */
const thick = (s) => {
  const k = s / (RINGS * GAP);
  const neck = 0.2 + 0.42 * ease((s + 0.6) / 6);
  return neck * (1 - 0.94 * k ** 2.4) * (1 - 0.12 * Math.exp(-((s - 2) ** 2)));
};
/** Under the water, from behind the machine to where it leaps: x, z. */
const COMES = [
  [-38, 17],
  [-31, 9.5],
  [-25, 7.5],
  [-18.5, 6],
  [-13.5, 2.4],
  [-9.6, 0.6],
];
const LEAP = 1.42; // seconds from the water to the gate
const TOP = 5.3; // how high it goes through it
/** Where the dragon flies: x, y, z in the page's axes, the gate in the middle. */
const FLIES = [
  [0, TOP, 0],
  [7, 6.6, -1],
  [15, 10, -6],
  [16.5, 14.5, -15],
  [7, 18, -19.5],
  [-5, 18.6, -13],
  [-11.5, 15.6, -2],
  [-8.5, 11.8, 9.5],
  [2, 10.6, 13.5],
  [10, 12.4, 7],
  [10.5, 15.4, -4],
  [2.5, 17.8, -10],
  [-8, 16.6, -8.5],
  [-18, 12.2, -3],
  [-27, 10.2, 5],
  [-31, 13, 17],
  [-22, 20, 26],
  [-3, 27, 24],
  [22, 30, 11],
  [58, 38, -5],
  [108, 54, -17],
];
const FAST = 17.5; // metres a second

export class Dragon {
  /** @param site  the lake */
  constructor(site) {
    this.site = site;
    this.group = new THREE.Group();
    this.group.visible = false;
    site.live.add(this.group);
    const list = (n, f) => Array.from({ length: n }, f);
    this.spine = list(RINGS, () => new V4(0, -99, 0, 0));
    this.back = list(RINGS, () => new V(0, 1, 0));
    this.u = {
      time: site.world.u.time,
      clip: site.world.u.clip,
      sunW: site.u.sunW,
      spine: { value: this.spine },
      back: { value: this.back },
      /** 0: whole, 1: gone. */
      gone: { value: 0 },
      glow: { value: 1 },
      swim: { value: 0 },
    };
    this.shapes();
    this.path = new THREE.CatmullRomCurve3(
      FLIES.map((p) => new V(...p)),
      false,
      "centripetal",
    );
    this.path.arcLengthDivisions = 900;
    this.long = this.path.getLength();
    this.under = new THREE.CatmullRomCurve3(
      COMES.map(([x, z]) => new V(x, -0.45, z)),
    );
    /** Where its head is, and which way it goes. */
    this.at = new V(0, -99, 0);
    this.way = new V(1, 0, 0);
    this.phase = null;
  }

  /** How many metres from the gate it passes the point of that number. */
  passes(i) {
    const all = this.path.getLengths();
    return all[Math.round((i / (FLIES.length - 1)) * (all.length - 1))];
  }

  make(vertexShader, fragmentShader, options = {}) {
    return new THREE.ShaderMaterial({
      vertexShader: vertexShader
        .replaceAll("RINGS", String(RINGS))
        .replaceAll("APART", String(GAP)),
      fragmentShader,
      uniforms: this.u,
      side: THREE.DoubleSide,
      toneMapped: false,
      ...options,
    });
  }

  add(g, m) {
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = false;
    this.group.add(o);
    return o;
  }

  shapes() {
    // the carp
    this.carp = this.add(
      solid(fish(KOI[0]), 1),
      this.make(L.goldV, L.goldF, { defines: { CARP: 1 } }),
    );
    this.carp.matrixAutoUpdate = false;
    this.body = this.add(coils(RINGS, SIDES), this.make(L.dragonV, L.dragonF));
    this.head = this.add(head(), this.make(L.goldV, L.goldF));
    this.legs = [
      [15, 1],
      [18, -1],
      [50, 1],
      [53, -1],
    ].map(([ring, side], i) => {
      const o = this.add(leg(side), this.head.material);
      return Object.assign(o, { ring, side, beat: i * 1.7 });
    });
    for (const o of [this.head, ...this.legs]) o.matrixAutoUpdate = false;
  }

  /** From the start: the carp is still far behind. */
  start() {
    this.phase = "comes";
    this.t = 0;
    this.group.visible = true;
    this.carp.visible = true;
    this.body.visible = this.head.visible = false;
    for (const o of this.legs) o.visible = false;
    for (const s of this.spine) s.set(0, -99, 0, 0);
    this.u.gone.value = 0;
    this.u.glow.value = 1;
    this.far = 0;
    this.was = null;
  }

  stop() {
    this.phase = null;
    this.group.visible = false;
    this.site.jet(this.at.set(0, -99, 0), 0);
  }

  /** @param tell  (what, where): "leap", "gate", "gone" */
  update(dt, tell = () => {}) {
    if (!this.phase) return;
    this.t += dt;
    if (this.phase === "comes") this.comes(dt, tell);
    else if (this.phase === "leaps") this.leaps(dt, tell);
    else this.flies(dt, tell);
  }

  put(o, at, way, up = new V(0, 1, 0), size = 1) {
    // it looks along z, its left is x
    const z = way.clone().normalize();
    const x = new V().crossVectors(up, z).normalize();
    const y = new V().crossVectors(z, x);
    o.matrix
      .makeBasis(x, y, z)
      .scale(new V(size, size, size))
      .setPosition(at);
    o.matrixWorldNeedsUpdate = true;
  }

  // a fish looks along x
  swims(at, way, size) {
    const x = way.clone().normalize();
    const z = new V().crossVectors(x, new V(0, 1, 0)).normalize();
    const y = new V().crossVectors(z, x);
    this.carp.matrix
      .makeBasis(x, y, z)
      .scale(new V(size, size, size))
      .setPosition(at);
    this.carp.matrixWorldNeedsUpdate = true;
  }

  comes(dt, tell) {
    const { water, spray } = this.site;
    const sec = 4.4;
    const k = clamp(this.t / sec, 0, 1);
    const u = k * k * (0.75 + 0.25 * k);
    this.under.getPointAt(Math.min(1, u), this.at);
    this.under.getTangentAt(Math.min(1, u), this.way);
    this.at.y = -0.42 + 0.3 * k;
    this.swims(this.at, this.way, 2.5);
    this.u.swim.value = 1;
    const v = this.was ? this.at.distanceTo(this.was) / Math.max(dt, 1e-3) : 0;
    (this.was ??= new V()).copy(this.at);
    // it glows through the water, and draws a line behind it
    water.stir(
      this.at.x,
      this.at.z,
      0.55,
      this.way.x * v * 0.5,
      this.way.z * v * 0.5,
      0.3 + 0.5 * k,
      6 * k,
    );
    this.site.jet(this.v1.set(this.at.x, 1.4, this.at.z), 0.45 + 0.5 * k);
    if (v > 6 && Math.random() < dt * 30)
      spray.fan(
        this.at.x,
        this.at.z,
        (Math.random() - 0.5) * 3,
        1.6,
        (Math.random() - 0.5) * 3,
      );
    if (k < 1) return;
    this.phase = "leaps";
    this.t = 0;
    this.from = this.at.clone().setY(0);
    spray.splash(this.from.x, this.from.z, 0.8, 2.6, 70, [4, 0]);
    tell("leap", this.from);
  }

  v1 = new V();

  leaps(dt, tell) {
    const { spray } = this.site;
    const k = Math.min(1, this.t / LEAP);
    // up, and level when it goes through
    const high = TOP * (1 - (1 - k) ** 2);
    this.way.set(
      -this.from.x / LEAP,
      (2 * TOP * (1 - k)) / LEAP,
      -this.from.z / LEAP,
    );
    this.at.set(this.from.x * (1 - k), high, this.from.z * (1 - k));
    this.swims(this.at, this.way, 2.5 + 0.5 * k);
    this.u.swim.value = 1.6;
    this.site.jet(this.at, 1.1);
    for (let i = 0; i < 2; i++)
      spray.drip(
        this.v1.copy(this.at).addScaledVector(this.way, -0.16 * Math.random()),
        0.5,
      );
    if (Math.random() < 0.7) spray.embers(this.at, 2, 0.4, 0.8);
    if (k < 1) return;
    this.phase = "flies";
    this.t = 0;
    this.carp.visible = false;
    this.body.visible = this.head.visible = true;
    for (const o of this.legs) o.visible = true;
    spray.embers(this.at, 160, 1.6, 3.4);
    tell("gate", this.at);
  }

  /** A point on its way: metres from the gate; behind it there is nothing yet. */
  point(far, out) {
    const u = clamp(far / this.long, 0, 1);
    this.path.getPointAt(u, out);
    // it winds from side to side, more where it has room
    const a = far * 0.62;
    const wide = 0.95 * ease(far / 9);
    const w = this.path.getTangentAt(u, this.v2);
    const l = Math.hypot(w.x, w.z) || 1;
    out.x += (-w.z / l) * Math.sin(a) * wide;
    out.z += (w.x / l) * Math.sin(a) * wide;
    out.y += Math.sin(a * 0.71 + 1) * wide * 0.6 - Math.sin(1) * wide * 0.6;
    return out;
  }

  v2 = new V();

  flies(dt, tell) {
    const { spine, back, u } = this;
    const { spray } = this.site;
    const sec = this.t;
    // out of the gate with a rush, then as it pleases
    this.far +=
      dt *
      FAST *
      (0.72 + 0.4 * Math.exp(-sec * 0.9) + 0.35 * ease((sec - 11) / 4));
    const a = new V();
    const b = new V();
    for (let i = 0; i < RINGS; i++) {
      const far = this.far - i * GAP;
      this.point(Math.max(0, far), a);
      const r = far <= 0 ? 0 : thick(i * GAP) * ease(far / 1.2);
      spine[i].set(a.x, a.y, a.z, r);
      // its back is up, and leans into the turn
      this.point(Math.max(0, far + 1.2), b);
      const c = this.point(Math.max(0, far - 1.2), new V());
      const bend = b.clone().add(c).addScaledVector(a, -2);
      back[i].set(0, 1, 0).addScaledVector(bend, 0.9).normalize();
    }
    this.at.set(spine[0].x, spine[0].y, spine[0].z);
    this.point(this.far + 0.9, b);
    this.way.subVectors(b, this.at).normalize();
    this.put(this.head, this.at, this.way, back[0], 1.12);
    for (const o of this.legs) {
      const s = spine[o.ring];
      const on = s.w > 0.05;
      o.visible = on;
      if (!on) continue;
      const n = spine[o.ring - 2];
      a.set(s.x, s.y, s.z);
      b.set(n.x - s.x, n.y - s.y, n.z - s.z).normalize();
      // they row a little
      const row = 0.35 * Math.sin(sec * 2.6 + o.beat);
      const way = b.clone().addScaledVector(back[o.ring], row).normalize();
      this.put(o, a, way, back[o.ring], 1.15);
    }
    u.swim.value = 0;
    u.glow.value = 1 + 1.6 * Math.exp(-sec * 1.6);
    this.site.jet(this.at, 2.2);
    if (Math.random() < dt * 40) {
      const s = spine[Math.floor(Math.random() * RINGS)];
      if (s.w > 0) spray.embers(this.v1.set(s.x, s.y, s.z), 1, 0.5, 0.6);
    }
    // near the moon it is only light any more
    const left = this.long - this.far;
    u.gone.value = 1 - ease(left / 70);
    if (left > 2) return;
    this.stop();
    tell("gone", this.at);
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      o.material.dispose();
    });
  }
}

/**
 * Its body, for the shader to lay along its spine: rings, each a little further
 * back, the crest on it, and two long whiskers. x: which ring, y: how far round,
 * z: what of it.
 */
export function coils(rings, sides) {
  // its body: rings, each a little further back; and the crest on it
  const p = [];
  const index = [];
  for (let i = 0; i < rings; i++)
    for (let k = 0; k <= sides; k++) p.push(i, (k / sides) * Math.PI * 2, 0);
  const n = sides + 1;
  for (let i = 0; i < rings - 1; i++)
    for (let k = 0; k < sides; k++) {
      const o = i * n + k;
      index.push(o, o + 1, o + n, o + 1, o + n + 1, o + n);
    }
  const from = p.length / 3;
  for (let i = 0; i < rings; i++) p.push(i, 0, 1, i, 1, 1);
  for (let i = 0; i < rings - 1; i++) {
    const o = from + i * 2;
    index.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
  }
  // two long whiskers that trail beside it
  for (const s of [2, 3]) {
    const o = p.length / 3;
    for (let i = 0; i < 26; i++) p.push(i * 0.62, 0, s, i * 0.62, 1, s);
    for (let i = 0; i < 25; i++) {
      const a = o + i * 2;
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(index);
  return g;
}

/** What it is made of. The fourth number: 0 skin, below 1 it flickers, 2 it glows. */
const GOLDEN = {
  GOLD: [0.74, 0.27, 0.025, 0],
  RIM: [1.5, 0.95, 0.34, 0],
  PALE: [1, 0.66, 0.24, 0],
  FLAME: [0.9, 0.09, 0.018, 0.6],
  HOT: [1, 0.92, 0.7, 2],
};

/** Its head: it looks along z, y is up. A metre and a half from horn to nose. */
export function head({ GOLD, RIM, PALE, FLAME, HOT } = GOLDEN) {
  const f = new Armour();
  const o = { bevel: 0.02, lines: false, edge: RIM };
  const two = (list) =>
    list.flatMap(([x, y, z]) => [
      [x, y, z],
      [-x, y, z],
    ]);
  // skull, nose, and the jaw that hangs open a little
  f.block(
    two([
      [0.3, 0.2, -0.5],
      [0.3, -0.16, -0.45],
      [0.4, 0.28, 0],
      [0.38, -0.14, 0.12],
      [0.2, 0.36, -0.12],
      [0.24, 0.3, 0.34],
      [0.3, -0.1, 0.42],
    ]),
    GOLD,
    o,
  );
  f.block(
    two([
      [0.25, 0.26, 0.24],
      [0.3, -0.09, 0.24],
      [0.15, 0.13, 1.12],
      [0.2, -0.05, 1.14],
      [0.1, 0.2, 1.08],
      [0.11, -0.05, 1.27],
      [0.09, 0.11, 1.26],
    ]),
    GOLD,
    o,
  );
  f.block(
    two([
      [0.27, -0.2, 0.02],
      [0.2, -0.36, 0.06],
      [0.15, -0.36, 0.98],
      [0.1, -0.46, 0.92],
      [0.09, -0.35, 1.07],
    ]),
    PALE,
    o,
  );
  f.both(() => {
    // brows like blades, eyes under them, nostrils
    f.block(
      [
        [0.12, 0.34, 0.5],
        [0.34, 0.27, 0.34],
        [0.46, 0.46, -0.26],
        [0.36, 0.32, -0.02],
        [0.2, 0.4, 0.16],
      ],
      PALE,
      o,
    );
    f.block(
      [
        [0.3, 0.2, 0.36],
        [0.37, 0.18, 0.2],
        [0.3, 0.12, 0.38],
        [0.38, 0.11, 0.22],
        [0.27, 0.17, 0.42],
      ],
      HOT,
      { ...o, bevel: 0.006 },
    );
    f.block(
      [
        [0.06, 0.2, 1.1],
        [0.17, 0.18, 1.02],
        [0.15, 0.1, 1.2],
        [0.07, 0.24, 1.0],
      ],
      PALE,
      o,
    );
    // teeth
    for (let i = 0; i < 6; i++) {
      const z = 0.42 + i * 0.14;
      const x = 0.265 - 0.02 * i;
      f.bar(
        [x, -0.06, z],
        [x - 0.02, -0.06 - (i === 5 ? 0.2 : 0.12), z + 0.02],
        [
          [0.026, 0],
          [0.004, 1],
        ],
        4,
        HOT,
      );
    }
    // antlers with a branch, ears
    const antler = [
      [0.2, 0.34, -0.14, 0.066],
      [0.36, 0.66, -0.42, 0.052],
      [0.5, 0.86, -0.86, 0.036],
      [0.52, 1.02, -1.3, 0.005],
    ];
    for (let i = 0; i < 3; i++) {
      const [p, q] = [antler[i], antler[i + 1]];
      f.bar(
        p.slice(0, 3),
        q.slice(0, 3),
        [
          [p[3], 0],
          [q[3], 1],
        ],
        6,
        PALE,
      );
    }
    f.bar(
      [0.38, 0.69, -0.46],
      [0.44, 1.04, -0.5],
      [
        [0.036, 0],
        [0.004, 1],
      ],
      5,
      PALE,
    );
    f.bar(
      [0.49, 0.84, -0.82],
      [0.68, 1.02, -0.98],
      [
        [0.028, 0],
        [0.004, 1],
      ],
      5,
      PALE,
    );
    f.block(
      [
        [0.36, 0.2, -0.2],
        [0.38, 0.04, -0.26],
        [0.74, 0.3, -0.62],
        [0.42, 0.14, -0.4],
      ],
      GOLD,
      o,
    );
    // its mane stands back like flames
    for (let i = 0; i < 17; i++) {
      const a = 0.12 + i * 0.175;
      const x = Math.sin(a);
      const y = Math.cos(a);
      const long = (i % 2 ? 0.7 : 1.15) + 0.5 * Math.sin(i * 2.4) ** 2;
      f.bar(
        [x * 0.3, y * 0.24, -0.36],
        [x * (0.52 + 0.1 * (i % 3)), y * 0.46 + 0.06, -0.4 - long],
        [
          [0.075, 0],
          [0.05, 0.4],
          [0.003, 1],
        ],
        4,
        FLAME,
      );
    }
    // and its beard
    f.bar(
      [0.1, -0.42, 0.7],
      [0.2, -0.86, 0.26],
      [
        [0.04, 0],
        [0.003, 1],
      ],
      4,
      FLAME,
    );
    f.bar(
      [0.16, -0.34, 0.3],
      [0.3, -0.74, -0.24],
      [
        [0.05, 0],
        [0.003, 1],
      ],
      4,
      FLAME,
    );
  });
  return solid(f.list);
}

/** One of its legs, on the left or on the right: bent back, three claws. */
export function leg(side, { GOLD, PALE, FLAME, HOT } = GOLDEN) {
  const f = new Armour();
  const s = (x, y, z) => [x * side, y, z];
  f.bar(
    s(0.36, -0.1, 0),
    s(0.78, -0.42, -0.42),
    [
      [0.2, 0],
      [0.13, 0.8],
      [0.12, 1],
    ],
    6,
    GOLD,
  );
  f.bar(
    s(0.78, -0.42, -0.42),
    s(0.86, -1.0, 0.06),
    [
      [0.12, 0],
      [0.075, 1],
    ],
    6,
    GOLD,
  );
  for (const a of [-0.5, 0, 0.5]) {
    f.bar(
      s(0.86, -1.0, 0.06),
      s(0.86 + a * 0.36, -1.14, 0.38),
      [
        [0.055, 0],
        [0.04, 1],
      ],
      5,
      PALE,
    );
    f.bar(
      s(0.86 + a * 0.36, -1.14, 0.38),
      s(0.86 + a * 0.44, -1.32, 0.52),
      [
        [0.036, 0],
        [0.003, 1],
      ],
      5,
      HOT,
    );
  }
  // a flame at its elbow
  f.bar(
    s(0.78, -0.42, -0.42),
    s(0.98, -0.2, -1.0),
    [
      [0.07, 0],
      [0.003, 1],
    ],
    4,
    FLAME,
  );
  return solid(f.list);
}
