// Cutting a row: bamboo stands side by side in a rack, with a key on every
// stalk along one slanting line. All of them pressed in order and in time, and
// his sword is out, through the lot, and on its way home. Nothing happens until
// it is: then everything falls. Three rows, each longer and quicker, and then a
// man of straw.
//
// Everything is laid out in the axes he stands in: x to his left, y up, z
// ahead of him. The camera looks at him over the row.
import * as THREE from "three";
import { lay, pole } from "../cutting.mjs";
import { heading } from "../places.mjs";
import { Shapes } from "../shapes.mjs";
import { Tumble } from "../tumble.mjs";
import { between } from "./flair.mjs";
import { slice, solid, straw } from "./straw.mjs";

const { Vector3: V, Quaternion: Q, Matrix4: M4 } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};

const FACE = 215; // which way he looks, degrees from north
const BACK = 0.95; // he starts this far behind the middle of the yard
const AWAY = 1.26; // and the row is this far ahead of him
const ASIDE = 0.15; // he stands a little to the left of its middle
const PAST = 0.46; // and passes the straw man this far to the side
const GAP = 0.125;
const TALL = 1.74;
const WOOD = [0.082, 0.05, 0.03];
const ROPE = [0.17, 0.115, 0.055];
// one long cut after the other, every one with its own keys. line: its way
// through the row from the first key to the last, x to his left
const UP = { move: "iai_1", line: [0.44, 0.79, -0.44, 0.955] };
const DOWN = { move: "iai_2", line: [-0.44, 1.16, 0.44, 0.745] };
const PASS = { move: "iai_dash", line: [-0.4, 1.58, 0.4, 0.82] };
// what each round asks for
const ROUNDS = [
  {
    name: "Three stalks",
    many: 3,
    keys: "wasd",
    cuts: [{ ...UP, sec: 2.3 }],
  },
  {
    name: "Five stalks",
    many: 5,
    keys: "wasd",
    cuts: [
      { ...UP, sec: 2.7 },
      { ...DOWN, sec: 2.2 },
    ],
  },
  {
    name: "Seven stalks",
    many: 7,
    keys: "wasdqe",
    cuts: [
      { ...UP, sec: 3.3 },
      { ...DOWN, sec: 2.7 },
    ],
  },
  {
    name: "The straw man",
    doll: true,
    many: 7,
    keys: "wasdqe",
    cuts: [{ ...PASS, sec: 3 }],
  },
];
/** How high a cut is meant to go through the row at x. */
const height = ({ line: [x0, y0, x1, y1] }, x) =>
  y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
/** He holds still at the end of a cut while the next keys are pressed. */
const STILL = 0.31;
/** Where the lens is for the straw man. */
const DOLL = { side: -0.98, far: 2.95, fov: 45 };
/** Where the straw man comes apart: a point, the way up from there, a push. */
const SLICES = [
  [new V(0, 1.42, 0), new V(-0.62, 0.78, 0.05), new V(-0.8, 0.3, 0.25)],
  [new V(0.02, 1.14, 0), new V(0.72, 0.69, 0.05), new V(0.85, 0, 0.2)],
  [new V(0, 0.86, 0), new V(-0.2, 0.98, 0.08), new V(-0.6, 0.1, 0.35)],
];
const MISS = 1; // seconds that a slip costs
const HURRY = 0.88; // after a round without a slip there is this much less time

export default class Row {
  constructor(tools) {
    /** He may keep his flight suit on for it. */
    this.suits = true;
    this.k = tools;
    this.group = new THREE.Group();
    tools.world.scene.add(this.group);
    const { cutting, ground } = tools;
    const m = cutting.middle;
    const yaw = heading(FACE);
    this.ahead = new V(Math.sin(yaw), 0, Math.cos(yaw));
    this.left = new V(Math.cos(yaw), 0, -Math.sin(yaw));
    this.home = m.clone().addScaledVector(this.ahead, -BACK);
    this.foot = this.home.clone().addScaledVector(this.ahead, AWAY);
    this.foot.y = ground.height(this.foot.x, this.foot.z);
    this.yaw = yaw;
    this.frame = new M4().makeBasis(this.left, new V(0, 1, 0), this.ahead);
    this.turn = new Q().setFromRotationMatrix(this.frame);
    this.frame.setPosition(this.foot);
    this.floor = (x, z) => ground.height(x, z);
    this.eye = { p: new V(), to: new V(), fov: 38 };
    this.pace = 1;
  }

