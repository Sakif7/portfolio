// A model kit at the table in the hall: nine parts in a frame, and on its
// stand the light of the one that comes next. Which one is it? He takes it out
// and presses it on. Every time it's another machine.
import * as THREE from "three";
import * as S from "../shaders.mjs";
import { Facets } from "./facets.mjs";
import { shape, SIZE } from "./kits.mjs";

const { Vector3: V, Quaternion: Q, Matrix4: M4 } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};

export const moves = "kit";
const TAKES = ["low", "high"].flatMap((a) =>
  ["low", "mid", "top"].map((b) => `kit_${a}_${b}`),
);
export const once = Object.fromEntries(
  TAKES.map((n) => [n, { free: 1.2, fade: 0.12 }]),
);

// On the table, seen from the lens: x to the right, y up from its top, z to
// the lens. He stands behind it.
const MODEL = [-0.1, 0.03, -0.12];
const FRAME = [0.37, 0.045, -0.1];
const HIM = [-0.1, -0.64];
/** The frame is so many of a machine's hundredths wide and at most so high. */
const WIDE = 148;
const HIGH = 114;
const GAP = 5;
const PLASTIC = [0.15, 0.155, 0.17, 0];

// when his hand has it, when it's over its place, when it's on
const CUT = 0.42;
const OVER = 0.92;
const ON = 1.02;
const NEXT = 1.12;

/** Where the pinch of his left hand is, seen from its wrist. */
const PINCH = new V(0.012, 0.138, -0.05);

const VIEW = {
  build: { p: [0.06, 0.5, 1.58], to: [0.15, 0.297, -0.2], fov: 33.5 },
  done: { p: [0.36, 0.2, 0.98], to: [-0.05, 0.31, -0.2], fov: 36 },
};
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

/** Throws dice that fall the same way for the same number. */
const dice = (seed) => {
  let x = (seed * 48271 + 11) % 2147483647;
  return () => (x = (x * 48271) % 2147483647) / 2147483647;
};

/**
 * Lays the parts into the frame, row by row. Of many ways the lowest is taken.
 * Returns where each one's middle is, whether it lies on its side, and the rows.
 */
function pack(parts, seed) {
  const size = parts.map(({ box: b, id }) => {
    const [w, h] = [b[3] - b[0], b[4] - b[1]];
    return id === "tool" ? { w: h, h: w, side: true } : { w, h, side: false };
  });
  const roll = dice(seed);
  let best = null;
  for (let n = 0; n < 400; n++) {
    const order = parts.map((_, i) => [roll(), i]).sort((a, b) => a[0] - b[0]);
    const rows = [];
    let row = null;
    for (const [, i] of order) {
      const { w, h } = size[i];
      if (!row || row.w + GAP + w > WIDE)
        rows.push((row = { w: -GAP, h: 0, of: [] }));
      row.w += GAP + w;
      row.h = Math.max(row.h, h);
      row.of.push(i);
    }
    const high = rows.reduce((s, r) => s + r.h + GAP, GAP);
    // full rows look better than one long one and a stump
    const waste = rows.reduce((s, r) => s + (WIDE - r.w) ** 2, 0) / 4000;
    if (!best || high + waste < best.score)
      best = { score: high + waste, high, rows };
  }
  const k = Math.min(1, HIGH / best.high);
  const at = [];
  const bars = [0];
  let y = GAP;
  for (const r of best.rows) {
    const gap = (WIDE - r.w) / (r.of.length + 1);
    let x = -WIDE / 2 + gap;
    for (const i of r.of) {
      const { w, h, side } = size[i];
      at[i] = { x: x + w / 2, y: y + r.h / 2, w, h, side, row: bars.length };
      x += w + gap + GAP;
    }
    // the rows' gaps were counted twice
    y += r.h + GAP;
    bars.push(y - GAP / 2);
  }
  // each row in the middle
  for (const r of best.rows) {
    const a = at[r.of[0]];
    const b = at[r.of.at(-1)];
    const off = (a.x - a.w / 2 + b.x + b.w / 2) / 2;
    for (const i of r.of) at[i].x -= off;
  }
  return { at, k, high: best.high, bars };
}

