// How he gets about: standing, walking, running, sprinting, jumping, drawing,
// cutting and posing. Every move is a clip in his model file; this picks and
// blends them, keeps his soles on uneven ground, turns his head to what
// matters and lets coat and cloak hang and fly by themselves, live.
//
// Where he is and how fast he goes is decided outside (engine/mover.mjs). All
// numbers here are in metres, seconds and radians, in his own axes: x to his
// left, y up, z the way he faces.
import * as THREE from "three";

const { Quaternion: Q, Vector3: V } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
const HOLD = ["cc_sword", "cc_sword_case", "cc_sword_sheathed"];
const [, CASE, SWORD] = HOLD;
/** How high his hips are when he stands, in metres. */
const STANDS = 0.96;
const UP = new V(0, 1, 0);
/** All of his metal arm. */
export const LEFT =
  /^(shoulderl|arm_\w+l$|forearm_\w+l$|handl$|(thumb|index|middle|ring|pinky)\w*l$)/;

// The gaits: the speed they were made for, metres in one loop of two steps, and
// when in the loop his left and right foot come down. With the sword out he
// runs another way.
const GAITS = {
  "": [
    { name: "walk", speed: 1.8, stride: 1.62, falls: [0.8, 0.31] },
    { name: "run", speed: 4.85, stride: 2.99, falls: [0.87, 0.41] },
    { name: "sprint", speed: 7, stride: 3.5, falls: [0.93, 0.43] },
  ],
  sword_: [
    { name: "walk", speed: 1.8, stride: 1.62, falls: [0.8, 0.31] },
    { name: "run", speed: 4.6, stride: 2.76, falls: [0.87, 0.41] },
    { name: "sprint", speed: 7.4, stride: 3.55, falls: [0.93, 0.43] },
  ],
};

// Moves that play through once. of, from, to: which part of whose clip it is.
// bite: when the edge cuts. chain: from when the next cut may follow. free:
// from when he may walk off, arms: his arms finish it then. hold: here he waits
// while the key is held down. click: the sword is home. fade: how long he takes
// to get into it. rate: how fast it runs. back: it takes him backwards.
const ONCE = {
  // the sword is out: one cut flows into the next
  cut_1: {
    bite: [0.105, 0.235],
    chain: 0.25,
    free: 0.42,
    hold: 0.045,
    fade: 0.07,
  },
  cut_2: { bite: [0.065, 0.225], chain: 0.295, free: 0.48, fade: 0.035 },
  cut_3: { bite: [0.12, 0.455], chain: 0.6, free: 0.74, fade: 0.035 },
  cut_4: { bite: [0.05, 0.36], chain: 0.42, free: 0.54, fade: 0.035 },
  cut_5: {
    bite: [0.36, 0.505],
    chain: 0.8,
    free: 0.9,
    hold: 0.1,
    fade: 0.06,
  },
  // it is in its scabbard: out, through, and home again
  iai_1: {
    bite: [0.15, 0.255],
    chain: 0.27,
    free: 0.42,
    hold: 0.06,
    fade: 0.07,
    click: 1.083,
    arms: true,
  },
  iai_2: {
    bite: [0.086, 0.216],
    chain: 0.266,
    free: 0.426,
    fade: 0.035,
    click: 1.083,
    arms: true,
  },
  iai_3: {
    bite: [0.135, 0.275],
    chain: 0.9,
    free: 0.46,
    fade: 0.035,
    click: 0.9,
    arms: true,
  },
  iai_dash: {
    bite: [0.575, 0.695],
    chain: 2.45,
    free: 1.0,
    hold: 0.5,
    fade: 0.12,
    click: 2.417,
    arms: true,
  },
  draw: {
    of: "iai_1",
    from: 0,
    to: 0.3,
    bite: [0.15, 0.255],
    free: 0.27,
    fade: 0.08,
  },
  sheathe: {
    of: "iai_1",
    from: 0.43,
    free: 0.62,
    fade: 0.22,
    click: 1.083,
    arms: true,
  },
  jump: { from: 0.04, leave: 0.133, land: 0.65, free: 0.7, fade: 0.09 },
  // out of the way, the sword at home or in his hand
  dodge: { touch: 0.215, chain: 0.21, free: 0.27, fade: 0.045 },
  sword_dodge: { touch: 0.215, chain: 0.21, free: 0.27, fade: 0.045 },
  bow: { free: 2.4, fade: 0.3, rate: 1.35 },
  wave: { free: 2.5, fade: 0.3, rate: 1.35 },
};
const NEXT = {
  cut_1: "cut_2",
  cut_2: "cut_3",
  cut_3: "cut_4",
  cut_4: "cut_5",
  cut_5: "cut_1",
  iai_1: "iai_2",
  iai_2: "iai_3",
  iai_3: "iai_1",
  iai_dash: "iai_1",
  draw: "cut_1",
  dodge: "iai_1",
  sword_dodge: "cut_1",
};
/** The same in the air, where he cannot step or leap. */
const SLASH = {
  cut_1: "cut_2",
  cut_2: "cut_1",
  iai_1: "iai_2",
  iai_2: "iai_1",
};
/** The heavy ones, and how long the key is held down for one. */
const HEAVY = { in: "iai_dash", out: "cut_5" };
const LONG = 0.18;
/** So long after its time the next cut is no longer the next but the first. */
const LATE = 0.32;