  // ---- from outside

  start() {
    this.k.cutting.hide(true);
    this.k.cutting.material.uniforms.gain.value = 1.4;
    this.k.light.more(0.3);
    this.total = 0;
    this.slips = 0;
    this.level = 0;
    this.k.walker.loose();
    this.set(0);
  }

  stop() {
    this.wipe();
    this.phase = null;
    this.pace = 1;
    this.k.cutting.material.uniforms.gain.value = 1;
    this.k.light.more(0);
    this.k.cutting.hide(false);
    this.k.walker.show(false);
    if (this.k.walker.act) this.k.walker.begin(null, 0);
  }

  dispose() {
    this.wipe();
    this.k.world.scene.remove(this.group);
  }

  tell(news) {
    this.k.tell({ id: "row", ...news });
  }

  // ---- what stands there

  mesh(g, material = this.k.cutting.material) {
    const m = new THREE.Mesh(g, material);
    m.layers.set(1);
    m.frustumCulled = false;
    this.group.add(m);
    return m;
  }

  wipe() {
    this.group.traverse((o) => {
      o.geometry?.dispose();
      if (o.isMesh && o.material !== this.k.cutting.material)
        o.material.dispose();
    });
    this.group.clear();
    this.loose = [];
    this.stalks = [];
    this.doll = null;
  }

  /** From his axes at the row to the garden's. */
  at(x, y, z = 0) {
    return new V(x, y, z).applyMatrix4(this.frame);
  }

  shadow(x, tall, wide) {
    const { cutting, ground, light } = this.k;
    const m = this.mesh(
      new THREE.PlaneGeometry(1, 1, 1, 6),
      cutting.shade.clone(),
    );
    const at = this.at(x, 0);
    m.renderOrder = 2;
    m.material.uniforms.k.value =
      Math.min(1, light.sunAt(at.x, 0.7, at.z) * 1.4) * (1 - light.eve);
    lay(m, at, tall, ground, wide);
    return m;
  }

  /** Round n, fresh. */
  set(n) {
    const { mover, light, follow, walker } = this.k;
    this.wipe();
    this.waiting = false;
    this.n = n;
    this.cutNo = 0;
    this.held = null;
    this.falls = null;
    const r = ROUNDS[n];
    const at = this.home
      .clone()
      .addScaledVector(this.left, r.doll ? -PAST : ASIDE);
    mover.place(at.x, at.z, this.yaw);
    mover.aim = null;
    walker.show(false);
    walker.begin("ready_to_draw", 0);
    light.first = true;
    follow.snap(mover);
    if (r.doll) this.setDoll();
    else this.setRow(r.many);
    this.phase = "ready";
    this.t = -1.35;
    this.pace = 1;
    this.tell({ phase: "ready", round: n, name: r.name });
  }

  setRow(many) {
    const wide = (many - 1) * GAP;
    const s = new Shapes();
    s.at(this.frame);
    const reach = wide / 2 + 0.13;
    for (const e of [-1, 1]) {
      s.box([e * reach, 0.36, 0.062], [0.055, 0.72, 0.055], WOOD);
      s.box([e * reach, 0.03, 0.03], [0.07, 0.06, 0.52], WOOD);
    }
    for (const y of [0.24, 0.56]) {
      s.box([0, y, 0.062], [reach * 2 + 0.12, 0.05, 0.036], WOOD);
      for (let i = 0; i < many; i++)
        s.box(
          [(i - (many - 1) / 2) * GAP, y, 0.026],
          [0.03, 0.026, 0.118],
          ROPE,
        );
    }
    this.mesh(s.done());
    for (let i = 0; i < many; i++) {
      const x = (i - (many - 1) / 2) * GAP;
      const tall = TALL + 0.05 * Math.sin(i * 2.4 + many);
      const nodes = [];
      for (
        let h = 0.12 + ((i * 0.37) % 0.21);
        h < tall;
        h += 0.26 + ((i * 0.61 + h) % 0.05)
      )
        nodes.push(h);
      const q = { x, tall, nodes, own: i * 1.9, cuts: [] };
      q.mesh = this.stalk(q, 0, tall);
      q.shadow = this.shadow(x, tall, 0.17);
      this.stalks.push(q);
    }
  }

