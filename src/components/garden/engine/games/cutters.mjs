// His hands at the table where the kits are built. The right one has the
// cutters: a snip above a part, a snip below it, and it's out of the frame.
// The metal one holds it meanwhile, carries it over and presses it on.
import * as THREE from "three";
import { aimed, Hands, THICK, THIN, turned } from "../../hero/hands.mjs";
import { Facets } from "./facets.mjs";

const { Vector3: V, Quaternion: Q, Matrix4: M4 } = THREE;
const D2R = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
const swift = (x) => x * x;

// ---- the cutters, along z: jaws in front of the hinge, two handles behind it

/** Where they bite and where a fist closes round them, from the hinge. */
const JAW = 0.037;
const FIST = -0.128;
/** How far each half opens. */
const OPEN = 0.21;
const STEEL = [0.44, 0.45, 0.48, 0.9];
const GRIP = [0.86, 0.36, 0.015, 0.1];
const DARK = [0.02, 0.02, 0.023, 0.2];

// a bar whose width changes along z: stations [z, x, width, height, colour]
function along(f, list) {
  const ring = ([z, x, w, h]) => {
    const [a, b, c] = [w / 2, h / 2, Math.min(w, h) * 0.28];
    return [
      [a, c - b],
      [a, b - c],
      [a - c, b],
      [c - a, b],
      [-a, b - c],
      [-a, c - b],
      [c - a, -b],
      [a - c, -b],
    ].map(([u, v]) => new V(x + u, v, z));
  };
  const rings = list.map(ring);
  const color = (i) => list[i][4];
  for (let i = 1; i < rings.length; i++)
    for (let k = 0; k < 8; k++) {
      const n = (k + 1) % 8;
      f.quad(
        rings[i - 1][k],
        rings[i - 1][n],
        rings[i][n],
        rings[i][k],
        color(i),
      );
    }
  for (const [i, up] of [
    [0, false],
    [rings.length - 1, true],
  ]) {
    const mid = new V(list[i][1], 0, list[i][0]);
    for (let k = 0; k < 8; k++) {
      const [a, b] = [rings[i][k], rings[i][(k + 1) % 8]];
      if (up) f.tri(mid, a, b, color(i));
      else f.tri(mid, b, a, color(i));
    }
  }
}

function half(side) {
  const f = new Facets();
  const large = new M4().makeScale(1.7, 1.6, 1.7);
  const at = (m) => f.at(large.clone().multiply(m));
  at(new M4().makeScale(side, 1, 1));
  along(f, [
    [-0.112, 0.0088, 0.0082, 0.0092, DARK],
    [-0.104, 0.0096, 0.0106, 0.0112, DARK],
    [-0.096, 0.0112, 0.0106, 0.0112, GRIP],
    [-0.07, 0.0142, 0.0112, 0.0112, GRIP],
    [-0.044, 0.014, 0.0112, 0.0112, GRIP],
    [-0.024, 0.0106, 0.0106, 0.0104, GRIP],
    [-0.019, 0.0092, 0.0088, 0.0078, STEEL],
    [-0.005, 0.0045, 0.0092, 0.0074, STEEL],
  ]);
  along(f, [
    [0.003, -0.0058, 0.0116, 0.0084, STEEL],
    [0.011, -0.0064, 0.0128, 0.0078, STEEL],
    [0.021, -0.0046, 0.0092, 0.0064, STEEL],
    [0.034, -0.0013, 0.0026, 0.0036, STEEL],
  ]);
  // each half has its side of the hinge
  const y = side * 0.0022;
  at(new M4().makeTranslation(0, y, 0));
  f.turn(
    [
      [0.0078, -0.0036],
      [0.0092, -0.0024],
      [0.0092, 0.0024],
      [0.0078, 0.0036],
    ],
    12,
    STEEL,
  );
  at(new M4().makeTranslation(0, y + side * 0.0036, 0));
  f.turn(
    [
      [0.0042, -0.001],
      [0.0042, 0.0006],
      [0.003, 0.0012],
    ],
    8,
    DARK,
  );
  return f.list;
}

