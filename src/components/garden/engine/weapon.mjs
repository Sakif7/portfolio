// What he does with his metal arm: a shot out of the open palm, the cannon it
// turns into while the key is held, and the blade. arm.mjs is what the arm is
// made of, blast.mjs what one sees of a shot.
import * as THREE from "three";
import { LEFT } from "../hero/walker.mjs";
import { Arm } from "./arm.mjs";
import { Blast, Chips, Mark } from "./blast.mjs";
import { wrap } from "./mover.mjs";

const { Vector3: V, Quaternion: Q } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
const UP = new V(0, 1, 0);

/** The moves of his arm. fire: when it goes off. */
export const ARMS = {
  arm_palm: { fire: 0.178, chain: 0.33, free: 0.5, fade: 0.05 },
  sword_palm: { fire: 0.178, chain: 0.33, free: 0.5, fade: 0.05 },
  arm_cannon: { fire: 1.0, wait: 0.86, free: 1.85, fade: 0.1, back: true },
  sword_cannon: { fire: 1.0, wait: 0.86, free: 1.85, fade: 0.1, back: true },
  // with the blade: torn up and out, down again, and straight through
  arm_cut_1: {
    bite: [0.115, 0.245],
    chain: 0.285,
    free: 0.46,
    fade: 0.06,
    edge: "arm",
    next: "arm_cut_2",
  },
  arm_cut_2: {
    bite: [0.08, 0.205],
    chain: 0.275,
    free: 0.46,
    fade: 0.035,
    edge: "arm",
    next: "arm_cut_3",
  },
  arm_cut_3: {
    bite: [0.13, 0.2],
    stab: 0.158,
    chain: 0.44,
    free: 0.56,
    fade: 0.035,
    edge: "arm",
    next: "arm_cut_1",
  },
  blade_out: { free: 0.42 },
  blade_in: { free: 0.42 },
};
/** How he fights while the arm is a blade: see `bladed` in the walker. */
const BLADED = { cut: "arm_cut_1", held: "arm_cut_3", guard: "blade_guard" };
// on the move only his arm and his back make it
const UPPER =
  /^(spine|neck|head|shoulderl|arm_\w+l$|forearm_\w+l$|handl$|(thumb|index|middle|ring|pinky)\w*l$)/;
/** So long the key is down before it is more than a tap. */
const LONG = 0.17;
/** Here his hand is drawn back: so far it goes while nobody knows yet. */
const DRAWN = 0.105;
/**
 * What is in his arm runs out and comes back. fill: how much comes back in a
 * second; palm: what a small shot costs, and least: what has to be there for
 * one; big: what the cannon wants to begin with, ray: what it takes, at the
 * least and with everything that was loaded. A game may have rules of its own.
 */
const RULES = { fill: 0.3, palm: 0.09, least: 0, big: 0.35, ray: [0.35, 0.95] };
/** How far a shot carries, in metres. */
const FAR = { palm: 26, cannon: 40 };

const FORE = "forearm_stretchl";

/** How high the garden's fence is, and where its gates stand open: x, z, how wide. */
const FENCE = 2.05;
const GATES = [
  [8.45, 12.4, 1.15],
  [-8.72, -12.6, 0.7],
];

/** Where a line goes through the garden's fence: how far off, and which way is in. */
function fenced(ground, from, way) {
  let best = null;
  for (const [x, z, c] of ground.name === "garden" ? ground.fence : []) {
    const k = way.x * x + way.z * z;
    if (k < 1e-3) continue;
    const s = (c - from.x * x - from.z * z) / k;
    if (s < 0 || (best && s > best.s)) continue;
    const at = from.clone().addScaledVector(way, s);
    // over it, or out through a gate
    if (at.y > FENCE) continue;
    if (GATES.some(([u, w, r]) => Math.hypot(at.x - u, at.z - w) < r)) continue;
    best = { s, at, n: new V(-x, 0, -z) };
  }
  return best;
}