export default class Building {
  constructor(tools) {
    this.k = tools;
    const { hall } = tools;
    const [x, y, z] = hall.meta.kit.local;
    this.bench = new THREE.Group();
    this.bench.position.set(x, z, -y);
    this.bench.rotation.y = -Math.PI / 2;
    this.bench.visible = false;
    hall.own.add(this.bench);
    this.bench.updateMatrixWorld(true);
    const spot = this.place(0, 0.3, 0);
    const still = hall.light.still(spot.x, spot.y, spot.z);
    // right under the lamp
    this.amb = still.amb.value.map((v) => v.clone());
    this.amb[2].add(new V(1.25, 0.98, 0.72));
    this.still = { ...still, amb: { value: this.amb } };
    this.power = { value: 0 };
    this.paint = this.material(this.power);
    this.frame = this.material({ value: 0.8 });

    this.model = new THREE.Group();
    this.model.position.set(...MODEL);
    this.rack = new THREE.Group();
    this.rack.position.set(...FRAME);
    this.rack.rotation.x = -0.07;
    this.bench.add(this.model, this.rack);
    this.foot = this.mesh(stand(), this.frame, this.model);
    this.soft = 6;
    this.focus = new V();
    this.eye = { p: new V(), to: new V(), fov: 38 };
    this.next = null;
  }

  material(power) {
    const { hall } = this.k;
    return hall.world.material(S.kitV, S.kitF, {
      ...hall.u,
      ...this.still,
      gain: { value: 1.45 },
      power,
    });
  }
  ghost(tone) {
    const { hall } = this.k;
    return hall.world.material(
      S.kitV,
      S.ghostF,
      { k: { value: 0 }, tone: { value: new V(...tone) } },
      {
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -2,
      },
    );
  }

  mesh(g, m, to) {
    const o = new THREE.Mesh(g, m);
    o.layers.set(1);
    o.frustumCulled = false;
    to.add(o);
    return o;
  }

  /** From the table to the page. */
  place(x, y, z) {
    return new V(x, y, z).applyMatrix4(this.bench.matrixWorld);
  }

  // ---- from outside

  /** The next machine is on its way before he needs it. */
  order() {
    this.next ??= this.k.kits.get(Math.floor(Math.random() * 1e6));
    return this.next;
  }
  async ready() {
    this.coming = await this.order();
  }

  start() {
    const { walker, hall, face, mover, follow } = this.k;
    walker.show(false);
    this.bench.visible = true;
    // the lens is behind the wall; the table itself stays whole
    const [x, , z] = hall.meta.kit.local;
    hall.cut(x - 0.4, z + 0.012, [x - 0.312, z + 0.22, z + 0.3]);
    const p = this.place(HIM[0], 0, HIM[1]);
    const to = this.place(HIM[0], 0, HIM[1] + 1);
    mover.place(p.x, p.z, Math.atan2(to.x - p.x, to.z - p.z));
    follow.snap(mover);
    hall.light.first = true;
    face.base = "focused";
    this.unpack(this.coming);
  }

  stop() {
    const { walker, hall } = this.k;
    this.clear();
    hall.cut();
    this.bench.visible = false;
    this.phase = null;
    if (walker.act) walker.begin(null, 0);
  }

  dispose() {
    this.clear();
    this.foot.geometry.dispose();
    this.paint.dispose();
    this.frame.dispose();
    this.bench.removeFromParent();
  }

  tell(news) {
    this.k.tell({ id: "kit", ...news });
  }

