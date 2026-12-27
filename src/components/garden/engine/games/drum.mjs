// Up on the drum tower: a song on flute, gong and strings, and the big drum in
// it is his. Red lanterns are for the middle of the skin, pale ones for its
// edge; each glides along its cord to the hoop, and there he has to strike.
import * as THREE from "three";
import { Hands } from "../../hero/hands.mjs";
import { heading } from "../places.mjs";
import { live } from "../things.mjs";

const { Vector3: V, Matrix4: M4, Quaternion: Q } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};

export const moves = "street";
export { once } from "./masks.mjs";

// ---- the song: which bar, then its sixteenths. c: the middle of the skin,
// r: its edge, C: both sticks at once
const BEAT = 60 / 112;
const BAR = 4 * BEAT;
const SCORE = [
  [2, "c...c...c...r...", "c...c...C.......", "c...c...c...r..."],
  [5, "r...r...C.......", "c...r...c...r...", "c...c...r...r..."],
  [8, "c...r...c.c.c...", "c...c...C......."],
  [10, "c...c.c.c...r...", "c...c.c.r...r...", "c.c.c...c.c.r..."],
  [13, "r...r.r.C.......", "c...r.r.c...r.r.", "c.c.r...c.c.r..."],
  [16, "c.c.c.r.c.c.c.r.", "c...c...C......."],
  // the small drum asks, he answers
  [19, "c...c...c.c.c..."],
  [21, "c.c.r...c.c.r..."],
  [23, "c..c..c...r.r..."],
  [25, "c.rrc.rrc.c.C..."],
  [26, "c.c.c.r.c...r...", "c.r.c.r.c...C...", "c.c.c.r.c...r..."],
  [29, "r.r.c.c.C.......", "c.rrc...c.rrc...", "c.r.c.r.r...r..."],
  [32, "c.c.r.c.c.r.c.r.", "c...C...C......."],
  [36, "C..............."],
];
/** As fast as he can: from when to when. */
const ROLL = [34 * BAR, 35 * BAR + 3 * BEAT];
const LAST = 36 * BAR;
/** When the small drum asks. */
const ASKS = [18, 20, 22, 24].map((b) => b * BAR);
const NOTES = SCORE.flatMap(([bar, ...lines]) =>
  lines.flatMap((line, i) =>
    [...line].flatMap((c, k) =>
      c === "." ? [] : [{ t: (bar + i) * BAR + (k * BEAT) / 4, c, k }],
    ),
  ),
);
/** How far off he may be: right on it, still good, too far. In seconds. */
const NEAR = [0.052, 0.105, 0.14];
/** How long a lantern takes along its cord, and where the hoop hangs on it. */
const GLIDE = 2.35;
const HOOP = 0.24;

/** Where he stands, and how high; the drum leans back towards him. */
const STAND = [0, 0.62, 180];
const STICK = 0.33;
/** How slantwise a stick can lie in his hand, in degrees. */
const STICKS = [26, 38, 50, 62];
/** His fists and his sticks, seen from himself, for his left (mirrored for the right). */
const POSE = {
  rest: { at: [0.225, 1.25, 0.27], to: [-0.46, 0.4, 0.8] },
  up: { at: [0.285, 1.58, 0.18], to: [-0.36, 0.92, -0.04] },
};
/** From where one looks, and from which bar on: page's axes, from the tower's foot. */
const VIEWS = {
  back: { p: [-0.95, 5.95, -2.75], to: [0.2, 4.95, 0.9], fov: 50 },
  right: { p: [-1.2, 5.35, 0.35], to: [0.05, 4.95, -0.12], fov: 44 },
  left: { p: [1.42, 5.55, -0.02], to: [-0.1, 4.98, -0.3], fov: 46 },
  foot: { p: [6.4, 1.35, -6.6], to: [0, 4.4, 0], fov: 46 },
  high: { p: [-5.2, 8.8, -8.6], to: [0.4, 4.2, 2.5], fov: 44 },
  // from the square, the tower on the left and the whole sky over the river
  sky: { p: [-6, 1.75, -10], to: [-1, 6.9, 8.7], fov: 54 },
};
const CUTS = [
  [-9, "back"],
  [10, "right"],
  [14, "back"],
  [18, "left"],
  [20, "right"],
  [22, "foot"],
  [24, "left"],
  [26, "back"],
  [30, "high"],
  [32, "right"],
  [34, "back"],
  [36.12, "sky"],
];
/** Which key is which stick. */
const KEYS = {
  f: ["c", "l"],
  j: ["c", "r"],
  d: ["r", "l"],
  k: ["r", "r"],
  " ": ["c", null],
  click2: ["r", null],
  s: ["c", null],
  e: ["r", "r"],
  q: ["r", "l"],
};