export class Cutters {
  /** @param mesh  makes something to be seen of a list of facets */
  constructor(mesh) {
    this.group = new THREE.Group();
    this.halves = [1, -1].map((side) => {
      const o = mesh(half(side));
      this.group.add(o);
      return o;
    });
    this.open(0.4);
  }

  /** 0: shut, 1: wide open. */
  open(k) {
    this.k = k;
    this.halves.forEach((o, i) => (o.rotation.y = (i ? k : -k) * OPEN));
  }
}

/** What falls off as he cuts. It lies on the table until the next machine. */
class Bits {
  constructor(mesh, color, many = 22) {
    const f = new Facets();
    f.plate([0, 0, 0], [0.0052, 0.0115, 0.0052], color, { bevel: 0.0012 });
    const first = mesh(f.list);
    this.all = Array.from({ length: many }, (_, i) => {
      const o = i ? first.clone() : first;
      first.parent.add(o);
      o.visible = false;
      return { o, v: new V(), axis: new V(1, 0, 0), spin: 0, flat: new Q() };
    });
    this.n = 0;
  }

  fall(at, many) {
    for (let i = 0; i < many; i++) {
      const b = this.all[this.n++ % this.all.length];
      const r = () => Math.random() - 0.5;
      b.o.position.copy(at).add(new V(r() * 0.01, r() * 0.01, 0.008));
      b.o.visible = true;
      b.v.set(
        r() * 0.7,
        0.35 + 0.5 * Math.random(),
        0.25 + 0.6 * Math.random(),
      );
      b.axis.set(r(), r(), r()).normalize();
      b.spin = 14 + 16 * Math.random();
      b.hops = 0;
      // how it comes to lie: on one of its long sides
      b.flat
        .setFromAxisAngle(new V(0, 1, 0), Math.random() * 6.3)
        .multiply(new Q().setFromAxisAngle(new V(1, 0, 0), Math.PI / 2));
    }
  }

  update(dt) {
    for (const b of this.all) {
      if (!b.o.visible || b.hops > 3) continue;
      const { position: p, quaternion: q } = b.o;
      b.v.y -= 9.8 * dt;
      p.addScaledVector(b.v, dt);
      q.premultiply(new Q().setFromAxisAngle(b.axis, b.spin * dt));
      if (p.y > LIE) continue;
      p.y = LIE;
      b.hops++;
      b.v.set(b.v.x * 0.5, Math.abs(b.v.y) * 0.34, b.v.z * 0.5);
      b.spin *= 0.6;
      if (b.hops > 3 || b.v.y < 0.12) {
        b.hops = 9;
        q.copy(b.flat);
      }
    }
  }

  clear() {
    for (const { o } of this.all) o.visible = false;
  }

  dispose() {
    this.all[0].o.geometry.dispose();
    for (const { o } of this.all) o.removeFromParent();
  }
}
/** Half as high as a bit is thick, above the mat. */
const LIE = 0.0095;

// ---- how he moves

/** From place to place: keys { t, p, q, bow, ease }, each reached at its time. */
function way(keys, t) {
  let i = 0;
  while (i < keys.length - 2 && t >= keys[i + 1].t) i++;
  const [a, b] = [keys[i], keys[i + 1] ?? keys[i]];
  const u = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 1;
  const k = (b.ease ?? soft)(u);
  const p = a.p.clone().lerp(b.p, k);
  if (b.bow) p.addScaledVector(b.bow, 4 * u * (1 - u));
  return { p, q: a.q.clone().slerp(b.q, k) };
}
/** The same for numbers: keys [time, ...numbers]. */
function lane(keys, t) {
  let i = 0;
  while (i < keys.length - 2 && t >= keys[i + 1][0]) i++;
  const [a, b] = [keys[i], keys[i + 1] ?? keys[i]];
  const k = b[0] > a[0] ? soft((t - a[0]) / (b[0] - a[0])) : 1;
  return a.slice(1).map((v, j) => v + (b[j + 1] - v) * k);
}