  clear() {
    for (const p of this.parts ?? []) {
      p.mesh.removeFromParent();
      p.light.removeFromParent();
      p.light.material.dispose();
      p.mesh.geometry.dispose();
    }
    this.parts = null;
    this.sprue?.removeFromParent();
    this.sprue?.geometry.dispose();
    this.sprue = null;
    this.rack.visible = true;
    this.rack.position.set(...FRAME);
  }

  /** A new machine on the table: all in its frame, nothing on the stand. */
  unpack(kit) {
    const { walker } = this.k;
    this.clear();
    this.kit = kit;
    this.next = null;
    void this.order();
    const { at, k, high, bars } = pack(kit.parts, kit.seed);
    const s = SIZE * k;
    this.sprue = this.mesh(
      frame(at, bars, high, kit.parts, s),
      this.frame,
      this.rack,
    );
    const tone = kit.glows.map((v) => 0.1 + 0.62 * v);
    this.parts = kit.parts.map((part, i) => {
      const g = shape(part);
      const mesh = this.mesh(g, this.paint, this.rack);
      const { box: b } = part;
      const mid = new V(b[0] + b[3], b[1] + b[4], b[2] + b[5]).multiplyScalar(
        0.5,
      );
      const q = new Q();
      if (at[i].side) q.setFromAxisAngle(new V(0, 0, 1), Math.PI / 2);
      const p = new V(at[i].x * s, at[i].y * s, 0).sub(
        mid.clone().applyQuaternion(q).multiplyScalar(s),
      );
      mesh.position.copy(p);
      mesh.quaternion.copy(q);
      mesh.scale.setScalar(s);
      const light = this.mesh(g, this.ghost(tone), this.model);
      light.renderOrder = 4;
      light.position.fromArray(part.at).multiplyScalar(SIZE);
      light.quaternion.fromArray(part.quat);
      light.scale.setScalar(SIZE);
      return {
        id: part.id,
        twin: part.twin,
        mesh,
        light,
        mid,
        // what the lens sees of it in its frame
        spot: at[i],
        s,
        state: "frame",
        k: 0,
        flash: 0,
        shake: 0,
      };
    });
    // the numbers go as one reads: from the top left
    this.keys = this.parts
      .map((p, i) => ({ i, row: -p.spot.row, x: p.spot.x }))
      .sort((a, b) => a.row - b.row || a.x - b.x)
      .map(({ i }) => i);
    this.order_ = this.parts.map((_, i) => i);
    this.step = 0;
    this.wrong = 0;
    this.clock = 0;
    this.power.value = 0;
    this.turn = 0;
    this.phase = "look";
    this.t = 0;
    this.near = 0;
    this.want = null;
    walker.begin("kit_idle", 0);
    this.tell({
      phase: "look",
      of: this.parts.length,
      step: 0,
      taken: [],
      wrong: 0,
    });
  }

  /** The numbers of the parts that are out of the frame. */
  get taken() {
    return this.keys.flatMap((i, n) =>
      this.parts[i].state === "frame" ? [] : [n],
    );
  }

  key(name) {
    const { sound, face } = this.k;
    if (this.phase === "done") {
      if (["enter", "e", " "].includes(name) && this.t > 1.2) this.again();
      return true;
    }
    const n = "123456789".indexOf(name);
    if (n < 0 || !this.parts) return name === " " || name === "e";
    const part = this.parts[this.keys[n]];
    if (!part || part.state !== "frame") return true;
    if (this.phase === "fly") {
      // he's quicker than his hands: they come to it
      if (this.t > 0.5) this.want = name;
      return true;
    }
    if (this.phase !== "pick") return true;
    const due = this.parts[this.order_[this.step]];
    if (part !== due && part.twin !== due.id) {
      this.wrong++;
      part.shake = 1;
      sound.nope();
      face.show("surprised", 0.6);
      this.tell({ phase: "wrong", wrong: this.wrong, at: n });
      this.phase = "pick";
      return true;
    }
    if (part !== due) {
      // left or right is all the same: then the other one comes next
      const i = this.parts.indexOf(part);
      const j = this.order_.indexOf(i);
      [this.order_[this.step], this.order_[j]] = [i, this.order_[this.step]];
      due.k = 0;
    }
    this.take(part);
    return true;
  }

