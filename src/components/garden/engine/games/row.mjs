// Cutting a row: bamboo stands side by side in a rack, with a key on every
// stalk along one slanting line. All of them pressed in order and in time, and
// one long cut goes through the lot. Three rows, each longer and quicker, and
// then a man of straw.
//
// Everything is laid out in the axes he stands in: x to his left, y up, z
// ahead of him. The camera looks at him over the row.
import * as THREE from "three";
import { lay, pole } from "../cutting.mjs";
import { heading } from "../places.mjs";
import { Shapes } from "../shapes.mjs";
import { Tumble } from "../tumble.mjs";
import { slice, solid, straw } from "./straw.mjs";

const { Vector3: V, Quaternion: Q, Matrix4: M4 } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};

const FACE = 215; // which way he looks, degrees from north
const BACK = 0.95; // he starts this far behind the middle of the yard
const AWAY = 1.24; // and the row is this far ahead of him
const GAP = 0.125;
const TALL = 1.74;
const WOOD = [0.082, 0.05, 0.03];
const ROPE = [0.17, 0.115, 0.055];
// what each round asks for. side 1: down to his left, -1: down to his right
const ROUNDS = [
  { name: "Three stalks", many: 3, keys: "wasd", sec: 2.3, side: 1 },
  { name: "Five stalks", many: 5, keys: "wasd", sec: 2.7, side: -1 },
  { name: "Seven stalks", many: 7, keys: "wasdqe", sec: 3.3, side: 1 },
  {
    name: "The straw man",
    keys: "wasdqe",
    cuts: [
      { many: 3, sec: 1.6, line: [-0.34, 1.6, 0.36, 0.98] },
      { many: 3, sec: 1.5, line: [0.34, 1.52, -0.36, 0.9] },
      { many: 4, sec: 1.8, line: [-0.4, 0.99, 0.4, 0.9] },
    ],
  },
];
/** How high his long cut goes through the row, x to his left. */
const line = (x, side) => 1.09 - 0.96 * x * side;
const MISS = 1; // seconds that a slip costs
const HURRY = 0.88; // after a round without a slip there is this much less time

export default class Row {
  constructor(tools) {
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
    this.set(0);
    this.k.walker.show(true);
    this.k.walker.begin("sword_ready", 0);
  }

  stop() {
    this.wipe();
    this.phase = null;
    this.pace = 1;
    this.k.cutting.material.uniforms.gain.value = 1;
    this.k.light.more(0);
    this.k.cutting.hide(false);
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
    const { mover, light, follow } = this.k;
    this.wipe();
    this.waiting = false;
    this.n = n;
    this.cutNo = 0;
    this.goal = this.done = this.stuck = 0;
    const r = ROUNDS[n];
    mover.place(this.home.x, this.home.z, this.yaw);
    mover.aim = null;
    light.first = true;
    follow.snap(mover);
    if (r.cuts) this.setDoll();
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
      const q = { x, tall, nodes, top: tall, own: i * 1.9 };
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
    const r = this.round;
    return r.cuts ? r.cuts[this.cutNo] : r;
  }

  /** Seconds for the keys at hand. */
  get sec() {
    return this.cut.sec * HURRY ** this.level;
  }

  /** Where key i hangs, in the garden's axes. */
  spot(i) {
    const { cut } = this;
    if (cut.line) {
      const [x0, y0, x1, y1] = cut.line;
      const u = cut.many > 1 ? i / (cut.many - 1) : 0;
      return this.at(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, 0.2);
    }
    const x = (i - (cut.many - 1) / 2) * GAP * cut.side;
    return this.at(x, line(x, cut.side), 0.06);
  }

  ask() {
    const { cut, round } = this;
    const keys = [];
    while (keys.length < cut.many) {
      const k = round.keys[Math.floor(Math.random() * round.keys.length)];
      // never three of a kind in a row
      if (k !== keys.at(-1) || k !== keys.at(-2)) keys.push(k);
    }
    this.keys = keys;
    this.i = 0;
    this.phase = "keys";
    this.t = 0;
    this.k.sound.tick();
    this.tell({ phase: "keys", keys, at: 0, wide: !!cut.line });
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
        this.k.walker.begin("sword_ready", 0);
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
    if (this.i === this.keys.length) this.strike(this.keys.length);
    return true;
  }