/** Between two parts: [x, lean, twist, roll], the cutters, his metal hand. */
const REST = {
  body: [-0.05, 2, 0, 0],
  tool: { p: [-0.32, 0.24, -0.29], d: [0.3, 0.7, 0.62], roll: -12 },
  hand: { p: [0.0, 0.03, -0.3], f: [-0.4, -0.45, 0.7], n: [-0.1, -1, 0] },
};

/** When a new machine lies there he tries them: clack, clack. */
const CLACKS = [1.12, 1.34];
/** When he lets go of them at the end, and how they lie then. */
const DOWN = 0.5;
const LIES = { p: [-0.33, 0.0068, -0.27], d: [0.75, 0, 0.66] };

export class Table {
  /**
   * @param walker  he, playing the move below all this
   * @param bench   the table's own axes: x right, y up, z to the lens
   * @param mesh    makes something to be seen of a list of facets
   * @param plastic the colour of what falls off
   * @param at      where he stands on the table's axes: [x, height, z]
   */
  constructor({ walker, bench, mesh, plastic, at }) {
    this.bench = bench;
    this.own = new V(...at);
    this.hands = new Hands(walker);
    this.tool = new Cutters(mesh);
    bench.add(this.tool.group);
    this.bits = new Bits(mesh, plastic);
    this.learn();
    this.fit = { body: () => this.body(), hands: (dt) => this.lead(dt) };
    this.rest();
  }

  // what his hands look like with the cutters, and with a part between the
  // fingers: worked out once
  learn() {
    const { hands } = this;
    // open and shut: the handles are further apart, and nearer together
    const [far, near] = [0.032, 0.0245];
    const wide = hands.round("r", far, 28);
    const shut = hands.round("r", near, 28);
    this.fist = {
      q: wide.q,
      wrist: wide.wrist.add(new V(0, 0, FIST)),
      wide: wide.shape,
      shut: shut.shape,
    };
    this.pinches = [THIN, THICK].map((numbers) => hands.pinch("l", numbers));
  }

  /** How he stands between two parts. */
  rest() {
    const { tool, hand, body } = REST;
    this.t = 0;
    this.bits.clear();
    this.home = {
      tool: this.held(
        new V(...tool.p),
        0,
        aimed(new V(...tool.d), tool.roll),
        this.shoulder("r", body),
        30,
      ),
      hand: { p: new V(...hand.p), q: turned(hand.f, hand.n) },
    };
    this.keys = {
      body: [[0, ...body]],
      tool: [{ t: 0, ...this.home.tool }],
      hand: [{ t: 0, ...this.home.hand }],
      jaw: [
        [0, 0.45],
        ...CLACKS.flatMap((at) => [
          [at - 0.06, 0.8],
          [at, 0],
          [at + 0.03, 0],
        ]),
        [CLACKS[1] + 0.2, 0.45],
      ],
      pinch: [[0, 0.03, 0.5]],
    };
    this.falls = null;
    this.now = this.at(0);
  }

  /** All of it at one moment. */
  at(t) {
    const { body, tool, hand, jaw, pinch } = this.keys;
    return {
      body: lane(body, t),
      tool: way(tool, t),
      hand: way(hand, t),
      jaw: lane(jaw, t)[0],
      pinch: lane(pinch, t),
    };
  }

  // where a shoulder is when he leans and turns like this
  shoulder(s, [x, lean, twist]) {
    const side = s === "l" ? 1 : -1;
    const [a, b] = [lean * D2R, twist * D2R];
    return new V(
      x + side * 0.189 * Math.cos(b),
      0.456 - 0.4 * (1 - Math.cos(a)),
      this.own.z + 0.013 + 0.4 * Math.sin(a) - side * 0.189 * Math.sin(b),
    );
  }

