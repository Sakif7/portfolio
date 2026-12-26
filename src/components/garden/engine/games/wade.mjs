// Into the big machine down in the hall, and out into the lake with it. There
// it wades, glides and leaps wherever the visitor steers it. Seven stone
// lanterns stand in the water; only something of its size can light them. When
// all of them burn, the great gate answers.
import * as THREE from "three";
import { ASLEEP } from "../hall.mjs";
import { Dragon } from "../dragon.mjs";
import { Arc } from "./flair.mjs";
import { ease } from "./keys.mjs";
import { Surge } from "./surge.mjs";
import { GLIDE, PLANT, SIZE, SUNK, Titan } from "./titan.mjs";

const { Vector3: V } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mix = (a, b, k) => a + (b - a) * k;
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const NEAR = 10.5; // from here it can reach a lantern
/** Where it comes up: in the west, the gate and the moon before it. */
const RISE = { x: -30, z: 8.5, yaw: Math.PI / 2 };
/** Where it stands when the gate answers. */
const WATCH = { x: -19, z: -2.5, yaw: Math.PI / 2 };

export default class Wade {
  constructor(tools) {
    this.k = tools;
    this.at = "lake";
    /** The keys and the mouse steer, as they do on foot. */
    this.roam = true;
    this.cam = { yaw: RISE.yaw, pitch: 0.1, far: 13.5, idle: 9 };
    this.eye = { p: new V(), to: new V(), fov: 44 };
    this.soft = 0;
    this.ask = { x: 0, z: 0, fast: false };
    /** What the visitor has tried already: that needs no words any more. */
    this.tried = [];
  }

  async ready() {
    this.kit ??= await this.k.kits.limbs("giant");
    this.way = this.k.reach("lake");
    this.way.catch(() => {});
    this.k.sound.bring("lake");
  }

  start() {
    const { hall, mover, walker, face } = this.k;
    this.clock = this.t = 0;
    this.phase = "in";
    this.free = false;
    this.near = null;
    this.ease = null;
    // he stands before it and looks up
    const p = hall.dock(0.25, -2.75);
    mover.place(p.x, p.z, hall.heading(0));
    mover.aim = null;
    walker.show(false);
    walker.first = true;
    face.base = "focused";
    this.view = "below";
    this.script = this.course();
    this.tell({ phase: "in", lit: this.k.lit.length, near: null });
  }

  /** He sits inside, once it is dark. */
  get hides() {
    return this.phase !== "in";
  }

  /** What he looks at: its face. */
  get gaze() {
    return this.phase === "in"
      ? (this.v6 ??= this.k.hall.dock(0, -0.5, 6.1))
      : null;
  }

  stop() {
    this.script = null;
    this.k.hall.rests.value = ASLEEP;
    this.k.face.base = "serious";
    this.titan?.show(false);
    this.k.him.lamp.wide = null;
    this.k.sound.machine(0, 0, 0, 0);
    this.k.out?.();
  }

  dispose() {
    this.titan?.dispose();
    this.arc?.dispose();
    this.dragon?.dispose();
    this.titan = this.arc = this.surge = this.dragon = null;
  }

  tell(news) {
    this.k.tell({ id: "titan", ...news });
  }

  // ---- keys

  key(name) {
    const { titan } = this;
    if (this.phase === "rite" || this.phase === "end") {
      // it can be skipped
      if (["e", "enter", "jump", "cut", "use"].includes(name)) this.over = true;
      return name !== "cut";
    }
    if (!this.free || !titan) return name === "e" || name === "jump";
    if (name === "jump") {
      if (titan.leap()) this.learn("leap");
      return true;
    }
    if (name === "cut") {
      if (titan.strike()) this.learn("blow");
      return true;
    }
    if (name === "e" || name === "use") {
      if (this.near !== null) this.script = this.light(this.near);
      return true;
    }
    return false;
  }

  /** It knows how to do that now. */
  learn(what) {
    if (this.tried.includes(what)) return;
    this.tried = [...this.tried, what];
    this.tell({ phase: this.phase, tried: this.tried });
  }

