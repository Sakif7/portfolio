// Out on the lake in the rowing boat: he stands at its stern with both hands on
// the long oar. When it lies still he can write something on a paper lantern
// and let it swim, or go ashore on the islet and sit under the old cherry tree.
// Nothing can be won here.
import * as THREE from "three";
import { aimed, Hands, turned } from "../../hero/hands.mjs";
import { FLOOR } from "../boat.mjs";
import { PAPER } from "../floats.mjs";

const { Vector3: V } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mix = (a, b, k) => a + (b - a) * k;
const soft = (x) => {
  const k = clamp(x, 0, 1);
  return k * k * (3 - 2 * k);
};
const D2R = Math.PI / 180;
export const moves = "boat";

/** Where he stands to row, and how far he is turned to its left side. */
const STAND = { a: -1.735, b: -0.07, turn: 42 };
/** Seconds of one stroke in his move (see boat.mjs for how fast it goes). */
const STROKE = 2.4;
/** Where his hands are on the oar, from its peg. */
const GRIPS = { r: 1.37, l: 1.07 };
/** Where he kneels to put a lantern on the water: at its left edge. */
const KNEEL = { a: -0.45, b: 0.06, turn: 90 };
/** Seconds into that move when it swims. */
const FREE = 1.72;
/** Closer than this to the jetty or the islet he can go ashore. */
const NEAR = { jetty: 4.6, islet: 3.4 };
/** How much there's room for on one lantern. */
export const ROOM = 60;

export default class Row {
  constructor(tools) {
    this.k = tools;
    this.at = "lake";
    this.eye = { p: new V(), to: new V(), fov: 46 };
    this.cam = { yaw: 0, pitch: 0.2, far: 5.6, idle: 9 };
    this.ask = { x: 0, z: 0, fast: false };
    const hands = (this.hands = new Hands(tools.walker));
    this.fists = {
      r: hands.round("r", 0.019, 20),
      l: hands.round("l", 0.021, 20),
    };
    /** How the oar is rolled in each fist: chosen when he first takes it. */
    this.rolls = null;
    this.oar = { hands: (dt) => this.hold(dt) };
    this.lamp = { hands: (dt) => this.carry(dt) };
    /** What the visitor has done before needs no words any more. */
    this.tried = [];
    this.small = { at: new V(), tone: new V(1, 0.63, 0.34), k: 0 };
  }

  get site() {
    return this.k.here();
  }

  /** The keys and the mouse steer, as they do on foot. */
  get roam() {
    return this.phase === "row" || this.phase === "rest";
  }

  start() {
    const { boat } = this.site;
    boat.place(boat.berth.x, boat.berth.z, boat.berth.yaw);
    this.k.him.lamp.wide = { mid: boat.p, half: 4.2 };
    this.site.light.glows.push(this.small);
    this.k.face.base = "calm";
    Object.assign(this.cam, {
      yaw: boat.yaw,
      pitch: 0.2,
      far: 5.6,
      idle: 9,
      side: 0,
    });
    this.away = false;
    this.aboard();
    this.k.sound.afloat(1);
    // the brushes for what is written on the lanterns
    void this.site.floats.brush(this.k.brush);
  }

  stop() {
    const { site, k } = this;
    this.script = null;
    site.floats.held.visible = false;
    site.water.u.koiK.value.x = 0;
    this.guest = null;
    site.light.glows = site.light.glows.filter((g) => g !== this.small);
    site.boat.moor();
    k.him.lamp.wide = null;
    k.face.base = "serious";
    k.mover.lift = null;
    k.walker.pose(null);
    // out of it he stands on the jetty again
    k.mover.place(...site.ashore);
    k.sound.afloat(0);
  }

  dispose() {}

  tell(news) {
    this.k.tell({ id: "boat", phase: this.phase, ...news });
  }

  // ---- what he does

