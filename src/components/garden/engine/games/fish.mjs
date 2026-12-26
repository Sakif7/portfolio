// Fishing in the pond: a bamboo rod with a line tied to its tip, a float, and
// something under it. Hold to swing further out, wait until the float goes
// under, pull while the fish is tired and let go while it runs.
import * as THREE from "three";
import { Hands, THIN, turned } from "../../hero/hands.mjs";
import { SW } from "../../hero/stance.mjs";
import { heading } from "../places.mjs";
import * as S from "../shaders.mjs";
import { Shapes } from "../shapes.mjs";
import { at, live, ROD, rodLine } from "../things.mjs";
import { solid } from "./facets.mjs";
import { disk, fish, girth, KOI, pick } from "./koi.mjs";

const { Vector3: V, Quaternion: Q } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
const rnd = (a, b) => a + Math.random() * (b - a);

const HOME = [1.62, -4.38, 338];
const WATER = -0.1;
const SIDES = 6;
const BACK = 0.5; // the cast rests here while the key is held
const LET_GO = 0.665; // and here the float leaves
const DROPS = 40;
// how close the picture goes to the float
const CLOSE = { fly: 0.2, wait: 0.6, bite: 0.8, fight: 0.75, lift: 0.75 };

// something under water bends its tail; a fish in the hands does too
const SWIM = S.liveV
  .replace(
    "vec4 w = modelMatrix * vec4(position, 1.);",
    "vec3 q = position; float k = clamp(.62 - q.x / len, 0., 1.2); q.z += sin(q.x / len * 6. + time * beat) * len * sway * k * k; vec4 w = modelMatrix * vec4(q, 1.);",
  )
  .replace(
    "uniform mat4 shMat;",
    "uniform mat4 shMat; uniform float time, beat, len, sway;",
  );

/** Where a fish lies on his palms, seen from the wrists. */
const PALM = {
  l: new V(0.002, 0.082, -0.022),
  r: new V(-0.002, 0.082, -0.022),
};
/** The thumbs at its side. */
const THUMB = [2, 12, 12, 0, 18];

export const moves = "fish";
export const once = { rod_cast: { free: 1.7, fade: 0.25 } };