  /** What the controls say: once a frame. */
  drive(go, dt) {
    const { cam, ask } = this;
    if (go.turn[0] || go.turn[1]) {
      cam.yaw -= go.turn[0];
      cam.pitch = clamp(cam.pitch + go.turn[1], -0.16, 0.85);
      cam.idle = 0;
    } else cam.idle += dt;
    cam.far = clamp(cam.far * go.zoom, 9, 22);
    const s = Math.sin(cam.yaw);
    const c = Math.cos(cam.yaw);
    ask.x = go.y * s - go.x * c;
    ask.z = go.y * c + go.x * s;
    ask.fast = go.pace === "sprint";
    if (this.titan && !this.k.down("Space") && !go.jump)
      this.titan.push = false;
  }

  // ---- the course of it

  *wait(sec) {
    let t = 0;
    while (t < sec) t += yield;
  }

  *black(change) {
    let done = false;
    this.k.veil(() => {
      change();
      done = true;
    });
    while (!done) yield;
  }

  *course() {
    let there = false;
    let failed = false;
    this.way.then(
      () => (there = true),
      () => (failed = true),
    );
    yield* this.wakes();
    // the lake is fetched while he climbs in; if that takes longer, he waits in the dark
    if (!there && !failed) yield* this.black(() => (this.phase = "climb"));
    while (!there && !failed) yield;
    if (failed) return this.k.leave();
    yield* this.black(() => this.arrive());
    yield* this.rises();
    this.begin();
  }

  // down in the hall: its lamps go on, one flicker after the other
  *wakes() {
    const { sound, hall, calm, shake } = this.k;
    const { rests } = hall;
    yield* this.wait(0.7);
    sound.play("power", { loud: -14, rate: 0.62 });
    const from = rests.value;
    let t = 0;
    let shown = false;
    while (t < 3.5) {
      t += yield;
      const k = clamp(t / 2.6, 0, 1);
      const flick = calm
        ? 1
        : 0.72 + 0.28 * Math.sign(Math.sin(t * 41) * Math.sin(t * 17) + 0.35);
      rests.value = mix(from, 1.75, k * k) * (k < 0.8 ? flick : 1);
      if (!shown && t > 1.5) {
        shown = true;
        this.view = "face";
        this.t = 0;
        sound.play("servo", { loud: -15, rate: 0.5 });
        shake(0.4);
      }
    }
  }

  // out of the hall, into the lake: nobody sees it
  arrive() {
    const { k } = this;
    k.enter("lake");
    this.site = k.here();
    this.titan ??= new Titan(this.site, this.kit, (what, d) =>
      this.noise(what, d),
    );
    this.surge ??= new Surge(this.site);
    this.arc ??= new Arc(this.site.world.scene, {
      tone: [1, 0.34, 0.22],
      keep: 0.2,
      many: 90,
      fine: 3,
      k: 0.7,
    });
    const { titan } = this;
    titan.show(true);
    titan.place(RISE.x, RISE.z, RISE.yaw, { lift: -5.6, pose: SUNK });
    titan.extra = {
      pose: SUNK,
      sec: 0.01,
      how: ease,
      t: 1,
      from: { ...PLANT, ...SUNK },
    };
    titan.power.now = titan.power.to = 0;
    titan.held = true;
    k.him.lamp.wide = { mid: titan.p.clone(), half: 7.5 };
    Object.assign(this.cam, { yaw: RISE.yaw, pitch: 0.1, idle: 9 });
    this.phase = "rise";
    this.view = "deep";
    this.t = 0;
    const { name, meaning } = this.kit;
    this.tell({ phase: "rise", name, meaning, tried: this.tried });
  }

  *rises() {
    const { titan } = this;
    const { sound } = this.k;
    yield* this.wait(1.1);
    this.up = { t: 0, sec: 4.2, from: titan.lift };
    titan.power.to = 1;
    sound.play("power", { loud: -19, rate: 0.55, air: 1.2 });
    yield* this.wait(1.2);
    sound.play("wave", { loud: -15, rate: 0.8, air: 1 });
    sound.play("groan", { loud: -18, air: 1.2 });
    yield* this.wait(1.1);
    sound.play("pour", { loud: -17, air: 0.8 });
    yield* this.wait(0.8);
    titan.hold(PLANT, 2.2);
    sound.play("servo", { loud: -17, rate: 0.5, air: 1.2 });
    yield* this.wait(2.1);
    titan.hold(null, 1.2);
    yield* this.wait(0.5);
  }