/** Where a line first meets something solid, ground or water. */
export function cast(ground, from, way, reach, sea = null) {
  const p = new V();
  const wall = fenced(ground, from, way);
  const far = Math.min(reach, wall?.s ?? reach);
  const step = 0.09;
  for (let s = step; s < far; s += step) {
    p.copy(from).addScaledVector(way, s);
    const h = ground.height(p.x, p.z);
    const wet = sea?.(p.x, p.z) ?? null;
    if (wet !== null && p.y < wet) {
      const k = way.y < -1e-3 ? (p.y - wet) / way.y : 0;
      p.addScaledVector(way, -k);
      return { at: p, n: UP.clone(), far: s - k, what: "water" };
    }
    if (p.y < h) {
      // back to where it went in
      let [a, b] = [s - step, s];
      for (let i = 0; i < 6; i++) {
        const m = (a + b) / 2;
        p.copy(from).addScaledVector(way, m);
        if (p.y < ground.height(p.x, p.z)) b = m;
        else a = m;
      }
      p.copy(from).addScaledVector(way, a);
      const e = 0.12;
      const n = new V(
        ground.height(p.x - e, p.z) - ground.height(p.x + e, p.z),
        2 * e,
        ground.height(p.x, p.z - e) - ground.height(p.x, p.z + e),
      ).normalize();
      // the side of a wall, not its top
      if (n.y < 0.35) n.copy(way).negate();
      return { at: p, n, far: a, what: n.y > 0.7 ? "ground" : "wall" };
    }
    if (s > 0.6 && ground.solidAt?.(p.x, p.y, p.z)) {
      p.addScaledVector(way, -step * 0.6);
      return { at: p, n: way.clone().negate(), far: s, what: "wall" };
    }
  }
  if (wall && far < reach) return { at: wall.at, n: wall.n, far, what: "wall" };
  p.copy(from).addScaledVector(way, far);
  return { at: p, n: way.clone().negate(), far, what: null };
}

export class Weapon {
  /**
   * @param o  { him, mover, scene, light, ground, camera, sound, u }, and
   *           things(): a list of what can be hit here, each with
   *             near(from, way) => points he may aim at: { at, r }
   *             meet(from, way, far, wide) => { far, at, n, hit(way, k) } | null
   *           sea(x, z) => how high the water stands there, or null
   *           sees() => whether the lens is his: he aims where it looks
   *           sky() => null, or what comes of a shot into the air: (at, way,
   *             k). Then he shoots nowhere else
   *           shake(k), tell(what, d), lens(view): see `over` in Follow
   */
  constructor(o) {
    Object.assign(this, o);
    this.walker = o.him.walker;
    this.arm = new Arm(o.him);
    this.blast = new Blast(o.scene);
    this.chips = new Chips(o.scene, o.light);
    this.mark = new Mark(o.scene);
    this.down = false;
    this.held = 0;
    this.still = false; // he holds the cannon for a picture
    this.want = false; // one more shot is asked for
    this.asked = -9; // and when, if he couldn't then
    this.load = 0; // how much is in the cannon
    /** What is left in the arm, 0 to 1: its lines show it. */
    this.power = 1;
    this.rules = RULES;
    this.rest = 9; // seconds since the last shot
    this.view = null; // where the lens should be: see Follow
    this.due = null; // it goes off in this picture
    this.goal = null; // where he aims
    this.point = 0; // how far his arm follows that
    this.glow = { at: new V(), tone: new V(1, 0.1, 0.12), k: 0 };
    o.light?.glows?.push(this.glow);
    this.flash = 0;
    this.shotFrom = new V();
    this.shotTo = new V();
    this.t = 0;
    this.walker.point = (dt) => this.lead(dt);
    this.lines(o.him.part.arm_blade);
  }

  // where on his forearm the edge of the blade begins and ends
  lines(mesh) {
    const { skeleton, bindMatrix, geometry: g } = mesh;
    const k = skeleton.bones.findIndex((b) => b.name === FORE);
    const into = skeleton.boneInverses[k].clone().multiply(bindMatrix);
    const p = Array.from({ length: g.attributes.position.count }, (_, i) =>
      new V().fromBufferAttribute(g.attributes.position, i).applyMatrix4(into),
    );
    // the point furthest from the elbow is its tip; the edge runs from there
    // to where it is furthest from the bone
    const tip = p.reduce((a, b) => (b.length() > a.length() ? b : a));
    const u = tip.clone().normalize();
    const off = (v) => v.clone().addScaledVector(u, -v.dot(u)).length();
    const near = p.filter((v) => {
      const far = v.dot(u) / tip.length();
      return far > 0.38 && far < 0.52;
    });
    const root = near.reduce((a, b) => (off(b) > off(a) ? b : a));
    this.blade_ = { bone: skeleton.bones[k], root, tip };
  }