// Poses that hold until he moves. low: he gets down for it. knees: he stands
// on them.
export const POSES = [
  { name: "arms_crossed", label: "Arms crossed" },
  { name: "thinking", label: "Thinking" },
  { name: "welcome", label: "Welcome" },
  { name: "hands_on_sword", label: "Hands on the sword" },
  { name: "ready_to_draw", label: "Ready to draw" },
  { name: "sword_ready", label: "Sword ready" },
  { name: "sword_high", label: "Sword high" },
  { name: "sword_low", label: "Sword low" },
  { name: "sword_shoulder", label: "Sword on the shoulder" },
  { name: "look_at_blade", label: "Looking at the blade" },
  { name: "kneeling", label: "Kneeling", low: true, knees: true },
  { name: "by_the_water", label: "Down on one knee", low: true },
];
const POSE = Object.fromEntries(POSES.map((p) => [p.name, p]));
const BODY = /^(spine|root)/;
const ARMS = /arm|hand|shoulder|thumb|index|middle|ring|pinky/;

// Two lines, a to b and c to e: how far apart, and where on each that is.
function apart(a, b, c, e) {
  const [u, v] = [b.clone().sub(a), e.clone().sub(c)];
  const w = a.clone().sub(c);
  const [uu, vv, uv] = [u.lengthSq(), v.lengthSq(), u.dot(v)];
  const [uw, vw] = [u.dot(w), v.dot(w)];
  const den = uu * vv - uv * uv;
  let s = den > 1e-9 ? clamp((uv * vw - uw * vv) / den, 0, 1) : 0;
  const t = clamp((uv * s + vw) / vv, 0, 1);
  s = uu > 1e-9 ? clamp((uv * t - uw) / uu, 0, 1) : 0;
  const [p, r] = [
    a.clone().addScaledVector(u, s),
    c.clone().addScaledVector(v, t),
  ];
  return { d: p.distanceTo(r), p, r };
}

export class Walker {
  /**
   * @param P      his skeleton (rig.mjs)
   * @param life   how he stands and breathes (life.mjs)
   * @param dress  his coat and cloak (dress.mjs)
   * @param clips  the animations in his model file
   * @param parts  { hand, sheathed }: what is drawn of the sword in his hand
   *               and of the one in the scabbard
   * @param tell   called with what just happened: step, land, leave, draw,
   *               sheathe, swing
   */
  constructor(P, life, dress, clips, parts, tell = () => {}) {
    Object.assign(this, { P, life, dress, parts, tell });
    life.dress = dress;
    this.once = { ...ONCE };
    this.names = Object.keys(P.b);
    this.nq = this.names.length * 4;
    const size = this.nq + 3 + HOLD.length * 3;
    this.index = Object.fromEntries(this.names.map((n, i) => [n, i]));
    this.clips = Object.fromEntries(clips.map((c) => [c.name, this.table(c)]));
    // shown: the pose on screen. The rest is scratch space.
    this.shown = new Float32Array(size);
    this.old = new Float32Array(size);
    this.one = new Float32Array(size);
    this.two = new Float32Array(size);
    this.sum = new Float32Array(size);
    // how much of an arm move he makes while his legs keep walking
    this.upper = this.names.map((n) => this.share(P.b[n]));
    this.act = null; // a move or pose that has his whole body
    this.fit = null; // who leads his hands while he stands
    this.arms = null; // draw or put away while he walks
    this.want = null; // the cut that comes next
    this.point = null; // where his metal arm is led: see weapon.mjs
    this.grip = null; // for how long the key for his sword is down
    this.out = false; // the sword is in his hand
    this.long = 1; // how long its blade is, beside the slim one
    this.carry = 0; // 0: moves of empty hands, 1: moves with the sword out
    this.homing = false; // after his skill the sword goes home
    this.then = null; // the pose that waits for the sword to be drawn or put away
    this.phase = 0;
    this.speed = 0;
    this.fade = { t: 1, sec: 1 };
    this.look = { yaw: 0, pitch: 0 };
    this.lift = { l: 0, r: 0, hips: 0 };
    this.lean = { l: [0, 0], r: [0, 0] };
    this.nudge = new Q(); // how far an arm has pushed his sword aside
    this.breeze = 1; // how strong the wind is round him
    this.flight = null; // how he is held in the air: see flight.mjs
    this.contacts = [
      [new V(), new V(), 0],
      [new V(), new V(), 0],
    ];
    this.first = true;
  }

  share(bone) {
    const part = { spine_01x: 0.35, spine_02x: 0.7 };
    if (bone.name in part) return part[bone.name];
    if (bone.name.startsWith("cc_sword")) return 1;
    for (let b = bone; b; b = b.parent) if (b.name === "spine_03x") return 1;
    return 0;
  }

  // a clip as a list of curves and where each goes in the pose
  table(clip) {
    const curves = [];
    let shown = null;
    let step = null;
    for (const track of clip.tracks) {
      const [bone, path] = track.name.split(".");
      if (path === "scale") {
        if (bone === "cc_sword") shown = track.createInterpolant();
        continue;
      }
      if (bone === "root" && path === "position") {
        step = track.createInterpolant();
        continue;
      }
      if (!(bone in this.index)) continue;
      const turn = path === "quaternion";
      const at = turn
        ? this.index[bone] * 4
        : this.nq + (bone === "rootx" ? 0 : 3 + HOLD.indexOf(bone) * 3);
      if (at >= 0) curves.push([track.createInterpolant(), at, turn ? 4 : 3]);
    }
    return { sec: clip.duration, curves, shown, step };
  }

  /** More moves, from another file. once: which of them play a single time. */
  learn(clips, once = {}) {
    for (const c of clips) this.clips[c.name] = this.table(c);
    Object.assign(this.once, once);
  }

  has(name) {
    return name in this.clips;
  }

  /** Does this pose need the sword in his hand? */
  needsSword(name) {
    return (this.clip(name)?.shown?.evaluate(0.01)[0] ?? 0) > 0.5;
  }

  /**
   * With his metal arm as a blade he fights another way: { cut, held, guard },
   * his first cut while the sword is at home, the one for a key held down, and
   * how he holds his arm while the sword is in the other hand. Null: as always.
   */
  bladed = null;