  begin() {
    this.phase = "free";
    this.free = true;
    this.view = null;
    this.ease = {
      t: 0,
      sec: 1.6,
      p: this.eye.p.clone(),
      to: this.eye.to.clone(),
      fov: this.eye.fov,
    };
    this.tell({ phase: "free" });
  }

  /** The blade's hot tip goes into a lantern. */
  *light(i) {
    const { titan, site } = this;
    this.free = false;
    this.near = null;
    this.tell({ phase: "light", near: null });
    const l = site.lanterns[i];
    const from = new V(titan.p.x - l.at.x, 0, titan.p.z - l.at.z).normalize();
    const reach = titan.body.length;
    const far = reach + 0.66 * SIZE - 0.2;
    const goal = new V(l.at.x + from.x * far, 0, l.at.z + from.z * far);
    const yaw = Math.atan2(-from.x, -from.z);
    this.lead = { goal, yaw };
    let t = 0;
    while (
      t < 5 &&
      (Math.hypot(goal.x - titan.p.x, goal.z - titan.p.z) > 0.5 ||
        Math.abs(turnTo(titan.yaw, yaw)) > 0.12)
    )
      t += yield;
    this.lead = { goal, yaw, stand: true };
    this.view = "light";
    this.look_ = { l, from, t: 0 };
    titan.hold(this.reachTo(l.at, 0.5), 0.9);
    titan.heat = 1;
    const { sound } = this.k;
    sound.play("servo", { loud: -19, rate: 0.62 });
    sound.play("steam", { loud: -21, at: 0.25 });
    yield* this.wait(1.0);
    titan.hold(this.reachTo(l.at, 1), 0.8);
    yield* this.wait(0.95);
    site.kindle(i);
    site.spray.embers(l.at, 70, 0.4, 2.6);
    if (!this.k.lit.includes(i)) this.k.lit.push(i);
    sound.play("ignite", { loud: -14, air: 0.8 });
    sound.toll(this.k.lit.length - 1);
    this.tell({ phase: "light", lit: this.k.lit.length, lantern: i });
    yield* this.wait(1.1);
    titan.heat = 0;
    titan.hold(this.reachTo(l.at, 0.2), 1.0);
    yield* this.wait(1.0);
    titan.hold(null, 1);
    this.lead = null;
    yield* this.wait(0.4);
    if (this.k.lit.length >= site.lanterns.length) yield* this.rite();
    else this.begin();
  }

  /** All seven burn: the great gate answers. */
  *rite() {
    const { titan, site } = this;
    const dragon = (this.dragon ??= new Dragon(site));
    yield* this.black(() => {
      titan.place(WATCH.x, WATCH.z, WATCH.yaw);
      titan.heat = 0;
      this.phase = "rite";
      this.view = "gate";
      this.t = 0;
      this.tell({ phase: "rite", near: null });
    });
    this.over = false;
    yield* this.wait(1.2);
    dragon.start();
    this.k.sound.rite(0);
    titan.watch = dragon.at;
    const [near, past] = [dragon.passes(12.35), dragon.passes(14.7)];
    let last = "gate";
    while (dragon.phase && !this.over) {
      const { far } = dragon;
      this.view = far > past ? "moon" : far > near ? "above" : "gate";
      if (this.view !== last) {
        last = this.view;
        this.t = 0;
      }
      yield;
    }
    if (!this.over) {
      this.tell({ phase: "end" });
      yield* this.wait(6);
    }
    yield* this.black(() => {
      dragon.stop();
      titan.watch = null;
      this.cam.yaw = titan.yaw;
      this.cam.pitch = 0.1;
      this.begin();
      this.ease = null;
    });
  }

  // what happens on its way
  answers(what) {
    const { site, k } = this;
    if (what === "leap") k.sound.play("wave", { loud: -17, rate: 1.5, air: 1 });
    if (what === "gate") {
      for (const l of site.lanterns) l.t = 0;
      k.shake(0.8);
      k.sound.rite(1);
    }
  }