export default class Fishing {
  constructor(tools) {
    this.k = tools;
    const { world, light, ground, him } = tools;
    this.group = new THREE.Group();
    world.scene.add(this.group);
    const [x, y, deg] = HOME;
    this.home = at(x, y, ground.height(x, -y));
    this.yaw = heading(deg);
    this.ahead = new V(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    this.left = new V(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const chest = this.home.clone().add(new V(0, 1.1, 0));
    this.wood = live(world, light, chest, { shine: 0.3 });
    this.thread = live(world, light, chest, { glow: 0.05 });
    this.swimmer = world.material(S.koiV, S.koiF, {
      ph: { value: 0 },
      gain: { value: 0.62 },
    });
    this.wet = live(world, light, chest, {
      vertex: SWIM,
      gain: 0.58,
      shine: 0.5,
      beat: { value: 5 },
      len: { value: 0.5 },
      sway: { value: 0 },
    });

    // the rod, held where the sword would be
    this.line = rodLine();
    this.rod = this.mesh(this.tube(this.line.length), this.wood);
    this.rod.position.x = SW.pommel;
    this.rod.removeFromParent();
    this.hand = him.poser.b.cc_sword;
    this.tip = new V();
    this.bend = new V();
    this.hands = new Hands(tools.walker);
    this.edge = {
      l: this.hands.pinch("l", THIN),
      r: this.hands.pinch("r", THIN),
    };

    const f = new Shapes();
    const RED = [0.62, 0.03, 0.02, 0.2];
    const CREAM = [0.75, 0.7, 0.6, 0.2];
    f.turn(
      [
        [0.004, -0.075, CREAM],
        [0.005, -0.03, CREAM],
        [0.019, -0.018, CREAM],
        [0.026, 0, CREAM],
        [0.0265, 0.001, RED],
        [0.021, 0.018, RED],
        [0.008, 0.03, RED],
        [0.0045, 0.034, RED],
        [0.0045, 0.105, RED],
      ],
      12,
      RED,
      { closed: true },
    );
    this.float = this.mesh(f.done(), this.wood);
    this.cord = this.mesh(this.ribbon(26), this.thread);
    this.spray = this.mesh(this.drops(), this.thread);
    this.bits = [];
    this.eye = { p: new V(), to: new V(), fov: 44 };
    this.soft = 3.5;
    this.group.visible = false;
  }

  mesh(g, m) {
    const o = new THREE.Mesh(g, m);
    o.layers.set(1);
    o.frustumCulled = false;
    this.group.add(o);
    return o;
  }

  tube(rings) {
    const g = new THREE.BufferGeometry();
    const n = rings * (SIDES + 1);
    const live = (size) => {
      const a = new THREE.BufferAttribute(new Float32Array(n * size), size);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
    g.setAttribute("position", live(3));
    g.setAttribute("normal", live(3));
    const c = new Float32Array(n * 4);
    this.line.forEach(([, , color], j) => {
      for (let k = 0; k <= SIDES; k++)
        c.set([...color, 0.1], (j * (SIDES + 1) + k) * 4);
    });
    g.setAttribute("color", new THREE.BufferAttribute(c, 4));
    const index = [];
    for (let j = 0; j < rings - 1; j++)
      for (let k = 0; k < SIDES; k++) {
        const o = j * (SIDES + 1) + k;
        const w = SIDES + 1;
        index.push(o, o + w, o + w + 1, o, o + w + 1, o + 1);
      }
    g.setIndex(index);
    return g;
  }

  ribbon(n) {
    const g = new THREE.BufferGeometry();
    const p = new THREE.BufferAttribute(new Float32Array(n * 6), 3);
    p.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("position", p);
    g.setAttribute(
      "normal",
      new THREE.BufferAttribute(
        new Float32Array(n * 6).map((_, i) => (i % 3 === 1 ? 1 : 0)),
        3,
      ),
    );
    g.setAttribute(
      "color",
      new THREE.BufferAttribute(
        new Float32Array(n * 8).map((_, i) => [0.6, 0.56, 0.48, 0][i % 4]),
        4,
      ),
    );
    const index = [];
    for (let i = 0; i < n - 1; i++)
      index.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
    g.setIndex(index);
    return g;
  }

  drops() {
    const g = new THREE.BufferGeometry();
    const p = new THREE.BufferAttribute(new Float32Array(DROPS * 36), 3);
    p.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("position", p);
    g.setAttribute(
      "normal",
      new THREE.BufferAttribute(
        new Float32Array(DROPS * 36).map((_, i) => (i % 3 === 1 ? 1 : 0)),
        3,
      ),
    );
    g.setAttribute(
      "color",
      new THREE.BufferAttribute(
        new Float32Array(DROPS * 48).map(
          (_, i) => [0.62, 0.68, 0.72, 0][i % 4],
        ),
        4,
      ),
    );
    return g;
  }

  // ---- from outside

  start() {
    const { walker, thing, face } = this.k;
    thing.taken(true);
    walker.show(false);
    this.group.visible = true;
    this.hand.add(this.rod);
    this.rod.traverse((o) => o.layers.set(1));
    this.rod.castShadow = true;
    face.base = "easy";
    this.ready(null, true);
  }

  stop() {
    const { walker, thing, light } = this.k;
    this.rod.removeFromParent();
    this.let();
    this.group.visible = false;
    light.more(0);
    thing.taken(false);
    this.phase = null;
    if (walker.act) walker.begin(null, 0);
  }

  dispose() {
    this.let();
    this.rod.geometry.dispose();
    this.group.traverse((o) => o.geometry?.dispose());
    for (const m of [this.wood, this.thread, this.swimmer, this.wet])
      m.dispose();
    this.k.world.scene.remove(this.group);
  }

  tell(news) {
    this.k.tell({ id: "fish", ...news });
  }

  /** Whatever hung on the line is gone. */
  let() {
    for (const o of [this.shape, this.catch])
      if (o) {
        o.removeFromParent();
        o.geometry.dispose();
      }
    this.shape = this.catch = this.held_ = null;
  }

  /** Back to the start of a cast. why: what went wrong, for the words. */
  ready(why, put = false) {
    const { mover, light, follow, walker } = this.k;
    if (put) {
      this.let();
      mover.place(this.home.x, this.home.z, this.yaw);
      mover.aim = null;
      light.first = true;
      follow.snap(mover);
      this.rod.visible = this.float.visible = this.cord.visible = true;
      this.near = 0;
      this.aim = null;
      light.more(0);
    }
    walker.begin("rod_idle", put ? 0 : 0.6);
    this.phase = "ready";
    this.t = 0;
    this.pull = 0;
    this.held = false;
    this.slack = 0.16;
    this.hang = true;
    this.tell({ phase: "ready", why });
  }

  /** " " when the key goes down, "up" when it comes up again. */
  key(name) {
    if (name === "e" || name === "enter") {
      if (this.phase !== "caught") return true;
      name = " ";
    }
    if (name === "up") {
      this.held = false;
      return true;
    }
    if (name !== " ") return false;
    this.held = true;
    const { walker, sound } = this.k;
    if (this.phase === "ready" && this.t > 0.25) {
      this.phase = "back";
      this.t = 0;
      this.far = 0;
      this.gone = false;
      walker.begin("rod_cast", 0.2);
      this.tell({ phase: "back" });
    } else if (this.phase === "wait") {
      // too early: the float comes out, the fish goes
      sound.plop(0.5);
      this.k.face.show("surprised", 0.9);
      this.flee();
      this.ready("early");
    } else if (this.phase === "bite") this.hook();
    else if (this.phase === "caught" && this.t > 0.7) {
      this.phase = "back home";
      this.k.veil(() => {
        this.ready(null, true);
        this.splash(this.spot(1.5, 0.1), 0.7);
        sound.splash(0.6);
      });
    }
    return true;
  }

  // ---- places on the water

  /** far ahead of him, side to his left; on the water. */
  spot(far, side, y = WATER) {
    const p = this.home
      .clone()
      .addScaledVector(this.ahead, far)
      .addScaledVector(this.left, side);
    p.y = y;
    return p;
  }

  splash(p, k) {
    this.k.world.ripple(p.x, -p.z, 0.7 + k);
    const n = Math.round(10 + 26 * k);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const out = rnd(0.2, 0.9) * (0.5 + k);
      this.bits.push({
        p: p.clone().add(new V(Math.cos(a) * 0.05, 0.01, Math.sin(a) * 0.05)),
        v: new V(
          Math.cos(a) * out,
          rnd(1, 2.6) * (0.55 + 0.5 * k),
          Math.sin(a) * out,
        ),
        r: rnd(0.004, 0.011),
      });
    }
    while (this.bits.length > DROPS) this.bits.shift();
  }

  // ---- what happens

  /** The float comes down; from here on something is on its way. */
  land() {
    const { sound } = this.k;
    this.splash(this.goal, 0.12);
    sound.plop(0.7);
    this.phase = "wait";
    this.t = 0;
    this.hang = false;
    this.slack = 0.3;
    this.come = pick(this.share);
    const { kind, cm } = this.come;
    this.let();
    if (kind.paint) {
      const g = solid(fish(kind), cm / 100);
      // the way under water: Blender's axes, and the colours as on paper
      const p = g.attributes.position;
      const c = g.attributes.color;
      for (let i = 0; i < p.count; i++) {
        p.setXYZ(i, p.getX(i), -p.getZ(i), p.getY(i));
        c.setXYZ(
          i,
          ...[c.getX(i), c.getY(i), c.getZ(i)].map((x) => x ** (1 / 2.2)),
        );
      }
      this.shape = this.mesh(g, this.swimmer);
      this.shape.removeFromParent();
      this.k.world.group.add(this.shape);
    }
    this.turn = Math.random() * Math.PI * 2;
    this.off = rnd(1.9, 2.4);
    this.starts = rnd(0.6, 2.8);
    // a few tries with its mouth, then in earnest
    const at0 = this.starts + (this.off - 0.05) / 0.85 + 0.35;
    const tries = Math.floor(rnd(0, 3.2));
    this.nibbles = [];
    let t = at0;
    for (let i = 0; i < tries; i++) {
      this.nibbles.push(t);
      t += rnd(0.55, 1.15);
    }
    this.bites = t + rnd(0.1, 0.5);
    this.dip = 0;
    this.tell({ phase: "wait" });
  }

  bite() {
    this.phase = "bite";
    this.t = 0;
    this.splash(this.goal, 0.3);
    this.k.sound.plop(1);
    this.tell({ phase: "bite" });
  }

  hook() {
    const { walker, sound, face } = this.k;
    const { cm, kind } = this.come;
    this.phase = "fight";
    this.t = 0;
    this.way = 1;
    this.pull = 0.25;
    this.runs = false;
    this.turns = rnd(0.7, 1.2);
    this.side = 0;
    // a big one pulls harder and tires more slowly
    this.strong = kind.paint ? clamp(0.62 + (cm - 34) / 75, 0.6, 1.25) : 0.35;
    this.splash(this.goal, 0.8);
    sound.splash(0.8);
    walker.begin("rod_fight", 0.18);
    face.show("angry", 1);
    face.base = "focused";
    this.tell({ phase: "fight", runs: false });
  }

  lost(why) {
    const { sound, face } = this.k;
    face.base = "easy";
    face.show(why === "snap" ? "surprised" : "tired", 1.6);
    if (why === "snap") sound.snap();
    else sound.plop(0.6);
    this.flee();
    this.ready(why);
  }

  /** The fish turns and is gone. */
  flee() {
    const { shape } = this;
    if (!shape) return;
    this.away = { shape, t: 0, turn: shape.rotation.z + rnd(2.2, 4) };
    this.shape = null;
  }

  caught() {
    const { veil, sound, face, light } = this.k;
    const { kind, cm } = this.come;
    this.phase = "lift";
    this.splash(this.goal, 1);
    sound.splash(1);
    veil(() => {
      this.let();
      const long = (this.long = kind.paint ? cm / 100 : 0.2);
      this.catch = this.mesh(
        solid(kind.paint ? fish(kind) : disk(), long),
        this.wet,
      );
      this.wet.uniforms.len.value = long;
      this.wet.uniforms.beat.value = 7;
      // it still moves its tail, if it has one
      this.wet.uniforms.sway.value = kind.paint ? 0.05 : 0;
      this.rod.visible = this.float.visible = this.cord.visible = false;
      this.k.walker.begin("fish_hold", 0);
      this.k.walker.act.fit = { hands: (dt) => this.lead(dt) };
      this.hands.swing = { l: null, r: null };
      this.easy = {};
      this.k.follow.snap(this.k.mover);
      this.phase = "caught";
      this.t = 0;
      face.show("happy", 2.4);
      light.more(0, 0.5);
      light.first = true;
      sound.found();
      this.tell({
        phase: "caught",
        kind: kind.id,
        name: kind.name,
        says: kind.says,
        cm,
        of: KOI.length,
      });
    });
  }

  // ---- once a frame

  update(dt) {
    const { walker, sound, world } = this.k;
    this.t += dt;
    this.k.face.base =
      this.phase === "fight"
        ? "focused"
        : this.phase === "caught"
          ? "smile"
          : "easy";
    const a = walker.act;
    if (this.phase === "back") {
      // he holds the rod back for as long as the key is down
      if (a?.name === "rod_cast") {
        if (this.held || a.t < BACK - 0.02) {
          this.far = clamp(this.far + (this.held ? dt / 1.05 : 0), 0, 1);
          a.t = Math.min(a.t, BACK);
        }
        if (a.t >= LET_GO) {
          this.phase = "fly";
          this.t = 0;
          this.share = this.far;
          this.goal = this.reachOf(this.far);
          this.from = this.float.position.clone();
          sound.swing();
          this.tell({ phase: "fly" });
        }
      }
    } else if (this.phase === "fly") {
      if (this.t > 0.62) this.land();
    } else if (this.phase === "wait") {
      if (a?.name === "rod_cast" && a.t > 1.45) walker.begin("rod_idle", 0.4);
      if (this.nibbles[0] < this.t) {
        this.nibbles.shift();
        this.dip = 1;
        this.k.world.ripple(this.goal.x, -this.goal.z, 0.35);
        sound.tick();
      }
      if (this.t > this.bites) this.bite();
    } else if (this.phase === "bite") {
      if (this.t > 0.85) this.lost("gone");
    } else if (this.phase === "fight") this.fight(dt);
    this.swim(dt, world.u.time.value);
    this.tackle(dt);
    this.fly(dt);
  }

  /** Where a cast lands. */
  reachOf(far) {
    return this.spot(2.05 + 2.35 * far, 0.12 + 0.5 * far);
  }

  fight(dt) {
    const { sound, follow } = this.k;
    const s = this.strong;
    this.turns -= dt;
    if (this.turns < 0) {
      this.runs = !this.runs;
      this.turns = this.runs ? rnd(0.65, 1.15) * (0.8 + 0.3 * s) : rnd(1, 1.9);
      this.goes = rnd(-1, 1);
      if (this.runs) {
        this.splash(this.goal, 0.5);
        sound.splash(0.45);
      }
      this.tell({ phase: "fight", runs: this.runs });
    }
    if (this.held) {
      this.way -= (this.runs ? 0.03 : 0.34 / (0.55 + 0.6 * s)) * dt;
      this.pull += (this.runs ? 1.35 * s : 0.2) * dt;
      if (this.pull > 0.55) follow.shake = Math.max(follow.shake, 0.12);
    } else {
      this.way += (this.runs ? 0.15 : 0.035) * dt;
      this.pull -= 1.3 * dt;
    }
    this.pull = clamp(this.pull, 0.1, 1.05);
    this.creak = (this.creak ?? 0) - dt;
    if (this.held && this.creak < 0) {
      this.creak = 0.16 - 0.09 * this.pull;
      sound.creak(this.pull);
    }
    this.side += ((this.runs ? this.goes : 0) * 0.75 - this.side) * dt * 1.8;
    const { share } = this;
    const near = clamp(this.way, 0, 1.3);
    this.goal = this.spot(
      1.25 + (0.8 + 2.35 * share) * near,
      (0.12 + 0.5 * share) * near + this.side,
    );
    if (this.pull >= 1) this.lost("snap");
    else if (this.way > 1.3) this.lost("gone");
    else if (this.way <= 0) this.caught();
  }

  // the fish under the water
  swim(dt, time) {
    const { shape, goal, away } = this;
    if (away) {
      away.t += dt;
      const { shape: o } = away;
      const v = 2.2 * Math.exp(-away.t * 0.6);
      o.rotation.z += (away.turn - o.rotation.z) * Math.min(1, dt * 7);
      o.position.x += Math.cos(o.rotation.z) * v * dt;
      o.position.y += Math.sin(o.rotation.z) * v * dt;
      o.position.z -= dt * 0.28;
      o.updateMatrix();
      if (away.t > 1.5) {
        o.removeFromParent();
        o.geometry.dispose();
        this.away = null;
      }
    }
    if (!shape || !goal) return;
    // in Blender's axes, as everything under water
    const long = this.come.cm / 100;
    let deep = -0.21;
    if (this.phase === "wait" || this.phase === "bite") {
      const t = this.t - (this.phase === "wait" ? this.starts : 0);
      const gap =
        this.phase === "bite"
          ? 0
          : Math.max(0.05, this.off - Math.max(0, t) * 0.85);
      const wind = this.turn + 0.55 * gap;
      const d = gap + long * 0.5 + 0.03 - 0.06 * this.dip;
      shape.position.set(
        goal.x + Math.cos(wind) * d,
        -goal.z + Math.sin(wind) * d,
        deep - 0.1 * clamp(gap - 0.4, 0, 1),
      );
      shape.rotation.z =
        wind + Math.PI + 0.5 * Math.min(1, gap) * Math.sin(time * 2.1);
      shape.visible = gap < 1.75;
    } else if (this.phase === "fight" || this.phase === "lift") {
      const to = Math.atan2(-this.home.z + goal.z, this.home.x - goal.x);
      const aim = this.runs
        ? to + Math.PI + this.goes * 0.9
        : to + 0.5 * Math.sin(time * 5);
      let d = aim - shape.rotation.z;
      d -= Math.PI * 2 * Math.round(d / (Math.PI * 2));
      shape.rotation.z += d * Math.min(1, dt * 6);
      deep = this.runs ? -0.17 : -0.2;
      shape.position.set(
        goal.x - Math.cos(shape.rotation.z) * long * 0.5,
        -goal.z - Math.sin(shape.rotation.z) * long * 0.5,
        deep,
      );
      this.stir = (this.stir ?? 0) - dt;
      if (this.stir < 0) {
        this.stir = this.runs ? 0.22 : 0.6;
        this.splash(goal, this.runs ? 0.22 : 0);
      }
    }
    shape.updateMatrix();
  }

  // rod, line and float
  tackle(dt) {
    const { float, hand } = this;
    if (!this.rod.visible) {
      this.present();
      return;
    }
    // how the rod bends: towards the float, by how hard it is pulled
    const tight = this.phase === "fight" || this.phase === "bite";
    const want =
      this.phase === "fight"
        ? 0.42 + 0.9 * this.pull
        : this.phase === "back" || this.phase === "fly"
          ? 0.18
          : 0.07;
    this.flex =
      (this.flex ?? 0) + (want - (this.flex ?? 0)) * Math.min(1, dt * 9);
    hand.updateWorldMatrix(true, false);
    const q = hand.getWorldQuaternion(new Q());
    const along = new V(1, 0, 0).applyQuaternion(q);
    const toFloat = float.position.clone().sub(this.tip);
    toFloat.addScaledVector(along, -toFloat.dot(along));
    if (toFloat.lengthSq() < 1e-5) toFloat.set(0, -1, 0);
    toFloat.normalize();
    // in a swing the tip lags behind
    const speed = this.tip
      .clone()
      .sub(this.was ?? this.tip)
      .divideScalar(Math.max(dt, 1e-3));
    this.was = this.tip.clone();
    speed.addScaledVector(along, -speed.dot(along));
    toFloat.multiplyScalar(this.flex).addScaledVector(speed, -0.022);
    if (toFloat.length() > 1.35) toFloat.setLength(1.35);
    this.bend.lerp(toFloat, Math.min(1, dt * 14));
    const b = this.bend.clone().applyQuaternion(q.clone().invert());
    this.shapeRod(b);
    this.tip.applyMatrix4(hand.matrixWorld);

    // the float: in the air it swings under the tip, on the water it bobs
    const time = this.k.world.u.time.value;
    if (this.phase === "ready" || this.phase === "back") {
      const l = 1.05;
      this.sway ??= { p: this.tip.clone().add(new V(0, -l, 0)), v: new V() };
      const s = this.sway;
      s.v.y -= 9.8 * dt;
      s.v.multiplyScalar(Math.exp(-1.6 * dt));
      s.p.addScaledVector(s.v, dt);
      const d = s.p.clone().sub(this.tip);
      const n = d.clone().setLength(l).add(this.tip);
      s.v.addScaledVector(n.clone().sub(s.p), 0.9 / Math.max(dt, 1e-3));
      if (s.v.length() > 9) s.v.setLength(9);
      s.p.copy(n);
      s.p.y = Math.max(s.p.y, this.home.y + 0.1);
      float.position.copy(s.p);
      float.rotation.set(0, 0, 0);
      this.slack = 0;
    } else if (this.phase === "fly") {
      const k = clamp(this.t / 0.62, 0, 1);
      float.position.lerpVectors(this.from, this.goal, k);
      float.position.y += Math.sin(Math.PI * k) * (0.35 + 0.4 * this.share);
      float.rotation.set(0.8 * Math.sin(k * 9), 0, 0.8 * Math.cos(k * 7));
      this.slack = 0.1;
      this.sway = null;
    } else if (this.goal) {
      this.dip *= Math.exp(-dt * 7);
      const under = this.phase === "bite" ? soft(this.t / 0.12) : 0;
      const bob = 0.006 * Math.sin(time * 2.3) - 0.035 * this.dip;
      const pulled = this.phase === "fight" || this.phase === "lift" ? 1 : 0;
      this.up =
        (this.up ?? 0) + (pulled - (this.up ?? 0)) * Math.min(1, dt * 6);
      const lift = this.tip.clone().sub(this.goal).normalize();
      float.position
        .copy(this.goal)
        .addScaledVector(lift, 0.3 * this.up)
        .add(new V(0, 0.012 + bob - 0.13 * under, 0));
      float.quaternion.setFromUnitVectors(
        new V(0, 1, 0),
        new V(0.05 * Math.sin(time * 1.7), 1, 0.05 * Math.cos(time * 1.3))
          .normalize()
          .lerp(lift, this.up)
          .normalize(),
      );
      const s = tight || this.phase === "lift" ? 0.01 : 0.34;
      this.slack += (s - this.slack) * Math.min(1, dt * 5);
      this.sway = null;
    }
    this.string();
  }

  // the tube of the rod, bent
  shapeRod(b) {
    const { position: p, normal: n } = this.rod.geometry.attributes;
    const hard = b.length();
    const w = SIDES + 1;
    this.line.forEach(([x, r], j) => {
      const u = x / ROD.long;
      const k = u ** 2.1;
      // its length stays what it is, so the tip comes back a little
      const cx = x - 0.34 * hard * hard * u ** 3;
      for (let i = 0; i <= SIDES; i++) {
        const a = (i / SIDES) * Math.PI * 2;
        const [cy, cz] = [Math.cos(a), Math.sin(a)];
        p.setXYZ(j * w + i, cx + b.x * k, b.y * k + cy * r, b.z * k + cz * r);
        n.setXYZ(j * w + i, 0, cy, cz);
      }
    });
    p.needsUpdate = n.needsUpdate = true;
    const [x] = this.line.at(-1);
    this.tip.set(SW.pommel + x - 0.34 * hard * hard + b.x, b.y, b.z);
  }

  // the line, as wide as a line looks from here
  string() {
    const p = this.cord.geometry.attributes.position;
    const n = p.count / 2;
    const cam = this.k.camera.position;
    const end = this.float.position
      .clone()
      .add(new V(0, 0.1, 0).applyQuaternion(this.float.quaternion));
    const last = new V();
    const q = new V();
    const side = new V();
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1);
      q.lerpVectors(this.tip, end, k);
      q.y -= 4 * this.slack * k * (1 - k);
      if (i) {
        side.subVectors(q, last).cross(new V().subVectors(cam, q)).normalize();
        side.multiplyScalar(0.00042 * q.distanceTo(cam));
        if (i === 1) {
          p.setXYZ(0, last.x + side.x, last.y + side.y, last.z + side.z);
          p.setXYZ(1, last.x - side.x, last.y - side.y, last.z - side.z);
        }
        p.setXYZ(i * 2, q.x + side.x, q.y + side.y, q.z + side.z);
        p.setXYZ(i * 2 + 1, q.x - side.x, q.y - side.y, q.z - side.z);
      }
      last.copy(q);
    }
    p.needsUpdate = true;
  }