  // a length of a stalk; its cuts are given in his axes
  stalk(q, from, to, low = null, high = null) {
    const own = new Q().setFromAxisAngle(new V(0, 1, 0), q.own);
    const back = own.clone().invert();
    const g = pole(
      from,
      to,
      low && low.clone().applyQuaternion(back),
      high && high.clone().applyQuaternion(back),
      q.nodes,
    );
    const m = this.mesh(g);
    m.position.copy(this.at(q.x, from));
    m.quaternion.copy(this.turn).multiply(own);
    return m;
  }

  setDoll() {
    const s = new Shapes();
    s.at(this.frame);
    s.box([0, 0.035, 0], [0.62, 0.07, 0.085], WOOD);
    s.box([0, 0.034, 0], [0.085, 0.068, 0.62], WOOD);
    this.mesh(s.done());
    const { parts, hat } = straw();
    this.doll = { parts, mesh: null, hat: this.lump([hat]) };
    this.shape();
    this.doll.shadow = this.shadow(0, 1.72, 0.52);
  }

  // what still stands of the straw man
  shape() {
    const d = this.doll;
    if (d.mesh) {
      d.mesh.geometry.dispose();
      this.group.remove(d.mesh);
    }
    d.mesh = this.lump(d.parts).mesh;
  }

  /** Bundles as one thing, where they are. */
  lump(parts) {
    const { g, mid, half } = solid(parts);
    const mesh = this.mesh(g);
    mesh.position.copy(mid.applyMatrix4(this.frame));
    mesh.quaternion.copy(this.turn);
    return { mesh, half, mid };
  }

  // ---- the keys

  get round() {
    return ROUNDS[this.n];
  }

  get cut() {
    return this.round.cuts[this.cutNo];
  }

  /** Seconds for the keys at hand. */
  get sec() {
    return this.cut.sec * HURRY ** this.level;
  }

  /** Where key i hangs, in the garden's axes. */
  spot(i) {
    const { cut, round } = this;
    const [x0, , x1] = cut.line;
    const k = i / (round.many - 1) - 0.5;
    const wide = round.doll ? x1 - x0 : (round.many - 1) * GAP;
    const x = k * (round.doll ? wide : wide * Math.sign(x1 - x0));
    return this.at(x, height(cut, x), round.doll ? 0.2 : 0.06);
  }

  ask() {
    const { round } = this;
    const keys = [];
    while (keys.length < round.many) {
      const k = round.keys[Math.floor(Math.random() * round.keys.length)];
      // never three of a kind in a row
      if (k !== keys.at(-1) || k !== keys.at(-2)) keys.push(k);
    }
    this.keys = keys;
    this.i = 0;
    this.phase = "keys";
    this.t = 0;
    this.k.sound.tick();
    this.tell({ phase: "keys", keys, at: 0, set: this.cutNo });
  }

  /** @returns true when the key meant something here */
  key(name) {
    if (this.phase === "done") {
      if (name !== "enter" && name !== "e") return false;
      this.k.veil(() => {
        this.level = this.slips ? 0 : Math.min(6, this.level + 1);
        this.total = 0;
        this.slips = 0;
        this.set(0);
      });
      return true;
    }
    name = { high: "w", left: "a", low: "s", right: "d" }[name] ?? name;
    if (!/^[wasdqe]$/.test(name)) return false;
    if (this.phase !== "keys") return true;
    if (name !== this.keys[this.i]) {
      this.miss("wrong");
      return true;
    }
    this.k.sound.key(this.i + this.cutNo * 3);
    this.i++;
    this.tell({ phase: "key", at: this.i });
    if (this.i === this.keys.length) this.strike();
    return true;
  }