  /** How it holds its blade so that the tip comes to a point. k: how far out. */
  reachTo(at, k) {
    const { titan } = this;
    const s = Math.sin(titan.yaw);
    const c = Math.cos(titan.yaw);
    const [dx, dz] = [at.x - titan.p.x, at.z - titan.p.z];
    // that point in the machine's own measure
    const to = new V(
      (dx * c - dz * s) / SIZE,
      (at.y - titan.floor) / SIZE,
      (dx * s + dz * c) / SIZE,
    );
    const hand = new V(-0.2, mix(1.5, 1.42, k), mix(0.36, 0.66, k));
    const way = to.clone().sub(hand);
    way.y += (1 - k) * 1.1;
    way.normalize();
    return {
      ...PLANT,
      y: 1.1,
      lean: mix(2, 9, k),
      bend: mix(0, 5, k),
      yaw: -14,
      chest: mix(-16, -8, k),
      face: 24,
      nod: 6,
      lx: 0.26,
      lz: 0.24,
      lyaw: 4,
      rx: -0.28,
      rz: -0.3,
      ryaw: -24,
      px: hand.x,
      py: hand.y,
      pz: hand.z,
      ax: way.x,
      ay: way.y,
      az: way.z,
      two: 0,
      hx: 0.52,
      hy: 1.0,
      hz: -0.05,
    };
  }

  // ---- once a frame

  update(dt) {
    this.clock += dt;
    this.t = (this.t ?? 0) + dt;
    if (this.script?.next(dt).done) this.script = null;
    const { titan, ask, lead } = this;
    if (!titan || this.k.here() !== this.site) return;
    const { up } = this;
    if (up) {
      up.t += dt;
      const k = ease(up.t / up.sec);
      titan.lift = mix(up.from, 0, k);
      this.churn(dt, k);
      if (up.t >= up.sec) {
        this.up = null;
        titan.held = false;
        for (const s of ["L", "R"]) titan.body.down(s);
      }
    }
    if (this.free) {
      titan.steer(dt, ask);
      if (Math.hypot(titan.v.x, titan.v.z) > 2.4)
        this.learn(titan.glides && titan.speed > 9 ? "glide" : "go");
    } else if (lead) {
      const [x, z] = [lead.goal.x - titan.p.x, lead.goal.z - titan.p.z];
      const far = Math.hypot(x, z);
      if (far > 0.5 && !lead.stand)
        titan.steer(dt, {
          x: (x / far) * Math.min(1, far * 0.4),
          z: (z / far) * Math.min(1, far * 0.4),
        });
      else {
        titan.speed *= Math.exp(-dt * 5);
        titan.v.multiplyScalar(Math.exp(-dt * 5));
        titan.yaw += clamp(turnTo(titan.yaw, lead.yaw) * 2.4, -0.9, 0.9) * dt;
      }
    } else titan.steer(dt, { x: 0, z: 0 });
    titan.update(dt);
    this.site.floats.part(titan.p.x, titan.p.z, 3.4, titan.v.x, titan.v.z);
    this.surge.update(dt);
    this.dragon?.update(dt, (what) => this.answers(what));
    this.hum();
    // the arc of its blade, while that is quick
    const a = (this.v4 ??= new V());
    const b = (this.v5 ??= new V());
    titan.body.edge(a, b);
    const quick = this.tip && dt > 0 ? b.distanceTo(this.tip) / dt : 0;
    (this.tip ??= new V()).copy(b);
    const { blow } = titan;
    this.arc.update(
      dt,
      !!blow && blow.t > blow.up && blow.t < blow.down + 0.2 && quick > 9,
      a,
      b,
    );
    this.k.him.lamp.wide.mid.set(titan.p.x, 2.2, titan.p.z);
    // which lantern it could light
    let near = null;
    if (this.free && !titan.air && !titan.glides) {
      let least = NEAR;
      for (const l of this.site.lanterns) {
        const far = Math.hypot(l.at.x - titan.p.x, l.at.z - titan.p.z);
        if (!l.lit && far < least) [near, least] = [l.i, far];
      }
    }
    if (near !== this.near) {
      this.near = near;
      this.tell({ phase: this.phase, near });
    }
  }

  // the water boils where it comes up, and runs off it
  churn(dt, k) {
    const { water, spray } = this.site;
    const { p } = this.titan;
    const wild = Math.sin(Math.PI * clamp(k * 1.1, 0, 1));
    water.stir(p.x, p.z, 1.7, 0, 0, 0.4 + 2 * wild, 4 * wild);
    for (let i = 0; i < 4; i++) {
      const a = Math.random() * 6.28;
      const r = 0.6 + Math.random() * 1.3;
      water.stir(
        p.x + Math.cos(a) * r,
        p.z + Math.sin(a) * r,
        0.45,
        0,
        0,
        2 * wild,
        (Math.random() - 0.5) * 60 * wild,
      );
    }
    if (Math.random() < dt * 16 * wild)
      spray.splash(p.x, p.z, 1.1, 0.7 * wild + 0.2, 12);
    this.titan.u.damp_.value = 1;
  }