export default class Drum {
  constructor(tools) {
    this.k = tools;
    this.at = "street";
    const { walker } = tools;
    this.hands = new Hands(walker);
    this.fists = {
      l: this.hands.loose("l", 0.0135, STICKS),
      r: this.hands.loose("r", 0.0135, STICKS),
    };
    this.fit = { body: (dt) => this.sway(dt), hands: (dt) => this.lead(dt) };
    this.eye = { p: new V(), to: new V(), fov: 45 };
    this.focus = new V();
    this.soft = 3;
    this.site = tools.here();
    const { drum } = this.site.places;
    this.floor = drum.floor;
    // the drum as he sees it, from where he stands
    const [dx, dy, dz] = drum.at;
    this.mid = new V(dx, dz - drum.floor, STAND[1] - dy);
    this.r = drum.r;
    const [, nb, nu] = drum.n;
    this.out = new V(0, nu, -nb);
    this.down = new V(0, -nb, -nu);
    const wood = new THREE.CylinderGeometry(0.0125, 0.0145, 0.4, 10)
      .rotateX(Math.PI / 2)
      .translate(0, 0, 0.13);
    const n = wood.attributes.position.count;
    const color = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) color.set([0.5, 0.33, 0.16, 0], i * 4);
    wood.setAttribute("color", new THREE.BufferAttribute(color, 4));
    const here = this.site.place(0, STAND[1], this.floor + 1.2);
    this.sticks = ["l", "r"].map(() => {
      const m = new THREE.Mesh(
        wood,
        live(this.site, this.site.light, here, { shine: 0.15 }),
      );
      m.matrixAutoUpdate = false;
      m.visible = false;
      m.castShadow = true;
      this.site.live.add(m);
      return m;
    });
    const { tower } = this.site;
    for (const m of this.sticks) m.material.uniforms.amb.value = tower;
  }

  /** The song is there before the picture changes. */
  async ready() {
    await this.k.sound.song();
  }

  dispose() {
    for (const m of this.sticks) {
      m.removeFromParent();
      m.material.dispose();
    }
    this.sticks[0].geometry.dispose();
  }

  tell(news) {
    this.k.tell({ id: "drum", ...news });
  }

  start() {
    const { walker, mover, follow, light, face } = this.k;
    walker.show(false);
    const [x, y, deg] = STAND;
    mover.place(x, -y, heading(deg));
    mover.lift = mover.p.y = this.floor;
    follow.snap(mover);
    walker.first = light.first = true;
    // up there the lanterns of the whole street shine on him
    light.over = this.site.tower;
    face.base = "focused";
    this.facing = new Q().setFromAxisAngle(UP, mover.yaw);
    walker.begin("drum", 0);
    walker.act.fit = this.fit;
    this.hands.fresh();
    for (const m of this.sticks) m.visible = true;
    this.begin();
  }

  stop() {
    const { walker, mover, light, face } = this.k;
    this.voice?.stop(0.5);
    this.voice = null;
    this.asked = {};
    this.phase = null;
    this.site.own = false;
    this.site.u.beat.value = 1;
    this.site.idle = true;
    light.over = null;
    light.first = true;
    mover.lift = null;
    const [x, y] = [0, 6.1];
    mover.place(x, -y, heading(0));
    face.base = "serious";
    for (const m of this.sticks) m.visible = false;
    if (walker.act) walker.begin(null, 0);
  }

  /** From the start: the notes are all to come. */
  begin() {
    this.voice?.stop(0.2);
    this.voice = null;
    this.phase = "ready";
    this.clock = -1.6;
    this.bar = -9;
    this.view = "back";
    this.notes = NOTES.map((n) => ({ ...n, state: null, end: 0 }));
    this.next = 0;
    this.run = this.best = this.great = this.good = this.miss = 0;
    this.rolled = 0;
    this.off = null;
    this.arm = { l: this.still(), r: this.still() };
    this.turn = "r";
    this.sink = 0;
    this.glow = 0;
    this.site.own = true;
    this.fired = {};
    this.assign();
    this.tell({ phase: "ready", run: 0, hoop: 0, hint: true });
    const mine = (this.asked = {});
    void this.k.sound.sing(1.6).then((voice) => {
      if (this.asked !== mine) return voice?.stop(0);
      this.voice = voice;
    });
  }

  still() {
    return { up: 0.25, hit: 9, what: "c", side: 0 };
  }

  // which hand comes next is settled ahead of time: he lifts it before the note
  assign() {
    let last = "l";
    let was = -9;
    for (const n of this.notes) {
      const gap = n.t - was;
      last =
        gap > BEAT * 0.8
          ? n.k % 8 === 0
            ? "r"
            : "l"
          : last === "l"
            ? "r"
            : "l";
      n.hand = last;
      was = n.t;
    }
  }

  /** A gamepad and a mouse know no left and right stick: the right one is found. */
  key(name) {
    if (this.phase === "done") {
      if (["enter", "e"].includes(name) && this.t > 0.8) {
        this.phase = "wait";
        this.k.veil(() => this.begin());
      }
      return true;
    }
    const k = KEYS[name];
    if (k) this.strike(...k);
    return !!k;
  }

  strike(what, hand) {
    if (this.phase !== "ready" && this.phase !== "play") return;
    const { sound } = this.k;
    const t = this.clock;
    // the note it's meant for: the nearest one that hasn't been struck
    let best = null;
    for (let i = this.next; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (n.t - t > NEAR[2]) break;
      if (n.state) continue;
      if (!best || Math.abs(n.t - t) < Math.abs(best.t - t)) best = n;
    }
    const roll = t > ROLL[0] - 0.05 && t < ROLL[1] + 0.05;
    const side = hand ?? best?.hand ?? this.turn;
    this.turn = side === "l" ? "r" : "l";
    const big =
      best?.c === "C" && what === "c" && Math.abs(best.t - t) <= NEAR[1];
    sound.hit(big ? "big" : what === "c" ? "don" : "ka", roll ? 0.75 : 1);
    this.swing(side, what);
    if (big) this.swing(side === "l" ? "r" : "l", what);
    this.sink = Math.min(1, this.sink + (big ? 1 : 0.55));
    if (what === "c") this.glow = big ? 1 : Math.max(this.glow, 0.6);
    if (big && t < LAST - 1) this.k.shake(0.18);
    if (roll) {
      this.rolled++;
      return this.tell({ phase: "play", rolled: this.rolled });
    }
    if (!best) return;
    const off = Math.abs(best.t - t);
    const right = what === "r" ? best.c === "r" : best.c !== "r";
    if (off > NEAR[1] || !right) {
      this.lose(best, right ? (t < best.t ? "early" : "late") : "other");
      return;
    }
    const great = off <= NEAR[0];
    best.state = great ? "great" : "good";
    best.end = t;
    this[best.state]++;
    this.run++;
    this.best = Math.max(this.best, this.run);
    this.tell({
      phase: "play",
      run: this.run,
      how: best.state,
      hoop: (this.hoop = (this.hoop ?? 0) + 1),
      hint: false,
    });
  }

  lose(n, why) {
    n.state = "miss";
    n.end = this.clock;
    this.miss++;
    this.run = 0;
    this.tell({
      phase: "play",
      run: 0,
      how: why,
      hoop: (this.hoop = (this.hoop ?? 0) + 1),
    });
  }

  swing(s, what) {
    const a = this.arm[s];
    a.hit = 0;
    a.what = what;
    a.side = (Math.random() - 0.5) * 0.05;
  }

  update(dt, real) {
    if (!this.phase || this.phase === "wait") return;
    const { site } = this;
    if (this.phase === "done") this.t += real;
    // the song says what time it is; without one (or without sound) we count
    this.clock += real;
    const heard = this.voice?.time();
    if (heard !== null && heard !== undefined) {
      const off = heard - this.clock;
      this.clock += Math.abs(off) > 0.12 ? off : off * Math.min(1, real * 4);
    }
    const t = this.clock;
    if (this.phase === "ready" && t > 0) this.phase = "play";
    while (this.next < this.notes.length) {
      const n = this.notes[this.next];
      if (!n.state && n.t > t - NEAR[1] - 0.02) break;
      if (!n.state) this.lose(n, "late");
      this.next++;
    }
    this.bar = t / BAR;
    for (const [bar, view] of CUTS) if (this.bar >= bar) this.view = view;
    if (this.k.calm) this.view = "back";
    // they dance to it, and the lanterns beat with his drum
    site.people.beat = Math.max(0, t) / BEAT;
    this.glow *= Math.exp(-real * 5);
    site.u.beat.value = 1 + 0.42 * this.glow;
    this.shells(t);
    if (this.phase === "play" && t > LAST + 1.5) this.finish();
  }

  // over the river they answer the biggest strokes
  shells(t) {
    const { works } = this.site;
    const up = 1.45;
    const at = (when, id, o) => {
      if (this.fired[id] || t < when - (o.rise ?? up)) return;
      this.fired[id] = true;
      if (t < when) works.fire({ rise: up, ...o });
    };
    const red = [
      [1, 0.075, 0.035],
      [1, 0.56, 0.17],
    ];
    at(18 * BAR, 1, { kind: "peony", x: 6, y: 30, z: 62, tones: red });
    at(26 * BAR, 2, { kind: "mum", x: -9, y: 33, z: 66 });
    at(30 * BAR, 3, { kind: "ring", x: 10, y: 30, z: 60, tones: red });
    at(34 * BAR, 4, { kind: "willow", x: -3, y: 36, z: 70 });
    if (!this.fired.last && t > LAST - up) {
      this.fired.last = true;
      if (this.k.calm) return works.fire({ kind: "mum", x: 0, y: 34, z: 64 });
      works.show([
        [0, { kind: "mum", x: 0, y: 36, z: 62, size: 1.5, rise: up }],
        [0.1, { kind: "peony", x: -20, y: 30, z: 66, tones: red, rise: up }],
        [0.1, { kind: "peony", x: 20, y: 30, z: 66, tones: red, rise: up }],
        [0.9, { kind: "palm", x: -11, y: 37, z: 70, rise: up }],
        [1.2, { kind: "palm", x: 12, y: 37, z: 70, rise: up }],
        [1.9, { kind: "ring", x: 3, y: 32, z: 60, rise: up }],
        [2.6, { kind: "willow", x: -4, y: 42, z: 74, size: 1.6, rise: up }],
      ]);
    }
  }

  finish() {
    const { sound, face } = this.k;
    this.phase = "done";
    this.t = 0;
    const all = this.notes.length;
    const share = Math.round(((this.great + this.good * 0.6) / all) * 100);
    const before = this.k.best("drum");
    face.base = share > 55 ? "smile" : "serious";
    if (share > 40)
      sound.play("clap", { loud: share > 80 ? -21 : -26, air: 0.8 });
    this.tell({
      phase: "done",
      share,
      hits: this.great + this.good,
      all,
      longest: this.best,
      rolled: this.rolled,
      before,
    });
  }

  // ---- his body: it gives with every stroke

  sway(dt) {
    this.sink *= Math.exp(-dt * 7);
    const { hands } = this;
    const lean = this.arm.r.up - this.arm.l.up;
    hands.shift(0, -0.022 * this.sink, 0.008 * this.sink);
    hands.bend(
      3.5 * this.sink - 2.5 * Math.max(this.arm.l.up, this.arm.r.up),
      5 * lean,
      0,
    );
  }

  // where a stick ends when it strikes
  mark(s, what, side) {
    const o = s === "l" ? 1 : -1;
    const p = this.mid.clone();
    if (what === "r")
      return p
        .addScaledVector(X, o * this.r * 0.93)
        .addScaledVector(this.down, 0.1);
    return p
      .addScaledVector(X, o * 0.075 + side)
      .addScaledVector(this.down, 0.02 + side);
  }

  // he takes a stick the way that is good for all of a stroke
  take(s, at, way) {
    const o = s === "l" ? 1 : -1;
    const mirror = ([x, y, z]) => new V(x * o, y, z);
    this.hands.settle(s, this.fists[s], [
      [mirror(POSE.rest.at), mirror(POSE.rest.to).normalize()],
      [mirror(POSE.up.at), mirror(POSE.up.to).normalize()],
      [at.clone(), way.clone()],
      [at.clone(), way.clone()],
    ]);
  }

  lead(dt) {
    const { hands, k, clock: t } = this;
    for (const [i, s] of ["l", "r"].entries()) {
      const o = s === "l" ? 1 : -1;
      const a = this.arm[s];
      // up before his next note, a little way down already when it's due
      let goal = 0.22;
      const roll = t > ROLL[0] - 0.2 && t < ROLL[1];
      if (this.phase === "play" || this.phase === "ready")
        for (let j = this.next; j < this.notes.length; j++) {
          const n = this.notes[j];
          const wait = n.t - t;
          if (wait > 0.62) break;
          if (n.state || (n.hand !== s && n.c !== "C") || wait < -0.1) continue;
          const high = n.c === "C" ? 1 : 0.78;
          goal = wait > 0.09 ? high * soft((0.62 - wait) / 0.34) : high * 0.62;
          a.what = n.c === "r" ? "r" : "c";
          break;
        }
      if (roll) goal = 0.4;
      a.hit += dt;
      // the stroke itself: down in no time, off the skin again at once
      const down = a.hit < 0.045 ? 1 : 1 - soft((a.hit - 0.045) / 0.13);
      a.up += (goal - a.up) * (1 - Math.exp(-dt * (goal > a.up ? 12 : 16)));
      if (a.hit < 0.05) a.up = Math.min(a.up, 0.35);
      const mirror = ([x, y, z]) => new V(x * o, y, z);
      const u = soft(a.up);
      const at = mirror(POSE.rest.at).lerp(mirror(POSE.up.at), u);
      at.x += o * 0.06 * Math.sin(Math.PI * u);
      const to = mirror(POSE.rest.to)
        .normalize()
        .lerp(mirror(POSE.up.to).normalize(), u)
        .normalize();
      const goalAt = this.mark(s, a.what, a.side);
      const way =
        a.what === "r"
          ? new V(o * 0.2, 0.12, 0.96).normalize()
          : new V(-o * 0.52, 0.2, 0.83).normalize();
      const hitAt = goalAt
        .addScaledVector(way, -STICK)
        .addScaledVector(this.out, 0.014);
      at.lerp(hitAt, down);
      to.lerp(way, down).normalize();
      if (!hands.bars[s]) this.take(s, hitAt, way);
      const q = hands.bar(s, this.fists[s], at, to, dt);
      const m = this.sticks[i];
      m.matrix
        .compose(k.mover.p, this.facing, ONE)
        .multiply(new M4().compose(at, q, ONE));
      m.matrixWorldNeedsUpdate = true;
    }
  }

  look() {
    const v = VIEWS[this.view];
    const { eye } = this;
    const t = this.k.calm ? 0 : this.clock;
    // it never stands quite still, and it gives with the big strokes
    const a = 0.05 * Math.sin(t * 0.23);
    eye.p.set(...v.p).applyAxisAngle(UP, a);
    eye.p.y += 0.06 * Math.sin(t * 0.31);
    eye.to.set(...v.to);
    eye.fov = v.fov - 0.9 * this.glow;
    this.focus.set(0, 5, -0.3);
    this.soft = v.p[1] < 2 || v.p[1] > 8 ? 1 : 3.2;
    return eye;
  }

  /** The lanterns glide along their cord: each is one of the page's elements. */
  lay(el, camera, W, H) {
    const list = el.children;
    if (!list.length) return;
    const t = this.clock;
    const y0 = H * 0.845;
    const sag = H * 0.022;
    const cord = (u) => y0 + sag * 4 * u * (1 - u);
    let n = 0;
    const show = (kind, u, state, extra = "") => {
      const c = list[n++];
      if (!c) return;
      if (c.dataset.kind !== kind) c.dataset.kind = kind;
      if (c.dataset.state !== state) c.dataset.state = state;
      c.style.transform = `translate3d(${(u * W).toFixed(1)}px, ${cord(u).toFixed(1)}px, 0) ${extra}`;
    };
    if (this.phase === "play" || this.phase === "ready") {
      for (let j = Math.max(0, this.next - 8); j < this.notes.length; j++) {
        const note = this.notes[j];
        const u = HOOP + ((note.t - t) / GLIDE) * (1 - HOOP);
        if (u > 1.04) break;
        if (note.state) {
          const age = t - note.end;
          if (age > 0.5) continue;
          if (note.state === "miss") show(note.c, u, "miss");
          else
            show(
              note.c,
              HOOP,
              note.state,
              `translateY(${(-H * 0.2 * age * (1 + age)).toFixed(1)}px)`,
            );
        } else show(note.c, u, "comes");
      }
      if (t > ROLL[0] - GLIDE && t < ROLL[1]) {
        const a = HOOP + ((Math.max(ROLL[0], t) - t) / GLIDE) * (1 - HOOP);
        const b = HOOP + ((ROLL[1] - t) / GLIDE) * (1 - HOOP);
        el.style.setProperty("--from", `${(a * 100).toFixed(2)}%`);
        el.style.setProperty(
          "--to",
          `${(100 - Math.min(1.1, b) * 100).toFixed(2)}%`,
        );
        if (el.dataset.roll !== "on") el.dataset.roll = "on";
      } else if (el.dataset.roll) delete el.dataset.roll;
    }
    for (; n < list.length; n++)
      if (list[n].dataset.kind) delete list[n].dataset.kind;
  }
}
const X = new V(1, 0, 0);
const UP = new V(0, 1, 0);
const ONE = new V(1, 1, 1);
export { ASKS, HOOP };
