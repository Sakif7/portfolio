// What he wears that moves by itself: the skirt of his coat, and the torn
// cloak with its short upper layer. This hangs them on his bones, tells them
// where his body, his arms and the scabbard are, and lets the air at them.
//
// Everything is in his own axes, in metres: x to his left, y up, z ahead.
import * as THREE from "three";
import { Cloth } from "./cloth.mjs";

const { Quaternion: Q, Vector3: V, Matrix4: M } = THREE;
const ONE = new V(1, 1, 1);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// His body as thick lines: from bone and place beside it, to bone and place,
// and how thick there and there. Places are given in the neutral stance.
const side = (s) => {
  const k = s === "r" ? -1 : 1;
  const [thigh, knee, foot, toes] = [
    "thigh_stretch",
    "leg_stretch",
    "foot",
    "toes_01",
  ].map((n) => n + s);
  return [
    [thigh, [-0.012 * k, -0.02, 0.012], knee, [0, 0.02, -0.012], 0.098, 0.08],
    [knee, [0, 0.02, 0.022], knee, [0, -0.05, 0.022], 0.078, 0.078],
    [knee, [0, -0.05, 0], foot, [0, 0, 0.012], 0.08, 0.064],
    [foot, [0, 0, 0], toes, [0, 0.02, -0.02], 0.058, 0.05],
    // his trousers hang full behind his knees
    [
      thigh,
      [0.016 * k, -0.259, -0.03],
      thigh,
      [0.025 * k, -0.384, -0.042],
      0.062,
      0.066,
    ],
    [
      knee,
      [0, -0.019, -0.089],
      knee,
      [0.003 * k, -0.119, -0.094],
      0.066,
      0.068,
    ],
  ];
};
const across = (n, x, y, z, r) => [n, [-x, y, z], n, [x, y, z], r, r];
const LEGS = [
  ...side("l"),
  ...side("r"),
  across("rootx", 0.052, -0.02, 0.004, 0.118),
  across("rootx", 0.036, 0.055, 0.006, 0.146),
];
const HANDS = [
  ["handr", [0, 0, 0], "middle2r", [0, 0, 0], 0.042, 0.034],
  ["forearm_stretchr", [0, 0, 0], "handr", [0, 0, 0], 0.044, 0.04],
];
const BODY = [
  across("spine_03x", 0.062, 0.035, -0.012, 0.142),
  across("spine_02x", 0.055, 0.04, -0.012, 0.132),
  across("spine_01x", 0.05, 0.03, 0, 0.126),
  [
    "shoulderl",
    [-0.02, 0.006, -0.004],
    "shoulderl",
    [0.125, 0.004, 0],
    0.072,
    0.07,
  ],
  [
    "shoulderr",
    [0.02, 0.006, -0.004],
    "shoulderr",
    [-0.125, 0.004, 0],
    0.072,
    0.07,
  ],
  ["neckx", [0, 0.02, -0.012], "neckx", [0, 0.105, -0.018], 0.112, 0.104],
  ["arm_stretchr", [0, 0, 0], "forearm_stretchr", [0, 0, 0], 0.078, 0.08],
  [
    "forearm_stretchr",
    [0.02, 0, 0],
    "forearm_stretchr",
    [-0.08, 0, 0],
    0.088,
    0.08,
  ],
  ["forearm_stretchr", [-0.08, 0, 0], "handr", [0, 0, 0], 0.074, 0.056],
  ["handr", [0, 0, 0], "middle3r", [0, 0, 0], 0.062, 0.05],
  [
    "arm_stretchl",
    [0.01, 0.004, 0],
    "arm_stretchl",
    [0.05, 0.002, 0],
    0.088,
    0.084,
  ],
  ["arm_stretchl", [0.05, 0, 0], "forearm_stretchl", [0, 0, 0], 0.07, 0.068],
  [
    "forearm_stretchl",
    [-0.03, 0, 0],
    "forearm_stretchl",
    [0.08, 0, 0],
    0.086,
    0.08,
  ],
  ["forearm_stretchl", [0.08, 0, 0], "handl", [0, 0, 0], 0.07, 0.048],
  ["handl", [0, 0, 0], "middle3l", [0, 0, 0], 0.062, 0.05],
  across("spine_03x", 0.045, 0.056, -0.052, 0.14),
];
// Which way his upper arms point when they hang, seen from his chest. What lies
// over an arm turns with it from there.
const HANG = {
  arm_stretchl: new V(0.24, -0.96, -0.14).normalize(),
  arm_stretchr: new V(-0.24, -0.96, -0.14).normalize(),
};
const SCABBARD = [0.02, 0.88]; // from its mouth to its end, along its bone
const NET = 7; // the ground under him is looked up on a net of so many points
const WIDE = 0.95;