  // ---- the lens

  look(dt) {
    const { eye, titan, cam } = this;
    if (this.phase === "in" || this.phase === "climb") return this.before();
    if (!titan || this.k.here() !== this.site) return eye;
    const { p } = titan;
    const to = (this.v1 ??= new V());
    const at = (this.v2 ??= new V());
    const at2 = (this.v8 ??= new V());
    let { fov } = eye;
    if (this.view === "deep") {
      const s = this.t;
      const k = ease((s - 1.5) / 4.5);
      at.set(p.x + 10.5 - 0.5 * k, 0.75 + 0.35 * k, p.z + 5.6 - 1.4 * k);
      to.set(p.x, mix(0.7, 3.1, ease((s - 1) / 3.4)), p.z);
      fov = mix(38, 42, k);
    } else if (
      this.view === "gate" ||
      this.view === "above" ||
      this.view === "moon"
    ) {
      const s = this.t;
      const d = this.dragon?.at;
      const seen = !!this.dragon?.phase;
      if (this.view === "gate") {
        // behind the machine, low over the water; the moon stands in the gate
        at.set(-34 - 0.1 * s, 1.3 + 0.05 * s, 9.6);
        to.set(-2, 6.6, -2.6);
        if (seen) to.lerp(at2.set(d.x, clamp(d.y, 3, 22), d.z), 0.3);
        fov = 46;
      } else if (this.view === "above") {
        at.set(p.x + 8.4, 1.0, p.z + 5.2 + 0.15 * s);
        to.set(p.x - 1, 6.4, p.z);
        if (seen) to.lerp(at2.copy(d), 0.28);
        fov = 60;
      } else {
        at.set(p.x - 18.5, 1.5, p.z + 3.5);
        to.set(4, 12, 1);
        if (seen) to.lerp(at2.copy(d), 0.36);
        fov = 56 - 8 * ease(s / 6);
      }
      // it follows, but not at once
      const k = s < dt * 1.5 ? 1 : 1 - Math.exp(-dt * 2.6);
      this.seen = (this.seen ?? to.clone()).lerp(to, k);
      if (k === 1) this.seen.copy(to);
      to.copy(this.seen);
    } else if (this.view === "light") {
      const { l, from } = this.look_;
      const s = (this.look_.t += dt);
      const side = new V(from.z, 0, -from.x);
      at.copy(l.at)
        .addScaledVector(from, 1.5 - 0.1 * s)
        .addScaledVector(side, 8.6 - 0.12 * s);
      at.y = 1.7 + 0.1 * s;
      to.copy(l.at).addScaledVector(from, 2.9);
      to.y = 2.9;
      fov = 42;
    } else {
      const fast = Math.hypot(titan.v.x, titan.v.z);
      // when nobody looks about it goes behind the machine by itself
      if (cam.idle > 1.4 && fast > 1) {
        const off = turnTo(cam.yaw, titan.yaw);
        if (Math.abs(off) < 2.5) cam.yaw += off * (1 - Math.exp(-dt * 0.8));
      }
      const wild = titan.w.skate;
      const far = cam.far + 2.4 * wild + 1.5 * titan.w.soar;
      const c = Math.cos(cam.pitch);
      const high = (cam.high = mix(
        cam.high ?? 0,
        titan.lift,
        1 - Math.exp(-dt * 6),
      ));
      to.set(
        p.x + titan.v.x * 0.12,
        titan.floor + 4.85 + high * 0.86,
        p.z + titan.v.z * 0.12,
      );
      // a little to its side, so that the way ahead is free
      const [sx, sz] = [-Math.cos(cam.yaw), Math.sin(cam.yaw)];
      to.x += sx * 1.1;
      to.z += sz * 1.1;
      at.set(
        to.x - Math.sin(cam.yaw) * c * far,
        to.y + Math.sin(cam.pitch) * far,
        to.z - Math.cos(cam.yaw) * c * far,
      );
      at.y = Math.max(at.y, 0.65);
      fov = mix(44, 57, wild * clamp(fast / 12, 0, 1));
      fov = mix(eye.fov, fov, 1 - Math.exp(-dt * 3));
    }
    const e = this.ease;
    if (e) {
      e.t += dt;
      const k = ease(e.t / e.sec);
      eye.p.lerpVectors(e.p, at, k);
      eye.to.lerpVectors(e.to, to, k);
      eye.fov = mix(e.fov, fov, k);
      if (e.t >= e.sec) this.ease = null;
    } else {
      eye.p.copy(at);
      eye.to.copy(to);
      eye.fov = fov;
    }
    return eye;
  }

