// The machine in a duel: what it can do with its blade, how it is thrown off
// balance, what flies off it, and how it falls apart when it's cut through.
import * as THREE from "three";
import * as S from "../shaders.mjs";
import { Tumble } from "../tumble.mjs";
import { ease, track } from "./keys.mjs";
import { Puppet, STAND } from "./puppet.mjs";

const { Matrix4: M4, Quaternion: Q, Vector3: V } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mirror = (p) => {
  const o = { ...p };
  for (const k of ["px", "ax", "yaw", "chest", "face", "tip", "roll", "x"])
    if (k in o) o[k] = -o[k];
  return o;
};

/** How it waits, by what it holds. */
const GUARD = {
  greatsword: {
    px: -0.3,
    py: 1.56,
    pz: 0.2,
    ax: -0.2,
    ay: 0.93,
    az: -0.3,
    chest: -14,
    face: 20,
  },
  longblade: {},
  glaive: { py: 1.22, ay: 0.24, az: 0.97, chest: -14, yaw: -14, face: 24 },
};
/** Down on one knee, its blade in the boards. */
export const KNEEL = {
  y: 0.72,
  z: -0.05,
  lean: 12,
  yaw: 0,
  bend: 16,
  chest: 0,
  nod: 24,
  face: 0,
  lx: 0.24,
  lz: -0.6,
  lyaw: 6,
  lheel: 62,
  rx: -0.27,
  rz: 0.4,
  ryaw: -8,
  px: -0.06,
  py: 1.12,
  pz: 0.62,
  ax: 0.03,
  ay: -0.86,
  az: 0.5,
};
export const REEL = {
  y: 1.0,
  z: -0.22,
  lean: 12,
  bend: 16,
  yaw: -16,
  chest: -24,
  tip: -9,
  nod: 20,
  face: 22,
  px: -0.46,
  py: 1.0,
  pz: 0.24,
  ax: -0.34,
  ay: -0.66,
  az: 0.6,
  two: 0,
  hx: 0.62,
  hy: 1.02,
  hz: 0.12,
  lz: -0.46,
  rz: 0.36,
};
const HIGH = {
  y: 1.2,
  z: -0.1,
  lean: -6,
  bend: -9,
  chest: 4,
  yaw: -4,
  nod: 5,
  face: 4,
  px: 0,
  py: 2.12,
  pz: 0.02,
  ax: 0.05,
  ay: 0.42,
  az: -0.9,
};

const right = {
  stop: "parry_left",
  far: 2.25,
  top: {
    y: 1.15,
    z: -0.12,
    lean: 0,
    bend: -4,
    yaw: -24,
    chest: -38,
    tip: -4,
    nod: 2,
    face: 54,
    px: -0.46,
    py: 1.86,
    pz: -0.02,
    ax: -0.35,
    ay: 0.62,
    az: -0.7,
  },
  mid: {
    yaw: -8,
    chest: -8,
    face: 14,
    px: -0.36,
    py: 1.72,
    pz: 0.55,
    ax: -0.82,
    ay: 0.3,
    az: 0.48,
  },
  hit: {
    y: 1.04,
    z: 0.4,
    lean: 12,
    bend: 10,
    yaw: 8,
    chest: 14,
    tip: 2,
    face: -18,
    px: 0.06,
    py: 1.36,
    pz: 1.0,
    ax: -0.3,
    ay: 0.02,
    az: 0.95,
  },
  after: {
    y: 1.0,
    z: 0.46,
    lean: 14,
    bend: 14,
    yaw: 20,
    chest: 38,
    face: -44,
    px: 0.5,
    py: 1.0,
    pz: 0.72,
    ax: 0.62,
    ay: -0.25,
    az: 0.74,
  },
  back: {
    y: 1.12,
    z: -0.02,
    lean: -5,
    bend: -4,
    yaw: -12,
    chest: -20,
    face: 30,
    px: -0.36,
    py: 1.62,
    pz: 0.6,
    ax: -0.64,
    ay: 0.5,
    az: 0.58,
  },
};
const other = (s) => ({
  ...s,
  stop: "parry_right",
  ...Object.fromEntries(
    ["top", "mid", "hit", "after", "back"].map((k) => [k, mirror(s[k])]),
  ),
});
/**
 * What it strikes with. stop: his move against it; dodge: what gets him out of
 * its way instead, for it can't be stopped. far: how close it comes for it.
 */