  // how he holds the catch, in his own axes (his left, up, ahead)
  hold() {
    const { t } = this;
    const real = !!this.come.kind.paint;
    const flap = Math.max(0, Math.sin(t * 1.3)) ** 6;
    return {
      p: new V(
        real ? 0.075 * this.long : 0,
        (real ? 1.145 : 1.24) + 0.006 * Math.sin(t * 1.6),
        real ? 0.4 : 0.38,
      ),
      q: new Q().setFromEuler(
        new THREE.Euler(
          real ? 0.12 : -0.12,
          real ? Math.PI : 0,
          (real ? 0.05 : 0) + 0.07 * flap * Math.sin(t * 19),
        ),
      ),
    };
  }

  // his hands at it: a fish on his palms, anything else by its edges
  lead(dt) {
    const { hands, easy, come, long } = this;
    const { p, q } = (this.held_ = this.hold());
    const back = q.clone().invert();
    const v = new V();
    const real = !!come.kind.paint;
    // as it bends in the shader
    const { beat, sway } = this.wet.uniforms;
    const time = this.k.world.u.time.value;
    const bent = (x) =>
      Math.sin(x * 6 + time * beat.value) *
      sway.value *
      clamp(0.62 - x, 0, 1.2) ** 2;
    // how far a point is from the fish's skin
    const far = (point) => {
      v.copy(point).sub(p).applyQuaternion(back).divideScalar(long);
      v.z -= bent(v.x);
      const [w, top, low] = girth(0.5 - v.x);
      const h = (top - low) / 2;
      const y = v.y - (top + low) / 2;
      return (Math.hypot(v.z / w, y / h) - 1) * Math.min(w, h) * long;
    };
    for (const [s, side] of [
      ["l", 1],
      ["r", -1],
    ]) {
      const from = hands.P.pos("arm_stretch" + s);
      if (!real) {
        const { at, shape } = this.edge[s];
        const spot = new V(side * 0.084, -0.045, 0).applyQuaternion(q).add(p);
        easy[s] ??= hands.eased(
          s,
          from,
          spot,
          at,
          turned([side * 0.15, 0.25, 0.95], [-side, 0, 0]),
          26,
        );
        hands.reach(
          s,
          spot.sub(at.clone().applyQuaternion(easy[s])),
          easy[s],
          dt,
        );
        hands.fingers(s, shape);
        continue;
      }
      // its head is on his right: one hand behind that, one before its tail
      const u = s === "l" ? 0.63 : 0.22;
      const spot = new V(0.5 - u, girth(u)[2], bent(0.5 - u))
        .multiplyScalar(long)
        .applyQuaternion(q)
        .add(p);
      easy[s] ??= hands.eased(
        s,
        from,
        spot,
        PALM[s],
        turned([-side * 0.2, 0.06, 1], [0, 1, -0.06]),
        28,
      );
      hands.reach(
        s,
        spot.sub(PALM[s].clone().applyQuaternion(easy[s])),
        easy[s],
        dt,
      );
      hands.wrap(s, far, { least: [2, 4, 2], most: [44, 56, 30] });
      hands.thumb(s, THUMB);
    }
  }