  // down in the hall: past him, up at it; then its face
  before() {
    const { eye, t } = this;
    const { hall } = this.k;
    const s = ease(t / 5);
    if (this.view === "face") {
      eye.p.copy(hall.dock(-1.75 + 0.3 * s, -2.5 - 0.1 * s, 4.75 + 0.15 * s));
      eye.to.copy(hall.dock(0, 0, 5.75));
      eye.fov = 40;
    } else {
      eye.p.copy(hall.dock(1.75, -5.1 + 0.3 * s, 0.52 + 0.1 * s));
      eye.to.copy(hall.dock(-0.1, 0, 3.7 + 0.5 * s));
      eye.fov = 54;
    }
    return eye;
  }

  /** What the lens has to see whatever stands before it, and how big that is. */
  get chest() {
    if (!this.free || !this.titan || this.k.here() !== this.site) return null;
    const { p, floor, lift } = this.titan;
    return (this.v3 ??= new V()).set(p.x, floor + lift + 3.6, p.z);
  }
  big = 4.2;

  /** Where the words beside a lantern go. */
  lay(el, camera, W, H) {
    const child = el.children[0];
    const l = this.near === null ? null : this.site?.lanterns[this.near];
    if (!child || !l) return;
    const v = (this.v7 ??= new V())
      .set(l.at.x, l.at.y + 1.1 * l.k * 0.55, l.at.z)
      .project(camera);
    const x = clamp((v.x * 0.5 + 0.5) * W, 90, W - 260);
    const y = clamp((-v.y * 0.5 + 0.5) * H, 110, H - 110);
    child.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  }

  get focus() {
    return this.titan ? this.v1 : null;
  }

  // ---- what is heard

  noise(what, { hard = 1, side = 0, kind = 0 }) {
    const { sound, shake } = this.k;
    const { titan } = this;
    const play = (name, loud, o = {}) =>
      sound.play(name, { loud, air: 0.7, ...o });
    if (what === "step") {
      play("wade", -25 + 7 * hard, { rate: 0.95 });
      if (Math.random() < 0.3) play("groan", -37, { rate: 1.2 });
      shake(0.22 * hard);
    } else if (what === "boost") play("boost", -15);
    else if (what === "crouch") play("servo", -19, { rate: 0.6 });
    else if (what === "leap") {
      play("boost", -14, { rate: 1.12 });
      play("wave", -19, { rate: 1.15 });
      shake(0.5);
    } else if (what === "land") {
      play("wave", -13 + clamp((hard - 9) * 0.5, -3, 3), { air: 1 });
      play("groan", -23);
      shake(1);
      // a blow on the way down lands with it
      if (titan.blow?.kind === 2) this.send(0);
    } else if (what === "wind") play("servo", -21, { rate: 0.72 });
    else if (what === "blow") {
      play("heavy", kind === 2 ? -11 : -13, { rate: 0.66 });
      if (titan.air) return;
      this.send(side);
      shake(kind === 2 ? 0.9 : 0.35);
    }
  }

  /** The water goes where its blade went. */
  send(side) {
    const { p, yaw } = this.titan;
    this.surge.send(p.x, p.z, yaw, side);
    this.k.sound.play(side ? "surge" : "wave", {
      loud: side ? -18 : -15,
      at: 0.06,
      air: 0.8,
    });
  }

  // its engine, its thrusters, and the nearest lantern that burns
  hum() {
    const { titan, site } = this;
    const { sound, camera } = this.k;
    let fire = 0;
    for (const l of site.lanterns)
      if (l.lit)
        fire = Math.max(fire, 1 - l.at.distanceTo(camera.position) / 22);
    sound.machine(
      titan.power.now,
      titan.jet ?? 0,
      clamp(titan.speed / GLIDE, 0, 1),
      fire,
    );
  }
}
