// The war machine in the lake, seven metres tall. It wades: every leg is put
// down on the bottom of the lake and stays there until the next step. With its
// thrusters it glides over the water, and leaps. What its legs and its blade
// do to the water comes from where they really are.
import * as THREE from "three";
import * as L from "../lake-shaders.mjs";
import { ease, track } from "./keys.mjs";
import { STRIKES, beyond, fall, share } from "./blows.mjs";
import { Puppet } from "./puppet.mjs";

const { Vector3: V, Vector4: V4 } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mix = (a, b, k) => a + (b - a) * k;
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const TAU = Math.PI * 2;

/** 1 would be two and a half metres. */
export const SIZE = 2.78;
/** How far below the water the bottom lies, where it is deep. */
export const BOTTOM = -1.95;
const STEP = 2.35; // metres from one foot to the next
export const WADE = 2.9; // metres a second
export const GLIDE = 12.5;
const SKIM = 1.72; // how high above the bottom it glides

// ---- how it holds itself: see Puppet

/** Its blade before it, both hands on the handle. */
export const PLANT = {
  x: 0,
  y: 1.15,
  z: 0,
  lean: 1,
  yaw: 0,
  roll: 0,
  bend: -2,
  chest: 0,
  tip: 0,
  nod: 7,
  face: 0,
  lx: 0.33,
  lz: -0.04,
  lyaw: 18,
  rx: -0.33,
  rz: 0.06,
  ryaw: -18,
  lheel: 0,
  rheel: 0,
  px: 0,
  py: 1.36,
  pz: 0.58,
  ax: 0,
  ay: -0.99,
  az: 0.1,
  two: 1,
  hx: 0.55,
  hy: 1.2,
  hz: 0.3,
  nx: 1,
  ny: 0,
  nz: 0,
  keen: 0,
  overR: 1,
  overL: 1,
  rup: 0,
};
/** On its way: the blade drags through the water behind it. */
const MARCH = {
  y: 1.1,
  lean: 8,
  bend: 5,
  nod: -3,
  face: 0,
  lx: 0.21,
  lz: 0,
  lyaw: 5,
  rx: -0.21,
  rz: 0,
  ryaw: -5,
  px: -0.74,
  py: 1.02,
  pz: -0.04,
  ax: -0.42,
  ay: -0.36,
  az: -0.83,
  two: 0,
  hx: 0.6,
  hy: 1.02,
  hz: 0.18,
  overR: 0,
  overL: 0,
};
/** Over the water, one leg before the other. */
const SKATE = {
  y: 0.98,
  z: -0.08,
  lean: 24,
  bend: 8,
  yaw: -16,
  chest: 12,
  nod: -24,
  face: 4,
  lx: 0.24,
  lz: 0.36,
  lyaw: 4,
  rx: -0.26,
  rz: -0.52,
  ryaw: -16,
  lheel: 4,
  rheel: 34,
  px: -0.76,
  py: 1.09,
  pz: -0.15,
  ax: -0.5,
  ay: -0.12,
  az: -0.86,
  two: 0,
  hx: 0.76,
  hy: 1.0,
  hz: -0.12,
  overR: 0,
  overL: 0,
};
/** In the air. */
const SOAR = {
  y: 1.12,
  z: -0.02,
  lean: 12,
  bend: 6,
  yaw: -10,
  chest: 4,
  nod: -10,
  face: 6,
  lx: 0.24,
  lz: 0.18,
  lyaw: 10,
  rx: -0.26,
  rz: -0.4,
  ryaw: -10,
  lheel: 46,
  rheel: 58,
  px: -0.76,
  py: 1.44,
  pz: 0.12,
  ax: -0.56,
  ay: 0.3,
  az: -0.77,
  two: 0,
  hx: 0.86,
  hy: 1.42,
  hz: 0.12,
  overR: 0,
  overL: 0,
};
/** Down again, and low. */
const CROUCH = {
  y: 0.74,
  z: -0.1,
  lean: 22,
  bend: 16,
  yaw: 0,
  chest: -4,
  nod: -14,
  face: 4,
  lx: 0.42,
  lz: 0.36,
  lyaw: 22,
  rx: -0.42,
  rz: -0.42,
  ryaw: -24,
  lheel: 0,
  rheel: 30,
  px: -0.84,
  py: 0.98,
  pz: 0.06,
  ax: -0.66,
  ay: 0.26,
  az: -0.7,
  two: 0,
  hx: 0.62,
  hy: 0.62,
  hz: 0.62,
  overR: 0,
  overL: 0,
};
/** Under the water, before it comes up. */
export const SUNK = {
  ...PLANT,
  y: 0.86,
  lean: 18,
  bend: 20,
  nod: 30,
  lz: 0.24,
  rz: -0.34,
  rheel: 44,
  py: 1.18,
  pz: 0.76,
};
const NAMES = Object.keys(PLANT);
/** Its blows: seconds to the top, to where it hits, and until it's over. */
const BLOWS = [
  { S: STRIKES.right, up: 0.42, down: 0.64, over: 1.1, side: -1 },
  { S: STRIKES.left, up: 0.4, down: 0.62, over: 1.1, side: 1 },
  { S: STRIKES.crown, up: 0.52, down: 0.78, over: 1.45, side: 0 },
];