export class Dress {
  /**
   * @param P     his skeleton (rig.mjs)
   * @param make  { coat, cape, mantle }: { d, o, bones } for each cloth: its
   *              cut, how it behaves, and the neutral places of the bones it
   *              follows, as { name, p, q }
   */
  constructor(P, make) {
    this.P = P;
    this.names = make.coat.bones.map((b) => b.name);
    this.back = make.coat.bones.map((b) =>
      new M().compose(new V(...b.p), new Q(...b.q), ONE).invert(),
    );
    this.mats = new Float64Array(this.names.length * 16);
    for (const n of ["coat", "cape", "mantle"])
      this[n] = new Cloth(make[n].d, make[n].o);
    // it flies out as wide as it likes, but never up over his chest
    this.coat.swing ||= 1.18;
    this.legs = this.lines(LEGS);
    this.hands = this.lines(HANDS);
    this.body = this.lines(BODY);
    this.worn = false;
    /** How much thicker his legs are than without armour, in metres. */
    this.thick = 0;
    this.hips = null;
    this.heights = new Float64Array(NET * NET);
    this.floor = (x, z) => {
      const u = clamp((x / WIDE + 1) * 0.5 * (NET - 1), 0, NET - 1.001);
      const v = clamp((z / WIDE + 1) * 0.5 * (NET - 1), 0, NET - 1.001);
      const i = Math.floor(u);
      const j = Math.floor(v);
      const f = u - i;
      const g = v - j;
      const h = this.heights;
      const k = j * NET + i;
      return (
        (h[k] * (1 - f) + h[k + 1] * f) * (1 - g) +
        (h[k + NET] * (1 - f) + h[k + NET + 1] * f) * g
      );
    };
    this.time = 0;
  }

  // the thick lines with their ends in the axes of their bones
  lines(list) {
    const { B } = this.P;
    const own = (n, at) =>
      new V(...at).applyQuaternion(B[n].q.clone().invert());
    return list.map(([a, p, b, q, r0, r1]) => ({
      a,
      p: own(a, p),
      b,
      q: own(b, q),
      r0,
      r1,
    }));
  }

  caps(list, out, more = 0) {
    const { P } = this;
    const a = new V();
    const b = new V();
    const q = new Q();
    for (const c of list) {
      const put = (v, n, p) =>
        v.copy(p).applyQuaternion(P.b[n].getWorldQuaternion(q)).add(P.pos(n));
      put(a, c.a, c.p);
      put(b, c.b, c.q);
      out.push(a.x, a.y, a.z, b.x - a.x, b.y - a.y, b.z - a.z);
      out.push(c.r0 + more, c.r1 + more);
    }
    return out;
  }

  // the scabbard, and which way is away from him there
  scabbard() {
    const { P } = this;
    const p = P.pos("cc_sword_case");
    const d = new V(1, 0, 0).applyQuaternion(P.quat("cc_sword_case"));
    const a = p.clone().addScaledVector(d, SCABBARD[0]);
    const b = p.clone().addScaledVector(d, SCABBARD[1]);
    const n = a.clone().lerp(b, 0.5).sub(P.pos("rootx"));
    n.y = 0;
    n.addScaledVector(d, -d.dot(n)).normalize();
    const go = b.sub(a);
    return { a, go, n };
  }

  // what the cloak lies over: the scabbard as far as it is under it, and his
  // arms while they are beside or behind him
  under({ a, go, n }) {
    const { P } = this;
    const out = [
      a.x,
      a.y,
      a.z,
      go.x * 0.3,
      go.y * 0.3,
      go.z * 0.3,
      -0.034,
      n.x,
      n.y,
      n.z,
    ];
    const mid = P.pos("spine_02x");
    const ahead = new V(0, 0, 1).applyQuaternion(
      P.quat("spine_02x").multiply(P.B.spine_02x.q.clone().invert()),
    );
    ahead.y = 0;
    ahead.normalize();
    for (const s of "lr")
      for (const [from, to, r] of [
        ["arm_stretch", "forearm_stretch", 0.07],
        ["forearm_stretch", "hand", 0.058],
      ]) {
        const A = P.pos(from + s);
        const d = P.pos(to + s).sub(A);
        const w = A.clone().addScaledVector(d, 0.5).sub(mid);
        w.y = 0;
        w.normalize();
        const firm = clamp((0.62 - w.dot(ahead)) / 0.35, 0, 1);
        w.addScaledVector(d, -w.dot(d) / d.lengthSq())
          .normalize()
          .multiplyScalar(firm * 2.4);
        out.push(A.x, A.y, A.z, d.x, d.y, d.z, -r, w.x, w.y, w.z);
      }
    return out;
  }

