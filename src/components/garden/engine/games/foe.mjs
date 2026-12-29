// The machine in a duel: what it can do with its blade, how it is thrown off
// balance, what flies off it, and how it falls apart when it's cut through.
import * as THREE from "three";
import * as S from "../shaders.mjs";
import { Tumble } from "../tumble.mjs";
import { Armed, READY } from "./armed.mjs";
import { beyond, fall, share } from "./blows.mjs";
import { ease, track } from "./keys.mjs";
import { Puppet, STAND } from "./puppet.mjs";
import { styleOf } from "./styles.mjs";

const { Matrix4: M4, Quaternion: Q, Vector3: V } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/** What isn't so unless a pose says it. */
const REST = {
  lheel: 0,
  rheel: 0,
  lup: 0,
  rup: 0,
  overR: 0,
  overL: 0,
  whirl: 0,
};
/** What flies off first: of the old machines, and of those that were drawn. */
const LOOSE = ["shoulderR", "extra", "shoulderL", "back", "skirt"];
const PLATES = [
  "shoulderR",
  "sideL",
  "shoulderL",
  "wingR",
  "sideR",
  "flapL",
  "wingL",
  "rear",
  "flapR",
];
/** What is in its hands stays in one piece. */
const HELD = ["tool", "tool2", "extra"];
const RAD = Math.PI / 180;

export class Foe {
  /**
   * @param site   the place: its light and its floor
   * @param kit    from Kits.limbs()
   * @param o      size; tell: (what, detail) for steps and what falls
   */
  constructor(site, kit, { size = 1, tell = () => {} } = {}) {
    Object.assign(this, { site, kit, tell, size });
    const still = site.light.still(0, 1.3, 0, 1);
    this.lit = site.light.fixed.at(-1);
    this.u = {
      ...still,
      slide: { value: new M4() },
      cut: { value: new THREE.Vector4(0, 1, 0, 0) },
      side: { value: 0 },
      heat: { value: 0 },
      hurt: { value: 0 },
      /** 0 to 1: how much of it is gone. */
      fade: { value: 0 },
      tone: { value: new V(...kit.glows) },
      gain: { value: 1.9 },
      power: { value: 0 },
    };
    this.material = site.material(S.foeV, S.foeF, this.u);
    /** How it fights: see styles.mjs. */
    this.style = styleOf(kit);
    this.drawn = this.style.drawn;
    this.body = new (this.drawn ? Armed : Puppet)(kit, this.material, {
      size,
      tell,
    });
    site.world.scene.add(this.body.group);
    this.body.group.userData.casts = true;
    this.guard = { ...(this.drawn ? READY : STAND), ...this.style.guard };
    this.pose = { ...this.guard };
    this.move = null;
    this.t = 0;
    /** Where it stands on the line of the duel, and where it is going. */
    this.z = 0;
    this.way = null;
    this.jolt = { turn: 0, tip: 0, z: 0, vt: 0, vp: 0, vz: 0 };
    this.scraps = [];
    this.loose = (this.drawn ? PLATES : LOOSE).filter(
      (id) => this.body.parts[id],
    );
    this.power = { now: 0, to: 0 };
    this.ghost = { now: 0, to: 0, quick: 12 };
    this.calm = 1;
  }

  place(z) {
    this.z = z;
    this.way = null;
    this.body.now = { ...this.body.now, ...this.pose };
    this.body.place(0, 0, z, 0);
    this.body.update(0, this.pose);
  }

  /** Changes to a pose within so many seconds. */
  go(pose, sec, how = ease) {
    this.from = { ...this.pose };
    this.to = { ...REST, ...this.guard, ...pose };
    this.move = { sec: Math.max(0.01, sec), how };
    this.t = 0;
  }

  /** Goes through a list of poses: [[seconds, pose], ...], from the present one. */
  play(keys, back = false) {
    this.back = back;
    const start = { ...this.pose };
    this.line = track([[0, start], ...keys]);
    this.move = { sec: keys.at(-1)[0], line: true };
    this.t = 0;
  }

