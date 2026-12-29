// A model kit at the table in the hall: nine parts in a frame, and on its
// stand the light of the one that comes next. Which one is it? He takes it out
// and presses it on. Every time it's another machine.
import * as THREE from "three";
import * as S from "../shaders.mjs";
import { deal } from "./boxes.mjs";
import { Table } from "./cutters.mjs";
import { Facets } from "./facets.mjs";
import { shape, SIZE } from "./kits.mjs";

const { Vector3: V, Quaternion: Q, Matrix4: M4 } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};

export const moves = "kit";

// On the table, seen from the lens: x to the right, y up from its top, z to
// the lens. He stands behind it.
const MODEL = [-0.1, 0.03, -0.12];
const FRAME = [0.37, 0.045, -0.1];
const HIM = [-0.1, -0.64];
/** From the middle of its stand to a corner. */
export const FOOT = 0.105;
/** The frame is so many of a machine's hundredths wide and at most so high. */
const WIDE = 142;
/** Room beside the parts: his hand has to get round the last one. */
const [LEFT, RIGHT] = [7, 13];
const HIGH = 107;
const GAP = 5;
/** The arrows, over the frame: to the right and up. */
const WAYS = {
  a: [-1, 0],
  left: [-1, 0],
  d: [1, 0],
  right: [1, 0],
  w: [0, 1],
  high: [0, 1],
  s: [0, -1],
  low: [0, -1],
};
const PLASTIC = [0.15, 0.155, 0.17, 0];