  /**
   * He is to cut something out and press it on. All places on the table.
   * @param cut   [above it, below it]: where the cutters bite
   * @param hold  where his fingers have it in the frame, { p, wide }
   * @param put   where they have it on the machine, { p, wide }
   * @param more  how much longer than usual it takes, in seconds
   * @param come  from which side it comes to its place
   * @returns the moments: when it's cut above and below, free, on, and when
   *          his hands are ready for the next one
   */
  take({ cut, hold, put, come, more = 0 }) {
    const from = this.now;
    const x = (cut[0].x + cut[1].x) / 2;
    const y = (cut[0].y + cut[1].y) / 2;
    const tall = cut[0].y - cut[1].y;
    const there = [clamp(x - 0.22, -0.05, 0.42), 0, 0, 0];
    there[1] = 8 + 26 * Math.max(0, 0.36 - y);
    there[2] = clamp((x - there[0]) * 80, 0, 20);
    const here = [
      clamp(there[0], put.p.x, put.p.x + 0.15),
      8 + 16 * Math.max(0, 0.3 - put.p.y),
      -24,
      0,
    ];
    const go =
      0.3 + 0.16 * clamp(Math.abs(there[0] - from.body[0]) / 0.4, 0, 1);
    const one = go + 0.05;
    const two = one + 0.2 + 0.28 * tall;
    const free = two + 0.05;
    const on = free + 0.36 + 0.24 * hold.p.distanceTo(put.p) + more;
    const next = on + 0.1;

    // ---- the cutters
    const S = this.shoulder("r", there);
    const bite = cut.map((p) => {
      // from below, but his fist stays above the table
      const up = Math.min(0.62, Math.max(0, p.y - 0.055) / (JAW - FIST));
      const side = 0.5 * Math.atan2(p.x - S.x, p.z - S.z);
      const flat = Math.sqrt(1 - up * up);
      const d = new V(Math.sin(side) * flat, up, Math.cos(side) * flat);
      return this.held(p, JAW, aimed(d, -10), S, 18);
    });
    const back = (k, d = bite[0].d) => d.clone().multiplyScalar(-k);
    const { home } = this;
    // while he turns to the machine they wait at his side
    const beside = this.shoulder("r", here);
    const wait = beside
      .clone()
      .sub(this.shoulder("r", REST.body))
      .multiplyScalar(0.8)
      .add(home.tool.p);
    wait.x = clamp(put.p.x - 0.25, -0.42, Math.min(wait.x, -0.33));
    const aside = this.held(
      wait,
      0,
      new Q()
        .setFromAxisAngle(new V(0, 1, 0), (here[2] - REST.body[2]) * D2R)
        .multiply(home.tool.q),
      beside,
      30,
    );
    this.keys = {
      body: [
        [0, ...from.body],
        [go, ...there],
        [free, ...there],
        [on - 0.06, ...here],
        [on + 0.25, ...here],
        [on + 0.9, ...REST.body],
      ],
      tool: [
        { t: 0, ...from.tool },
        { t: one - 0.055, ...bite[0], bow: back(0.05).add(new V(-0.03, 0, 0)) },
        { t: one + 0.04, ...bite[0] },
        { t: two - 0.055, ...bite[1], bow: back(0.075, bite[1].d) },
        { t: two + 0.04, ...bite[1] },
        { t: on - 0.08, ...aside, bow: back(0.05) },
        { t: on + 0.25, ...aside },
        { t: on + 0.9, ...home.tool },
      ],
      jaw: [
        [0, from.jaw],
        [one - 0.1, 1],
        [one - 0.045, 1],
        [one, 0],
        [one + 0.03, 0],
        [one + 0.12, 1],
        [two - 0.045, 1],
        [two, 0],
        [two + 0.05, 0],
        [two + 0.2, 0.45],
      ],
      hand: null,
      pinch: null,
    };

    // ---- the part
    const f1 = hold.p.clone().sub(this.shoulder("l", there)).normalize();
    f1.multiplyScalar(0.7)
      .add(new V(0, 0, 0.5))
      .normalize();
    const f2 = put.p.clone().sub(this.shoulder("l", here)).normalize();
    f2.multiplyScalar(0.5)
      .add(new V(-0.42, -0.12, 0.5))
      .normalize();
    // about like this, and then as his wrist likes it
    const ease = (at, body, wide, f, n, give) =>
      this.hands.eased(
        "l",
        this.shoulder("l", body),
        at,
        this.pinched([wide, 0]).at,
        turned(f.toArray(), n),
        give,
      );
    const q1 = ease(hold.p, there, hold.wide, f1, [-0.96, -0.28, 0], 24);
    const q2 = ease(put.p, here, put.wide, f2, [-0.3, -0.92, -0.2], 48);
    this.keys.hand = [
      { t: 0, ...from.hand },
      {
        t: go - 0.03,
        p: hold.p,
        q: q1,
        bow: f1
          .clone()
          .multiplyScalar(-0.06)
          .add(new V(0.03, 0, 0)),
      },
      { t: free, p: hold.p, q: q1 },
      {
        t: on - 0.1,
        p: put.p.clone().add(come),
        q: q2,
        bow: new V(0, 0.02, -0.13),
      },
      { t: on, p: put.p, q: q2, ease: swift },
      { t: on + 0.09, p: put.p, q: q2 },
      {
        t: on + 0.6,
        ...home.hand,
        bow: f2
          .clone()
          .multiplyScalar(-0.05)
          .add(new V(0, 0.03, -0.02)),
      },
    ];
    this.keys.pinch = [
      [0, ...from.pinch],
      [go - 0.12, hold.wide, 1],
      [go - 0.04, hold.wide, 1],
      [go + 0.03, hold.wide, 0],
      [free, hold.wide, 0],
      [on - 0.1, put.wide, 0],
      [on + 0.06, put.wide, 0],
      [on + 0.15, put.wide, 1],
      [on + 0.6, 0.03, 0.5],
    ];
    this.t = 0;
    return { go, one, two, free, on, next };
  }