export class Titan {
  /**
   * @param site  the lake: its light, its water, its spray
   * @param kit   from Kits.limbs()
   * @param tell  (what, where): a step, a splash, a blow
   */
  constructor(site, kit, tell = () => {}) {
    Object.assign(this, { site, kit, tell });
    const still = site.light.still(0, 1.3, 0, 1);
    this.lit = site.light.fixed.at(-1);
    this.u = {
      ...still,
      gain: { value: 1.5 },
      /** How far its lamps are on, and how hot its blade is. */
      power: { value: 0 },
      blade: { value: 0 },
      /** Up to where it is wet, and how wet the rest still is. */
      tide: { value: 0 },
      damp_: { value: 0 },
      hurt: { value: 0 },
      glowC: { value: new V(1, 0.05, 0.03) },
      spot: { value: new V4(0, -99, 0, 0) },
    };
    const plain = site.material(L.titanV, L.titanF, this.u);
    /** Only its blade can be hot. */
    this.edge = site.material(L.titanV, L.titanF, this.u, {
      defines: { SITE: 1, ...site.look.defines, BLADE: 1 },
    });
    this.body = new Wader(kit, plain, { size: SIZE });
    this.body.tell = (what, d) => this.step(what, d);
    this.body.depth = (x, z) => this.depth(x, z);
    this.body.parts.tool.material = this.edge;
    site.world.scene.add(this.body.group);
    this.body.group.userData.casts = true;
    for (const m of Object.values(this.body.parts)) m.layers.enable(0);
    this.p = new V();
    this.v = new V();
    this.yaw = 0;
    this.speed = 0;
    /** Above the bottom, and how fast it rises. */
    this.lift = 0;
    this.rise = 0;
    this.air = false;
    this.glides = false;
    this.fuel = 1;
    this.w = { march: 0, skate: 0, soar: 0, crouch: 0, sunk: 0 };
    this.bank = 0;
    this.dip = { x: 0, v: 0 };
    this.pose = { ...PLANT };
    this.blow = null;
    this.next = 0;
    this.extra = null;
    this.clock = 0;
    this.power = { now: 0, to: 0 };
    this.heat = 0;
    this.lines = {};
    this.jets();
  }

  // ---- its thrusters: two on its back, one behind each calf

  jets() {
    const tone = [1, 0.16, 0.05];
    this.fires = [
      ["back", [5.2, -7.5, -5.5], [0.12, -0.92, -0.38], 1.3],
      ["back", [-5.2, -7.5, -5.5], [-0.12, -0.92, -0.38], 1.3],
      ["shinL", [0, -4.5, -5.4], [0, -0.86, -0.5], 0.95],
      ["shinR", [0, -4.5, -5.4], [0, -0.86, -0.5], 0.95],
    ].map(([part, at, way, size]) => {
      const f = this.site.flame(new V(), size, 0, tone);
      this.site.live.add(f.fire, f.glow);
      return { ...f, part, at: new V(...at), way: new V(...way), now: 0 };
    });
  }