  /** The clip behind a move. */
  clip(name) {
    return this.clips[this.once[name]?.of ?? name];
  }

  read(name, t, buf) {
    const c = this.clip(name);
    const u = this.once[name] ? clamp(t, 0, c.sec - 1e-4) : t % c.sec;
    for (const [curve, at, w] of c.curves) {
      const r = curve.evaluate(u);
      for (let x = 0; x < w; x++) buf[at + x] = r[x];
    }
  }

  // ---- what he is asked to do

  /** Busy with something that walking may not interrupt yet. */
  get busy() {
    const a = this.act;
    return !!a && !!this.once[a.name] && a.t < this.once[a.name].free;
  }

  get cutting() {
    return !!this.act && !!this.once[this.act.name]?.bite;
  }

  /** Which edges cut just now: that of his sword, that of his metal arm. */
  get edges() {
    const e = { sword: false, arm: false };
    for (const m of [this.arms, this.act]) {
      const o = m && this.once[m.name];
      const in_ = ([a, b]) => m.t >= a && m.t <= b;
      if (!o?.bite || !(in_(o.bite) || o.more?.some(in_))) continue;
      if (o.edge !== "arm") e.sword = true;
      // the other arm goes along, and cuts with it
      if (o.edge === "arm" || (this.bladed && this.out)) e.arm = true;
    }
    return e;
  }

  /** True while an edge of his cuts. */
  get biting() {
    const { sword, arm } = this.edges;
    return sword || arm;
  }

  /** The sword goes straight home again: what it went through doesn't know yet. */
  get quiet() {
    return [this.arms, this.act].some(
      (m) => m?.name.startsWith("iai_") && m.t < this.once[m.name].click,
    );
  }

  /** His left hand has the scabbard: the sword comes out of it, or goes home. */
  get scabbard() {
    return [this.arms, this.act].some(
      (m) =>
        m &&
        /^(draw|sheathe|iai_)/.test(m.name) &&
        m.t < (this.once[m.name].click ?? 0.24),
    );
  }

  /** He is ready for a heavy cut, and waits. */
  get waits() {
    const a = this.act;
    if (a?.wait !== undefined) return a.t > 0.12;
    return (
      this.grip !== null &&
      !!a &&
      this.heavy === a.name &&
      a.t >= (this.once[a.name].hold ?? 9) - 0.12
    );
  }

  /** A cut has begun and hasn't fallen yet: he can still turn. */
  get turns() {
    const a = this.act;
    if (this.dodging) return a.t < 0.1;
    if (this.fires) return a.t < this.once[a.name].fire;
    return this.cutting && a.t < this.once[a.name].bite[0] + 0.02;
  }

  /** One of his skills has begun and hasn't left the blade: he still aims. */
  get aims() {
    const o = this.once[this.act?.name];
    return o?.cast !== undefined && this.act.t < o.cast;
  }

  /** All of him is behind a shot out of his metal arm. */
  get fires() {
    return !!this.act && this.once[this.act.name]?.fire !== undefined;
  }

  get dodging() {
    return !!this.act && this.once[this.act.name]?.touch !== undefined;
  }

  get airborne() {
    const a = this.act;
    if (this.flies) return true;
    return (
      a?.name === "jump" &&
      a.t > this.once.jump.leave &&
      a.t < this.once.jump.land
    );
  }

  /** The suit carries him. */
  get flies() {
    return !!this.flight?.on;
  }

  begin(name, sec, t = this.once[name]?.from ?? 0) {
    this.old.set(this.shown);
    this.fade = { t: 0, sec };
    this.act = name ? { name, t, told: {} } : null;
  }

  /**
   * His hand on the sword: a tap is a quick cut, one after the other. Held down
   * it becomes a heavy one, and that waits until the key is let go. In the
   * scabbard the sword goes back there after every cut.
   */
  cut() {
    this.grip = 0;
    const a = this.act;
    this.giveWay();
    if (this.flies) return this.slash();
    if (this.arms && !this.arms.home) return;
    if (a?.name === "jump") {
      if (this.airborne)
        this.arms = {
          name: this.out ? "cut_1" : (this.bladed?.cut ?? "iai_1"),
          t: 0,
          k: 0,
          told: {},
        };
      return;
    }
    const own = !this.out && !this.arms && this.bladed?.cut;
    const first = own || (this.out && !this.arms ? "cut_1" : "iai_1");
    if (a && (this.cutting || this.dodging)) {
      const { chain, click = 9 } = this.once[a.name];
      if (chain === undefined || a.t < chain + LATE) {
        this.want = this.after(a.name);
        return;
      }
      // half way home it is quicker to let it go in
      if (a.t < click && this.once[a.name].arms) {
        this.show(false);
        this.begin("iai_1", 0.1, this.once.iai_1.hold);
        return;
      }
    }
    if (this.arms) {
      this.arms = null;
      this.show(false);
    }
    this.begin(first, this.once[first].fade);
  }

  // in the air his arms cut alone, two ways in turn
  slash(as) {
    const u = this.arms;
    if (u?.air && !as) u.next = true;
    if (u) return false;
    const name = as ?? (this.out ? "cut_1" : (this.bladed?.cut ?? "iai_1"));
    this.arms = {
      name,
      t: this.once[name].hold ?? 0,
      k: 0,
      told: {},
      air: true,
    };
    return true;
  }