  /** At the oar. */
  aboard() {
    const { walker } = this.k;
    this.phase = "row";
    this.k.roams(true);
    this.near = null;
    this.hands.swing = { l: null, r: null };
    walker.begin("scull_rest", 0);
    walker.act.fit = this.oar;
    walker.act.of = () => {
      const { pull } = this.site.boat;
      return [
        ["scull_rest", 1 - pull],
        ["scull", pull],
      ];
    };
    this.tell({ near: null, tried: this.tried, room: ROOM });
  }

  key(name) {
    if (this.phase === "row") {
      if (name !== "e" && name !== "use") return false;
      if (this.near === "jetty") this.k.leave();
      else if (this.near === "islet") this.black(() => this.sit());
      else if (this.near === "lantern") this.black(() => this.kneel());
      return true;
    }
    if (this.phase === "rest") {
      if (name === "e" || name === "use" || name === "jump") this.back();
      return true;
    }
    return true;
  }

  /** One step back, if there is one: true, unless he is at the oar. */
  back() {
    if (this.phase === "row") return false;
    if (this.phase === "rest" || this.phase === "write")
      this.black(() => {
        this.site.floats.held.visible = false;
        this.aboard();
      });
    return true;
  }

  black(change) {
    this.k.veil(change);
  }

  learn(what) {
    if (this.tried.includes(what)) return;
    this.tried = [...this.tried, what];
    this.tell({ tried: this.tried });
  }

  /** Down on one knee, a new lantern in his hands. */
  kneel() {
    const { walker } = this.k;
    const { floats } = this.site;
    this.phase = "write";
    // now the keys are letters
    this.k.roams(false);
    this.t = 0;
    this.sign = Math.floor(Math.random() * 8);
    floats.say("");
    floats.u.alone.value.y = this.sign;
    floats.held.visible = true;
    this.hands.swing = { l: null, r: null };
    walker.begin("float_hold", 0);
    walker.act.fit = this.lamp;
    this.tell({ near: null });
  }

  /** What the visitor writes, letter by letter. */
  write(text) {
    if (this.phase !== "write") return;
    this.words = text.slice(0, ROOM);
    this.site.floats.say(this.words);
  }

  /** And over the edge with it. */
  set() {
    if (this.phase !== "write" || !this.words?.trim()) return false;
    this.phase = "set";
    this.t = 0;
    this.swims = null;
    this.k.walker.begin("float_set", 0.25);
    this.k.walker.act.fit = this.lamp;
    this.k.sound.play("cloth", { loud: -30 });
    this.tell({});
    return true;
  }

  /** On the bench under the old cherry tree. */
  sit() {
    const { walker, mover, sound } = this.k;
    this.phase = "rest";
    this.t = 0;
    const { boat, places } = this.site;
    // the boat waits at the bank
    const [ix, iy, r] = places.islet;
    const dx = boat.p.x - ix;
    const dz = boat.p.z + iy;
    const l = Math.hypot(dx, dz) || 1;
    boat.place(
      ix + (dx / l) * (r + 1.9),
      -iy + (dz / l) * (r + 1.9),
      Math.atan2(-dx, -dz),
    );
    // the bench: where it is, how high the ground is there, which way it looks
    const [x, y, ground, turn] = places.bench;
    mover.lift = ground;
    mover.p.set(x, ground, -y);
    mover.yaw = Math.PI + turn;
    walker.begin("bench", 0);
    Object.assign(this.cam, { yaw: 3.1, pitch: 0.05, idle: 0, far: 4 });
    this.k.face.base = "calm";
    sound.play("cloth", { loud: -34 });
    this.tell({ near: null });
  }

  // ---- once a frame

  /** What the controls say. */
  drive(go) {
    const { cam, ask } = this;
    if (go.turn[0] || go.turn[1]) {
      cam.yaw -= go.turn[0];
      cam.pitch = clamp(cam.pitch + go.turn[1], -0.05, 0.9);
      cam.idle = 0;
    }
    cam.far = clamp(cam.far * go.zoom, 3.2, 9);
    const s = Math.sin(cam.yaw);
    const c = Math.cos(cam.yaw);
    ask.x = go.y * s - go.x * c;
    ask.z = go.y * c + go.x * s;
    ask.fast = go.pace === "sprint";
  }