  burn(dt) {
    const v = (this.v1 ??= new V());
    const w = (this.v2 ??= new V());
    const up = new V(0, 1, 0);
    const to = this.air
      ? this.push
        ? 1
        : 0.12
      : this.glides
        ? 0.8
        : (this.spark ?? 0);
    for (const f of this.fires) {
      f.now += (to - f.now) * (1 - Math.exp(-dt * (to > f.now ? 14 : 6)));
      const on = f.now > 0.02;
      f.fire.visible = f.glow.visible = on;
      if (!on) continue;
      const m = this.body.parts[f.part].matrixWorld;
      v.copy(f.at).applyMatrix4(m);
      w.copy(f.way).transformDirection(m);
      f.fire.position.copy(v);
      f.fire.quaternion.setFromUnitVectors(up, w);
      f.glow.position.copy(v).addScaledVector(w, 0.3);
      const k = f.now * (0.85 + 0.15 * Math.sin(this.clock * 47 + f.at.x));
      f.u.k.value = k;
      f.h.k.value = 0.075 * k;
    }
    const [a, b] = this.fires;
    this.jet = a.now;
    v.addVectors(a.fire.position, b.fire.position).multiplyScalar(0.5);
    this.site.jet?.(v, a.now);
  }

  // ---- where it is

  place(x, z, yaw, { lift = 0, pose = PLANT } = {}) {
    this.p.set(x, 0, z);
    this.v.set(0, 0, 0);
    Object.assign(this, { yaw, lift, speed: 0, rise: 0, air: false });
    this.held = false;
    this.w = { march: 0, skate: 0, soar: 0, crouch: 0, sunk: 0 };
    this.blow = this.extra = null;
    this.glides = false;
    this.pose = { ...PLANT, ...pose };
    this.floor = this.depth(x, z);
    this.body.now = { ...this.body.now, ...this.pose };
    this.body.place(x, this.floor + lift, z, yaw);
    this.body.update(0, this.pose);
    this.body.group.updateMatrixWorld(true);
    this.lines = {};
  }

  /** How deep the bottom is: it rises towards the shore, and it isn't flat. */
  depth(x, z) {
    const far = this.site.shore?.(x, z) ?? 99;
    const flat =
      0.16 * Math.sin(x * 0.31 + 1.3) * Math.cos(z * 0.27) +
      0.07 * Math.sin(x * 0.9 - z * 0.7);
    return mix(BOTTOM + 0.95, BOTTOM, clamp((far - 7) / 14, 0, 1)) + flat;
  }

  // ---- what it is told to do

  /** @param ask  { x, z: where to, in the world, 0 to 1 long; fast } */
  steer(dt, ask) {
    const { v } = this;
    const want = Math.min(1, Math.hypot(ask.x, ask.z));
    const busy = this.blow || this.extra;
    const fast = ask.fast && want > 0.2 && !this.air;
    if (fast !== this.glides && !this.air) {
      this.glides = fast;
      if (fast) this.tell("boost", { at: this.p });
    }
    let off = 0;
    if (want > 0.1 && !this.extra) {
      off = turnTo(this.yaw, Math.atan2(ask.x, ask.z));
      const quick = this.glides ? 2.1 : this.air ? 1.2 : 1.35;
      const rate = clamp(off * 2.6, -quick, quick) * (busy ? 0.4 : 1);
      this.turning = mix(this.turning ?? 0, rate, 1 - Math.exp(-dt * 4));
    } else this.turning = (this.turning ?? 0) * Math.exp(-dt * 4);
    this.yaw += this.turning * dt;
    // it goes where it looks, and turns before it goes back
    const ahead = clamp(Math.cos(off) * 1.4, 0, 1);
    const top = this.glides ? GLIDE : WADE;
    const goal = want * top * ahead * (busy ? 0.3 : 1);
    const pull = this.air
      ? 1.2
      : goal > this.speed
        ? this.glides
          ? 9
          : 2.6
        : this.speed > WADE + 0.5
          ? 6
          : 3;
    this.speed += clamp(goal - this.speed, -pull * dt, pull * dt);
    const s = Math.sin(this.yaw) * this.speed;
    const c = Math.cos(this.yaw) * this.speed;
    // over the water it slides a little sideways when it turns
    const grip = 1 - Math.exp(-dt * (this.glides || this.air ? 2.6 : 12));
    v.x += (s - v.x) * grip;
    v.z += (c - v.z) * grip;
  }