  /** To another place on the line within so many seconds. */
  stride(z, sec, how = ease) {
    this.way = { from: this.z, to: z, t: 0, sec: Math.max(0.01, sec), how };
  }

  /** A blow is on its way down, or has just gone through. */
  get falls() {
    return !!this.move?.line && !this.back;
  }

  /** The blade is at the top; the longer it stays there, the further back it goes. */
  wait(S, sec) {
    // one that aims stays as it is
    this.go(S.shot ? S.top : beyond(S), Math.max(0.12, sec), (x) => {
      return 1 - (1 - x) ** 2;
    });
  }

  /** It dissolves, or it is there again. */
  vanish(on, quick = 14) {
    this.ghost.to = on ? 1 : 0;
    this.ghost.quick = quick;
  }

  /** A blow falls, through where it lands and on. */
  drop(S, sec) {
    /** What it strikes with just now. */
    this.S = S;
    this.play(fall(S, sec));
  }

  /** A blow that hit it: how hard, and from which side. */
  knock(k, side = 1) {
    this.jolt.vt += 520 * k * side;
    this.jolt.vp += 240 * k;
    this.jolt.vz -= 3.2 * k;
    this.u.hurt.value = Math.max(this.u.hurt.value, k);
  }

  update(dt) {
    this.t += dt;
    const { pose, move } = this;
    if (move?.line) this.line(Math.min(this.t, move.sec), pose);
    else if (move) {
      const x = clamp(this.t / move.sec, 0, 1);
      // from the end of the handle to its guard, or back
      const turns = this.from.overR !== this.to.overR;
      for (const n in this.to) {
        const k = turns ? share(n, x, move.how) : move.how(x);
        pose[n] = (this.from[n] ?? this.to[n]) * (1 - k) + this.to[n] * k;
      }
    }
    if (move && this.t >= move.sec) {
      this.move = null;
      // once round is where it was
      if (pose.whirl) pose.whirl %= 360;
    }
    if (this.way) {
      const w = this.way;
      w.t = Math.min(w.sec, w.t + dt);
      this.z = w.from + (w.to - w.from) * w.how(w.t / w.sec);
      if (w.t >= w.sec) this.way = null;
    }
    // springs: what a blow does to it comes on top of what it's doing
    const j = this.jolt;
    const spring = (x, v, k, c) => v + (-k * x - c * v) * dt;
    j.vt = spring(j.turn, j.vt, 190, 15);
    j.vp = spring(j.tip, j.vp, 190, 15);
    j.vz = spring(j.z, j.vz, 90, 12);
    j.turn += j.vt * dt;
    j.tip += j.vp * dt;
    j.z += j.vz * dt;
    this.clock = (this.clock ?? 0) + dt;
    const w = this.clock * 1.7;
    const b = this.calm * Math.sin(w);
    const c = this.calm * Math.sin(w * 0.63 + 1);
    const now = {
      ...pose,
      y: pose.y + 0.006 * b,
      chest: pose.chest + j.turn + 0.9 * c,
      bend: pose.bend - j.tip - 0.6 * b,
      nod: pose.nod - j.tip * 0.5 + 0.8 * c,
      z: pose.z + j.z,
      py: pose.py + 0.008 * b - j.tip * 0.002,
      px: pose.px - j.turn * 0.003,
      // the hands of a drawn one go along with its shoulders anyway
      pz: pose.pz + (this.drawn ? 0 : j.z),
    };
    const { u, body, lit, ghost } = this;
    body.yaw = (pose.whirl ?? 0) * RAD;
    ghost.now += clamp(
      ghost.to - ghost.now,
      -dt * ghost.quick,
      dt * ghost.quick,
    );
    u.fade.value = ghost.now;
    body.group.userData.casts = ghost.now < 0.5;
    body.group.position.z = this.z;
    if (!this.halves) body.update(dt, now);
    else if (this.halves.kneels) {
      body.update(dt, now);
      body.group.updateMatrixWorld(true);
      this.follow();
    }
    const p = this.power;
    p.now += (p.to - p.now) * (1 - Math.exp(-dt * 3.2));
    u.power.value =
      p.now *
      (p.weak
        ? 0.55 + 0.45 * Math.sin(this.clock * 31) * Math.sin(this.clock * 7.3)
        : 1);
    u.hurt.value = Math.max(0, u.hurt.value - dt * 5);
    lit.x = 0;
    lit.z = this.z;
    this.site.light.set(lit);
    let sun = 0;
    for (const h of [0.5, 1.2, 1.9]) sun += this.site.sunny(0, h, this.z) / 3;
    u.sunK.value = sun;
    this.fly(dt);
    if (this.falling) this.fall(dt);
  }