  // where the cut shape goes: with his chest and hips, and over his arms with
  // them, however they twist in their sleeves
  follow() {
    const { P, mats, names, back } = this;
    const m = new M();
    const chest = new M();
    const q = new Q();
    names.forEach((n, i) => {
      if (HANG[n]) {
        const at = P.pos(n);
        const to = P.pos(n.replace("arm", "forearm")).sub(at).normalize();
        const from = HANG[n].clone().transformDirection(chest);
        const own = P.B[n].p.clone().applyMatrix4(chest);
        m.makeRotationFromQuaternion(q.setFromUnitVectors(from, to))
          .setPosition(at)
          .multiply(new M().makeTranslation(own.negate()))
          .multiply(chest);
      } else {
        m.compose(P.pos(n), P.quat(n), ONE).multiply(back[i]);
        if (n === "spine_03x") chest.copy(m);
      }
      m.toArray(mats, i * 16);
    });
  }

  /** Puts the cloak on or takes it off. */
  wear(on) {
    if (on && !this.worn)
      for (const c of [this.cape, this.mantle]) c.fresh = c.thrown = true;
    this.worn = on;
  }

  /** Hang it anew: he was put somewhere else. */
  fresh() {
    this.hips = null;
    for (const n of ["coat", "cape", "mantle"]) this[n].fresh = true;
  }

  // In a cut or a somersault his hips turn faster than cloth could follow: it
  // would wrap itself round his head. From a certain speed on they take it
  // along, the more the faster they are.
  whip(dt) {
    const { P, hips } = this;
    const now = { p: P.pos("rootx"), q: P.quat("rootx") };
    this.hips = now;
    if (!hips || dt <= 0) return null;
    const q = now.q.clone().multiply(hips.q.clone().invert());
    if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
    const rate = (2 * Math.acos(Math.min(1, q.w))) / dt;
    const share = clamp((rate - 5) / 11, 0, 0.82);
    if (share <= 0) return null;
    const turn = new Q().slerp(q, share);
    const to = hips.p.clone().lerp(now.p, share);
    return [turn.toArray(), hips.p.toArray(), to.toArray()];
  }

  /**
   * One step.
   * @param dt    seconds
   * @param went  { turned, x, y, z }: how he moved since the last step
   * @param air   the wind, metres a second
   * @param ground (x, z): heights round him, or null
   */
  step(dt, went, air, ground) {
    const { mats, coat, cape, mantle, worn } = this;
    this.follow();
    if (ground)
      for (let j = 0; j < NET; j++)
        for (let i = 0; i < NET; i++)
          this.heights[j * NET + i] = ground(
            ((i / (NET - 1)) * 2 - 1) * WIDE,
            ((j / (NET - 1)) * 2 - 1) * WIDE,
          );
    const floor = ground ? this.floor : null;
    const wind = [air.x, air.y, air.z];
    const legs = this.caps(this.legs, [], this.thick);
    const line = this.scabbard();
    const { a, go, n } = line;
    const over = [a.x, a.y, a.z, go.x, go.y, go.z, 0.03, n.x, n.y, n.z];
    const move = (c, share) =>
      went && c.carry(went.turned, went.x, went.y, went.z, share);
    move(coat, 0.45);
    const whip = this.whip(dt);
    if (whip) coat.whirl(...whip);
    coat.pose(mats);
    const near = this.caps(this.hands, legs.slice());
    coat.step(dt, { caps: near, over, wind, floor });
    if (!worn) return;
    const all = this.caps(this.body, legs);
    const laid = this.under(line);
    let below = coat;
    for (const c of [cape, mantle]) {
      move(c, 0.62);
      if (whip) c.whirl(...whip);
      c.pose(mats);
      c.step(dt, { caps: all, over: laid, wind, floor, under: below });
      below = c;
    }
  }

  /** How far out the coat stands on his right at this height and depth. */
  edge(y, z) {
    const { p, n } = this.coat;
    let x = 0;
    for (let i = 0; i < n * 3; i += 3)
      if (
        p[i] < x &&
        Math.abs(p[i + 1] - y) < 0.05 &&
        Math.abs(p[i + 2] - z) < 0.06
      )
        x = p[i];
    return x;
  }
}