  /** Off the ground. */
  leap() {
    if (this.air || this.extra) return false;
    this.air = true;
    this.crouched = 0.2;
    this.rise = 0;
    this.fuel = 1;
    this.push = true;
    this.tell("crouch", { at: this.p });
    return true;
  }

  /** A blow with its blade; while one falls the next can be asked for. */
  strike() {
    if (this.extra) return false;
    if (this.blow) {
      if (this.blow.t > this.blow.up * 0.6) this.blow.again = true;
      return true;
    }
    const kind = this.air ? 2 : this.next;
    const B = BLOWS[kind];
    this.next = (kind + 1) % 3;
    const start = { ...this.pose };
    const held = (p) => ({ two: 1, rup: 0, ...p });
    // up slowly, still a little further, and then all at once
    const high = B.up + 0.07;
    this.blow = {
      ...B,
      t: 0,
      kind,
      far: [],
      at: track([
        [0, start],
        [B.up * 0.08, { overR: start.overR }],
        [B.up * 0.45, { overR: 0, overL: start.overL }],
        [B.up * 0.85, { overL: 0 }],
        [B.up, held(B.S.top)],
        [high, held(beyond(B.S))],
        ...fall(B.S, B.down - high).map(([t, p]) => [high + t, held(p)]),
        [B.over, held(B.S.rest ?? B.S.after)],
      ]),
    };
    this.tell("wind", { at: this.p, kind });
    return true;
  }

  /** Goes into a pose, and stays in it until it's let go: null. */
  hold(pose, sec = 1, how = ease) {
    if (!pose) {
      if (this.extra) this.extra = { ...this.extra, out: 0, off: sec };
      return;
    }
    this.extra = { pose, sec, how, t: 0, from: { ...this.pose } };
  }

  // ---- once a frame

  update(dt) {
    this.clock += dt;
    const { p, v, w, body, site } = this;
    p.x += v.x * dt;
    p.z += v.z * dt;
    site.keepOff?.(p, v, this.glides ? 1.8 : 1.5, this.lift > 0.8);
    // where something stands in its way it does not run on the spot
    const goes = v.x * Math.sin(this.yaw) + v.z * Math.cos(this.yaw);
    if (this.speed > goes + 0.6)
      this.speed = mix(
        this.speed,
        Math.max(0, goes) + 0.6,
        1 - Math.exp(-dt * 5),
      );
    const floor = this.depth(p.x, p.z);
    this.floor = mix(this.floor ?? floor, floor, 1 - Math.exp(-dt * 3));
    this.fly(dt);
    const to = (k, goal, up, down = up) =>
      (w[k] += (goal - w[k]) * (1 - Math.exp(-dt * (goal > w[k] ? up : down))));
    const fast = Math.hypot(v.x, v.z);
    to("march", clamp(fast / 1.2, 0, 1), 3.2, 2);
    to("skate", this.glides && !this.air ? 1 : 0, 6, 4);
    to("soar", this.air && !(this.crouched > 0) ? 1 : 0, 7, 9);
    to("crouch", this.crouched > 0 || this.landed > 0 ? 1 : 0, 13, 3.6);
    this.landed = Math.max(0, (this.landed ?? 0) - dt);
    const pose = this.stand(dt, fast);
    body.group.position.set(p.x, this.floor + this.lift, p.z);
    body.yaw = this.yaw;
    body.v.copy(v);
    body.loose = this.lift > 0.05;
    body.still = !!this.extra || (w.crouch > 0.3 && !this.air);
    body.update(dt, pose);
    body.group.updateMatrixWorld(true);
    this.burn(dt);
    this.wet(dt);
    const e = this.power;
    e.now += (e.to - e.now) * (1 - Math.exp(-dt * 2.4));
    this.u.power.value = e.now * (1 + 0.5 * (this.jet ?? 0));
    this.u.blade.value +=
      (this.heat - this.u.blade.value) * (1 - Math.exp(-dt * 2.2));
    const { lit } = this;
    lit.x = p.x;
    lit.y = 3;
    lit.z = p.z;
    site.light.set(lit);
    this.u.sunK.value = 1;
  }