  /** Before he moves: the boat goes on, and takes him with it. */
  before(dt) {
    const { boat } = this.site;
    const { mover, walker, sound } = this.k;
    const rows = this.phase === "row";
    const was = Math.sin(boat.beat * 2 * Math.PI);
    boat.update(dt, rows ? this.ask : null);
    if (this.phase === "rest") return;
    const at = rows ? STAND : KNEEL;
    const p = boat.at(at.a, at.b, FLOOR, (this.v1 ??= new V()));
    mover.p.x = p.x;
    mover.p.z = p.z;
    mover.lift = p.y;
    mover.yaw = boat.yaw + at.turn * D2R;
    if (!rows) return;
    if (walker.act) walker.act.t = boat.beat * STROKE;
    // at each end of a stroke the oar creaks on its peg
    const now = Math.sin(boat.beat * 2 * Math.PI);
    if (boat.pull > 0.3 && was * now <= 0 && was !== now)
      sound.scull(boat.pull, now > 0 ? 1 : -1);
    if (boat.bump > 0.35) {
      sound.play("knock", {
        loud: -26 + 6 * Math.min(1, boat.bump),
        rate: 0.6,
      });
      this.k.shake(0.3 * boat.bump);
      boat.bump = 0;
    }
  }

  // his hands on the oar, in his own axes
  hold(dt) {
    const { hands, k, fists } = this;
    const { boat } = this.site;
    const { mover } = k;
    const shaft = boat
      .shaft((this.v2 ??= new V()))
      .applyAxisAngle((this.up ??= new V(0, 1, 0)), -mover.yaw);
    // each thumb lies towards the end of the handle
    this.rolls ??= Object.fromEntries(
      ["r", "l"].map((s) => [
        s,
        hands.roll(
          s,
          fists[s],
          Hands.own(mover, boat.on(GRIPS[s])),
          shaft.clone(),
        ),
      ]),
    );
    for (const s of ["r", "l"]) {
      const at = Hands.own(mover, boat.on(GRIPS[s], (this.v3 ??= new V())));
      hands.hold(s, fists[s], at, aimed(shaft, this.rolls[s]), dt);
    }
  }

  // the lantern in both his hands: first before him, then on its way down
  way(t) {
    if (this.phase !== "set") return [0.625, 0.365, 0];
    // the same numbers as in his move: how high, how far off, how far tipped
    const K = [
      [0, 0.64, 0.365, 0],
      [0.45, 0.68, 0.43, 0],
      [0.9, 0.51, 0.66, 0.35],
      [1.42, 0.046, 0.755, 1],
      [9, 0.046, 0.755, 1],
    ];
    let i = 0;
    while (t > K[i + 1][0]) i++;
    const k = soft((t - K[i][0]) / (K[i + 1][0] - K[i][0]));
    return [1, 2, 3].map((j) => mix(K[i][j], K[i + 1][j], k));
  }

  carry(dt) {
    const { hands, k } = this;
    const { held } = this.site.floats;
    if (!held.visible) return;
    const { mover } = k;
    const at = Hands.own(mover, held.position);
    const dip = this.way(this.t)[2];
    const y = at.y + 0.15;
    for (const s of ["r", "l"]) {
      const o = s === "r" ? -1 : 1;
      const q = turned(
        [0.05 * o, mix(-0.12, -0.8, dip), mix(0.98, 0.58, dip)],
        [-0.97 * o, 0.05, -0.12],
      );
      const palm = new V(0, 0.088, -0.02).applyQuaternion(q);
      hands.reach(
        s,
        new V(at.x + o * (PAPER.wide / 2 + 0.016), y, at.z - 0.02).sub(palm),
        q,
        dt,
      );
      const face = at.x + (o * PAPER.wide) / 2;
      hands.wrap(s, (v) => o * (v.x - face), {
        least: [2, 3, 2],
        most: [40, 46, 30],
        loose: [16, 20, 12],
      });
    }
  }