  miss(why) {
    const { sound, face, walker } = this.k;
    this.total += this.t + MISS;
    this.slips++;
    this.missed = this.i;
    this.phase = "miss";
    this.t = 0;
    sound.slip();
    face.show("surprised", 1);
    this.tell({ phase: "miss", at: this.i, why });
    // what he had goes through; there the blade stops
    if (this.stalks.length && this.i > 0) this.strike(this.i, true);
    else if (!this.doll) walker.begin("sword_ready", 0.35);
  }

  strike(many, short = false) {
    const { walker, mover, face } = this.k;
    if (!short) {
      this.total += this.t;
      this.phase = "cut";
      this.t = 0;
      this.tell({ phase: "cut" });
    }
    this.goal = many;
    this.done = 0;
    if (this.doll) {
      walker.begin(["cut_1", "cut_2", "cut_3"][this.cutNo], 0.1);
      mover.aim = { x: this.foot.x, z: this.foot.z, after: null };
    } else walker.begin(this.cut.side > 0 ? "strike_1" : "strike_2", 0.08);
    walker.tell("swing");
    face.show("angry", 0.9);
  }

  // ---- the blade goes through

  // one stalk after the other, as the blade reaches it
  pass() {
    const { walker } = this.k;
    const a = walker.act;
    if (this.done >= this.goal || !a) return;
    if (this.doll) {
      if (a.t >= (this.cutNo === 2 ? 0.445 : 0.4)) this.halve();
      return;
    }
    const { side } = this.cut;
    const n = this.stalks.length;
    while (
      this.done < this.goal &&
      a.t >= 0.413 + ((this.done - (n - 1) / 2) * GAP * 0.052) / 0.69
    ) {
      const i = side > 0 ? this.done : n - 1 - this.done;
      const q = this.stalks[i];
      const y = line(q.x, side);
      const tilt = new V(0.96 * side, 1, 0.1).normalize();
      this.group.remove(q.mesh);
      q.mesh.geometry.dispose();
      q.mesh = this.stalk(q, 0, y, null, tilt);
      lay(q.shadow, this.at(q.x, 0), y, this.k.ground, 0.17);
      const top = this.stalk(q, y, q.tall, tilt, null);
      // the piece turns round its middle, not its foot
      const half = (q.tall - y) / 2;
      top.geometry.translate(0, -half, 0);
      const mid = this.at(q.x, y + half);
      top.position.copy(mid);
      const slide = new V(side * 1.15, -0.8, 0.5).applyQuaternion(this.turn);
      this.fall(
        top,
        [0.036, half, 0.036],
        mid,
        slide,
        new V(0.5, 0, -side * (0.9 + 0.35 * i)).applyQuaternion(this.turn),
      );
      this.k.sound.chop(0, 1 + this.done * 0.06);
      this.done++;
      this.k.shake(this.done === n ? 0.75 : 0.25);
    }
  }

  halve() {
    const c = this.cutNo;
    const [at, n, push] = [
      [new V(0.02, 1.2, 0), new V(0.86, 0.5, 0.05), new V(0.95, -0.2, 0.2)],
      [new V(0, 1.1, 0), new V(-0.8, 0.6, 0.05), new V(-0.95, -0.1, 0.2)],
      [new V(0, 0.88, 0), new V(0.12, 0.99, 0.08), new V(0.8, 0.25, 0.4)],
    ][c];
    const [front, rest] = slice(this.doll.parts, at, n.normalize());
    this.doll.parts = rest;
    this.shape();
    lay(
      this.doll.shadow,
      this.at(0, 0),
      [1.45, 1.15, 0.9][c],
      this.k.ground,
      [0.5, 0.4, 0.36][c],
    );
    const drop = ({ mesh, half, mid }, k, spin) =>
      this.fall(
        mesh,
        half.multiplyScalar(k).toArray(),
        mid,
        push.clone().applyQuaternion(this.turn),
        spin.applyQuaternion(this.turn),
      );
    if (front.length)
      drop(this.lump(front), 0.72, new V(1.2, 0.4, c === 1 ? 3.2 : -3.2));
    if (this.doll.hat) {
      push.set(-0.35, 1.5, 0.3);
      drop(this.doll.hat, 0.9, new V(1.6, 2.5, 2.1));
      this.doll.hat = null;
    }
    this.done = this.goal;
    this.k.sound.chop(0, 0.72);
    this.k.sound.rustle();
    this.k.shake(0.7);
  }