  // up, down, and how high it glides
  fly(dt) {
    // something else says how high it is
    if (this.held) return;
    if (this.crouched > 0) {
      this.crouched -= dt;
      if (this.crouched <= 0) {
        this.rise = 6.6;
        this.tell("leap", { at: this.p });
        this.splash(1.6, 3.4, 70);
      }
      return;
    }
    if (this.air) {
      // while the thrusters burn it falls more slowly, or still rises
      const on = this.push && this.fuel > 0;
      if (!on) this.push = false;
      this.fuel -= on ? dt / 0.95 : 0;
      this.rise += (on ? -1.2 : -14.5) * dt;
      this.rise = clamp(this.rise, -17, 11);
      this.lift += this.rise * dt;
      // under the gate it keeps its head down
      const roof = this.site.roof?.(this.p.x, this.p.z) ?? 99;
      if (this.lift > roof) {
        this.lift = roof;
        this.rise = Math.min(0, this.rise);
      }
      if (this.lift <= 0 && this.rise < 0) {
        const hard = -this.rise;
        this.lift = 0;
        this.rise = 0;
        this.air = false;
        this.push = false;
        this.landed = 0.34;
        this.dip.v = -hard * 0.05;
        this.speed *= 0.4;
        this.v.multiplyScalar(0.4);
        this.tell("land", { at: this.p, hard });
        this.splash(2, clamp(hard * 0.34, 1.5, 5.4), 150);
        this.crash = hard;
        for (const s of ["L", "R"]) this.body.down(s);
      }
      return;
    }
    const goal = this.glides
      ? SKIM + 0.05 * Math.sin(this.clock * 5.1) + (BOTTOM - this.floor)
      : 0;
    this.lift += (goal - this.lift) * (1 - Math.exp(-dt * 5));
    if (!this.glides && this.lift < 0.03 && this.lift > 0) {
      this.lift = 0;
      for (const s of ["L", "R"]) this.body.down(s);
      this.dip.v -= 0.16;
    }
  }

  // all its ways of holding itself, one laid over the other
  stand(dt, fast) {
    const { w, body, pose, dip, v } = this;
    const o = { ...PLANT };
    const over = (q, k) => {
      if (k > 0.001) for (const n in q) o[n] = mix(o[n], q[n], share(n, k));
    };
    over(MARCH, ease(w.march));
    over(SKATE, w.skate);
    over(SOAR, w.soar);
    over(CROUCH, w.crouch);
    // its weight goes from one leg to the other
    const g = w.march * (1 - w.skate) * (1 - w.soar) * (1 - w.crouch);
    const f = body.phase * TAU;
    const wave = Math.sin(f + 0.16);
    const reach = Math.cos(f - 2.95);
    o.x -= 0.055 * wave * g;
    o.y += (0.02 * Math.cos(2 * f - 2.76) - 0.012) * g;
    o.roll -= 2.4 * wave * g;
    o.yaw -= 7 * reach * g;
    o.chest += 12 * reach * g;
    o.tip += 1.6 * wave * g;
    o.nod -= 1.2 * Math.cos(2 * f - 2.4) * g;
    o.face -= 4 * reach * g;
    o.hz -= 0.3 * reach * g;
    o.hy += 0.05 * Math.abs(reach) * g;
    o.pz += 0.1 * reach * g;
    o.py += 0.02 * wave * g;
    // it breathes: the engine under its armour never stands still
    const b = Math.sin(this.clock * 1.15);
    o.y += 0.006 * b;
    o.bend -= 0.7 * b;
    // into the turn, and back when it brakes
    const along = v.x * Math.sin(this.yaw) + v.z * Math.cos(this.yaw);
    const pull = clamp(
      ((along - (this.was ?? along)) / Math.max(dt, 1e-3)) * 0.9,
      -9,
      9,
    );
    this.was = along;
    this.lag = mix(this.lag ?? 0, pull, 1 - Math.exp(-dt * 5));
    o.lean += this.lag * (1 - w.soar);
    const bank = clamp((this.turning ?? 0) * (0.6 + fast * 0.9), -19, 19);
    this.bank = mix(this.bank, bank, 1 - Math.exp(-dt * 4));
    o.roll -= this.bank * Math.max(w.skate, w.soar * 0.7, 0.15);
    o.tip -= this.bank * 0.25 * w.skate;
    // what a step does to all of it
    dip.v += (-120 * dip.x - 13 * dip.v) * dt;
    dip.x += dip.v * dt;
    o.y += dip.x;
    o.bend -= dip.x * 60;
    // it looks at something
    const { watch } = this;
    this.eyes = mix(this.eyes ?? 0, watch ? 1 : 0, 1 - Math.exp(-dt * 2.5));
    if (watch) {
      const [a, c] = [watch.x - this.p.x, watch.z - this.p.z];
      const aside = turnTo(this.yaw, Math.atan2(a, c)) * (180 / Math.PI);
      const up = Math.atan2(watch.y - this.floor - 6, Math.hypot(a, c));
      this.sees = [clamp(aside, -62, 62), clamp(up * (180 / Math.PI), -20, 46)];
    }
    if (this.eyes > 0.01 && this.sees) {
      const [a, b] = this.sees;
      o.chest += a * 0.3 * this.eyes;
      o.face = mix(o.face, a * 0.68, this.eyes);
      o.bend -= b * 0.22 * this.eyes;
      o.nod = mix(o.nod, -b * 0.75, this.eyes);
    }
    // a blow of its blade comes over all that
    const { blow } = this;
    if (blow) {
      blow.t += dt;
      if (!blow.hits && blow.t >= blow.down - 0.07) {
        blow.hits = true;
        this.tell("blow", { at: this.p, kind: blow.kind, side: blow.side });
      }
      const all = blow.at(Math.min(blow.t, blow.over));
      const out = ease((blow.t - blow.over + 0.12) / 0.5);
      const skip =
        this.air || this.glides
          ? "y lx lz rx rz lheel rheel lyaw ryaw rup".split(" ")
          : [];
      for (const n in all)
        if (n in o && !skip.includes(n)) o[n] = mix(all[n], o[n], out);
      if (blow.again && blow.t > blow.down + 0.14) {
        this.blow = null;
        this.pose = { ...o };
        this.strike();
      } else if (blow.t > blow.over + 0.4) this.blow = null;
    }
    const e = this.extra;
    if (e) {
      e.t += dt;
      const k = e.how(clamp(e.t / e.sec, 0, 1));
      let keep = 1;
      if (e.off !== undefined) {
        e.out += dt;
        keep = 1 - ease(e.out / e.off);
        if (e.out >= e.off) this.extra = null;
      }
      for (const n of NAMES) {
        const a = mix(e.from[n], e.pose[n] ?? PLANT[n], share(n, k));
        o[n] = mix(o[n], a, keep);
      }
    }
    Object.assign(pose, o);
    return pose;
  }