  // the catch lies across his palms
  present() {
    const o = this.catch;
    if (!o) return;
    const { hero } = this.k.him;
    const { p, q } = this.held_ ?? this.hold();
    o.position.copy(p).applyQuaternion(hero.quaternion).add(hero.position);
    o.quaternion.copy(hero.quaternion).multiply(q);
  }

  // drops in the air
  fly(dt) {
    const p = this.spray.geometry.attributes.position;
    this.spray.visible = this.bits.length > 0;
    if (!this.bits.length) return;
    let i = 0;
    const put = (x, y, z) => p.setXYZ(i++, x, y, z);
    this.bits = this.bits.filter((b) => {
      b.v.y -= 9.8 * dt;
      b.p.addScaledVector(b.v, dt);
      return b.p.y > WATER - 0.02;
    });
    for (const { p: c, r } of this.bits.slice(0, DROPS)) {
      const q = [
        [c.x + r, c.y - r * 0.6, c.z],
        [c.x - r * 0.5, c.y - r * 0.6, c.z + r * 0.87],
        [c.x - r * 0.5, c.y - r * 0.6, c.z - r * 0.87],
        [c.x, c.y + r * 1.2, c.z],
      ];
      for (const [a, b, d] of [
        [0, 1, 3],
        [1, 2, 3],
        [2, 0, 3],
        [0, 2, 1],
      ])
        for (const k of [a, b, d]) put(...q[k]);
    }
    this.spray.geometry.setDrawRange(0, i);
    p.needsUpdate = true;
  }