  take(part) {
    const { walker, mover } = this.k;
    this.part = part;
    this.phase = "fly";
    this.t = 0;
    const high = part.spot.y * part.s + FRAME[1] > 0.25 ? "high" : "low";
    const on =
      part.id === "head" ? "top" : /hips|leg/.test(part.id) ? "low" : "mid";
    walker.begin(`kit_${high}_${on}`, 0.12);
    mover.aim = null;
  }

  again() {
    this.phase = "wait";
    this.ready().then(() => {
      this.k.veil(() => this.unpack(this.coming));
    });
  }

  // ---- frame by frame

  /** The pinch of his metal hand, on the table. */
  pinch(out) {
    const hand = this.k.him.poser.b.handl;
    hand.updateWorldMatrix(true, false);
    const p = new V().setFromMatrixPosition(hand.matrixWorld);
    const q = new Q().setFromRotationMatrix(
      new M4().extractRotation(hand.matrixWorld),
    );
    out.copy(PINCH).applyQuaternion(q).add(p);
    return this.bench.worldToLocal(out);
  }

  fly(part, t) {
    const { sound } = this.k;
    const m = part.mesh;
    if (t >= CUT && part.state === "frame") {
      part.state = "hand";
      this.bench.attach(m);
      part.from = { p: m.position.clone(), q: m.quaternion.clone() };
      // it's held by its middle
      part.held = part.mid
        .clone()
        .multiplyScalar(part.s)
        .applyQuaternion(part.from.q);
      sound.snip();
      this.tell({ phase: "fly", step: this.step, taken: this.taken });
    }
    if (part.state === "hand") {
      const hand = this.pinch(new V());
      const turn = soft((t - CUT - 0.04) / (OVER - CUT - 0.06));
      this.model.updateMatrix();
      const to = part.light.position.clone().applyMatrix4(this.model.matrix);
      const face = this.model.quaternion
        .clone()
        .multiply(part.light.quaternion);
      m.quaternion.slerpQuaternions(part.from.q, face, turn);
      const held = part.mid
        .clone()
        .multiplyScalar(m.scale.x)
        .applyQuaternion(m.quaternion);
      const p = part.from.p
        .clone()
        .add(part.held)
        .lerp(hand, soft((t - CUT) / 0.16));
      p.sub(held);
      const k = soft((t - OVER + 0.16) / (ON - OVER + 0.16));
      m.position.lerpVectors(p, to, k);
      const grow = part.s + (SIZE - part.s) * turn;
      m.scale.setScalar(grow);
      if (t >= ON) {
        part.state = "on";
        this.model.add(m);
        m.position.copy(part.light.position);
        m.quaternion.copy(part.light.quaternion);
        m.scale.setScalar(SIZE);
        part.flash = 1;
        this.jolt = 1;
        sound.click(this.step / (this.parts.length - 1));
        this.k.shake(0.16);
      }
    }
  }