  /**
   * One of the skills of his sword: see skills/. Out of a cut it follows without
   * a stop. With the sword at home he draws it for that, if it has no way of its
   * own out of the scabbard, and puts it away again.
   */
  skill(what) {
    const a = this.act;
    const home = !this.out || !!a?.name.startsWith("iai_");
    const [mine, own] = [`skill_${what}`, `iai_${what}`];
    const name = (home || !this.once[mine]) && this.once[own] ? own : mine;
    if (!this.once[name] || !this.clip(name)) return false;
    this.giveWay();
    // in the air only his arms do it. The storm is so quick that it's all of
    // him: for that he stands, or the suit carries him
    const jumps = a?.name === "jump";
    if (what === "storm") {
      if (jumps && !this.flies) return false;
    } else if (jumps || this.flies) return this.slash(name);
    if (this.arms && !this.arms.home) return false;
    if (a && (this.cutting || this.dodging)) {
      const { chain } = this.once[a.name];
      if (chain !== undefined && a.t < chain + LATE) {
        this.want = name;
        return true;
      }
    } else if (this.busy && !(jumps && this.flies)) return false;
    if (this.arms) {
      this.arms = null;
      this.show(false);
    }
    this.homing = false;
    if (name === mine && !this.out) {
      this.begin("draw", this.once.draw.fade);
      this.want = name;
      this.homing = true;
    } else this.begin(name, this.once[name].fade);
    return true;
  }

  // which cut comes after this one
  after(name) {
    const next = NEXT[name] ?? this.once[name].next;
    return this.bladed && !this.out && next === "iai_1"
      ? this.bladed.cut
      : next;
  }

  // the heavy one, as he stands now
  get heavy() {
    if (this.out) return HEAVY.out;
    return this.bladed?.held ?? HEAVY.in;
  }

  /** The key is let go. */
  loose() {
    this.grip = null;
  }

  // a quick move of his metal arm alone gives way to whatever comes next; only
  // a shot goes off first
  giveWay() {
    const u = this.arms;
    if (u?.quick && u.t >= (this.once[u.name]?.fire ?? 0)) this.arms = null;
  }

  /** Draws the sword or puts it away; on the move only his arms do it. */
  sword(out = !this.out) {
    this.giveWay();
    if (out === this.out || this.arms || this.busy) return;
    const name = out ? "draw" : "sheathe";
    if (this.speed > 0.35)
      this.arms = { name, t: this.once[name].from, k: 0, told: {} };
    else this.begin(name, this.once[name].fade);
  }

  /**
   * A move of a few bones alone, whatever the rest of him does.
   * @param only  their names
   */
  arm(name, only) {
    if (this.arms || this.busy) return false;
    this.arms = { name, t: 0, k: 0, told: {}, only };
    return true;
  }

  /** Out of the way at once, even out of a cut: only not while its edge is in something. */
  dodge() {
    const a = this.act;
    if (this.arms?.quick) this.arms = null;
    if (this.biting || (this.arms && !this.arms.home)) return false;
    if (this.busy && !this.cutting && !this.fires) return false;
    // the sword that was on its way home is there now
    if (this.arms || a?.name.startsWith("iai_") || a?.name === "sheathe")
      this.show(false);
    this.arms = this.want = this.then = this.grip = null;
    this.homing = false;
    const name = this.out ? "sword_dodge" : "dodge";
    this.begin(name, POSE[a?.name]?.low ? 0.2 : this.once[name].fade);
    return true;
  }

  jump() {
    const u = this.arms;
    if (this.busy || (u && !u.home && !u.quick)) return false;
    this.begin("jump", this.once.jump.fade, this.once.jump.from);
    return true;
  }

  /** A pose to hold, or a move that plays once: bow, wave. Null: stand. */
  pose(name) {
    if (this.busy) return;
    if (!name) {
      if (this.act) this.begin(null, POSE[this.act.name]?.low ? 0.75 : 0.38);
      return;
    }
    if (this.act?.name === name && !this.once[name]) return;
    const need = this.needsSword(name);
    if (need !== this.out) {
      const how = need ? "draw" : "sheathe";
      this.begin(how, POSE[this.act?.name]?.low ? 0.7 : 0.25);
      this.then = name;
      return;
    }
    const low = POSE[name]?.low || POSE[this.act?.name]?.low;
    this.begin(name, this.once[name]?.fade ?? (low ? 0.8 : 0.48));
  }

  show(out) {
    this.out = out;
    for (const o of this.parts.hand) o.visible = out;
    for (const o of this.parts.sheathed) o.visible = !out;
  }

  // ---- blending

  // out += buf * w, with each turn taken the short way round
  mix(out, buf, w, start) {
    if (start) {
      for (let i = 0; i < out.length; i++) out[i] = buf[i] * w;
      return;
    }
    for (let i = 0; i < this.nq; i += 4) {
      const d =
        out[i] * buf[i] +
        out[i + 1] * buf[i + 1] +
        out[i + 2] * buf[i + 2] +
        out[i + 3] * buf[i + 3];
      const s = d < 0 ? -w : w;
      for (let x = 0; x < 4; x++) out[i + x] += buf[i + x] * s;
    }
    for (let i = this.nq; i < out.length; i++) out[i] += buf[i] * w;
  }

  // more than one move at once, each with its share: act.of() => [[name, share], ...]
  several({ of, t }) {
    of().forEach(([name, w], i) => {
      this.read(name, t, this.one);
      this.mix(this.sum, this.one, w, i === 0);
    });
    this.settle(this.sum);
  }

  // under a roof he can't go so high: only k of the way up from where he stands
  lower(k) {
    const y = this.nq + 1;
    this.sum[y] -= Math.max(0, this.sum[y] - STANDS) * (1 - k);
  }

  settle(out) {
    for (let i = 0; i < this.nq; i += 4) {
      const l = Math.hypot(out[i], out[i + 1], out[i + 2], out[i + 3]) || 1;
      for (let x = 0; x < 4; x++) out[i + x] /= l;
    }
  }