  miss(why) {
    const { sound, face, walker } = this.k;
    this.total += this.t + MISS;
    this.slips++;
    this.phase = "miss";
    this.t = 0;
    sound.slip();
    face.show("surprised", 1);
    this.tell({ phase: "miss", at: this.i, why });
    // what he has cut by now falls all the same
    this.held = null;
    if (this.cutNo) this.falls = walker.act;
  }

  strike() {
    const { walker, face } = this.k;
    const { move } = this.cut;
    this.total += this.t;
    this.phase = "cut";
    this.t = 0;
    this.held = null;
    this.was = null;
    this.tell({ phase: "cut" });
    if (move === "iai_dash") {
      walker.begin(move, 0.12, 0.36);
      walker.act.k = 0.43;
    } else walker.begin(move, this.cutNo ? 0.035 : 0.07, this.cutNo ? 0 : 0.05);
    face.show("angry", 0.9);
  }

  // ---- the blade goes through

  /** Where the edge is just now, in the axes of the row. */
  blade() {
    const [a, b] = [new V(), new V()];
    this.k.walker.blade(a, b);
    const m = this.frame.clone().invert();
    return [a.applyMatrix4(m), b.applyMatrix4(m)];
  }

  // which stalks it has gone through since the last time, and how
  pass() {
    const { walker } = this.k;
    const now = this.blade();
    const { was } = this;
    this.was = now;
    if (!was || !walker.biting) return;
    const steps = Array.from({ length: 13 }, (_, i) =>
      between(...was, ...now, i / 12),
    );
    for (const q of this.stalks) {
      if (q.cuts.length > this.cutNo) continue;
      let side = 0;
      for (const [a, b] of steps) {
        const k = (q.x - a.x) / (b.x - a.x);
        if (!(k > 0 && k < 1.12)) {
          side = 0;
          continue;
        }
        const z = a.z + (b.z - a.z) * k;
        if (side && Math.sign(z) !== side) {
          const along = b.clone().sub(a);
          const n = along.clone().cross(now[1].clone().sub(was[1])).normalize();
          this.mark(q, a.y + (b.y - a.y) * k, n);
          break;
        }
        side = Math.sign(z);
      }
    }
  }

  mark(q, y, n) {
    if (n.y < 0) n.negate();
    n.y = Math.max(n.y, 0.55);
    q.cuts.push({ y: clamp(y, 0.78, q.tall - 0.12), n: n.normalize() });
  }

  // the ones it only just missed have been cut as well
  rest() {
    const { cut } = this;
    const [x0, y0, x1, y1] = cut.line;
    for (const q of this.stalks)
      if (q.cuts.length <= this.cutNo)
        this.mark(q, height(cut, q.x), new V((y0 - y1) / (x1 - x0), 1, 0.05));
  }

  // ---- and then it is home