  /** The edge of the blade from its root to its tip, in the world. */
  edge(from, to) {
    const { bone, root, tip } = this.blade_;
    from.copy(root).applyMatrix4(bone.matrixWorld);
    to.copy(tip).applyMatrix4(bone.matrixWorld);
  }

  /** The shot of his arm that runs just now, or null. */
  get move() {
    const { act, arms } = this.walker;
    for (const m of [act, arms]) if (m && ARMS[m.name]?.fire) return m;
    return null;
  }

  get busy() {
    return !!this.move || this.arm.shape === null;
  }

  // ---- what he is asked to do

  /** Other rules for what his arm can do, or none: then those of a walk. */
  rule(rules = null) {
    this.rules = rules ? { ...RULES, ...rules } : RULES;
  }

  /** Something comes back into his arm, 0 to 1: its lines flare up. */
  feed(k) {
    this.power = Math.min(1, this.power + k);
    this.flash = Math.max(this.flash, 0.35);
    const hand = this.palm(new V());
    this.shotTo.copy(hand);
    const at = hand.clone().lerp(this.arm.along(0, new V()), 0.5);
    const u = hand.sub(at).normalize();
    this.blast.ring(at, u, 0.42, 0.1, { sec: 0.3, n: 3 });
  }

  /** The key goes down. */
  press() {
    this.down = true;
    this.held = 0;
    const m = this.move;
    if (m) {
      // one after the other
      if (!m.name.endsWith("palm")) this.asked = this.t;
      else if (m.t > ARMS[m.name].fire - 0.02) this.want = true;
      return;
    }
    this.begin();
  }

  /** And up again. */
  loose() {
    this.down = false;
  }

  /** His arm becomes a blade, or a hand again. */
  blade() {
    const { walker } = this;
    if (this.move?.name.endsWith("cannon")) return;
    const on = !walker.bladed;
    walker.bladed = on ? BLADED : null;
    this.change(on ? "blade" : "hand");
    if (on) this.tell?.("blade");
    // he flicks it out to his side, unless that arm is needed
    if (walker.arms || walker.busy || walker.airborne) return;
    const name = on ? "blade_out" : "blade_in";
    if (walker.has(name))
      walker.arms = { name, t: 0, k: 0, told: {}, only: LEFT, quick: true };
  }

  /**
   * For a picture: his arm is a "hand", a "blade", or the "cannon", and then he
   * holds it up without firing.
   */
  hold(shape = "hand") {
    const { walker } = this;
    if (this.still && shape !== "cannon") {
      this.still = false;
      walker.begin(null, 0.35);
    }
    if (!!walker.bladed !== (shape === "blade")) this.blade();
    const name = `${walker.out ? "sword" : "arm"}_cannon`;
    if (shape !== "cannon" || this.still || !walker.has(name)) return;
    this.still = true;
    walker.arms = null;
    walker.begin(name, 0.3);
    walker.act.wait = ARMS[name].wait;
    this.change("cannon");
  }

  begin(t = 0) {
    const { walker, mover } = this;
    this.want = false;
    // while an edge of his is in something it has to wait
    if (walker.biting || walker.dodging) {
      this.asked = this.t;
      return;
    }
    const name = `${walker.out ? "sword" : "arm"}_palm`;
    if (!walker.has(name)) return;
    if (this.power < this.rules.least) {
      // only a little steam comes out
      this.blast.smoke.puff(this.palm(new V()), 3, UP, {
        size: 0.12,
        life: 0.7,
      });
      this.sound?.vent(true);
      return;
    }
    this.see(FAR.palm);
    const runs = mover.speed > 0.35 || walker.airborne;
    if (runs) {
      if (walker.arms) walker.arms = null;
      walker.arms = { name, t, k: 0, told: {}, only: UPPER, quick: true };
      if (this.down) walker.arms.wait = DRAWN;
      return;
    }
    walker.arms = null;
    walker.begin(name, t ? 0.045 : ARMS[name].fade, t);
    if (this.down) walker.act.wait = DRAWN;
    this.face();
  }