  // standing and moving in one: which gaits lie around his speed, all in step
  moving(t, dt, buf) {
    const v = this.speed;
    const idle = 1 - soft(v / 1.15);
    // (not while his arms are only bringing it home)
    const armed = this.out && !this.once[this.arms?.name]?.arms;
    this.carry = clamp(this.carry + (armed ? dt : -dt) / 0.35, 0, 1);
    const sword = soft(this.carry);
    const ways = Object.entries(GAITS).map(([set, all]) => {
      let i = 0;
      while (i < all.length - 2 && v > all[i + 1].speed) i++;
      const [a, b] = [all[i], all[i + 1]];
      const k = clamp((v - a.speed) / (b.speed - a.speed), 0, 1);
      const slow = v < all[0].speed ? 0.6 + 0.4 * (v / all[0].speed) : 1;
      const stride = (a.stride + (b.stride - a.stride) * k) * slow;
      return { set, a, b, k, stride, share: set ? sword : 1 - sword };
    });
    const stride = ways.reduce((sum, w) => sum + w.stride * w.share, 0);
    const was = this.phase;
    this.phase = (this.phase + (v * dt) / stride) % 1;
    if (v > 0.5 && !this.act)
      for (const foot of [0, 1]) {
        const { a, b, k } = ways[sword > 0.5 ? 1 : 0];
        const f = a.falls[foot] + (b.falls[foot] - a.falls[foot]) * k;
        const passed =
          was <= this.phase
            ? f > was && f <= this.phase
            : f > was || f <= this.phase;
        if (passed) this.tell("step", { foot, speed: v });
      }
    let start = true;
    const put = (w) => {
      if (w <= 0) return;
      this.mix(buf, this.one, w, start);
      start = false;
    };
    if (idle > 0 && sword < 1) {
      this.life.update(t, dt);
      this.grab(this.one);
      put(idle * (1 - sword));
    }
    if (idle > 0 && sword > 0) {
      this.read("sword_idle", t, this.one);
      put(idle * sword);
    }
    if (idle < 1)
      for (const { set, a, b, k, share } of ways)
        for (const [g, w] of [
          [a, 1 - k],
          [b, k],
        ]) {
          if (share * w <= 0) continue;
          const name = set + g.name;
          this.read(name, this.phase * this.clips[name].sec, this.one);
          put(share * w * (1 - idle));
        }
    this.settle(buf);
  }

  grab(buf) {
    const { b } = this.P;
    this.names.forEach((n, i) => b[n].quaternion.toArray(buf, i * 4));
    b.rootx.position.toArray(buf, this.nq);
    HOLD.forEach((n, j) => b[n].position.toArray(buf, this.nq + 3 + j * 3));
  }

  // a game has led these: the next move starts from there
  keep(which) {
    const { b } = this.P;
    for (const n of this.names)
      if (which.test(n)) b[n].quaternion.toArray(this.shown, this.index[n] * 4);
    if (which === BODY) b.rootx.position.toArray(this.shown, this.nq);
  }

  write(buf) {
    const { P } = this;
    this.names.forEach((n, i) => {
      const b = P.b[n];
      b.quaternion.fromArray(buf, i * 4);
      if (n !== "rootx" && !HOLD.includes(n) && P.N[n])
        b.position.copy(P.N[n].p);
      b.scale.set(1, 1, 1);
    });
    P.b.rootx.position.fromArray(buf, this.nq);
    HOLD.forEach((n, j) => P.b[n].position.fromArray(buf, this.nq + 3 + j * 3));
    P.hero.updateMatrixWorld(true);
  }

  // ---- soles on the ground

  // Raises each foot by the ground under it and lowers his hips to the lower
  // one. ground(x, z) gives heights in his own axes, 0 where he stands.
  plant(ground, dt, still) {
    const { P } = this;
    if (POSE[this.act?.name]?.knees) {
      let h = 0;
      for (const n of ["leg_stretchl", "leg_stretchr", "footl", "footr"]) {
        const p = P.pos(n);
        h += ground(p.x, p.z) / 4;
      }
      P.b.rootx.position.y += h;
      P.b.rootx.updateMatrixWorld(true);
      return;
    }
    const rate = this.first ? 1 : 1 - Math.exp(-dt * (still ? 14 : 26));
    const legs = ["l", "r"].map((s) => {
      const toe = P.pos("toes_01" + s);
      const at = P.pos("foot" + s);
      const goal = clamp(ground(at.x, at.z), -0.45, 0.5);
      this.lift[s] += (goal - this.lift[s]) * rate;
      // which way the ground leans under a foot that is down
      const down = 1 - soft((Math.min(toe.y, at.y - 0.1) - 0.045) / 0.09);
      const run = Math.max(0.08, Math.hypot(toe.x - at.x, toe.z - at.z));
      const fx = (toe.x - at.x) / run;
      const fz = (toe.z - at.z) / run;
      const rise = (ground(toe.x, toe.z) - goal) / run;
      const side =
        (ground(at.x + fz * 0.05, at.z - fx * 0.05) -
          ground(at.x - fz * 0.05, at.z + fx * 0.05)) /
        0.1;
      const lean = this.lean[s];
      lean[0] += (clamp(rise, -0.8, 0.8) * down - lean[0]) * rate;
      lean[1] += (clamp(side, -0.6, 0.6) * down * 0.7 - lean[1]) * rate;
      const n = new V(
        -fx * lean[0] - fz * lean[1],
        1,
        -fz * lean[0] + fx * lean[1],
      ).normalize();
      const tip = new Q().setFromUnitVectors(UP, n);
      return {
        s,
        at,
        up: this.lift[s],
        hold: ["foot", "toes_01"].map((n) => P.quat(n + s).premultiply(tip)),
        pole: P.pos("leg_stretch" + s).sub(
          P.pos("thigh_stretch" + s)
            .add(at)
            .multiplyScalar(0.5),
        ),
      };
    });
    const drop = this.airborne ? 0 : Math.min(0, legs[0].up, legs[1].up);
    this.lift.hips += (drop - this.lift.hips) * rate;
    P.b.rootx.position.y += this.lift.hips;
    P.b.rootx.updateMatrixWorld(true);
    for (const f of legs) {
      f.at.y += this.airborne ? Math.max(0, f.up) : f.up;
      P.ik(
        "thigh_stretch" + f.s,
        "leg_stretch" + f.s,
        "foot" + f.s,
        f.at,
        f.pole,
      );
      P.setQ("foot" + f.s, f.hold[0]);
      P.setQ("toes_01" + f.s, f.hold[1]);
    }
  }