  // ---- what comes off

  /** One piece of its armour flies off. way: where the blow went. */
  shed(way) {
    const id = this.loose.shift();
    if (!id) return null;
    const o = this.body.parts[id];
    o.userData.off = true;
    o.updateWorldMatrix(true, false);
    const at = new V();
    const turn = new Q();
    const size = new V();
    // round its own middle, not round its joint
    o.geometry.computeBoundingBox();
    const mid = o.geometry.boundingBox.getCenter(new V());
    o.matrixWorld.decompose(at, turn, size);
    at.copy(mid).applyMatrix4(o.matrixWorld);
    this.site.world.scene.attach(o);
    o.userData.casts = true;
    this.scraps.push({
      o,
      mid,
      at,
      turn,
      size,
      v: way
        .clone()
        .multiplyScalar(2.2 + Math.random())
        .add(new V((Math.random() - 0.2) * 1.6, 2.6 + Math.random(), 0)),
      w: new V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
        .normalize()
        .multiplyScalar(9 + 5 * Math.random()),
      high: Math.min(
        ...["x", "y", "z"].map(
          (a) =>
            ((o.geometry.boundingBox.max[a] - o.geometry.boundingBox.min[a]) *
              size.x) /
            2,
        ),
      ),
      rest: false,
    });
    return at;
  }

  fly(dt) {
    const q = new Q();
    for (const s of this.scraps) {
      if (s.rest) continue;
      s.v.y -= 9.8 * dt;
      s.at.addScaledVector(s.v, dt);
      const l = s.w.length();
      if (l > 0.01)
        s.turn.premultiply(
          q.setFromAxisAngle(s.w.clone().divideScalar(l), l * dt),
        );
      const floor = s.high * 0.8;
      if (s.at.y < floor && s.v.y < 0) {
        s.at.y = floor;
        const hard = -s.v.y;
        s.v.set(s.v.x * 0.55, hard > 1 ? hard * 0.3 : 0, s.v.z * 0.55);
        s.w.multiplyScalar(0.45);
        if (hard > 0.8)
          this.tell("scrap", { at: s.at, hard: clamp(hard / 5, 0.1, 1) });
        else if (s.v.length() < 0.25) s.rest = true;
      }
      s.o.matrixAutoUpdate = false;
      s.o.matrix
        .compose(s.at, s.turn, s.size)
        .multiply(new M4().makeTranslation(-s.mid.x, -s.mid.y, -s.mid.z));
      s.o.matrixWorldNeedsUpdate = true;
    }
  }

  // ---- the last cut