  fall(mesh, half, mid, push, spin) {
    this.loose.push({
      mesh,
      body: new Tumble(half, mid, mesh.quaternion, push, spin),
    });
  }

  // ---- once a frame

  /** How fast time runs for him and all that moves. */
  time() {
    const a = this.k.walker.act;
    let goal = 1;
    if (this.phase === "cut" && a) {
      if (this.doll) {
        if (this.cutNo === 2 && a.t > 0.4 && a.t < 0.95) goal = 0.24;
        else if (a.t > 0.37 && a.t < 0.5) goal = 0.42;
      } else if (a.t > 0.35 && a.t < 0.53) goal = 0.17;
    }
    this.pace += (goal - this.pace) * (goal < this.pace ? 0.6 : 0.07);
    return this.pace;
  }

  /** @param dt his seconds  @param real the visitor's */
  update(dt, real) {
    const { walker, sound, face } = this.k;
    this.t += real;
    if (this.phase === "ready") {
      if (this.t > -0.95 && walker.act?.name !== "sword_high")
        walker.begin("sword_high", 0.5);
      if (this.t >= 0) this.ask();
    } else if (this.phase === "keys") {
      if (this.t > this.sec) this.miss("late");
    } else if (this.phase === "miss") {
      this.pass();
      this.stick(real);
      if (this.t > 1.9) this.again();
    } else if (this.phase === "cut") {
      this.pass();
      if (this.done >= this.goal) {
        this.after = (this.after ?? 0) + real;
        const last = !this.round.cuts || this.cutNo === 2;
        if (this.after > (last ? 2.1 : 0.42)) {
          this.after = 0;
          this.next(last);
        }
      }
    }
    for (const q of this.loose) {
      q.body.step(dt, this.floor, (hard) => sound.knock(hard));
      q.mesh.position.copy(q.body.at);
      q.mesh.quaternion.copy(q.body.turn);
    }
    face.base = this.phase === "done" ? "smile" : "focused";
  }

  // after a slip the blade stops where the keys did
  stick(real) {
    if (this.doll || !this.goal || this.done < this.goal || this.stuck < 0)
      return;
    const a = this.k.walker.act;
    if (this.stuck === 0) {
      this.held = a?.t ?? 0;
      this.k.sound.knock(1);
    }
    this.stuck += real;
    if (this.stuck > 0.55 || !a?.name.startsWith("strike")) {
      this.stuck = -1;
      this.k.walker.begin("sword_ready", 0.5);
    } else a.t = this.held;
  }

  again() {
    if (this.waiting) return;
    this.waiting = true;
    const { n } = this;
    this.k.veil(() => {
      this.set(n);
      this.k.walker.begin("sword_ready", 0);
    });
  }

  next(last) {
    if (!last) {
      this.cutNo++;
      this.ask();
      return;
    }
    if (this.n < ROUNDS.length - 1) {
      const n = this.n + 1;
      this.phase = "wait";
      this.k.face.show("smirk", 1.2);
      this.k.veil(() => {
        this.set(n);
        this.k.walker.begin("sword_ready", 0);
      });
      return;
    }
    this.phase = "done";
    this.t = 0;
    this.k.sound.found();
    this.k.walker.begin("sword_ready", 0.9);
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
    // away from him there, and he stays in the picture
    const side = this.doll
      ? 0.72
      : -(0.58 + 0.036 * this.cut.many) * this.cut.side;
    const near = this.phase === "cut" || this.phase === "done" ? 1 : 0;
    this.near =
      (this.near ?? 0) +
      (near - (this.near ?? 0)) * (1 - Math.exp(-real * 1.6));
    const far = (this.doll ? 2.75 : 2.62) - 0.22 * soft(this.near);
    eye.to.copy(this.at(this.doll ? 0.1 : 0, 1.13, this.doll ? -0.35 : -0.2));
    eye.p.copy(
      this.at(
        Math.sin(side) * far,
        1.3 - 0.12 * soft(this.near),
        Math.cos(side) * far,
      ),
    );
    eye.fov = 38;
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