  // ---- once a frame

  /**
   * @param t       seconds on his clock
   * @param dt      the step
   * @param m       speed, turned (radians since the last frame), push (his
   *                acceleration, in his axes), yaw, ground(x, z), look
   *                ({ yaw, pitch, k } in degrees, or null)
   * @returns how far a move carries him forward in this step
   */
  update(t, dt, m) {
    const { P, life } = this;
    const h = P.hero;
    const place = [h.position.clone(), h.quaternion.clone()];
    h.position.set(0, 0, 0);
    h.quaternion.identity();
    h.updateMatrixWorld(true);
    this.speed = m.speed;
    life.ground = null; // his soles are set down here, for every move alike
    let carried = 0;

    if (this.grip !== null) this.grip += dt;
    const a = this.act;
    if (a) carried = this.advance(a, dt, m.speed);
    const now = this.act;
    if (now?.of) this.several(now);
    else if (now) {
      this.read(now.name, now.t, this.sum);
      if (now.low) this.lower(now.low);
    } else if (this.flies) {
      this.flight.pose(t, dt);
      this.grab(this.sum);
    } else this.moving(t, dt, this.sum);
    if (this.arms) this.overlay(dt);
    this.ward(t, dt);
    if (this.first) this.fade.t = this.fade.sec;
    if (this.fade.t < this.fade.sec) {
      this.fade.t += dt;
      const k = soft(this.fade.t / this.fade.sec);
      for (let i = 0; i < this.nq; i += 4)
        Q.slerpFlat(this.sum, i, this.old, i, this.sum, i, k);
      for (let i = this.nq; i < this.sum.length; i++)
        this.sum[i] = this.old[i] + (this.sum[i] - this.old[i]) * k;
    }
    this.shown.set(this.sum);
    this.write(this.shown);
    // a game may lean him aside and lead his hands: fit = { body, hands },
    // for one move or for whatever he does
    const fit = this.act?.fit ?? this.fit;
    if (fit?.body) {
      fit.body(dt);
      this.keep(BODY);
    }
    if (this.flies) this.lift.l = this.lift.r = this.lift.hips = 0;
    else this.plant(m.ground, dt, m.speed < 0.02);
    this.watch(m.look, dt);
    this.point?.(dt);
    if (fit?.hands) {
      fit.hands(dt);
      this.keep(ARMS);
    }
    this.aside(dt);
    if (this.out && this.long > 1.05 && !this.flies) this.rise(m.ground);
    this.hang(t, dt, m, place);
    this.touch();
    h.position.copy(place[0]);
    h.quaternion.copy(place[1]);
    h.updateMatrixWorld(true);
    this.first = false;
    return carried;
  }

  // a blade longer than the one he learnt with stays out of the ground: it turns
  // in his hands as far as it has to
  rise(ground) {
    const { P } = this;
    const [from, to] = [new V(), new V()];
    this.blade(from, to);
    const hand = P.pos("cc_sword");
    const low = ground(to.x, to.z) + 0.03 - to.y;
    if (low <= 0) return;
    const way = to.sub(hand);
    const l = way.length();
    const flat = Math.hypot(way.x, way.z);
    const now = Math.atan2(way.y, flat);
    const then = Math.asin(clamp((way.y + low) / l, -1, 1));
    const axis = new V(way.z, 0, -way.x);
    if (axis.lengthSq() < 1e-8) axis.set(1, 0, 0);
    const turn = new Q().setFromAxisAngle(
      axis.normalize(),
      -Math.min(0.75, then - now),
    );
    P.setQ("cc_sword", P.quat("cc_sword").premultiply(turn));
  }

  /**
   * The sword in his belt gives way when one of his arms comes against its
   * handle, turning about the place where the scabbard hangs. Not when that
   * hand holds it.
   */
  aside(dt) {
    const { P } = this;
    const { nudge } = this;
    const goal = new Q();
    if (!this.out) {
      const q = P.quat(SWORD);
      const along = new V(1, 0, 0).applyQuaternion(q);
      const at = P.pos(SWORD);
      const belt = P.pos(CASE).addScaledVector(along, 0.14);
      const [end, guard] = [-0.185, 0.05].map((x) =>
        at.clone().addScaledVector(along, x),
      );
      // where each hand is when it holds the scabbard, or the handle
      const held = {
        l: P.pos(CASE).addScaledVector(along, 0.115),
        r: at.clone().addScaledVector(along, -0.07),
      };
      for (const s of ["l", "r"]) {
        const [arm, elbow, hand] = [
          "arm_stretch",
          "forearm_stretch",
          "hand",
        ].map((n) => P.pos(n + s));
        if (hand.distanceTo(held[s]) < 0.135) continue;
        for (const [a, b] of [
          [elbow, hand.clone().lerp(elbow, 0.08)],
          [elbow.clone().lerp(arm, 0.6), elbow],
        ])
          for (let i = 0; i < 2; i++) {
            const turned = (p) => p.clone().sub(belt).applyQuaternion(goal);
            const [e, g] = [turned(end).add(belt), turned(guard).add(belt)];
            const { d, p, r } = apart(a, b, e, g);
            const short = 0.072 - d;
            if (short <= 0) continue;
            const way = r.clone().sub(p);
            // right through it: down and forward is where there's room
            if (d < 0.012) way.set(0, -0.6, 0.8);
            way.normalize();
            const arm_ = r.clone().sub(belt);
            const turn = new V().crossVectors(arm_, way);
            const l = turn.length();
            if (l < 1e-4) continue;
            goal.premultiply(
              new Q().setFromAxisAngle(
                turn.multiplyScalar(1 / l),
                Math.min(0.6, (short * l) / arm_.lengthSq() + short * 0.5),
              ),
            );
          }
      }
    }
    const rest = goal.w > 0.99999;
    nudge.slerp(goal, this.first ? 1 : 1 - Math.exp(-dt * (rest ? 7 : 26)));
    if (nudge.w > 0.99998) return;
    const belt = P.pos(CASE).addScaledVector(
      new V(1, 0, 0).applyQuaternion(P.quat(CASE)),
      0.14,
    );
    for (const n of [CASE, SWORD]) {
      const [p, q] = [P.pos(n), P.quat(n)];
      P.setP(n, p.sub(belt).applyQuaternion(nudge).add(belt));
      P.setQ(n, q.premultiply(nudge));
    }
  }