  update(dt) {
    const { site, k } = this;
    const { boat, floats } = site;
    this.t = (this.t ?? 0) + dt;
    const s = Math.sin(boat.yaw);
    const c = Math.cos(boat.yaw);
    for (const [a, r] of [
      [1.6, 0.85],
      [0.2, 1.0],
      [-1.4, 1.0],
    ])
      floats.part(
        boat.p.x + s * a,
        boat.p.z + c * a,
        r,
        s * boat.v,
        c * boat.v,
      );

    this.visit(dt);
    if (this.phase === "row") this.sees();
    else if (this.phase === "write" || this.phase === "set") this.puts();

    // the nearest flame shines on him
    const { small } = this;
    if (floats.held.visible) {
      small.at.copy(floats.held.position).y += 0.14;
      small.k = 0.24 * floats.u.alone.value.x;
    } else {
      const { f, far } = floats.near(k.mover.p.x, k.mover.p.z);
      small.k = f && far < 4 ? 0.22 : 0;
      if (f) small.at.set(f.x, 0.12, f.z);
    }
  }

  // when all seven lanterns burn and he goes through the great gate, somebody
  // comes, swims round the boat once or twice and is gone again
  visit(dt) {
    const { boat, water } = this.site;
    const { koi, koiK } = water.u;
    const { x, z } = boat.p;
    if (!this.guest) {
      const through = x * (this.wasX ?? x) < 0 && Math.abs(z) < 5.2;
      this.wasX = x;
      this.alone = (this.alone ?? 99) + dt;
      if (!through || this.alone < 40 || this.k.lit.length < 7) return;
      this.guest = { t: 0, a: Math.PI / 2 - boat.yaw - 0.7, x: 0, z: 0 };
      this.k.sound.play("toll", { loud: -21, rate: 0.5, free: 0, air: 1.6 });
      this.k.face.show("surprised", 1.4);
    }
    const g = this.guest;
    const first = g.t === 0;
    g.t += dt;
    const far =
      13 - 10.2 * soft(g.t / 5) + 17 * soft((g.t - STAYS + 5.5) / 5.5);
    g.a += dt * (0.12 + 0.85 * clamp(2.9 / far, 0, 1));
    const px = x + Math.cos(g.a) * far;
    const pz = z + Math.sin(g.a) * far;
    if (!first && dt > 0) {
      const [vx, vz] = [px - g.x, pz - g.z];
      const l = Math.hypot(vx, vz) || 1;
      koi.value.set(px, pz, vx / l, vz / l);
      water.stir(px, pz, 0.5, (vx / dt) * 0.12, (vz / dt) * 0.12, 0);
      koiK.value.y -= dt * (3 + (l / dt) * 1.3);
    }
    Object.assign(g, { x: px, z: pz });
    koiK.value.x = first ? 0 : 0.9 * soft(g.t / 3) * soft((STAYS - g.t) / 3);
    if (g.t > 5 && !g.glad) {
      g.glad = true;
      this.k.face.show("smile", 7);
    }
    if (g.t < STAYS) return;
    koiK.value.x = 0;
    this.guest = null;
    this.alone = 0;
  }

  // what he could do here
  sees() {
    const { boat, places } = this.site;
    const { p, v, berth } = boat;
    const [ix, iy, r] = places.islet;
    const home = Math.hypot(p.x - berth.x, p.z - berth.z);
    if (home > 7) this.away = true;
    if (Math.abs(v) > 1.2) this.learn("go");
    let near = null;
    if (home < NEAR.jetty && this.away) near = "jetty";
    else if (Math.hypot(p.x - ix, p.z + iy) < r + NEAR.islet) near = "islet";
    else if (Math.abs(v) < 0.75 && home > 5) near = "lantern";
    if (near === this.near) return;
    this.near = near;
    this.tell({ near });
  }