  // ---- the water

  step(what, { at, hard }) {
    this.dip.v -= 0.2 * hard;
    this.tell("step", { at, hard });
  }

  splash(r, high, n) {
    this.site.spray.splash(this.p.x, this.p.z, r, high, n, [
      this.v.x * 0.25,
      this.v.z * 0.25,
    ]);
  }

  /** Where a line from one point to another goes through the water, if it does. */
  static cross(a, b, out) {
    if (a.y > 0 === b.y > 0) return false;
    out.lerpVectors(a, b, a.y / (a.y - b.y));
    return true;
  }

  wet(dt) {
    if (dt <= 0) return;
    const { water, spray } = this.site;
    const { parts } = this.body;
    const { u, clock } = this;
    const at = new V();
    const [a, b, c] = [new V(), new V(), new V()];
    const legs = this.lift < 1.6;
    // each leg pushes the water before it
    const mark = (name, x, z) => {
      const l = this.lines[name];
      const s =
        l && clock - l.t < 0.1 ? [(x - l.x) / dt, (z - l.z) / dt] : [0, 0];
      this.lines[name] = { x, z, t: clock };
      return s.map((n) => clamp(n, -14, 14));
    };
    for (const s of ["L", "R"]) {
      a.setFromMatrixPosition(parts["thigh" + s].matrixWorld);
      b.setFromMatrixPosition(parts["shin" + s].matrixWorld);
      c.setFromMatrixPosition(parts["foot" + s].matrixWorld);
      if (!Titan.cross(a, b, at) && !Titan.cross(b, c, at)) continue;
      const [vx, vz] = mark("leg" + s, at.x, at.z);
      const fast = Math.hypot(vx, vz);
      water.stir(at.x, at.z, 0.62, vx, vz, clamp(fast / 4.5, 0, 1));
      if (fast > 2.2 && Math.random() < dt * fast * 5)
        spray.splash(
          at.x + vx * 0.06,
          at.z + vz * 0.06,
          0.4,
          0.12 + fast * 0.05,
          3,
          [vx * 0.4, vz * 0.4],
        );
    }
    // its blade cuts it
    this.body.edge(a, b);
    if (Titan.cross(a, b, at)) {
      const [vx, vz] = mark("blade", at.x, at.z);
      const fast = Math.hypot(vx, vz);
      water.stir(at.x, at.z, 0.3, vx, vz, clamp(fast / 5, 0, 1) * 0.8);
      if (fast > 2 && Math.random() < dt * fast * 4)
        spray.splash(at.x, at.z, 0.15, 0.1 + fast * 0.06, 2, [
          vx * 0.5,
          vz * 0.5,
        ]);
    }
    // over the water its soles and its thrusters throw it up behind
    const { x, z } = this.p;
    const fast = Math.hypot(this.v.x, this.v.z);
    if (this.glides && !legs && fast > 1) {
      const [dx, dz] = [this.v.x / fast, this.v.z / fast];
      for (const s of [-1, 1]) {
        const px = x - dz * 0.7 * s - dx * 0.6;
        const pz = z + dx * 0.7 * s - dz * 0.6;
        water.stir(px, pz, 0.75, this.v.x * 0.7, this.v.z * 0.7, 1, -4);
        this.owed = (this.owed ?? 0) + dt * fast * 3.4;
        while (this.owed > 1) {
          this.owed--;
          const k = 0.3 + Math.random() * 0.7;
          const wide = (0.5 + Math.random() * 2.6) * s;
          spray.fan(
            px,
            pz,
            this.v.x * 0.35 * k - dz * wide,
            fast * 0.24 * k + 0.9,
            this.v.z * 0.35 * k + dx * wide,
          );
          if (Math.random() < 0.16)
            spray.mist(
              px,
              0.3,
              pz,
              this.v.x * 0.3 - dz * wide * 0.5,
              1.3 * k,
              this.v.z * 0.3 + dx * wide * 0.5,
              1.5,
              0.75,
            );
        }
      }
    }
    // it comes down like a rock
    if (this.crash) {
      const k = clamp(this.crash / 14, 0.3, 1);
      this.ring = { t: 0, k, x, z };
      this.crash = 0;
      u.damp_.value = 1;
    }
    const { ring } = this;
    if (ring) {
      ring.t += dt;
      water.stir(
        ring.x,
        ring.z,
        1.9,
        0,
        0,
        3,
        (ring.t < 0.13 ? -36 : 8) * ring.k,
      );
      if (ring.t > 0.24) this.ring = null;
    }
    // what runs off it
    u.damp_.value = Math.max(0.1, u.damp_.value - dt * 0.045);
    if (Math.random() < dt * (3 + 90 * Math.max(0, u.damp_.value - 0.35))) {
      const ids = [
        "body",
        "hips",
        "thighL",
        "thighR",
        "lowerL",
        "lowerR",
        "tool",
        "shoulderL",
        "shoulderR",
      ];
      const m = parts[ids[Math.floor(Math.random() * ids.length)]];
      const g = m.geometry.attributes.position;
      at.fromBufferAttribute(
        g,
        Math.floor(Math.random() * g.count),
      ).applyMatrix4(m.matrixWorld);
      if (at.y > 0.3) spray.drip(at, 0.25);
    }
    water.move(x + this.v.x * 0.9, z + this.v.z * 0.9);
  }