  // he turns to what he is going to hit
  face(heavy = false) {
    const { goal, mover } = this;
    if (goal) mover.aim = { x: goal.x, z: goal.z, heavy };
  }

  /**
   * Looks for what he is going to hit: what lies before the lens, or, when the
   * lens looks at him from his side or into his face, what lies before him.
   */
  see(far, lens = this.sees() && this.behind) {
    const { p, yaw } = this.mover;
    const chest = new V(p.x, p.y + 1.25, p.z);
    if (this.sky?.()) {
      const way = new V(0, 0, -1).applyQuaternion(this.camera.quaternion);
      const to = lens ? Math.atan2(way.x, way.z) : yaw;
      this.goal = new V(Math.sin(to), 0.8, Math.cos(to))
        .multiplyScalar(far)
        .add(chest);
      return this.goal;
    }
    const from = lens ? this.camera.position.clone() : chest;
    const way = lens
      ? new V(0, 0, -1).applyQuaternion(this.camera.quaternion)
      : new V(Math.sin(yaw), 0, Math.cos(yaw));
    // nothing between the lens and him counts
    if (lens)
      from.addScaledVector(
        way,
        Math.max(0.5, chest.clone().sub(from).dot(way) + 0.4),
      );
    let best = null;
    let least = lens ? 0.15 : 0.8;
    for (const t of this.things())
      for (const { at, r = 0.2 } of t.near(from, way)) {
        const d = at.clone().sub(from);
        const l = d.length();
        if (l > far || l < 0.6) continue;
        const wide = Math.max(0, d.angleTo(way) - Math.atan(r / l));
        const off = wide + l * (lens ? 0.002 : 0.03);
        if (off < least && this.free(from, at, l)) {
          least = off;
          best = at;
        }
      }
    this.goal = best
      ? best.clone()
      : cast(this.ground, from, way, far, this.sea).at.clone();
    return this.goal;
  }