  drop() {
    const { sound, shake, gleam } = this.k;
    if (this.doll) {
      SLICES.forEach((c, i) => this.halve(c, 0.05 + i * 0.07));
      sound.rustle();
      shake(0.6);
      return;
    }
    let heard = 0;
    this.stalks.forEach((q, i) => {
      if (!q.cuts.length) return;
      const cuts = q.cuts.sort((a, b) => a.y - b.y);
      this.group.remove(q.mesh);
      q.mesh.geometry.dispose();
      q.mesh = this.stalk(q, 0, cuts[0].y, null, cuts[0].n);
      lay(q.shadow, this.at(q.x, 0), cuts[0].y, this.k.ground, 0.17);
      cuts.forEach(({ y, n }, j) => {
        const next = cuts[j + 1];
        const top = next?.y ?? q.tall;
        const half = (top - y) / 2;
        const m = this.stalk(q, y, top, n, next?.n ?? null);
        // the piece turns round its middle, not its foot
        m.geometry.translate(0, -half, 0);
        const mid = this.at(q.x, y + half);
        m.position.copy(mid);
        // down along the cut
        const push = new V(0, -1, 0)
          .addScaledVector(n, n.y)
          .normalize()
          .multiplyScalar(0.95 + 0.25 * j)
          .add(new V(0, 0, 0.32));
        const s = Math.sign(push.x) || 1;
        this.fall(
          m,
          [0.036, half, 0.036],
          mid,
          push.applyQuaternion(this.turn),
          new V(0.4, 0, -s * (0.7 + 0.22 * ((i * 7) % 5))).applyQuaternion(
            this.turn,
          ),
          0.028 * i,
        );
        const way = new V(n.y, -n.x, 0).normalize().multiplyScalar(0.11);
        gleam.flash(
          this.at(q.x - way.x, y - way.y, 0.05),
          this.at(q.x + way.x, y + way.y, 0.05),
          { wide: 0.012, sec: 0.2, wait: 0.028 * i },
        );
        if (heard++ < 6) sound.chop(0.028 * i, 0.95 + heard * 0.05);
      });
    });
    shake(0.5);
  }

  /** One slice through what is left of the straw man. */
  halve([at, n, push], wait) {
    const { gleam, sound } = this.k;
    const [front, rest] = slice(this.doll.parts, at, n.clone().normalize());
    this.doll.parts = rest;
    this.shape();
    const way = new V(n.y, -n.x, 0).normalize().multiplyScalar(0.62);
    gleam.flash(
      this.at(at.x - way.x, at.y - way.y, 0.3),
      this.at(at.x + way.x, at.y + way.y, 0.3),
      { wide: 0.03, sec: 0.3, wait: wait - 0.05 },
    );
    const drop = ({ mesh, half, mid }, k, p, spin) =>
      this.fall(
        mesh,
        half.multiplyScalar(k).toArray(),
        mid,
        p.clone().applyQuaternion(this.turn),
        spin.applyQuaternion(this.turn),
        wait + 0.06,
      );
    if (front.length)
      drop(
        this.lump(front),
        0.72,
        push,
        new V(0.8, 0.4, -Math.sign(push.x) * 2.4),
      );
    if (this.doll.hat) {
      drop(this.doll.hat, 0.9, new V(-0.35, 1.5, 0.3), new V(1.6, 2.5, 2.1));
      this.doll.hat = null;
    }
    lay(this.doll.shadow, this.at(0, 0), at.y, this.k.ground, 0.4);
    sound.chop(wait, 0.8);
  }

  fall(mesh, half, mid, push, spin, wait = 0) {
    this.loose.push({
      mesh,
      wait,
      body: new Tumble(half, mid, mesh.quaternion, push, spin),
    });
  }

  // ---- once a frame

  /** How fast time runs for him and all that moves. */
  time() {
    const { act, once } = this.k.walker;
    const bite = once[act?.name]?.bite;
    const goal =
      this.phase === "cut" &&
      bite &&
      act.t > bite[0] - 0.025 &&
      act.t < bite[1] + 0.02
        ? 0.17
        : 1;
    this.pace += (goal - this.pace) * (goal < this.pace ? 0.6 : 0.09);
    return this.pace;
  }