  show(on) {
    this.body.group.visible = on;
    if (!on)
      for (const f of this.fires) f.fire.visible = f.glow.visible = false;
  }

  dispose() {
    this.body.dispose();
    this.body.parts.hips.material.dispose();
    this.edge.dispose();
    for (const f of this.fires) {
      f.fire.removeFromParent();
      f.glow.removeFromParent();
      f.fire.geometry.dispose();
      f.fire.material.dispose();
      f.glow.material.dispose();
    }
  }
}

/** A puppet that walks: its steps have a beat, and lead where it's going. */
class Wader extends Puppet {
  constructor(...all) {
    super(...all);
    this.v = new V();
    /** 0 to 1 for two steps: the left one begins at 0, the right one at a half. */
    this.phase = 0;
    this.goes = false;
    this.loose = this.still = false;
    this.depth = () => 0;
  }

  /** A foot is on the ground at once, where it is. */
  down(s) {
    const f = this.feet[s];
    this.home(s, f.now);
    f.now.y = this.depth(f.now.x, f.now.z);
    f.up = 0;
    f.t = 1;
  }

  raise(s, sec, high) {
    const f = this.feet[s];
    f.t = 0;
    f.sec = sec;
    f.high = high;
    f.from.copy(f.now);
    f.turn = [f.yaw, f.yaw];
    this.home(s, f.to);
    f.far = f.to.distanceTo(f.now);
  }