  // ---- what the visitor sees

  look(real) {
    const { eye, k } = this;
    const time = k.world.u.time.value;
    if (this.phase === "caught" || this.phase === "back home") {
      // from over the water, at him and what he holds
      const closer = 0.14 * soft(this.t / 5);
      eye.p.copy(
        this.spot(2.02 - closer, 0.42 + 0.1 * Math.sin(time * 0.25), 1.3),
      );
      eye.to.copy(this.spot(0, 0.16, 1.27));
      eye.fov = 41;
      return eye;
    }
    // from behind him; closer to the float the more there is to see at it
    const goal = CLOSE[this.phase] ?? 0;
    this.near =
      (this.near ?? 0) +
      (goal - (this.near ?? 0)) * (1 - Math.exp(-real * 1.5));
    const n = this.near;
    const wide = this.phase === "fight" ? 1 : 0;
    this.wide =
      (this.wide ?? 0) + (wide - (this.wide ?? 0)) * (1 - Math.exp(-real * 2));
    const drift = 0.05 * Math.sin(time * 0.31);
    eye.p.copy(
      this.spot(-2.25 + 0.55 * n, -1.42 + 0.12 * n + drift, 1.86 - 0.1 * n),
    );
    this.aim ??= this.spot(1.75, 0.18, 0.62);
    const to = this.spot(1.75, 0.18, 0.62);
    // in the fight the rod's tip is part of it
    const y = this.phase === "fight" ? 0.95 : 0.3;
    if (this.goal) to.lerp(this.goal.clone().setY(y), 0.62 * n);
    this.aim.lerp(to, 1 - Math.exp(-real * 3));
    eye.to.copy(this.aim);
    eye.fov = 45 - 12 * n + 7 * this.wide;
    return eye;
  }

  /** Where he looks: at the float, or at who is watching. */
  get gaze() {
    return this.meets ? this.eye.p : this.float.position;
  }

  /** What is sharp in the picture. */
  get focus() {
    return this.meets || this.phase === "ready" ? null : this.float.position;
  }

  get meets() {
    return this.phase === "caught";
  }

  /**
   * Puts the page's marks where they belong: data-spot "cast" where the float
   * would land, "float" at the float.
   */
  lay(el, camera, W, H) {
    for (const child of el.children) {
      const what = child.dataset.spot;
      const p =
        what === "cast"
          ? this.reachOf(this.far ?? 0)
          : this.float.position.clone();
      if (what === "float") p.y += 0.02;
      p.project(camera);
      child.style.transform = `translate3d(${((p.x * 0.5 + 0.5) * W).toFixed(1)}px,${((-p.y * 0.5 + 0.5) * H).toFixed(1)}px,0)`;
      if (what === "float" && this.phase === "fight") {
        child.style.setProperty("--way", clamp(1 - this.way, 0, 1).toFixed(3));
        child.style.setProperty("--pull", clamp(this.pull, 0, 1).toFixed(3));
      }
    }
  }
}