  /** @param dt his seconds  @param real the visitor's */
  update(dt, real) {
    const { walker, sound, face } = this.k;
    this.t += real;
    const { act } = walker;
    if (this.held && act === this.held) act.t = STILL;
    if (this.phase === "ready") {
      if (this.t >= 0) this.ask();
    } else if (this.phase === "keys") {
      if (this.t > this.sec) this.miss("late");
    } else if (this.phase === "miss") {
      if (this.t > 1.9) this.again();
    } else if (this.phase === "cut" && act?.name === this.cut.move) {
      if (!this.doll) this.pass();
      if (act.t > walker.once[act.name].bite[1] + 0.03 && !act.told.row) {
        act.told.row = true;
        if (!this.doll) this.rest();
        this.k.shake(0.3);
        if (this.cutNo < this.round.cuts.length - 1) {
          this.held = act;
          this.cutNo++;
          this.ask();
        } else this.falls = act;
      }
    }
    // everything stands as if nothing had happened, until the sword is home
    const { falls } = this;
    if (falls && (act !== falls || act.t >= walker.once[falls.name].click)) {
      this.falls = null;
      this.after = 0;
      this.drop();
      if (this.phase === "cut") this.phase = "falls";
    }
    if (this.phase === "falls" && (this.after += real) > 1.7) this.next();
    for (const q of this.loose) {
      if (q.wait > 0) {
        q.wait -= dt;
        continue;
      }
      q.body.step(dt, this.floor, (hard) => sound.knock(hard));
      q.mesh.position.copy(q.body.at);
      q.mesh.quaternion.copy(q.body.turn);
    }
    face.base = this.phase === "done" ? "smile" : "focused";
  }

  again() {
    if (this.waiting) return;
    this.waiting = true;
    const { n } = this;
    this.k.veil(() => this.set(n));
  }

  next() {
    if (this.n < ROUNDS.length - 1) {
      const n = this.n + 1;
      this.phase = "wait";
      this.k.face.show("smirk", 1.2);
      this.k.veil(() => this.set(n));
      return;
    }
    this.phase = "done";
    this.t = 0;
    this.k.sound.found();
    this.tell({
      phase: "done",
      time: Math.round(this.total * 100) / 100,
      slips: this.slips,
    });
  }

  // ---- what the visitor sees

  look(real) {
    const { eye } = this;
    // over the row at him, from the side his blade comes from: the stalks fall
    // away from him there, and he stays in the picture. The straw man from the
    // side he passes on, so that both are in it afterwards
    const side = this.doll ? DOLL.side : -(0.58 + 0.036 * this.round.many);
    const near = ["cut", "falls", "done"].includes(this.phase) ? 1 : 0;
    this.near =
      (this.near ?? 0) +
      (near - (this.near ?? 0)) * (1 - Math.exp(-real * 1.6));
    const k = soft(this.near);
    const far = this.doll ? DOLL.far : 2.62 - 0.22 * k;
    eye.to.copy(
      this.doll
        ? this.at(-0.16, 1.02, -0.28 + 0.36 * k)
        : this.at(0, 1.13, -0.2),
    );
    eye.p.copy(
      this.at(Math.sin(side) * far, 1.3 - 0.12 * k, Math.cos(side) * far),
    );
    eye.fov = this.doll ? DOLL.fov : 38;
    return eye;
  }

  /**
   * Puts the page's keys where they belong.
   * @param el  one child for every key, and one more for the line through them
   */
  lay(el, camera, W, H) {
    if (
      !this.keys ||
      !(this.phase === "keys" || this.phase === "miss" || this.phase === "cut")
    )
      return;
    const n = this.keys.length;
    const at = [];
    for (let i = 0; i < n; i++) {
      const v = this.spot(i).project(camera);
      at.push([(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H]);
    }
    for (const child of el.children) {
      const i = child.dataset.key;
      if (i !== undefined) {
        const p = at[+i];
        if (p)
          child.style.transform = `translate3d(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px,0)`;
        continue;
      }
      // the line: from the first key to the last, and how much time is left
      const [a, b] = [at[0], at[n - 1]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const over = 70;
      const turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
      child.style.width = `${(l + over * 2).toFixed(1)}px`;
      child.style.transform = `translate3d(${(a[0] - Math.cos(turn) * over).toFixed(1)}px,${(a[1] - Math.sin(turn) * over).toFixed(1)}px,0) rotate(${turn.toFixed(4)}rad)`;
      child.style.setProperty(
        "--gone",
        this.phase === "keys"
          ? clamp(this.t / this.sec, 0, 1).toFixed(3)
          : this.phase === "cut"
            ? "1"
            : "0",
      );
    }
  }
}