  // the lantern on its way from his hands into the water
  puts() {
    const { site, k } = this;
    const { floats, boat, water } = site;
    const { held } = floats;
    const { mover, sound } = k;
    const set = this.phase === "set";
    if (held.visible) {
      const [y, z] = this.way(this.t);
      const breath = set ? 0 : 0.004 * Math.sin((this.t / 5) * 6.283);
      const lift = set ? 0 : 0.012 * Math.sin(this.t * 1.3);
      held.position.set(
        mover.p.x + Math.sin(mover.yaw) * z,
        mover.p.y + y + breath,
        mover.p.z + Math.cos(mover.yaw) * z,
      );
      held.rotation.set(0, mover.yaw, lift);
      held.updateMatrixWorld();
    }
    if (set && !this.swims && this.t >= FREE) {
      held.visible = false;
      const { x, z } = held.position;
      const f = floats.add({
        t: this.words.trim(),
        x,
        z,
        yaw: held.rotation.y,
        sign: this.sign,
      });
      f.vx = Math.cos(boat.yaw) * 0.34;
      f.vz = -Math.sin(boat.yaw) * 0.34;
      f.age = 1;
      this.swims = f;
      sound.play("plop", { loud: -25, rate: 0.8, air: 0.8 });
      water.stir(x, z, 0.3, 0, 0, 0.3, -4);
      k.face.show("smile", 4);
      this.words = "";
      k.tell({
        id: "boat",
        phase: "set",
        floats: floats.list().slice(-MANY),
      });
    }
    if (set && this.t > 2.9 && !this.watched) {
      this.watched = true;
      k.walker.begin("float_watch", 0.4);
    }
    if (set && this.t > 7.2) {
      this.t = 0;
      this.watched = false;
      this.phase = "after";
      this.black(() => this.aboard());
    }
  }

  // ---- the lens

  look(dt) {
    const { eye, cam, k } = this;
    const { boat, floats } = this.site;
    const { mover } = k;
    const at = (this.v4 ??= new V());
    const to = (this.v5 ??= new V());
    let fov = 46;
    if (this.phase === "row") {
      cam.idle += dt;
      // when nobody looks about it goes behind the boat by itself
      if (cam.idle > 1.6 && boat.v > 0.5) {
        const off = turn(cam.yaw, boat.yaw);
        if (Math.abs(off) < 2.4) cam.yaw += off * (1 - Math.exp(-dt * 0.7));
      }
      const c = Math.cos(cam.pitch);
      boat.at(-0.9, 0, 1.22, to);
      to.x += Math.sin(cam.yaw) * 0.5;
      to.z += Math.cos(cam.yaw) * 0.5;
      // a little to its side, so that he doesn't stand before what lies ahead
      to.x -= Math.cos(cam.yaw) * 0.42;
      to.z += Math.sin(cam.yaw) * 0.42;
      at.set(
        to.x - Math.sin(cam.yaw) * c * cam.far,
        to.y + Math.sin(cam.pitch) * cam.far,
        to.z - Math.cos(cam.yaw) * c * cam.far,
      );
      at.y = Math.max(at.y, 0.45);
    } else if (this.phase === "rest") {
      const c = Math.cos(cam.pitch);
      const { p } = mover;
      // he sits to the right, the lake has the rest of the picture
      to.set(
        p.x + Math.cos(cam.yaw) * 0.85,
        p.y + 1.25,
        p.z - Math.sin(cam.yaw) * 0.85,
      );
      at.set(
        to.x - Math.sin(cam.yaw) * c * cam.far,
        to.y + Math.sin(cam.pitch) * cam.far,
        to.z - Math.cos(cam.yaw) * c * cam.far,
      );
      at.y = Math.max(at.y, p.y + 0.4);
      fov = 44;
    } else {
      // from over the water: the lantern, and him behind it
      const f = this.swims ?? floats.held.position;
      const s = this.phase === "write" ? 0 : soft((this.t - 0.2) / 2.2);
      const fx = Math.sin(mover.yaw);
      const fz = Math.cos(mover.yaw);
      const sx = Math.cos(mover.yaw);
      const sz = -Math.sin(mover.yaw);
      const o = (a, b, y, out) =>
        out.set(
          mover.p.x + fx * a + sx * b,
          mover.p.y + y,
          mover.p.z + fz * a + sz * b,
        );
      o(mix(1.12, 2.35, s), mix(0.16, 0.95, s), mix(1.0, 0.4, s), at);
      o(mix(0.18, 0.12, s), mix(-0.02, 0.0, s), mix(0.69, 0.72, s), to);
      const y = this.swims ? 0.1 : f.y + 0.1;
      const much = soft((this.t - 0.4) / 0.9);
      if (this.phase !== "write")
        to.lerp(
          (this.v6 ??= new V()).set(f.x, y, f.z),
          0.62 * much - 0.16 * soft((this.t - 2.4) / 2),
        );
      at.y = Math.max(at.y, 0.32);
      fov = 42;
    }
    eye.p.copy(at);
    eye.to.copy(to);
    eye.fov = fov;
    return eye;
  }