  advance(a, dt, speed) {
    const o = this.once[a.name];
    const c = this.clip(a.name);
    const was = a.t;
    if (!o) {
      a.t += dt;
      // a pose holds until he walks off
      if (speed > 0.05) this.begin(null, POSE[a.name]?.low ? 0.45 : 0.24);
      return 0;
    }
    // the longer he's in the air, the slower
    const jumps = a.name === "jump" && this.airborne;
    a.t += dt * (jumps ? (this.float ?? 1) : (o.rate ?? 1));
    const heavy = this.heavy === a.name;
    if (this.grip !== null && o.hold !== undefined) {
      if (was <= o.hold && a.t > o.hold) a.t = o.hold;
      // long enough to know that it isn't a tap
      if (!heavy && this.grip > LONG) {
        const next = this.heavy;
        this.begin(next, this.once[next].fade + 0.04);
        return 0;
      }
    }
    // his arm waits with a shot as long as the key is down
    if (a.wait !== undefined && a.t > a.wait) a.t = a.wait;
    this.report(a, o, c);
    const step = c.step
      ? c.step.evaluate(clamp(a.t, 0, c.sec))[2] -
        c.step.evaluate(clamp(was, 0, c.sec))[2]
      : 0;
    const end = o.to ?? c.sec - 0.02;
    const walks = speed > 0.05 && a.t >= o.free;
    if (this.then && a.t >= (o.click ?? end - 0.05)) {
      const next = this.then;
      this.then = null;
      this.begin(next, 0.5);
    } else if (a.t >= (o.chain ?? Infinity) && this.follow(a, o, heavy)) {
      // the next one is on its way
    } else if (a.name === "draw" && a.t >= end && this.want) {
      const next = this.want;
      this.want = null;
      this.begin(next, this.once[next].fade);
    } else if (a.t >= end || walks) {
      this.want = this.then = null;
      const home = o.skill && this.homing;
      // his arms bring the sword home while he goes
      if (walks && o.arms && a.t < o.click + 0.1)
        this.arms = { name: a.name, t: a.t, k: 1, told: a.told, home: true };
      this.begin(
        null,
        a.name === "jump" ? 0.16 : speed > 0.05 ? 0.24 : o.to ? 0.32 : 0.4,
      );
      // he had it in the scabbard before
      if (home) {
        this.homing = false;
        this.sword(false);
      }
    }
    // some moves go back; k: only a part of the way
    return (o.back ? step : Math.max(0, step)) * (a.k ?? 1);
  }

  // one cut after the other, without a stop
  follow(a, o, heavy) {
    let next = this.want;
    if (!heavy && this.grip !== null && this.grip > LONG) next = this.heavy;
    if (!next || a.t > o.chain + LATE + 0.05) return false;
    this.want = null;
    this.begin(next, this.once[next].fade, Math.min(0.03, a.t - o.chain));
    return true;
  }

  // what others want to hear of a move while it runs
  report(m, o, c) {
    const once = (key, at, ...rest) => {
      if (at === undefined || m.told[key] || m.t < at) return;
      m.told[key] = true;
      this.tell(key, ...rest);
    };
    if (o.bite) once("swing", o.bite[0] - 0.05, m.name);
    once("fire", o.fire, m.name);
    once("stab", o.stab, m.name);
    once("cast", o.cast, m.name);
    for (const k in o.marks) once(k, o.marks[k], m.name);
    once("step", o.touch, { foot: 0, speed: 5.5 });
    if (m.name === "jump") {
      once("leave", o.leave);
      once("land", o.land);
    }
    // the sword is where the clip has it, as soon as he has come into the move
    if (!c.shown || !/^(cut|iai|skill)_/.test(o.of ?? m.name)) return;
    if (o.skill && this.fade.t < this.fade.sec && m === this.act) return;
    const out = c.shown.evaluate(clamp(m.t, 0, c.sec - 1e-4))[0] > 0.5;
    if (out !== this.out && (!o.to || m.t <= o.to)) {
      this.show(out);
      if (out) this.tell("draw");
    }
    if (o.click) {
      once("sheathe", o.click - 0.3);
      once("click", o.click);
    }
  }