  walk(dt) {
    const { L: left, R: right } = this.feet;
    if (this.loose || this.goes) this.now.rup = 0;
    this.hold(dt);
    const goal = new V();
    const now = this.now;
    if (this.loose) {
      // in the air its feet come along
      for (const s of ["L", "R"]) {
        const f = this.feet[s];
        this.home(s, goal);
        const k = dt === 0 ? 1 : 1 - Math.exp(-dt * 16);
        // it is quick, and its feet don't stay behind
        f.now.add(goal.clone().sub(f.last ?? goal));
        (f.last ??= new V()).copy(goal);
        f.now.lerp(goal, k);
        f.yaw +=
          turnTo(
            f.yaw,
            this.yaw + (now[s === "L" ? "lyaw" : "ryaw"] * Math.PI) / 180,
          ) * k;
        f.up = 0;
        f.t = 1;
      }
      this.goes = false;
      return;
    }
    left.last = right.last = undefined;
    const fast = Math.hypot(this.v.x, this.v.z);
    const goes = fast > 0.35 && !this.still;
    const T = goes ? clamp((2 * STEP) / fast, 1.35, 2.7) : 0;
    if (goes) {
      if (!this.goes) {
        // the one that is further behind goes first
        const back = (f) => (f.now.x * this.v.x + f.now.z * this.v.z) / fast;
        this.phase = back(left) < back(right) ? 0.999 : 0.499;
      }
      const was = this.phase;
      this.phase = (was + dt / T) % 1;
      for (const [s, at] of [
        ["L", 0],
        ["R", 0.5],
      ])
        if (
          was > this.phase
            ? at >= was || at < this.phase
            : at >= was && at < this.phase
        )
          this.raise(s, 0.46 * T, 0.62);
    } else if (left.t >= 1 && right.t >= 1 && !left.hangs && !right.hangs) {
      let best = null;
      let most = 0.09 * this.size;
      for (const s of ["L", "R"]) {
        const far = this.home(s, goal)
          .setY(this.feet[s].now.y)
          .distanceTo(this.feet[s].now);
        if (far > most) [best, most] = [s, far];
      }
      if (best) this.raise(best, 0.62, clamp(most * 0.35, 0.12, 0.4));
    }
    this.goes = goes;
    for (const s of ["L", "R"]) {
      const f = this.feet[s];
      const heel = s === "L" ? "lheel" : "rheel";
      if (f.t >= 1) continue;
      f.t = Math.min(1, f.t + dt / f.sec);
      this.home(s, goal);
      // it lands ahead: half of the way it will stand there still comes
      const ahead = (1 - f.t) * f.sec + (goes ? 0.27 * T : 0);
      goal.x += this.v.x * ahead;
      goal.z += this.v.z * ahead;
      f.to.lerp(goal, f.t < 0.15 ? 1 : 1 - Math.exp(-dt * 12));
      const k = ease(f.t);
      f.now.lerpVectors(f.from, f.to, k);
      f.now.y = this.depth(f.now.x, f.now.z);
      f.up = Math.sin(Math.PI * Math.pow(f.t, 0.8)) * f.high;
      const to = this.yaw + (now[s === "L" ? "lyaw" : "ryaw"] * Math.PI) / 180;
      f.yaw = f.turn[0] + turnTo(f.turn[0], to) * k;
      if (goes)
        now[heel] = Math.max(0, 42 * (1 - f.t) ** 1.5 * Math.min(1, f.t * 9));
      if (f.t >= 1) {
        f.up = 0;
        this.tell("step", {
          at: f.now,
          hard: clamp(goes ? 0.35 + fast * 0.2 : f.far * 0.5, 0.2, 1),
        });
      }
    }
  }
}
