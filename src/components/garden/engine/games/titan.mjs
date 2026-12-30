// Kuro-Oni in the lake, seven and a half metres tall. It wades: every leg is
// put down on the bottom of the lake and stays there until the next step. On
// the fire of its cannons it glides over the water, and flies. What its legs,
// its blades and its tail do to the water comes from where they really are.
import * as THREE from "three";
import * as L from "../lake-shaders.mjs";
import { DROP, beyond, fall, share } from "./blows.mjs";
import { ease, track } from "./keys.mjs";
import { Oni } from "./oni.mjs";
import * as M from "./oni-moves.mjs";

const { Vector3: V, Vector4: V4 } = THREE;
const { PLANT } = M;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mix = (a, b, k) => a + (b - a) * k;
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const TAU = Math.PI * 2;
const RAD = Math.PI / 180;

/** 1 would be two and a half metres. */
export const SIZE = 2.78;
/** How far below the water the bottom lies, where it is deep. */
export const BOTTOM = -1.95;
export const WADE = 3.4; // metres a second
export const GLIDE = 14;
const SKIM = 1.8; // how high above the bottom it glides
/** In the air: how fast it drifts and how fast it flies, how fast it climbs, and how high. */
const DRIFT = 6.5;
const FLY = 19;
const CLIMB = 9.5;
const HIGH = 18;
/** Numbers of a pose that belong to its legs: in the air a blow leaves them alone. */
const LEGS = "y lx lz rx rz lheel rheel lyaw ryaw lup rup".split(" ");
const NAMES = Object.keys(PLANT);
const HEAVY = [M.HEAVY.right, M.HEAVY.left, M.HEAVY.crown];
/** Seconds to the top of a blow with the big blade, and until it's over; and which way it goes. */
const SLOW = [
  { up: 0.42, over: 1.1, side: -1 },
  { up: 0.4, over: 1.1, side: 1 },
  { up: 0.5, over: 1.45, side: 0 },
];
/** Seconds for its cannons: up, and until they are full. */
const RAISE = 0.5;
const FILL = 1.2;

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
      glowC: { value: new V(1, 0.012, 0.022) },
      spot: { value: new V4(0, -99, 0, 0) },
    };
    const plain = site.material(L.titanV, L.titanF, this.u);
    /** Only its blade can be hot. */
    this.edge = site.material(L.titanV, L.titanF, this.u, {
      defines: { SITE: 1, ...site.look.defines, BLADE: 1 },
    });
    this.body = new Oni(kit, plain, { size: SIZE });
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
    /** The katana is out. */
    this.split = false;
    this.w = this.none();
    this.bank = 0;
    this.dip = { x: 0, v: 0 };
    this.pose = { ...PLANT };
    /** What it does just now: a blow, the draw, its tail. */
    this.act = null;
    this.next = 0;
    this.extra = null;
    this.clock = 0;
    this.power = { now: 0, to: 0 };
    this.heat = 0;
    /** Where the visitor looks: that is where it aims. */
    this.sight = { yaw: 0, pitch: 0 };
    this.guns = this.folded();
    this.lines = {};
    this.jets();
  }

  none() {
    return {
      march: 0,
      skate: 0,
      soar: 0,
      dart: 0,
      crouch: 0,
      split: 0,
    };
  }

  /** Its cannons on its back. rise, out, load: 0 to 1; to: where rise goes. */
  folded() {
    return { to: 0, rise: 0, out: 0, load: 0, asked: false, kick: 0, wait: 0 };
  }

  // ---- what it burns with: the ends of its cannons, and one vent behind each calf

  jets() {
    const tone = [1, 0.13, 0.06];
    const low = this.body.nozzle;
    this.fires = [
      ["gunL", [0, low + 0.6, -0.8], [0, -1, 0], 1.5],
      ["gunR", [0, low + 0.6, -0.8], [0, -1, 0], 1.5],
      ["shinL", [0, -6, -8.5], [0, -0.9, -0.42], 0.95],
      ["shinR", [0, -6, -8.5], [0, -0.9, -0.42], 0.95],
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
      ? this.push || this.darts
        ? 1
        : 0.16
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
      f.h.k.value = 0.034 * k;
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
    this.held = this.split = this.glides = this.darts = false;
    this.w = this.none();
    this.act = this.extra = this.spin = null;
    this.guns = this.folded();
    this.sight = { yaw, pitch: 0 };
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
    const busy = this.act || this.extra;
    // while its cannons are up it looks where they aim, and steps aside
    const aims = this.guns.to > 0 || this.guns.rise > 0.4;
    const fast = ask.fast && want > 0.2 && !aims;
    this.darts = fast && this.air;
    if ((fast && !this.air) !== this.glides) {
      this.glides = fast && !this.air;
      if (this.glides) this.tell("boost", { at: this.p });
    }
    const ease_ = 1 - Math.exp(-dt * 4);
    let off = 0;
    if (this.spin || this.extra) this.turning = 0;
    else if (aims) {
      const rate = turnTo(this.yaw, this.sight.yaw) * 4.5;
      this.turning = mix(this.turning ?? 0, clamp(rate, -2.4, 2.4), ease_ * 2);
    } else if (want > 0.1) {
      off = turnTo(this.yaw, Math.atan2(ask.x, ask.z));
      const quick = this.glides || this.darts ? 2.1 : this.air ? 1.8 : 1.45;
      const rate = clamp(off * 2.6, -quick, quick) * (busy ? 0.4 : 1);
      this.turning = mix(this.turning ?? 0, rate, ease_);
    } else this.turning = (this.turning ?? 0) * Math.exp(-dt * 4);
    this.yaw += (this.turning ?? 0) * dt;
    if (aims) {
      const k = 1 - Math.exp(-dt * 3);
      const top = this.air ? DRIFT * 0.7 : WADE * 0.8;
      v.x += (ask.x * top - v.x) * k;
      v.z += (ask.z * top - v.z) * k;
      this.speed = Math.hypot(v.x, v.z);
      return;
    }
    // it goes where it looks, and turns before it goes back
    const ahead = clamp(Math.cos(off) * 1.4, 0, 1);
    const top = this.glides ? GLIDE : this.air ? (fast ? FLY : DRIFT) : WADE;
    const goal = want * top * ahead * (busy && !this.air ? 0.3 : 1);
    const pull = this.air
      ? fast
        ? 15
        : 7
      : goal > this.speed
        ? this.glides
          ? 11
          : 3
        : this.speed > WADE + 0.5
          ? 7
          : 3.4;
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
    if (this.air || this.extra || this.spin) return false;
    this.air = true;
    this.crouched = 0.18;
    this.rise = 0;
    this.push = true;
    this.tell("crouch", { at: this.p });
    return true;
  }

  /** Busy with something that can't be broken off. */
  get tied() {
    const { act } = this;
    return !!this.extra || (!!act && !act.blow && act.t < (act.open ?? 9));
  }

  /** What it is asked for in the middle of something comes right after that. */
  later(what) {
    const { act } = this;
    if (act.t > act.up * 0.6) act.then = what;
    return true;
  }

  /** A blow with what it has in its hands; while one falls the next can be asked for. */
  strike() {
    if (this.tied || this.guns.to || this.guns.rise > 0.3) return false;
    if (this.act) return this.later("strike");
    // after a pause it begins again with the first one
    if (this.clock - (this.struck ?? 0) > 2.4) this.next = 0;
    this.struck = this.clock;
    if (this.split) this.quick();
    else this.heavy();
    return true;
  }

  // with the big blade: slowly up, still a little further, and then all at once
  heavy() {
    const kind = this.air ? 2 : this.next % 3;
    const B = SLOW[kind];
    const S = HEAVY[kind];
    this.next = kind + 1;
    const start = { ...this.pose };
    const held = (p) => ({ two: 1, rup: 0, ...p });
    const high = B.up + 0.07;
    const down = high + DROP;
    this.act = {
      blow: true,
      heavy: true,
      which: "tool",
      side: B.side,
      kind,
      up: B.up,
      down,
      over: B.over,
      t: 0,
      hits: [[down - 0.05, "blow"]],
      at: track([
        [0, start],
        [B.up * 0.08, { overR: start.overR }],
        [B.up * 0.45, { overR: 0, overL: start.overL }],
        [B.up * 0.85, { overL: 0 }],
        [B.up, held(S.top)],
        [high, held(beyond(S))],
        ...fall(S).map(([t, p]) => [high + t, held(p)]),
        [B.over, held(S.rest ?? S.after)],
      ]),
    };
    this.act.dives = this.air && this.lift > 3;
    this.tell("wind", { at: this.p, heavy: true });
  }

  // with the katana: one after the other, and in the end both
  quick() {
    const kind = this.air ? 3 : this.next % M.QUICK.length;
    const C = M.QUICK[kind];
    this.next = kind + 1;
    const up = C.heavy ? 0.24 : 0.13;
    const down = up + (C.heavy ? 0.11 : 0.085);
    this.act = {
      blow: true,
      heavy: !!C.heavy,
      which: C.side === 0 ? "both" : C.which === "s" ? "tool" : "katana",
      side: C.side,
      kind,
      up,
      down,
      over: down + (C.side === 0 ? 0.75 : C.heavy ? 0.5 : 0.34),
      t: 0,
      hits: [[down - 0.03, "blow"]],
      at: track([
        [0, { ...this.pose }],
        [up, C.top],
        [down, C.hit],
        [down + 0.09, C.after],
        [down + 0.34, C.after],
      ]),
    };
    this.act.dives = this.air && this.lift > 3;
    this.tell("wind", { at: this.p, heavy: !!C.heavy });
  }

  /** The katana out of the big blade, and that is a blow already; or back into it. */
  draw() {
    if (this.tied || this.guns.to || this.guns.rise > 0.1) return false;
    if (this.act) return this.later("draw");
    const start = { ...this.pose };
    this.next = 0;
    if (!this.split) {
      const { hit, after } = M.FLASH;
      this.act = {
        which: "katana",
        side: -1,
        up: 0.56,
        down: 0.68,
        over: 1.15,
        open: 0.6,
        t: 0,
        hits: [
          [0.02, "reach"],
          [0.34, "apart"],
          [0.53, "draw"],
          [0.65, "blow"],
        ],
        at: track([
          [0, start],
          [0.02, { overL: 1 }],
          [0.34, M.SET],
          [0.52, { ...M.SET, y: M.SET.y - 0.04, pull: 0.02 }],
          [0.6, M.OUT],
          [0.68, hit],
          [0.78, after],
          [1.0, after],
        ]),
      };
    } else
      this.act = {
        which: null,
        side: 0,
        up: 9,
        down: 9,
        over: 1.0,
        t: 0,
        hits: [
          [0.02, "reach"],
          [0.4, "slide"],
          [0.66, "shut"],
          [0.72, "one"],
        ],
        at: track([
          [0, start],
          [0.38, M.HOME],
          [0.62, { ...M.SHUT, pull: 0.12 }],
          [0.68, M.SHUT],
          [0.76, M.SHUT],
          [1.02, { overL: 1 }],
          [1.05, { ...PLANT, y: 1.5 }],
        ]),
      };
    return true;
  }

  /** Round once, and its tail with it. */
  lash() {
    if (this.tied || this.spin || this.guns.to) return false;
    if (this.act) return this.later("lash");
    const start = { ...this.pose };
    const { split } = this;
    const { lup, rup, ...rest } = M.LASH;
    const out = split
      ? M.apart({ ...PLANT, ...rest }, BLADE("soar", "k"), BLADE("soar", "s"))
      : { ...PLANT, ...rest };
    const wound = {
      ...(split ? start : {}),
      y: 1.24,
      lean: 12,
      yaw: -26,
      chest: -30,
      face: 40,
      tbend: 60,
      tdown: -34,
      stiff: 0.4,
    };
    this.act = {
      which: "tail",
      side: 1,
      up: 0.24,
      down: 0.8,
      over: 1.15,
      open: 0.85,
      t: 0,
      all: true,
      hits: [
        [0.02, "wound"],
        [0.24, "lash"],
      ],
      at: track([
        [0, { ...start, lup: 0, rup: 0 }],
        [0.22, { ...wound, lup: 0, rup: 0 }],
        [0.34, { ...out, lup, rup }],
        [0.74, { ...out, lup, rup }],
        [
          1.0,
          { ...out, y: 1.2, lup: 0, rup: 0, lheel: 0, rheel: 20, stiff: 0 },
        ],
      ]),
    };
    return true;
  }

  /** Its cannons: up while the key is down, and when it is let go they fire. */
  aim(on) {
    const g = this.guns;
    if (on) {
      if (this.tied || this.spin) return false;
      if (this.act) this.act = null;
      g.to = 1;
      g.asked = false;
      if (g.rise < 0.05) this.tell("rise", { at: this.p });
      return true;
    }
    if (!g.to) return false;
    g.asked = true;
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
    site.keepOff?.(
      p,
      v,
      this.glides || this.darts ? 1.9 : 1.6,
      this.lift > 0.8,
    );
    // where something stands in its way it does not run on the spot
    const goes = v.x * Math.sin(this.yaw) + v.z * Math.cos(this.yaw);
    if (this.speed > goes + 0.6 && !this.guns.to)
      this.speed = mix(
        this.speed,
        Math.max(0, goes) + 0.6,
        1 - Math.exp(-dt * 5),
      );
    const floor = this.depth(p.x, p.z);
    this.floor = mix(this.floor ?? floor, floor, 1 - Math.exp(-dt * 3));
    this.fly(dt);
    this.gunnery(dt);
    this.round(dt);
    const to = (k, goal, up, down = up) =>
      (w[k] += (goal - w[k]) * (1 - Math.exp(-dt * (goal > w[k] ? up : down))));
    const fast = Math.hypot(v.x, v.z);
    to("march", clamp(fast / 1.2, 0, 1), 3.2, 2);
    to("skate", this.glides && !this.air ? 1 : 0, 6, 4);
    to("soar", this.air && !(this.crouched > 0) ? 1 : 0, 7, 9);
    to("dart", this.darts ? clamp(fast / 9, 0, 1) : 0, 4.5, 3.6);
    to("crouch", this.crouched > 0 || this.landed > 0 ? 1 : 0, 13, 3.6);
    to("split", this.split ? 1 : 0, 9);
    this.landed = Math.max(0, (this.landed ?? 0) - dt);
    const pose = this.stand(dt, fast);
    body.group.position.set(p.x, this.floor + this.lift, p.z);
    body.yaw = this.yaw;
    body.v.copy(v);
    body.loose = this.lift > 0.05 || !!this.spin;
    body.still = !!this.extra || (w.crouch > 0.3 && !this.air);
    body.update(dt, pose);
    body.group.updateMatrixWorld(true);
    this.burn(dt);
    this.wet(dt);
    const e = this.power;
    e.now += (e.to - e.now) * (1 - Math.exp(-dt * 2.4));
    this.u.power.value =
      e.now * (1 + 0.5 * (this.jet ?? 0) + 0.9 * this.guns.load);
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
        this.rise = 7;
        this.tell("leap", { at: this.p });
        this.splash(1.6, 3.8, 80);
      }
      return;
    }
    if (this.air) {
      // it climbs as long as it is told to; flying fast it sinks only a little
      if (this.push && !this.act?.dives) {
        const goal = Math.min(CLIMB, (HIGH - this.lift) * 1.5);
        this.rise += clamp(goal - this.rise, -15 * dt, 17 * dt);
      } else if (this.darts && this.lift > 1 && !this.act?.dives) {
        const goal = -Math.min(2.6, 0.4 + this.lift * 0.35);
        this.rise += clamp(goal - this.rise, -9 * dt, 16 * dt);
      } else if (this.act?.dives)
        this.rise = Math.max(-30, this.rise - 46 * dt);
      else this.rise = Math.max(-19, this.rise - 15 * dt);
      this.lift += this.rise * dt;
      // under the gate it keeps its head down, and higher up it goes over it
      const { x, z } = this.p;
      const high = this.lift > 10;
      const roof = high ? 99 : (this.site.roof?.(x, z) ?? 99);
      const sill = high ? (this.site.sill?.(x, z) ?? 0) : -99;
      const k = 1 - Math.exp(-dt * 9);
      if (this.lift > roof) {
        this.lift = mix(this.lift, roof, k);
        this.rise = Math.min(0, this.rise);
      } else if (this.lift < sill) {
        this.lift = mix(this.lift, sill, k);
        this.rise = Math.max(0, this.rise);
      }
      if (this.lift <= 0 && this.rise < 0) {
        const hard = -this.rise;
        this.lift = 0;
        this.rise = 0;
        this.air = this.push = this.darts = false;
        this.landed = 0.34;
        this.dip.v = -hard * 0.05;
        this.speed *= 0.4;
        this.v.multiplyScalar(0.4);
        this.tell("land", { at: this.p, hard });
        this.splash(2.2, clamp(hard * 0.34, 1.5, 6.4), 160);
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

  // round once: slowly first, and then its tail is everywhere at once
  round(dt) {
    const { spin } = this;
    if (!spin) return;
    spin.t += dt;
    const k = clamp(spin.t / spin.sec, 0, 1);
    this.yaw = spin.from + TAU * (k * k * (3 - 2 * k) * 0.6 + k * 0.4);
    if (k < 1) return;
    this.yaw = spin.from;
    this.body.was = this.yaw;
    this.spin = null;
    if (this.air) return;
    for (const s of ["L", "R"]) this.body.down(s);
    this.dip.v -= 0.5;
    this.tell("step", { at: this.p, hard: 1 });
  }

  // its cannons: up, out, full, and away with it
  gunnery(dt) {
    const g = this.guns;
    const slow = (k, to, sec) => clamp(to, k - dt / sec, k + dt / sec);
    g.rise = slow(g.rise, g.to, g.to ? RAISE : 0.75);
    g.out = slow(g.out, g.to && g.rise > 0.72 ? 1 : 0, 0.22);
    g.kick *= Math.exp(-dt * 6.5);
    if (g.wait > 0) {
      // one more look at what they did, and then back
      g.wait -= dt;
      if (g.wait <= 0) g.to = 0;
      return;
    }
    if (g.to && g.out >= 1 && !g.ready) {
      g.ready = true;
      this.tell("load", { at: this.p });
    }
    if (!g.to) {
      g.ready = false;
      g.load = slow(g.load, 0, 0.3);
      return;
    }
    if (!g.ready) return;
    g.load = Math.min(1, g.load + dt / FILL);
    if (!g.asked || g.load < 0.28) return;
    const k = g.load;
    Object.assign(g, { load: 0, asked: false, ready: false, kick: 0.6 + k });
    g.wait = 0.75 + 0.5 * k;
    this.v.x -= Math.sin(this.yaw) * (1.6 + 3 * k);
    this.v.z -= Math.cos(this.yaw) * (1.6 + 3 * k);
    this.tell("shot", { k });
  }

  // all its ways of holding itself, one laid over the other
  stand(dt, fast) {
    const { w, body, pose, dip, v } = this;
    const o = { ...PLANT };
    const over = (q, k) => {
      if (k > 0.001) for (const n in q) o[n] = mix(o[n], q[n], share(n, k));
    };
    over(M.TWIN, w.split);
    over(M.MARCH, ease(w.march));
    over(M.SKATE, w.skate);
    over(M.SOAR, w.soar);
    over(M.DART, w.dart);
    over(M.CROUCH, w.crouch);
    const g = this.guns;
    const armed = ease(g.rise);
    over(this.air ? AIMED : M.FIRE, armed);
    // its weight goes from one leg to the other
    const k =
      w.march * (1 - w.skate) * (1 - w.soar) * (1 - w.crouch) * (1 - armed / 2);
    const f = body.phase * TAU;
    const wave = Math.sin(f + 0.16);
    const reach = Math.cos(f - 2.95);
    o.x -= 0.07 * wave * k;
    o.y += (0.026 * Math.cos(2 * f - 2.76) - 0.016) * k;
    o.roll -= 2.4 * wave * k;
    o.yaw -= 7 * reach * k;
    o.chest += 12 * reach * k;
    o.tip += 1.6 * wave * k;
    o.nod -= 1.2 * Math.cos(2 * f - 2.4) * k;
    o.face -= 4 * reach * k;
    o.hz -= 0.36 * reach * k;
    o.hy += 0.06 * Math.abs(reach) * k;
    o.pz += 0.1 * reach * k;
    o.py += 0.02 * wave * k;
    o.tbend += 26 * wave * k;
    // it breathes: the engine under its armour never stands still
    const b = Math.sin(this.clock * 1.15);
    o.y += 0.008 * b;
    o.bend -= 0.7 * b;
    o.jaw += 1.6 + 1.6 * b;
    // into the turn, and back when it brakes
    const along = v.x * Math.sin(this.yaw) + v.z * Math.cos(this.yaw);
    const pull = clamp(
      ((along - (this.was ?? along)) / Math.max(dt, 1e-3)) * 0.9,
      -9,
      9,
    );
    this.was = along;
    this.lag = mix(this.lag ?? 0, pull, 1 - Math.exp(-dt * 5));
    o.lean += this.lag * (1 - w.soar) * (1 - armed);
    const bank = clamp((this.turning ?? 0) * (0.6 + fast * 0.9), -22, 22);
    this.bank = mix(this.bank, bank, 1 - Math.exp(-dt * 4));
    o.roll -= this.bank * Math.max(w.skate, w.soar * 0.7, w.dart * 1.5, 0.15);
    o.tip -= this.bank * 0.25 * w.skate;
    o.tbend -= this.bank * 1.4;
    // in the air its nose goes up and down with it
    o.lean -= clamp(this.rise, -9, 9) * 1.3 * w.soar * (1 - armed);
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
      const [a, c] = this.sees;
      o.chest += a * 0.3 * this.eyes;
      o.face = mix(o.face, a * 0.68, this.eyes);
      o.bend -= c * 0.22 * this.eyes;
      o.nod = mix(o.nod, -c * 0.75, this.eyes);
    }
    // where its cannons aim, and what a shot does to it
    if (armed > 0.001) {
      const up = this.sight.pitch / RAD;
      const aside = clamp(turnTo(this.yaw, this.sight.yaw) / RAD, -30, 30);
      o.chest += aside * 0.5 * armed;
      o.face += aside * 0.4 * armed;
      o.bend -= up * 0.25 * armed;
      o.nod -= up * 0.5 * armed;
      const level = clamp(90 - o.lean - o.bend - up, 18, 112);
      o.gun = mix(-8, level, ease((g.rise - 0.35) / 0.65));
      o.rise = ease(g.rise / 0.75);
      o.out = ease(g.out);
      o.z -= 0.16 * g.kick;
      o.lean -= 7 * g.kick;
      o.bend -= 6 * g.kick;
      o.out -= 0.45 * Math.min(1, g.kick * 0.8);
    }
    // on its shoulder the blade goes along with that
    const gone = Math.max(w.skate, w.soar, w.dart, w.crouch, w.split, armed);
    const rest = M.carry(o);
    for (const n in rest) o[n] = mix(rest[n], o[n], share(n, gone));
    // each hand its own blade: that goes along with its shoulders
    if (this.split || w.split > 0.01) this.hands(o);
    this.does(dt, o);
    const e = this.extra;
    if (e) {
      e.t += dt;
      const at = e.how(clamp(e.t / e.sec, 0, 1));
      let keep = 1;
      if (e.off !== undefined) {
        e.out += dt;
        keep = 1 - ease(e.out / e.off);
        if (e.out >= e.off) this.extra = null;
      }
      for (const n of NAMES) {
        const a = mix(e.from[n], e.pose[n] ?? PLANT[n], share(n, at));
        o[n] = mix(o[n], a, keep);
      }
    }
    Object.assign(pose, o);
    return pose;
  }

  // where both blades are, by what it does with the rest of itself
  hands(o) {
    const { w } = this;
    const all = [
      ["march", ease(w.march)],
      ["skate", w.skate],
      ["soar", Math.max(w.soar, w.dart)],
      ["crouch", w.crouch],
    ];
    const lay = (hand) =>
      M.BLADES.plant[hand].map((from, i) =>
        all.reduce(
          (at, [name, k]) =>
            at.map((v, j) => mix(v, M.BLADES[name][hand][i][j], k)),
          from,
        ),
      );
    const two = M.apart(o, lay("k"), lay("s"));
    Object.assign(o, two);
  }

  // what it does comes over how it stands
  does(dt, o) {
    const { act } = this;
    if (!act) return;
    act.t += dt;
    // from the air it comes down with the blade over its head, and strikes as it lands
    if (act.dives) {
      const far = -this.rise * (act.down - act.up);
      if (this.air && this.lift > far) act.t = Math.min(act.t, act.up + 0.02);
      else act.dives = false;
    }
    while (act.hits.length && act.t >= act.hits[0][0]) {
      const [, what] = act.hits.shift();
      if (what === "apart") this.split = true;
      else if (what === "one") {
        // from here on nothing of how it stood with two blades is left
        this.split = false;
        this.w.split = 0;
      } else if (what === "lash")
        this.spin = { t: 0, sec: 0.6, from: this.yaw };
      const { side, kind, heavy = false, which } = act;
      this.tell(what, { at: this.p, side, kind, heavy, which });
    }
    const all = act.at(Math.min(act.t, act.over));
    const out = ease((act.t - act.over + 0.1) / 0.42);
    const skip = !act.all && (this.air || this.glides) ? LEGS : [];
    for (const n in all)
      if (n in o && !skip.includes(n)) o[n] = mix(all[n], o[n], out);
    if (act.then && act.t > act.down + (act.heavy ? 0.14 : 0.1)) {
      this.act = null;
      Object.assign(this.pose, o);
      this[act.then]();
    } else if (act.t > act.over + 0.34) {
      this.act = null;
    }
  }

  /** Which of its edges cut just now. */
  get cuts() {
    const { act } = this;
    const on = !!act && act.t > act.up && act.t < act.down + 0.14;
    const is = (which) =>
      on && (act.which === which || (act.which === "both" && which !== "tail"));
    return { tool: is("tool"), katana: is("katana"), tail: is("tail") };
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
    const legs = this.lift < 1.7;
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
    // its blades cut it, and the end of its tail
    const cut = (name, wide, far) => {
      if (!Titan.cross(a, b, at)) return;
      const [vx, vz] = mark(name, at.x, at.z);
      const fast = Math.hypot(vx, vz);
      water.stir(at.x, at.z, wide, vx, vz, clamp(fast / 5, 0, 1) * 0.8);
      if (fast > 2 && Math.random() < dt * fast * far)
        spray.splash(at.x, at.z, 0.15, 0.1 + fast * 0.06, 2, [
          vx * 0.5,
          vz * 0.5,
        ]);
    };
    this.body.edge(a, b);
    cut("tool", 0.3, 4);
    if (this.split) {
      this.body.quick(a, b);
      cut("katana", 0.2, 4);
    }
    a.setFromMatrixPosition(parts.tail6.matrixWorld);
    this.body.sting(c, b);
    cut("tail", 0.34, 3);
    // round and round: it throws the water up all about
    if (this.spin && !this.air) {
      const [vx, vz] = mark("lash", b.x, b.z);
      const fast = Math.hypot(vx, vz);
      water.stir(b.x, b.z, 0.8, vx * 0.7, vz * 0.7, 1.4, 6);
      this.owed = (this.owed ?? 0) + dt * 260 * clamp(fast / 14, 0, 1);
      while (this.owed > 1) {
        this.owed--;
        const k = Math.random();
        const [x, z] = [mix(a.x, b.x, k), mix(a.z, b.z, k)];
        const [ox, oz] = [x - this.p.x, z - this.p.z];
        const l = Math.hypot(ox, oz) || 1;
        const out = 3 + 5 * Math.random();
        spray.fan(
          x,
          z,
          (ox / l) * out + vx * 0.25,
          1.6 + 3.6 * Math.random(),
          (oz / l) * out + vz * 0.25,
        );
      }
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
        "tail3",
        "tail6",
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

const BLADE = (how, hand) => M.BLADES[how][hand];
/** Its cannons in the air: its legs stay as they are. */
const AIMED = Object.fromEntries(
  Object.entries(M.FIRE).filter(([n]) => !LEGS.includes(n) && n !== "tdown"),
);