export const STRIKES = {
  crown: {
    stop: "parry_high",
    far: 2.2,
    top: HIGH,
    mid: {
      y: 1.12,
      z: 0.15,
      lean: 4,
      bend: 2,
      px: 0,
      py: 2.06,
      pz: 0.55,
      ax: 0,
      ay: 0.85,
      az: 0.5,
    },
    hit: {
      y: 1.04,
      z: 0.42,
      lean: 14,
      bend: 13,
      chest: 0,
      yaw: 0,
      face: 0,
      nod: -4,
      px: 0,
      py: 1.7,
      pz: 1.02,
      ax: 0,
      ay: 0.05,
      az: 1,
    },
    after: {
      y: 0.93,
      z: 0.5,
      lean: 21,
      bend: 25,
      nod: -10,
      px: 0,
      py: 0.98,
      pz: 1.05,
      ax: 0,
      ay: -0.36,
      az: 0.93,
    },
    back: {
      y: 1.15,
      z: 0,
      lean: -9,
      bend: -8,
      chest: 2,
      px: 0,
      py: 2.0,
      pz: 0.46,
      ax: 0.02,
      ay: 0.84,
      az: 0.54,
    },
  },
  right,
  left: other(right),
  thrust: {
    dodge: "slip",
    far: 2.35,
    top: {
      y: 1.02,
      z: -0.3,
      lean: 4,
      bend: 6,
      yaw: -32,
      chest: -28,
      face: 56,
      px: -0.34,
      py: 1.34,
      pz: -0.26,
      ax: 0.12,
      ay: 0.03,
      az: 1,
    },
    mid: {
      yaw: -12,
      chest: -8,
      face: 18,
      px: -0.2,
      py: 1.35,
      pz: 0.4,
      ax: 0.06,
    },
    hit: {
      y: 0.98,
      z: 0.6,
      lean: 15,
      bend: 12,
      yaw: 14,
      chest: 18,
      face: -26,
      px: -0.06,
      py: 1.36,
      pz: 1.26,
      ax: 0,
      ay: 0,
      az: 1,
    },
    after: {
      y: 0.97,
      z: 0.62,
      px: -0.06,
      py: 1.35,
      pz: 1.28,
      ax: 0,
      ay: 0,
      az: 1,
    },
  },
  sweep: {
    dodge: "duck",
    far: 2.15,
    top: {
      y: 1.06,
      z: -0.05,
      lean: 5,
      yaw: -32,
      chest: -50,
      face: 60,
      px: -0.54,
      py: 1.44,
      pz: -0.2,
      ax: -0.55,
      ay: 0.1,
      az: -0.83,
    },
    mid: {
      yaw: -6,
      chest: -12,
      face: 10,
      px: -0.44,
      py: 1.48,
      pz: 0.56,
      ax: -0.9,
      ay: 0.02,
      az: 0.42,
    },
    hit: {
      y: 1.03,
      z: 0.36,
      lean: 9,
      yaw: 6,
      chest: 12,
      face: -14,
      px: 0,
      py: 1.48,
      pz: 0.98,
      ax: 0,
      ay: 0.01,
      az: 1,
    },
    after: {
      y: 1.03,
      z: 0.36,
      lean: 8,
      yaw: 28,
      chest: 50,
      face: -62,
      px: 0.56,
      py: 1.42,
      pz: 0.46,
      ax: 0.93,
      ay: 0,
      az: 0.36,
    },
  },
};
/** Seconds from the top of a blow to where it lands. */
export const DROP = 0.2;
/** What flies off first. */
const LOOSE = ["shoulderR", "extra", "shoulderL", "back", "skirt"];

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
      gain: { value: 1.35 },
      power: { value: 0 },
    };
    this.material = site.material(S.foeV, S.foeF, this.u);
    this.body = new Puppet(kit, this.material, { size, tell });
    site.world.scene.add(this.body.group);
    this.body.group.userData.casts = true;
    this.guard = { ...STAND, ...GUARD[kit.pick.tool] };
    this.pose = { ...this.guard };
    this.move = null;
    this.t = 0;
    /** Where it stands on the line of the duel, and where it is going. */
    this.z = 0;
    this.way = null;
    this.jolt = { turn: 0, tip: 0, z: 0, vt: 0, vp: 0, vz: 0 };
    this.scraps = [];
    this.loose = LOOSE.filter((id) => this.body.parts[id]);
    this.power = { now: 0, to: 0 };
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
    this.to = { ...this.guard, lheel: 0, rheel: 0, ...pose };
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

  /** A blow falls. */
  drop({ mid, hit }) {
    this.play([
      [DROP * 0.5, mid],
      [DROP, hit],
    ]);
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
      const k = move.how(clamp(this.t / move.sec, 0, 1));
      for (const n in this.to)
        pose[n] = (this.from[n] ?? this.to[n]) * (1 - k) + this.to[n] * k;
    }
    if (move && this.t >= move.sec) this.move = null;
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
      pz: pose.pz + j.z,
    };
    const { u, body, lit } = this;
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
    const { tool, hips } = body.parts;
    const above = [];
    for (const o of Object.values(body.parts)) {
      if (o.userData.off) continue;
      const m = new THREE.Mesh(o.geometry, o === tool ? whole : material);
      m.matrixAutoUpdate = false;
      m.matrix.copy(o.matrixWorld);
      m.frustumCulled = false;
      m.layers.set(1);
      const [over, under] = sides(o, n, n.dot(at));
      if (over || o === tool) group.add(m);
      if (over && o !== tool) above.push(o);
      // what stays has nothing of these any more
      if (!under || o === tool) o.visible = false;
      if (o === tool) this.blade = { m, from: m.matrix.clone() };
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
    if (h.t < 0.55) return false;
    const { slide } = h.u;
    if (!h.body) {
      // first it only creeps, then it goes
      h.v += (h.s < 0.06 ? 0.35 : 3.4) * dt;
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
      const { blade } = this;
      blade.m.matrix.multiplyMatrices(slide.value, blade.from);
      blade.m.matrixWorldNeedsUpdate = true;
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
        blade.body = this.loosen(
          ends,
          push.clone().add(new V(-0.5, 0.1, 0.35)),
          new V(1.1, -1.4, 0.5),
        );
        blade.from.copy(blade.m.matrix);
      }
      return false;
    }
    const { blade } = this;
    const flat = () => 0;
    h.body.step(dt, flat, (hard) => {
      this.tell(h.fell ? "scrap" : "fall", {
        at: h.body.at.clone().setY(0.1),
        hard,
      });
      h.fell ??= h.t;
    });
    slide.value.multiplyMatrices(moved(h.body), h.body.last);
    blade.body.step(dt, flat, (hard) =>
      this.tell("scrap", { at: blade.body.at.clone(), hard }),
    );
    blade.m.matrix.multiplyMatrices(moved(blade.body), blade.from);
    blade.m.matrixWorldNeedsUpdate = true;
    // what is left of it goes down on its knee
    if (h.fell && !h.kneels && h.t > h.fell + 0.35) {
      h.kneels = true;
      this.calm = 0;
      this.go(
        { ...KNEEL, y: 0.6, lean: 4 },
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