  /**
   * Cut through along a plane: from now on it is two halves.
   * @param at      a point of the cut, in the world
   * @param normal  which way is up from it
   */
  split(at, normal) {
    const n = normal.clone().normalize();
    const { body, u, site } = this;
    u.cut.value.set(n.x, n.y, n.z, n.dot(at));
    u.side.value = -1;
    u.heat.value = 1;
    // the upper half once more, with a material that moves it; its blade is
    // still in its hands, but in one piece
    const upper = {
      ...u,
      side: { value: 1 },
      slide: { value: new M4() },
      power: { value: u.power.value },
    };
    const material = site.material(S.foeV, S.foeF, upper);
    const whole = site.material(S.foeV, S.foeF, { ...u, side: { value: 0 } });
    const group = new THREE.Group();
    body.group.updateMatrixWorld(true);
    const { hips } = body.parts;
    const above = [];
    this.blades = [];
    body.whole = false;
    for (const [id, o] of Object.entries(body.parts)) {
      if (o.userData.off || !o.visible) continue;
      const held = HELD.includes(id);
      const m = new THREE.Mesh(o.geometry, held ? whole : material);
      m.matrixAutoUpdate = false;
      m.matrix.copy(o.matrixWorld);
      m.frustumCulled = false;
      m.layers.set(1);
      const [over, under] = sides(o, n, n.dot(at));
      if (over || held) group.add(m);
      if (over && !held) above.push(o);
      // what stays has nothing of these any more
      if (!under || held) o.visible = false;
      if (held) this.blades.push({ m, from: m.matrix.clone() });
    }
    group.userData.casts = true;
    site.world.scene.add(group);
    this.halves = {
      group,
      materials: [material, whole],
      u: upper,
      at: at.clone(),
      n,
      /** Downhill along the cut. */
      down: new V(0, -1, 0).addScaledVector(n, n.y).normalize(),
      rim: outline(above, n, n.dot(at)),
      hips: hips.matrixWorld.clone().invert(),
      t: 0,
      s: 0,
      v: 0,
      tip: 0,
    };
  }

  /** The upper half slides off and falls, then its legs give. @returns true once it has hit the ground */
  fall(dt) {
    const h = this.halves;
    if (!h) return false;
    h.t += dt;
    this.u.heat.value = Math.max(0.12, 1 - h.t * 0.3);
    h.u.power.value = Math.max(0, h.u.power.value - dt * 0.8);
    this.power.to = 0;
    if (h.t < 0.1) return false;
    const { slide } = h.u;
    if (!h.body) {
      // for a moment it only creeps, then it goes
      h.v += (h.s < 0.05 ? 1.1 : 4.4) * dt;
      h.s += h.v * dt;
      const spin = (h.s > 0.2 ? 1.9 : 0.12) * Math.min(1, h.s * 5);
      h.tip += spin * dt;
      const axis = new V().crossVectors(new V(0, 1, 0), h.down).normalize();
      const { x, y, z } = h.at;
      const go = h.down.clone().multiplyScalar(h.s);
      slide.value
        .makeTranslation(x + go.x, y + go.y, z + go.z)
        .multiply(new M4().makeRotationAxis(axis, h.tip))
        .multiply(new M4().makeTranslation(-x, -y, -z));
      for (const blade of this.blades) {
        blade.m.matrix.multiplyMatrices(slide.value, blade.from);
        blade.m.matrixWorldNeedsUpdate = true;
      }
      if (h.s > 0.36) {
        const push = h.down.clone().multiplyScalar(h.v);
        const turn = axis.multiplyScalar(spin + 0.6);
        h.body = this.loosen(
          h.rim.map((p) => p.applyMatrix4(slide.value)),
          push,
          turn,
        );
        h.body.last = slide.value.clone();
        // its hands let go
        this.blades.forEach((blade, i) => {
          const g = blade.m.geometry;
          g.computeBoundingBox();
          const { min, max } = g.boundingBox;
          const ends = [];
          for (let i = 0; i < 8; i++)
            ends.push(
              new V(
                i & 1 ? max.x : min.x,
                i & 2 ? max.y : min.y,
                i & 4 ? max.z : min.z,
              ).applyMatrix4(blade.m.matrix),
            );
          const o = i % 2 ? -1 : 1;
          blade.body = this.loosen(
            ends,
            push.clone().add(new V(-0.5 * o, 0.1, 0.35)),
            new V(1.1, -1.4 * o, 0.5 * o),
          );
          blade.from.copy(blade.m.matrix);
        });
      }
      return false;
    }
    const flat = () => 0;
    h.body.step(dt, flat, (hard) => {
      this.tell(h.fell ? "scrap" : "fall", {
        at: h.body.at.clone().setY(0.1),
        hard,
      });
      h.fell ??= h.t;
    });
    slide.value.multiplyMatrices(moved(h.body), h.body.last);
    for (const blade of this.blades) {
      blade.body.step(dt, flat, (hard) =>
        this.tell("scrap", { at: blade.body.at.clone(), hard }),
      );
      blade.m.matrix.multiplyMatrices(moved(blade.body), blade.from);
      blade.m.matrixWorldNeedsUpdate = true;
    }
    // what is left of it goes down on its knee
    if (h.fell && !h.kneels && h.t > h.fell + 0.35) {
      h.kneels = true;
      this.calm = 0;
      this.go(
        { ...this.style.kneel, y: this.drawn ? 0.48 : 0.6, lean: 4 },
        0.9,
        (x) => x * x * (2.2 - 1.2 * x),
      );
    }
    return !!h.fell;
  }

