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
const UP = new V(0, 1, 0);

// The three gaits: the speed they were recorded at, metres in one loop of two
// steps, and when in the loop his left and right foot come down.
const GAITS = [
  { name: "walk", speed: 1.8, stride: 1.62, falls: [0.8, 0.31] },
  { name: "run", speed: 4.85, stride: 2.99, falls: [0.87, 0.41] },
  { name: "sprint", speed: 7, stride: 3.5, falls: [0.93, 0.43] },
];

// Moves that play through once. bite: when the edge cuts. chain: from when the
// next cut may follow. free: from when he may walk off. swap: when the sword
// changes between scabbard and hand. fade: how long he takes to get into it.
// back: it takes him backwards.
const ONCE = {
  draw: { swap: 0.19, free: 0.72, fade: 0.16 },
  sheathe: { swap: 1.955, free: 2.3, fade: 0.3 },
  cut_1: { bite: [0.345, 0.455], chain: 0.56, free: 0.7, fade: 0.12 },
  cut_2: { bite: [0.345, 0.455], chain: 0.56, free: 0.72, fade: 0.1 },
  cut_3: { bite: [0.39, 0.505], chain: 0.72, free: 0.92, fade: 0.1 },
  strike_1: { bite: [0.36, 0.455], free: 2.2, fade: 0.08 },
  strike_2: { bite: [0.36, 0.455], free: 2.2, fade: 0.08 },
  jump: { from: 0.04, leave: 0.133, land: 0.65, free: 0.7, fade: 0.09 },
  bow: { free: 2.4, fade: 0.35 },
  wave: { free: 2.5, fade: 0.35 },
};
const NEXT_CUT = { cut_1: "cut_2", cut_2: "cut_3", cut_3: "cut_1" };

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
    this.out = false; // the sword is in his hand
    this.carry = 0; // 0: moves of empty hands, 1: moves with the sword out
    this.then = null; // the pose that waits for the sword to be drawn or put away
    this.phase = 0;
    this.speed = 0;
    this.fade = { t: 1, sec: 1 };
    this.look = { yaw: 0, pitch: 0 };
    this.lift = { l: 0, r: 0, hips: 0 };
    this.lean = { l: [0, 0], r: [0, 0] };
    this.breeze = 1; // how strong the wind is round him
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
    return (this.clips[name]?.shown?.evaluate(0.01)[0] ?? 0) > 0.5;
  }

  read(name, t, buf) {
    const c = this.clips[name];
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
    return this.act?.name.startsWith("cut_") ?? false;
  }

  /** True while the edge of his sword cuts. */
  get biting() {
    const b = this.act && this.once[this.act.name]?.bite;
    return !!b && this.act.t >= b[0] && this.act.t <= b[1];
  }

  get airborne() {
    const a = this.act;
    return (
      a?.name === "jump" &&
      a.t > this.once.jump.leave &&
      a.t < this.once.jump.land
    );
  }

  begin(name, sec, t = 0) {
    this.old.set(this.shown);
    this.fade = { t: 0, sec };
    this.act = name ? { name, t, told: {} } : null;
  }

  cut() {
    if (this.arms) return;
    const a = this.act;
    if (a?.name === "jump" || a?.name === "sheathe") return;
    if (a?.name === "draw") {
      this.want = "cut_1";
      return;
    }
    if (a && this.cutting) {
      this.want = NEXT_CUT[a.name];
      return;
    }
    if (this.out) this.begin("cut_1", this.once.cut_1.fade);
    else {
      this.begin("draw", this.once.draw.fade);
      this.want = "cut_1";
    }
  }

  /** Draws the sword or puts it away; on the move only his arms do it. */
  sword(out = !this.out) {
    if (out === this.out || this.arms || this.busy) return;
    const name = out ? "draw" : "sheathe";
    if (this.speed > 0.35) this.arms = { name, t: 0, k: 0, told: {} };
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

  jump() {
    if (this.busy || this.arms) return false;
    this.begin("jump", this.once.jump.fade, this.once.jump.from);
    return true;
  }

  /** A pose to hold, or a move that plays once: bow, wave. Null: stand. */
  pose(name) {
    if (this.busy) return;
    if (!name) {
      if (this.act) this.begin(null, POSE[this.act.name]?.low ? 1.1 : 0.55);
      return;
    }
    if (this.act?.name === name && !this.once[name]) return;
    const need = this.needsSword(name);
    if (need !== this.out) {
      this.begin(
        need ? "draw" : "sheathe",
        POSE[this.act?.name]?.low ? 0.8 : 0.3,
      );
      this.then = name;
      return;
    }
    const low = POSE[name]?.low || POSE[this.act?.name]?.low;
    this.begin(name, this.once[name]?.fade ?? (low ? 1.2 : 0.7));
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
    let i = 0;
    while (i < GAITS.length - 2 && v > GAITS[i + 1].speed) i++;
    const [a, b] = [GAITS[i], GAITS[i + 1]];
    const k = clamp((v - a.speed) / (b.speed - a.speed), 0, 1);
    const slow = v < GAITS[0].speed ? 0.6 + 0.4 * (v / GAITS[0].speed) : 1;
    const stride = (a.stride + (b.stride - a.stride) * k) * slow;
    const was = this.phase;
    this.phase = (this.phase + (v * dt) / stride) % 1;
    if (v > 0.5 && !this.act)
      for (const foot of [0, 1]) {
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
    this.carry = clamp(this.carry + (this.out ? dt : -dt) / 0.35, 0, 1);
    const sword = soft(this.carry);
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
      for (const [set, share] of [
        ["", 1 - sword],
        ["sword_", sword],
      ])
        for (const [g, w] of [
          [a, 1 - k],
          [b, k],
        ]) {
          if (share * w <= 0) continue;
          this.read(
            set + g.name,
            this.phase * this.clips[g.name].sec,
            this.one,
          );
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

    const a = this.act;
    if (a) carried = this.advance(a, dt, m.speed);
    const now = this.act;
    if (now?.of) this.several(now);
    else if (now) this.read(now.name, now.t, this.sum);
    else this.moving(t, dt, this.sum);
    if (this.arms) this.overlay(dt);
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
    this.plant(m.ground, dt, m.speed < 0.02);
    this.watch(m.look, dt);
    if (fit?.hands) {
      fit.hands(dt);
      this.keep(ARMS);
    }
    this.hang(t, dt, m, place);
    this.touch();
    h.position.copy(place[0]);
    h.quaternion.copy(place[1]);
    h.updateMatrixWorld(true);
    this.first = false;
    return carried;
  }

  advance(a, dt, speed) {
    const o = this.once[a.name];
    const c = this.clips[a.name];
    const was = a.t;
    // the longer he's in the air, the slower
    a.t += this.airborne ? dt * (this.float ?? 1) : dt;
    const once = (key, at, ...rest) => {
      if (!a.told[key] && a.t >= at) {
        a.told[key] = true;
        this.tell(key, ...rest);
      }
    };
    if (!o) {
      // a pose holds until he walks off
      if (speed > 0.05) this.begin(null, POSE[a.name]?.low ? 0.6 : 0.32);
      return 0;
    }
    if (o.bite) once("swing", o.bite[0] - 0.05, a.name);
    if (o.swap) {
      once(a.name, o.swap);
      if (a.t >= o.swap && this.out !== (a.name === "draw"))
        this.show(a.name === "draw");
    }
    if (a.name === "jump") {
      once("leave", o.leave);
      once("land", o.land);
    }
    const step = c.step
      ? c.step.evaluate(clamp(a.t, 0, c.sec))[2] -
        c.step.evaluate(clamp(was, 0, c.sec))[2]
      : 0;
    if (this.then && a.t >= (a.name === "draw" ? 0.75 : 2.15)) {
      const next = this.then;
      this.then = null;
      this.begin(next, 0.6);
    } else if (
      this.want &&
      (o.chain ? a.t >= o.chain : a.name === "draw" && a.t >= 0.62)
    ) {
      const next = this.want;
      this.want = null;
      this.begin(next, this.once[next].fade);
    } else if (a.t >= c.sec - 0.02 || (a.t >= o.free && speed > 0.05)) {
      this.want = this.then = null;
      this.begin(null, a.name === "jump" ? 0.16 : speed > 0.05 ? 0.28 : 0.4);
    }
    // some moves go back; k: only a part of the way
    return (o.back ? step : Math.max(0, step)) * (a.k ?? 1);
  }

  // draw or put away with the arms while the legs walk on
  overlay(dt) {
    const u = this.arms;
    const c = this.clips[u.name];
    const o = this.once[u.name] ?? { free: c.sec - 0.25 };
    u.t += dt;
    if (!u.told.swap && u.t >= o.swap) {
      u.told.swap = true;
      this.tell(u.name);
      this.show(u.name === "draw");
    }
    const end = o.free + 0.25;
    u.k = soft(u.t / (u.only ? 0.3 : 0.14)) * (1 - soft((u.t - o.free) / 0.25));
    this.read(u.name, Math.min(u.t, c.sec - 0.001), this.two);
    const { sum, two } = this;
    this.names.forEach((n, i) => {
      const k = u.only && !u.only.test(n) ? 0 : this.upper[i] * u.k;
      if (k > 0) Q.slerpFlat(sum, i * 4, sum, i * 4, two, i * 4, k);
    });
    if (!u.only)
      for (let i = this.nq + 3; i < sum.length; i++)
        sum[i] += (two[i] - sum[i]) * u.k;
    if (u.t >= end) this.arms = null;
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
    to.copy(from).addScaledVector(x, 0.98);
    from.addScaledVector(x, 0.27);
  }
}