  /** What the lens has to see whatever stands before it. */
  get chest() {
    // with the lantern nothing comes between, and the lens is close
    if (!this.roam) return null;
    const { p } = this.k.mover;
    const up = this.phase === "rest" ? 1.28 : 1.05;
    return (this.v7 ??= new V()).set(p.x, p.y + up, p.z);
  }
  big = 1;

  /** What he looks at: ahead while he rows, else his lantern. */
  get gaze() {
    const { boat, floats } = this.site;
    const v = (this.v8 ??= new V());
    const { guest } = this;
    if (guest && guest.t > 1.2 && guest.t < STAYS - 3 && this.phase === "row")
      return v.set(guest.x, -0.4, guest.z);
    if (this.phase === "row") {
      const s = Math.sin(boat.yaw + 0.5 * boat.spin);
      const c = Math.cos(boat.yaw + 0.5 * boat.spin);
      return v.set(boat.p.x + s * 9, 1.4, boat.p.z + c * 9);
    }
    if (this.phase === "rest") return null;
    if (this.swims && this.phase !== "write")
      return v.set(this.swims.x, 0.1, this.swims.z);
    return v.copy(floats.held.position);
  }

  get focus() {
    if (this.phase === "write") return this.site.floats.held.position;
    return null;
  }
  get soft() {
    return this.phase === "write" ? 7 : 3;
  }

  /** Where the words beside a thing go. */
  lay(el, camera, W, H) {
    const child = el.children[0];
    if (!child || this.phase !== "row") return;
    const { boat, places } = this.site;
    const v = (this.v9 ??= new V());
    if (this.near === "islet") {
      const [ix, iy] = places.islet;
      v.set(ix, 2.2, -iy);
    } else if (this.near === "jetty")
      v.set(boat.berth.x, 1.5, boat.berth.z + 1.2);
    else boat.at(-0.3, -1.05, 0.8, v);
    v.project(camera);
    const x = clamp((v.x * 0.5 + 0.5) * W, 90, W - 280);
    const y = clamp((-v.y * 0.5 + 0.5) * H, 110, H - 130);
    child.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  }
}

/** Seconds it stays with him, the one that comes when all seven burn. */
const STAYS = 18;
/** How many of his own lanterns the lake keeps. */
const MANY = 12;
/** The short way round from one heading to another. */
const turn = (a, b) => {
  const d = b - a;
  return d - Math.PI * 2 * Math.round(d / (Math.PI * 2));
};