  /** A body of loose corners. */
  loosen(corners, push, spin) {
    const body = new Tumble(corners, new V(), new Q(), push, spin);
    body.start = body.at.clone();
    return body;
  }

  // the cut goes with the hips it went through
  follow() {
    const h = this.halves;
    const m = this.body.parts.hips.matrixWorld.clone().multiply(h.hips);
    const n = h.n.clone().transformDirection(m);
    this.u.cut.value.set(n.x, n.y, n.z, n.dot(h.at.clone().applyMatrix4(m)));
  }

  dispose() {
    for (const s of this.scraps) {
      s.o.removeFromParent();
      s.o.geometry.dispose();
    }
    if (this.halves) {
      this.halves.group.removeFromParent();
      for (const m of this.halves.materials) m.dispose();
    }
    const { fixed } = this.site.light;
    fixed.splice(fixed.indexOf(this.lit), 1);
    this.body.dispose();
    this.material.dispose();
  }
}

/** Where a body has gone since it was let loose. */
function moved({ at, turn, start }) {
  return new M4()
    .compose(at, turn, new V(1, 1, 1))
    .multiply(new M4().makeTranslation(-start.x, -start.y, -start.z));
}

/** Has a part something above a cut, and something below it? */
function sides(o, n, w) {
  const { position } = o.geometry.attributes;
  const v = new V();
  let over = false;
  let under = false;
  for (let i = 0; i < position.count && !(over && under); i += 3) {
    const d = v
      .fromBufferAttribute(position, i)
      .applyMatrix4(o.matrixWorld)
      .dot(n);
    if (d > w) over = true;
    else under = true;
  }
  return [over, under];
}

/** The corners of some parts that stick out furthest, above a cut. */
function outline(parts, n, w) {
  const many = 30;
  const far = Array.from({ length: many }, (_, i) => {
    const y = 1 - (2 * i + 1) / many;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.39996;
    return {
      way: new V(r * Math.cos(a), y, r * Math.sin(a)),
      d: -1e9,
      p: null,
    };
  });
  const v = new V();
  for (const o of parts) {
    const { position } = o.geometry.attributes;
    for (let i = 0; i < position.count; i += 5) {
      v.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld);
      if (v.dot(n) < w) continue;
      for (const f of far) {
        const d = v.dot(f.way);
        if (d > f.d + 1e-4) {
          f.d = d;
          f.p = v.clone();
        }
      }
    }
  }
  const out = [];
  for (const { p } of far)
    if (p && !out.some((q) => q.distanceToSquared(p) < 1e-3)) out.push(p);
  return out;
}