  update(dt, real) {
    if (!this.parts) return;
    const { walker, sound, face, hall } = this.k;
    this.t += dt;
    const time = hall.world.u.time.value;
    if (["pick", "fly"].includes(this.phase)) this.clock += real;

    if (this.phase === "look" && this.t > 2.1) {
      this.phase = "pick";
      this.tell({ phase: "pick", step: 0 });
    } else if (this.phase === "fly") {
      this.fly(this.part, this.t);
      if (this.t > NEXT && this.part.state === "on" && !this.part.told) {
        this.part.told = true;
        this.step++;
        if (this.step === this.parts.length) this.finish();
        else {
          this.phase = "pick";
          this.tell({ phase: "pick", step: this.step, taken: this.taken });
          const { want } = this;
          this.want = null;
          if (want) this.key(want);
        }
      }
    }
    // his hand is back: he goes on holding it
    if (
      walker.act?.name.startsWith("kit_") &&
      walker.act.name !== "kit_idle" &&
      walker.act.t > 1.4
    )
      walker.begin("kit_idle", 0.3);

    // ---- light: what comes next, what has just clicked, and at first all of it
    const due =
      this.phase === "pick" || (this.phase === "fly" && this.t < ON)
        ? this.parts[this.order_[this.step]]
        : null;
    const pulse = 0.72 + 0.28 * Math.sin(time * 4.2);
    this.parts.forEach((p, i) => {
      let to = p === due ? pulse : 0;
      if (this.phase === "look") {
        const u = this.t * 1.35 - i * 0.055;
        to = 0.9 * soft(u / 0.35) * (1 - soft((this.t - 1.45) / 0.55));
      }
      p.k += (to - p.k) * (1 - Math.exp(-dt * 11));
      p.flash *= Math.exp(-dt * 5.5);
      const k = p.k + p.flash * 1.5;
      p.light.material.uniforms.k.value = k;
      p.light.visible = k > 0.004;
      if (p.shake > 0 && p.state === "frame") {
        p.shake = Math.max(0, p.shake - dt * 2.2);
        p.mesh.rotation.y = 0.5 * p.shake * Math.sin(p.shake * 26);
      }
    });

    // ---- the stand: it gives a little as something clicks on, and turns when it's done
    this.jolt = (this.jolt ?? 0) * Math.exp(-dt * 9);
    if (this.phase === "done") {
      const u = this.t - 0.35;
      // the lamps in it catch, drop, and burn
      this.power.value =
        u < 0
          ? 0
          : u < 0.06
            ? 0.9
            : u < 0.14
              ? 0.1
              : u < 0.2
                ? 0.7
                : u < 0.27
                  ? 0.2
                  : Math.min(1, 0.4 + (u - 0.27) * 1.4);
      if (!this.woke && u >= 0) {
        this.woke = true;
        sound.power();
        for (const p of this.parts) p.flash = 0.5;
      }
      // the empty frame goes out of the way
      const away = soft((this.t - 0.15) / 0.8);
      this.rack.position.x = FRAME[0] + 1.1 * away * away;
      this.rack.visible = away < 1;
      this.turn += dt * 0.42 * soft((this.t - 1.4) / 1.6);
      this.near += (1 - this.near) * (1 - Math.exp(-dt * 1.9));
    } else {
      this.woke = false;
      const sway = this.phase === "pick" ? 0.16 * Math.sin(time * 0.7) : 0;
      this.turn += (sway - this.turn) * (1 - Math.exp(-dt * 3));
    }
    this.model.rotation.set(
      this.jolt * 0.05 * Math.sin(time * 60),
      this.turn,
      0,
    );
    this.model.position.y = MODEL[1] - this.jolt * 0.004;
    this.focus.copy(this.place(MODEL[0], 0.25, MODEL[2]));
    void face;
  }

  finish() {
    const { walker, face, sound, kits } = this.k;
    this.phase = "done";
    this.t = 0;
    walker.begin("arms_crossed", 0.9);
    face.base = "smile";
    void sound;
    const { seed, name, meaning, code } = this.kit;
    void kits;
    this.k.shelve?.(seed);
    this.tell({
      phase: "done",
      step: this.parts.length,
      seed,
      name,
      meaning,
      code,
      time: this.clock,
      wrong: this.wrong,
    });
  }

  look() {
    const { build, done } = VIEW;
    const k = soft(this.near);
    const t = this.k.hall.world.u.time.value;
    const p = mix(build.p, done.p, k);
    const to = mix(build.to, done.to, k);
    p[0] += 0.012 * Math.sin(t * 0.31);
    p[1] += 0.008 * Math.sin(t * 0.43 + 1);
    this.eye.p.copy(this.place(...p));
    this.eye.to.copy(this.place(...to));
    this.eye.fov = build.fov + (done.fov - build.fov) * k;
    return this.eye;
  }