  // draw, cut or put away with the arms while the legs do something else
  overlay(dt) {
    const u = this.arms;
    const o = this.once[u.name] ?? { free: this.clips[u.name].sec - 0.25 };
    const c = this.clip(u.name);
    u.t += dt * (o.rate ?? 1);
    if (u.next && u.t >= o.chain) {
      const name = SLASH[u.name] ?? u.name;
      this.old.set(this.shown);
      this.fade = { t: 0, sec: 0.05 };
      this.arms = { name, t: 0.02, k: 1, told: {}, air: true, on: true };
      return this.overlay(0);
    }
    if (u.wait !== undefined && u.t > u.wait) u.t = u.wait;
    this.report(u, o, c);
    const end = u.only ? o.free : (o.to ?? o.click ?? o.free);
    const from =
      u.home || u.on
        ? 1
        : soft((u.t - (o.from ?? 0)) / (u.quick ? 0.07 : u.only ? 0.3 : 0.12));
    u.k = from * (1 - soft((u.t - end) / 0.25));
    this.read(u.name, Math.min(u.t, c.sec - 0.001), this.two);
    const { sum, two } = this;
    this.names.forEach((n, i) => {
      const k = u.only && !u.only.test(n) ? 0 : this.upper[i] * u.k;
      if (k > 0) Q.slerpFlat(sum, i * 4, sum, i * 4, two, i * 4, k);
    });
    if (!u.only)
      for (let i = this.nq + 3; i < sum.length; i++)
        sum[i] += (two[i] - sum[i]) * u.k;
    if (u.t >= end + 0.25) this.arms = null;
  }

  // while the sword is in his other hand he holds his metal arm up before him
  // as a blade; not while a move needs it
  ward(t, dt) {
    const a = this.act;
    const free = !a || a.t >= (this.once[a.name]?.free ?? Infinity);
    const on = this.bladed && this.out && free && !this.arms;
    this.guard = this.bladed?.guard ?? this.guard;
    this.warded = clamp(
      (this.warded ?? 0) + (on ? dt / 0.2 : -dt / 0.09),
      0,
      1,
    );
    if (!this.warded || !this.has(this.guard)) return;
    const k = soft(this.warded);
    this.read(this.guard, t, this.two);
    const { sum, two } = this;
    this.names.forEach((n, i) => {
      if (LEFT.test(n)) Q.slerpFlat(sum, i * 4, sum, i * 4, two, i * 4, k);
    });
  }

  // his head turns to what he looks at, within what a neck can do
  watch(look, dt) {
    const free = !this.once[this.act?.name];
    const k = look && free ? look.k : 0;
    const rate = 1 - Math.exp(-dt * 5);
    this.look.yaw +=
      ((look ? clamp(look.yaw, -62, 62) : 0) * k - this.look.yaw) * rate;
    this.look.pitch +=
      ((look ? clamp(look.pitch, -28, 24) : 0) * k - this.look.pitch) * rate;
    const { yaw, pitch } = this.look;
    if (Math.abs(yaw) + Math.abs(pitch) < 0.1) return;
    this.P.add("spine_03x", 0, yaw * 0.12, 0);
    this.P.add("neckx", pitch * 0.4, yaw * 0.33, 0);
    this.P.add("headx", pitch * 0.6, yaw * 0.55, 0);
  }

  // Coat and cloak, live. They feel how he moves through the garden, so they
  // fly behind him, swing on when he stops and wrap round him when he turns;
  // the breeze comes on top.
  hang(t, dt, m, [at, facing]) {
    const { dress } = this;
    const yaw = Math.atan2(
      2 * (facing.w * facing.y + facing.x * facing.z),
      1 - 2 * (facing.y * facing.y + facing.x * facing.x),
    );
    const was = this.stood;
    this.stood = { at: at.clone(), yaw };
    let went = null;
    if (was && !this.first) {
      const d = at.clone().sub(was.at).applyAxisAngle(UP, -yaw);
      let turned = yaw - was.yaw;
      turned -= Math.PI * 2 * Math.round(turned / (Math.PI * 2));
      // the wind of a flight is stronger than cloth could show
      const { flies } = this;
      const far = d.length();
      if (flies && far < 3)
        d.multiplyScalar(Math.min(1, (8 * dt) / (far || 1)));
      // further than he can run or turn in one step: he was put there
      if (d.lengthSq() < 0.36 && Math.abs(turned) < 0.8)
        went = { turned, x: d.x, y: d.y, z: d.z };
    }
    if (this.first) dress.fresh();
    const gust =
      0.55 +
      0.45 * Math.sin(t * 0.61) * Math.sin(t * 0.23 + 1.2) +
      0.3 * Math.max(0, Math.sin(t * 0.37 + 0.6)) ** 3;
    const air = new V(0.72, 0.04 * Math.sin(t * 1.3), 0.6)
      .multiplyScalar(gust * this.breeze)
      .applyAxisAngle(UP, -m.yaw);
    dress.step(Math.min(dt, 0.05), went, air, m.ground);
  }

  // where his soles meet the ground, for the dark edge under them
  touch() {
    const { P } = this;
    ["l", "r"].forEach((s, i) => {
      const heel = P.pos("foot" + s);
      const toe = P.pos("toes_01" + s);
      const knee = P.pos("leg_stretch" + s);
      const c = this.contacts[i];
      if (knee.y < 0.2) {
        c[0].copy(knee);
        c[1].copy(toe.y > 0.09 ? heel : toe);
        c[2] = 0;
        return;
      }
      const up = this.lift[s];
      c[0].copy(toe);
      c[1].copy(heel);
      c[2] =
        clamp((heel.y - up - 0.142) * 250, 0, 40) +
        clamp((toe.y - up - 0.036) * 400, 0, 40);
    });
  }

  /** The blade from guard to tip, in the world. */
  blade(from, to) {
    const { P } = this;
    const x = new V(1, 0, 0).applyQuaternion(P.quat("cc_sword"));
    from.copy(P.pos("cc_sword"));
    to.copy(from).addScaledVector(x, 0.98 * this.long);
    from.addScaledVector(x, 0.27);
  }
}