const VIEW = {
  build: { p: [0.06, 0.5, 1.58], to: [0.15, 0.297, -0.2], fov: 33.5 },
  done: { p: [0.36, 0.2, 0.98], to: [-0.05, 0.31, -0.2], fov: 36 },
};
/** From which side they come to their places. */
const COMES = {
  hips: [0, 0.06, -0.02],
  body: [0, 0.06, -0.025],
  back: [0, 0.015, -0.07],
  head: [0, 0.06, -0.015],
  tool: [0.02, 0.01, -0.07],
  tool2: [-0.02, 0.01, -0.07],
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
    return id.startsWith("tool")
      ? { w: h, h: w, side: true }
      : { w, h, side: false };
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
    for (const i of r.of) at[i].x -= off + (RIGHT - LEFT) / 2;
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
    /** The shadows on the table come from the lamp above it. */
    this.cast = new V(-0.5, 0.8, 0.34)
      .normalize()
      .transformDirection(this.bench.matrixWorld);
    this.table = new Table({
      walker: tools.walker,
      bench: this.bench,
      mesh: (list) => this.mesh(plain(list), this.frame, this.bench),
      plastic: PLASTIC,
      at: [HIM[0], z, HIM[1]],
    });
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
    this.next ??= this.k.kits.get(deal(this.k.built));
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
    this.table.dispose();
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
    this.bars = bars;
    this.rack.updateMatrix();
    this.sprue = this.mesh(
      frame(at, bars, high, kit.parts, s),
      this.frame,
      this.rack,
    );
    // the stand is as wide as it needs to be
    const wide = Math.max(1, (((kit.wide ?? 0) + 3) * SIZE) / FOOT);
    this.foot.scale.set(wide, 1, wide);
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
        ...touch(part),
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
    this.mark = null;
    this.step = 0;
    this.wrong = 0;
    this.clock = 0;
    this.power.value = 0;
    this.turn = 0;
    this.phase = "look";
    this.t = 0;
    this.near = 0;
    this.lens = null;
    this.want = null;
    walker.begin("kit_idle", 0);
    walker.act.fit = this.table.fit;
    this.table.rest();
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
    if (!this.parts) return name === " " || name === "e";
    const way = WAYS[name];
    if (way) this.point(...way);
    if (name === " " || name === "e") name = String((this.mark ?? -2) + 1);
    const n = "123456789".indexOf(name);
    if (n < 0) return true;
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

  /** The arrows go from part to part, as one reads; space takes the marked one. */
  point(dx, dy) {
    const free = this.keys
      .map((i, n) => ({ n, ...this.parts[i].spot, at: this.parts[i].state }))
      .filter((p) => p.at === "frame");
    const i = free.findIndex((p) => p.n === this.mark);
    if (i < 0) this.mark = free[0]?.n ?? null;
    else if (dx) this.mark = free[clamp(i + dx, 0, free.length - 1)].n;
    else {
      const now = free[i];
      const far = (p) =>
        10 * Math.abs(p.row - now.row) + Math.abs(p.x - now.x) / WIDE;
      const to = free.filter((p) => (p.row - now.row) * dy > 0);
      to.sort((a, b) => far(a) - far(b));
      this.mark = to[0]?.n ?? now.n;
    }
    this.k.sound.tick();
  }

  take(part) {
    if (this.parts[this.keys[this.mark ?? -1]] === part) {
      // the mark goes on to the next one that's left
      const left = this.keys
        .map((_, n) => n)
        .filter((n) => {
          const p = this.parts[this.keys[n]];
          return p !== part && p.state === "frame";
        });
      this.mark = left.find((n) => n > this.mark) ?? left[0] ?? null;
    }
    this.part = part;
    this.phase = "fly";
    this.t = 0;
    this.part.way = this.places(part);
    this.plan = this.table.take(part.way);
    this.k.mover.aim = null;
  }

  // how far the stand turns so that this part's place is on his side
  towardHim(part) {
    const { min, max } = part.box(part.light.matrix);
    const now = Math.atan2(min.x + max.x, min.z + max.z);
    const turn = Math.atan2(0.4, -0.92) - now;
    return turn - Math.PI * 2 * Math.round(turn / (Math.PI * 2));
  }

  /** Where the cutters bite, where his fingers have it, and where it goes. */
  places(part) {
    const { spot, s, mesh, light } = part;
    const { x, y, w, h, row } = spot;
    const [low, up] = [this.bars[row - 1], this.bars[row]];
    const [foot, top] = [y - h / 2, y + h / 2];
    const inRack = (a, b) =>
      new V(a * s, b * s, 0).applyMatrix4(this.rack.matrix);
    mesh.updateMatrix();
    const inFrame = this.rack.matrix.clone().multiply(mesh.matrix);
    light.updateMatrix();
    // what it holds in its hand goes on last: for that it turns to him
    const turn = part.id.startsWith("tool") ? this.towardHim(part) : 0;
    const done = new M4()
      .makeRotationY(turn)
      .setPosition(...MODEL)
      .multiply(light.matrix);
    const { min, max } = part.box(done);
    const mid = min.clone().add(max).multiplyScalar(0.5);
    const side = mid.x - MODEL[0];
    const edge = inRack(x + Math.min(w / 2, 17), y);
    const back = {
      x: mid.x + (max.x - mid.x) * clamp((0.02 - mid.x) * 2.5, -0.3, 0.8),
      y: mid.y + 0.35 * (max.y - mid.y),
    };
    return {
      cut: [
        inRack(x, top + Math.min((up - top) / 2, 1.8)),
        inRack(x, foot - Math.min((foot - low) / 2, 1.8)),
      ],
      // by its edge, from behind
      hold: part.feel(
        inFrame,
        (q) => {
          const [a, b, c] = [q.x - edge.x, q.y - edge.y, q.z - edge.z];
          return a * a + b * b + 0.15 * c * c;
        },
        new V(0, 0, 1),
        new V(-0.007, 0, 0),
      ),
      // by its back, from above
      put: part.feel(
        done,
        (q) => q.z - min.z + 0.4 * Math.hypot(q.x - back.x, q.y - back.y),
        new V(-0.3, -0.12, 0.95).normalize(),
        new V(0, 0, 0.004),
      ),
      come: COMES[part.id]
        ? new V(...COMES[part.id])
        : new V(0.055 * Math.sign(side), 0.01, -0.035),
      more: turn ? 0.26 : 0,
      turn,
    };
  }

  again() {
    this.phase = "wait";
    this.ready().then(() => {
      this.k.veil(() => this.unpack(this.coming));
    });
  }

  // ---- frame by frame

  fly(part, t) {
    const { sound } = this.k;
    const { one, two, free, on } = this.plan;
    const m = part.mesh;
    const said = part.told_ ?? (part.told_ = {});
    const once = (what, at, f) => {
      if (said[what] || t < at) return;
      said[what] = true;
      f();
    };
    const snip = (k) => {
      sound.snip();
      this.rattle = 1;
      this.table.bits.fall(part.way.cut[k], 1 + k);
    };
    once("one", one, () => snip(0));
    once("two", two, () => snip(1));
    once("free", free, () => {
      part.state = "hand";
      this.bench.attach(m);
      part.from = {
        q: m.quaternion.clone(),
        // his fingers may be off by a hair: that goes on the way
        off: m.position
          .clone()
          .sub(this.held(part, m.quaternion, part.way.hold.own, part.s)),
      };
      this.tell({ phase: "fly", step: this.step, taken: this.taken });
    });
    if (part.state !== "hand") return;
    const { hold, put } = part.way;
    this.model.updateMatrix();
    const to = part.light.position.clone().applyMatrix4(this.model.matrix);
    const facing = this.model.quaternion
      .clone()
      .multiply(part.light.quaternion);
    const turn = soft((t - free - 0.04) / (on - free - 0.16));
    const size = part.s + (SIZE - part.s) * turn;
    m.scale.setScalar(size);
    m.quaternion.slerpQuaternions(part.from.q, facing, turn);
    const p = this.held(
      part,
      m.quaternion,
      hold.own.clone().lerp(put.own, turn),
      size,
    ).addScaledVector(part.from.off, 1 - soft((t - free) / 0.2));
    m.position.lerpVectors(p, to, soft((t - on + 0.07) / 0.07));
    if (t < on) return;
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

  /** He looks at what his hands do. */
  get head() {
    const { phase, t, plan, part, table } = this;
    if (!table || phase === "wait") return null;
    let at = new V(MODEL[0], 0.24, MODEL[2]);
    if (phase === "fly" && t < plan.on + 0.12) {
      const [a, b] = part.way.cut;
      if (t > plan.free) at = table.fingers;
      else at = a.clone().lerp(b, t < plan.one ? 0.2 : 0.7);
    }
    return table.toward(at, phase === "done");
  }

  // where a part is when his fingers have this point of it
  held(part, q, own, size) {
    return this.table.fingers.sub(
      own.clone().multiplyScalar(size).applyQuaternion(q),
    );
  }

  update(dt, real) {
    if (!this.parts) return;
    const { sound, face, hall } = this.k;
    this.t += dt;
    const time = hall.world.u.time.value;
    if (["pick", "fly"].includes(this.phase)) this.clock += real;

    if (this.phase === "look" && this.t > 2.1) {
      this.phase = "pick";
      this.tell({ phase: "pick", step: 0 });
    } else if (this.phase === "fly") {
      this.fly(this.part, this.t);
      if (this.t > this.plan.next && !this.part.told) {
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
    this.table.update(this.t, dt, this.phase, sound);

    // ---- light: what comes next, what has just clicked, and at first all of it
    const due =
      this.phase === "pick" || (this.phase === "fly" && this.t < this.plan.on)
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
      const u = this.t - 0.55;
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
      // the last part done, it turns to the lens again, and then slowly on
      const { turn } = this.part.way;
      this.slow = (this.slow ?? 0) + dt * 0.42 * soft((this.t - 1.4) / 1.6);
      this.turn = turn * (1 - soft(this.t / 0.75)) + this.slow;
      this.near += (1 - this.near) * (1 - Math.exp(-dt * 1.9));
    } else {
      this.woke = false;
      this.slow = 0;
      const { turn } = this.phase === "fly" ? this.part.way : { turn: 0 };
      if (turn) {
        const { free, on } = this.plan;
        const k = soft((this.t - free + 0.1) / (on - free - 0.06));
        this.stood ??= this.turn;
        this.turn = this.stood + (turn - this.stood) * k;
      } else {
        const sway = this.phase === "pick" ? 0.16 * Math.sin(time * 0.7) : 0;
        this.turn += (sway - this.turn) * (1 - Math.exp(-dt * 3));
        this.stood = null;
      }
    }
    this.model.rotation.set(
      this.jolt * 0.05 * Math.sin(time * 60),
      this.turn,
      0,
    );
    this.model.position.y = MODEL[1] - this.jolt * 0.004;
    // the frame gives as he cuts
    this.rattle = (this.rattle ?? 0) * Math.exp(-dt * 13);
    if (this.phase !== "done")
      this.rack.position.y =
        FRAME[1] + 0.0022 * this.rattle * Math.sin(time * 95);
    // the lens comes a little closer while he works on a part
    const busy = this.phase === "fly" && this.t < this.plan.on + 0.2;
    this.lens ??= { k: 0, x: 0, y: 0 };
    this.lens.k += ((busy ? 1 : 0) - this.lens.k) * (1 - Math.exp(-dt * 3.2));
    if (busy) {
      const [a, b] = this.part.way.cut;
      const ease = 1 - Math.exp(-dt * (this.lens.k < 0.05 ? 60 : 4));
      this.lens.x += ((a.x + b.x) / 2 - this.lens.x) * ease;
      this.lens.y += ((a.y + b.y) / 2 - this.lens.y) * ease;
    }
    this.focus.copy(this.place(MODEL[0], 0.25, MODEL[2]));
    void face;
  }

  finish() {
    const { face, sound, kits } = this.k;
    this.phase = "done";
    this.t = 0;
    this.table.lay();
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
    // halfway between the part in the frame and its place on the machine
    const { lens } = this;
    if (lens) {
      const near = 0.17 * lens.k * (1 - k);
      const eye = [0.45 * lens.x, 0.5 * (lens.y + 0.3), to[2]];
      [0, 1, 2].forEach((i) => {
        const off = 0.55 * lens.k * (1 - k) * (eye[i] - to[i]);
        p[i] += off + near * (to[i] - p[i]);
        to[i] += off;
      });
    }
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
      child.toggleAttribute("data-mark", n === this.mark);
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

/** What a hand has to know of a part: where it can be taken, and how thick it is there. */
function touch({ p }) {
  const v = new V();
  const each = (m, f) => {
    for (let i = 0; i < p.length; i += 3) f(v.fromArray(p, i).applyMatrix4(m));
  };
  return {
    box(m) {
      const b = new THREE.Box3();
      each(m, (q) => b.expandByPoint(q));
      return b;
    },
    /**
     * @param m       from the part's own axes to the table's
     * @param far     how little he wants to take it there: the least counts
     * @param across  from his thumb to his fingers
     * @param inside  how far they reach over its edge
     */
    feel(m, far, across, inside) {
      const d = new V();
      const at = new V();
      let best = Infinity;
      each(m, (q) => {
        const k = far(q);
        if (k < best) {
          best = k;
          at.copy(q);
        }
      });
      at.add(inside);
      let [a, b] = [0, 0];
      each(m, (q) => {
        d.subVectors(q, at);
        const l = d.dot(across);
        if (d.lengthSq() - l * l > 0.011 ** 2) return;
        a = Math.min(a, l);
        b = Math.max(b, l);
      });
      const wide = clamp(b - a, 0.008, 0.05);
      at.addScaledVector(across, a + wide / 2);
      return { p: at, wide, own: at.clone().applyMatrix4(m.clone().invert()) };
    },
  };
}

/** What they stand on: six sides, a line of light round it. */
export function stand() {
  const f = new Facets();
  const R = FOOT;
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
  const W = ((WIDE + LEFT + RIGHT) / 2) * s;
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