  // ---- once a frame, from inside his move

  body() {
    this.now = this.at(this.t);
    const [x, lean, twist, roll] = this.now.body;
    this.hands.shift(x - this.own.x, 0, 0);
    this.hands.bend(lean, twist, roll);
  }

  /**
   * The cutters with this point of them there, as his wrist likes it.
   * @param on    how far before the hinge the point is
   * @param q     how they are turned first
   * @param from  where his shoulder is
   * @param give  how far they may turn from there
   */
  held(at, on, q, from, give) {
    const { fist } = this;
    const back = fist.q.clone().invert();
    const grasp = new V(0, 0, on).sub(fist.wrist).applyQuaternion(back);
    const hand = q.clone().multiply(fist.q);
    const turned = this.hands
      .eased("r", from, at, grasp, hand, give)
      .multiply(back);
    const d = new V(0, 0, 1).applyQuaternion(turned);
    return { p: at.clone().addScaledVector(d, -on), q: turned, d };
  }

  /** From the table to his own axes. */
  toHim(p) {
    return new V(p.x - this.own.x, p.y + this.own.y, p.z - this.own.z);
  }

  lead(dt) {
    const { hands, fist, now } = this;
    const { tool, hand, jaw, pinch } = now;
    const wrist = fist.wrist.clone().applyQuaternion(tool.q);
    hands.reach(
      "r",
      this.toHim(tool.p).add(wrist),
      tool.q.clone().multiply(fist.q),
      dt,
    );
    hands.fingers("r", fist.shut, fist.wide, jaw);
    const { at, shape } = this.pinched(pinch);
    hands.reach(
      "l",
      this.toHim(hand.p).sub(at.clone().applyQuaternion(hand.q)),
      hand.q,
      dt,
    );
    hands.fingers("l", ...shape);
  }