  /** The page's buttons go over the parts in their frame. */
  lay(el, camera, W, H) {
    if (!this.parts) return;
    const v = new V();
    for (const child of el.children) {
      const n = +child.dataset.key;
      const part = this.parts[this.keys[n]];
      if (!part) continue;
      const { x, y, w, h } = part.spot;
      let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          v.set((x + (a * w) / 2) * part.s, (y + (b * h) / 2) * part.s, 0)
            .applyMatrix4(this.rack.matrixWorld)
            .project(camera);
          const [px, py] = [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H];
          [x0, y0, x1, y1] = [
            Math.min(x0, px),
            Math.min(y0, py),
            Math.max(x1, px),
            Math.max(y1, py),
          ];
        }
      child.style.transform = `translate3d(${x0.toFixed(1)}px, ${y0.toFixed(1)}px, 0)`;
      child.style.width = `${(x1 - x0).toFixed(1)}px`;
      child.style.height = `${(y1 - y0).toFixed(1)}px`;
    }
  }
}

/** What they stand on: six sides, a line of light round it. */
export function stand() {
  const f = new Facets();
  const R = 0.105;
  const up = MODEL[1];
  f.turn(
    [
      [R, -up],
      [R, -up + 0.012],
      [R - 0.004, -up + 0.016, [0.62, 0.02, 0.02, 2]],
      [R - 0.007, -up + 0.02],
      [R - 0.016, -0.003],
      [R - 0.022, 0],
    ],
    6,
    [0.018, 0.018, 0.021, 0.3],
    { closed: true, from: Math.PI / 6 },
  );
  return plain(f.list);
}

// the frame the parts come in: bars round it and between the rows, and pegs
// that hold every part
function frame(at, bars, high, parts, s) {
  const f = new Facets();
  const W = (WIDE / 2 + 7) * s;
  const top = high * s;
  const r = 0.0042;
  const bar = (a, b, w = r) =>
    f.bar(
      [...a, 0],
      [...b, 0],
      [
        [w, 0],
        [w, 1],
      ],
      8,
      PLASTIC,
    );
  for (const y of bars) bar([-W, y * s], [W, y * s]);
  for (const x of [-W, W]) bar([x, 0], [x, bars.at(-1) * s]);
  void top;
  at.forEach(({ x, y, h, row }) => {
    const [low, up] = [bars[row - 1], bars[row]];
    bar([x * s, low * s], [x * s, (y - h / 2 + 2) * s], 0.0026);
    bar([x * s, (y + h / 2 - 2) * s], [x * s, up * s], 0.0026);
  });
  // two clamps hold it upright
  for (const x of [-W * 0.72, W * 0.72])
    f.plate([x, -0.026, 0], [0.034, 0.05, 0.07], [0.016, 0.016, 0.018, 0.2], {
      bevel: 0.005,
      taper: [0.8, 0.45],
    });
  void parts;
  return plain(f.list);
}

/** Facets for the kits' own paint. */
export function plain(list) {
  const p = new Float32Array(list.length * 9);
  const n = new Int8Array(list.length * 12);
  const c = new Uint8Array(list.length * 12);
  list.forEach((t, i) => {
    for (let k = 0; k < 3; k++) {
      p.set(t.p[k].toArray(), i * 9 + k * 3);
      n.set([t.n.x * 127, t.n.y * 127, t.n.z * 127, 0], i * 12 + k * 4);
      const m = t.c[3] ?? 0;
      c.set(
        [
          ...t.c.slice(0, 3).map((v) => Math.min(255, v ** (1 / 2.6) * 255)),
          m > 1.5 ? 255 : m * 127,
        ],
        i * 12 + k * 4,
      );
    }
  });
  return shape({ p, n, c });
}