  // he aims where the lens looks, unless it looks him in the face; on the run
  // he can't turn as far
  get behind() {
    const way = new V(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const off = wrap(Math.atan2(way.x, way.z) - this.mover.yaw);
    return Math.abs(off) < (this.mover.speed > 0.35 ? 1.3 : 1.85);
  }

  free(from, at, l) {
    return (
      cast(this.ground, from, at.clone().sub(from).normalize(), l).far > l - 0.5
    );
  }

  // ---- his arm follows the goal; called by the walker, in his own axes
  lead() {
    if (this.point <= 0.001 || !this.goal) return;
    const { P } = this.walker;
    const { p, yaw } = this.mover;
    const to = this.goal.clone().sub(p).applyAxisAngle(UP, -yaw);
    const from = P.pos("arm_stretchl");
    const want = to.sub(from).normalize();
    // no further round than a shoulder goes
    const side = clamp(Math.atan2(want.x, want.z), -0.75, 1.25);
    const up = clamp(Math.asin(clamp(want.y, -1, 1)), -0.7, 0.95);
    want.set(
      Math.sin(side) * Math.cos(up),
      Math.sin(up),
      Math.cos(side) * Math.cos(up),
    );
    const cannon = this.move?.name.endsWith("cannon");
    const has = cannon
      ? P.pos("handl").sub(P.pos("forearm_stretchl")).normalize()
      : this.palm(new V()).sub(from).normalize();
    const full = new Q().setFromUnitVectors(has, want);
    const turn = (bone, k) => {
      const q = new Q().slerp(full, k * this.point);
      P.setQ(bone, q.multiply(P.quat(bone)));
    };
    if (cannon) turn("spine_03x", 1);
    else {
      turn("spine_03x", 0.3);
      const rest = this.palm(new V()).sub(P.pos("arm_stretchl")).normalize();
      full.setFromUnitVectors(rest, want);
      turn("arm_stretchl", 1);
    }
  }

  /** The middle of his open palm. */
  palm(out) {
    const { P } = this.walker;
    const hand = P.pos("handl");
    const q = P.quat("handl");
    // fingers along its y, the palm looks along minus z: see rig.mjs
    return out.set(0, 0.058, -0.04).applyQuaternion(q).add(hand);
  }

  /** The end of the cannon. */
  muzzle(out, far = 0.6) {
    return this.arm.along(far, out);
  }

  // ---- it goes off

  /**
   * Called when a move comes to the moment it is made for. He is not yet where
   * he will be in this picture, so it waits for update().
   */
  fire(name) {
    this.due = name;
  }

  way(from, far) {
    const to = (this.goal ?? this.see(far)).clone().sub(from);
    // his arm may not reach round: then it goes where his arm points
    const { yaw } = this.mover;
    const ahead = new V(Math.sin(yaw), 0, Math.cos(yaw));
    const l = to.length();
    to.normalize();
    if (l < 0.4 || to.dot(ahead) < 0.15) return ahead;
    return to;
  }

  // where it ends if nothing that can be hit is in the way
  end(from, way, far, k) {
    const sky = this.sky?.();
    if (!sky) return cast(this.ground, from, way, far, this.sea);
    const at = from.clone().addScaledVector(way, far);
    sky(at, way, k);
    return { at, n: way.clone().negate(), far, what: null };
  }

  shot() {
    const from = this.palm(new V());
    this.see(FAR.palm);
    const way = this.way(from, FAR.palm);
    let end = this.end(from, way, FAR.palm, 1);
    let hit = null;
    for (const t of this.things()) {
      const m = t.meet(from, way, end.far, 0.09);
      if (m && m.far < (hit?.far ?? end.far)) hit = m;
    }
    if (hit) end = { ...end, ...hit };
    for (const t of this.things()) t.through?.(from, way, end.far, 1);
    const { time } = this.blast.shot((v) => this.palm(v), end.at);
    this.late = { t: time, end, hit, way, k: 1 };
    this.power = Math.max(0, this.power - this.rules.palm);
    this.rest = 0;
    this.flash = 1;
    this.shotTo.copy(end.at);
    this.shake?.(0.3);
    this.sound?.palm();
    this.tell?.("shot", { k: 1 });
  }

  // the blade goes straight through: what stands before its tip feels it
  pierce() {
    const [from, tip] = [new V(), new V()];
    this.edge(from, tip);
    const { yaw } = this.mover;
    const way = new V(Math.sin(yaw), 0, Math.cos(yaw));
    const { blast } = this;
    blast.ring(tip, way, 0.04, 0.5, { sec: 0.26 });
    blast.ring(tip.clone().addScaledVector(way, 0.45), way, 0.03, 0.3, {
      sec: 0.24,
      wait: 0.03,
    });
    const end = tip.clone().addScaledVector(way, 1.15);
    blast.shot((v) => v.copy(tip).addScaledVector(way, -0.2), end, true);
    from.copy(tip).addScaledVector(way, -0.7);
    for (const t of this.things())
      for (const m of t.all(from, way, 1.8, 0.16)) {
        m.hit(way, 1.3);
        blast.hit(m.at, m.n, 0.9);
      }
    this.power = Math.max(0, this.power - 0.05);
    this.rest = 0;
    this.shake?.(0.45);
  }

  ray() {
    const k = 0.45 + 0.55 * this.load;
    this.see(FAR.cannon, this.sees());
    const from = this.muzzle(new V());
    const way = this.way(from, FAR.cannon);
    const end = this.end(from, way, FAR.cannon, 1 + k);
    const sec = 0.34 + 0.42 * this.load;
    for (const t of this.things()) t.through?.(from, way, end.far, 1 + k);
    const to = end.at.clone();
    this.beam = {
      t: 0,
      sec,
      end,
      way,
      k,
      met: new Set(),
      owed: 1,
      lands: 0,
      lance: this.blast.ray(
        (v) => this.muzzle(v),
        (v) => v.copy(to),
        sec,
        0.09 + 0.11 * this.load,
      ),
    };
    const [least, most] = this.rules.ray;
    this.power = Math.max(0, this.power - least - (most - least) * this.load);
    this.rest = 0;
    this.flash = 1.2;
    this.shotTo.copy(to);
    this.arm.vents = 1;
    this.load = 0;
    this.shake?.(1.1);
    this.sound?.loading(null);
    this.sound?.cannon(k, sec);
    this.tell?.("ray", { k });
  }

  // what a shot does where it ends
  land({ end, hit, way, k, more = false }) {
    if (!end.what && !hit) return;
    const { at, n } = end;
    if (hit) hit.hit(way, k);
    else if (end.what === "water") this.wet?.(at, k);
    this.blast.hit(at, n, k, !hit && end.what === "ground" && !more, more);
    if (end.what === "wall") for (const t of this.things()) t.felt?.(at, k);
    if (!hit && end.what === "ground")
      this.chips.throw(at, Math.round(9 * k), n.clone().multiplyScalar(3), {
        tones: [
          [0.07, 0.055, 0.035],
          [0.14, 0.12, 0.09],
          [0.03, 0.028, 0.025],
        ],
        size: [0.015, 0.05],
        thin: 0.7,
        r: 0.1,
      });
    if (!more) this.sound?.struck(k, at.distanceTo(this.mover.p));
    this.tell?.("hit", { at, k, what: hit ? hit.what : end.what });
  }

  // a tap is a shot, and one more tap one more; held down it is the cannon
  keys() {
    const m = this.move;
    const { walker } = this;
    const idle = !m || (!m.name.endsWith("palm") && m.t > ARMS[m.name].free);
    if (
      idle &&
      this.t - this.asked < 0.5 &&
      !walker.biting &&
      !walker.dodging
    ) {
      this.asked = -9;
      this.begin();
      return;
    }
    if (!m?.name.endsWith("palm")) return;
    if (m.wait !== undefined) {
      if (!this.down) m.wait = undefined;
      else if (this.held > LONG) this.charge();
    } else if (this.want && m.t > ARMS[m.name].chain) {
      this.held = 0;
      this.begin(0.06);
    }
  }

  /** Once a frame, after he has moved. */
  update(dt) {
    this.t += dt;
    const { arm } = this;
    if (this.down) this.held += dt;
    this.rest += dt;
    if (this.rest > 0.7)
      this.power = Math.min(1, this.power + dt * this.rules.fill);

    if (this.due) {
      if (this.due.endsWith("palm")) this.shot();
      else if (this.due.endsWith("cannon")) this.ray();
      else this.pierce();
      this.due = null;
    }

    this.keys();
    const m = this.move;
    const o = m && ARMS[m.name];
    const palm = !!m && m.name.endsWith("palm");
    // his arm follows what he aims at from when it goes forward until it sinks
    const aims = m
      ? soft((m.t - o.fire + (palm ? 0.08 : 0.5)) / (palm ? 0.07 : 0.3)) *
        (1 - soft((m.t - o.free + (palm ? 0.05 : 0.35)) / 0.2))
      : 0;
    this.point += (aims - this.point) * (1 - Math.exp(-dt * (palm ? 40 : 14)));
    if (this.point < 0.002) this.point = 0;
    const loads = m && !palm && m.t < o.fire;
    if (loads) {
      this.see(FAR.cannon, this.sees());
      this.face(m.t > 0.2);
    }
    this.mark.show(
      loads && !this.still && arm.shape === "cannon" && m.t > 0.6
        ? this.goal
        : null,
      this.load,
    );
    // the lens makes room: for a shot out of the palm it goes further out, for
    // the cannon to his other shoulder, where the arm is
    if (m && (palm ? m.t > o.fire - 0.06 : m.t < o.fire + 0.75))
      this.view = palm
        ? { side: 0.86, near: 0.94, to: this.goal }
        : { side: -1, near: 0.74, to: this.goal };
    else if (!m && this.rest > 0.45) this.view = null;
    this.lens?.(this.view);

    arm.palmTo = palm && m.t > 0.045 && m.t < o.free - 0.08 ? 1 : 0;
    this.cannon(dt, m, palm, o);
    if (arm.goal !== "cannon" && arm.goal !== this.own) this.change(this.own);
    arm.update(dt);

    if (this.late && (this.late.t -= dt) <= 0) {
      const l = this.late;
      this.late = null;
      this.land(l);
    }
    // he does something else already: then it breaks off
    if (this.beam && !m) {
      const { lance } = this.beam;
      lance.sec = Math.min(lance.sec, lance.t + 0.09);
      this.beam = null;
    }
    if (this.beam) this.burn(dt);

    // the light it throws on him and on what is around
    this.flash = Math.max(0, this.flash - dt * (this.beam ? 0.4 : 6.5));
    const from =
      m && !palm ? this.muzzle(this.shotFrom) : this.palm(this.shotFrom);
    this.glow.at.copy(from);
    const own = palm ? arm.palm * 0.16 : this.load * 0.55;
    this.glow.k = this.flash * 1.7 + own;
    if (this.u?.shot) {
      this.u.shot.value.set(
        from.x,
        from.y,
        from.z,
        this.flash * (this.beam ? 0.68 : 0.9) + own * 0.35,
      );
      this.u.shotTo.value.copy(this.flash > 0.02 ? this.shotTo : from);
    }
    // its lines burn with what is in it
    const beat = 0.5 + 0.5 * Math.sin(this.t * (this.load > 0 ? 26 : 2.1));
    arm.charge.value =
      0.1 +
      1.05 * this.power +
      this.load * (0.8 + 0.6 * beat) +
      arm.palm * 0.5 +
      0.06 * beat;
    this.blast.update(dt, this.t);
    this.mark.update(dt, this.t);
    this.chips.update(dt, (x, z) => this.ground.height(x, z));
  }

  // held: it becomes the cannon
  charge() {
    const { walker } = this;
    const name = `${walker.out ? "sword" : "arm"}_cannon`;
    if (!walker.has(name)) {
      this.move.wait = undefined;
      return;
    }
    if (this.power < this.rules.big) {
      // there's not enough left in it: then it's a shot out of the palm
      this.sound?.vent(true);
      this.tell?.("empty");
      this.move.wait = undefined;
      return;
    }
    walker.arms = null;
    walker.begin(name, ARMS[name].fade);
    walker.act.wait = ARMS[name].wait;
    this.load = 0;
    this.face();
    this.change("cannon");
  }

  cannon(dt, m, palm, o) {
    const { arm } = this;
    if (!m || palm) {
      this.load = 0;
      if (arm.goal === "cannon") this.change(this.own);
      this.sound?.loading(null);
      return;
    }
    if (m.t < o.fire) {
      if (arm.shape === "cannon") {
        arm.clawsTo = 0.45 + 0.4 * this.load;
        this.load = Math.min(this.still ? 0.6 : 1, this.load + dt / 1.15);
        this.sound?.loading(this.still ? null : this.load);
        this.owed = (this.owed ?? 0) + dt * (5 + 7 * this.load);
        if (this.owed > 1) {
          this.owed = 0;
          // light is drawn into it
          const at = this.muzzle(new V(), 0.52);
          const u = this.muzzle(new V(), 0.9).sub(at).normalize();
          this.blast.ring(at, u, 0.34, 0.05, { sec: 0.3, n: 3 });
        }
      }
      if (!this.down && !this.still) m.wait = undefined;
      return;
    }
    arm.clawsTo = this.beam ? 1 : 0.1;
    if (m.t > o.fire + 0.5 && arm.goal === "cannon") {
      this.change(this.own);
      this.sound?.vent();
    }
  }

  // what the arm is when it isn't the cannon; to draw his sword or to put it
  // away he needs the hand for a moment
  get own() {
    const { bladed, scabbard } = this.walker;
    return bladed && !scabbard ? "blade" : "hand";
  }

  // into another shape
  change(to) {
    this.arm.become(to);
    if (to !== "cannon") this.arm.clawsTo = 0;
    this.sound?.morph(to);
    this.tell?.("change", { to });
  }

  // while the big one burns it goes through everything on its way
  burn(dt) {
    const b = this.beam;
    b.t += dt;
    const from = this.muzzle(new V());
    if (b.t > 0.04)
      for (const t of this.things())
        for (const m of t.all?.(from, b.way, b.end.far, 0.34) ?? []) {
          if (b.met.has(m.key)) continue;
          b.met.add(m.key);
          m.hit(b.way, 1.6 + b.k);
          this.blast.hit(m.at, b.way.clone().negate(), 1.2);
        }
    b.owed += dt * 11;
    if (b.owed > 1 && b.end.what) {
      b.owed -= 1;
      this.land({
        end: b.end,
        hit: null,
        way: b.way,
        k: 1.3 + b.k * 0.9,
        more: b.lands++ % 3 > 0,
      });
    }
    this.shake?.(0.5);
    if (b.t > b.sec) this.beam = null;
  }

  dispose() {
    this.arm.dispose();
    this.blast.dispose();
    this.chips.dispose();
    this.mark.dispose();
    this.walker.point = null;
  }
}