  /**
   * After the table's own things have moved.
   * @param t      seconds since he began with this part, or with this machine
   * @param dt     the step
   * @param phase  what the game is at
   */
  update(t, dt, phase, sound) {
    const was = this.t;
    this.t = t;
    this.bits.update(dt);
    const passed = (at) => was < at && t >= at;
    if (phase === "look") for (const at of CLACKS) if (passed(at)) sound.open();
    if (phase !== "done") {
      this.carry();
      return;
    }
    // it's finished: he puts them down and folds his arms
    if (passed(DOWN)) {
      const { group } = this.tool;
      this.falls = { p: group.position.clone(), q: group.quaternion.clone() };
      const { walker } = this.hands;
      walker.begin("arms_crossed", 0.85);
      this.lies = aimed(new V(...LIES.d), 0);
    }
    if (!this.falls) this.carry();
    else {
      const k = clamp((t - DOWN) / 0.1, 0, 1);
      const { group } = this.tool;
      group.position.lerpVectors(this.falls.p, new V(...LIES.p), k * k);
      group.quaternion.slerpQuaternions(this.falls.q, this.lies, k);
      if (passed(DOWN + 0.1)) sound.tool();
    }
  }

  /** All parts are on: he puts the cutters down. */
  lay() {
    const from = this.now;
    const [x, , z] = LIES.p;
    const q = aimed(new V(...LIES.d).add(new V(0, -0.12, 0)), -62);
    this.keys.tool = [
      { t: 0, ...from.tool },
      { t: DOWN - 0.03, p: new V(x, 0.05, z), q, bow: new V(0, 0.04, -0.02) },
    ];
    this.keys.jaw = [
      [0, from.jaw],
      [DOWN - 0.06, 0.3],
      [DOWN + 0.05, 1],
    ];
    this.keys.hand = [
      { t: 0, ...from.hand },
      { t: 0.55, ...this.home.hand, bow: new V(0, 0.03, -0.05) },
    ];
    this.keys.pinch = [
      [0, ...from.pinch],
      [0.1, from.pinch[0], 1],
      [0.5, 0.03, 0.5],
    ];
    this.keys.body = [
      [0, ...from.body],
      [0.6, this.own.x + 0.04, 3, 4, 0],
    ];
    this.falls = null;
    this.t = 0;
  }

  dispose() {
    this.tool.group.removeFromParent();
    for (const { geometry } of this.tool.halves) geometry.dispose();
    this.bits.dispose();
  }

  /** How he turns his head to something, on top of how he stands. */
  toward(at, folded) {
    const [x, lean, twist] = this.now.body;
    const back = this.own.z + 0.05 + 0.5 * Math.sin(lean * D2R);
    const [dx, dz] = [at.x - (folded ? this.own.x : x), at.z - back];
    const yaw = clamp(Math.atan2(dx, dz) / D2R, -34, 34);
    const pitch = Math.atan2(0.62 - at.y, Math.hypot(dx, dz)) / D2R;
    if (folded) return { yaw, pitch: clamp(pitch, 0, 16), k: 1 };
    // not so far down that one can't see his face
    return { yaw: yaw - twist, pitch: clamp(pitch, 2, 25) - 18 - lean, k: 1 };
  }

  // the fingers of his metal hand round something so many metres thick,
  // open: 0 they have it, 1 they are about to
  pinched([wide, open]) {
    const [a, b] = this.pinches;
    const k = clamp(
      (wide + 0.024 * open - a.wide) / (b.wide - a.wide),
      -0.3,
      1.3,
    );
    return {
      at: a.at.clone().lerp(b.at, k),
      shape: [a.shape, b.shape, k],
    };
  }

  // ---- once he stands there

  // a hand on the table's axes
  hand(s) {
    const bone = this.hands.P.b["hand" + s];
    bone.updateWorldMatrix(true, false);
    const [p, q] = [new V(), new Q()];
    new M4()
      .copy(this.bench.matrixWorld)
      .invert()
      .multiply(bone.matrixWorld)
      .decompose(p, q, new V());
    return { p, q };
  }

  /** Where his fingers are, on the table's axes. */
  get fingers() {
    const { p, q } = this.hand("l");
    return this.pinched(this.now.pinch).at.applyQuaternion(q).add(p);
  }

  /** The cutters go where his fist is. */
  carry() {
    const { fist, tool, now } = this;
    const { p, q } = this.hand("r");
    q.multiply(fist.q.clone().invert());
    tool.group.quaternion.copy(q);
    tool.group.position.copy(p).sub(fist.wrist.clone().applyQuaternion(q));
    tool.open(now.jaw);
  }
}
