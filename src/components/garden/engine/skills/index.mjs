// What his sword can do beyond cutting, on four keys. Each skill has a move of
// his own (walker.mjs plays it, and tells when its moment comes) and something
// one sees of it, which is made here.
import * as THREE from "three";
import { Slash } from "../games/flair.mjs";
import { wrap } from "../mover.mjs";
import { cast } from "../weapon.mjs";
import { Crescent } from "./crescent.mjs";
import { Ghosts } from "./ghosts.mjs";
import { Quake } from "./quake.mjs";
import { Scars } from "./scar.mjs";
import { Strokes, web } from "./storm.mjs";
import { Wyrm } from "./wyrm.mjs";

const { Vector3: V } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const UP = new V(0, 1, 0);

/** The four of them, in the order of their keys. */
export const SKILLS = ["crescent", "storm", "leap", "dragon"];

/**
 * Their moves: see ONCE in the walker. cast: when it leaves the blade; aims: he
 * may still turn until then.
 */
export const MOVES = {
  skill_crescent: {
    skill: "crescent",
    bite: [0.175, 0.335],
    cast: 0.255,
    chain: 0.42,
    free: 0.5,
    fade: 0.06,
    next: "cut_1",
  },
  // the same out of the scabbard, and home again
  iai_crescent: {
    skill: "crescent",
    of: "iai_1",
    bite: [0.15, 0.255],
    cast: 0.2,
    chain: 0.3,
    free: 0.5,
    fade: 0.06,
    click: 1.083,
    arms: true,
    next: "iai_2",
  },
  // down onto the sword, gone, and back with his back turned: it goes home
  iai_storm: {
    skill: "storm",
    of: "skill_storm",
    bite: [0.25, 0.9],
    cast: 0.24,
    chain: 1.72,
    free: 1.72,
    fade: 0.07,
    click: 1.6,
    next: "iai_1",
  },
  // up like a screw, a moment without weight, and down
  skill_leap: {
    skill: "leap",
    bite: [0.2, 0.56],
    more: [[0.79, 0.915]],
    cast: 0.13,
    marks: { rises: 0.15, dives: 0.76, strikes: 0.89 },
    chain: 1.24,
    free: 1.28,
    fade: 0.06,
    next: "cut_1",
  },
  // two fingers along the blade until it burns, back and low, and through
  skill_dragon: {
    skill: "dragon",
    bite: [0.985, 1.08],
    cast: 0.45,
    marks: { gathers: 0.18, goes: 1.03 },
    chain: 1.66,
    free: 1.7,
    fade: 0.08,
    next: "cut_1",
  },
};
/** The storm: when he is somewhere else again, in seconds of its move. */
const HOPS = [0.25, 0.335, 0.42, 0.52, 0.605, 0.72, 0.805, 0.9];
/** How far it reaches, how far away it may be, and how many lines one sees. */
const STORM = { wide: 2.4, far: 6.5, lines: 20 };

/** How his blade looks in the air while he does one of them. */
const TRAIL = {
  tone: {
    body: [0.82, 0.003, 0.016],
    rim: [2.3, 0.4, 0.3],
    hot: [3.2, 2.0, 1.7],
  },
  cool: [6.5, 0.3],
  keep: 0.3,
  root: 0.05,
  many: 128,
};
/** The crescent: how far it goes, how high it leaves, and how it leans. */
const FLIES = {
  far: 15,
  air: 26,
  skill_crescent: { high: 0.8, roll: 42 },
  iai_crescent: { high: 0.98, roll: 17 },
};
/** The leap: how far it goes by itself, how far before him the blade comes down, and how far that is felt. */
const LEAP = { far: 1.7, blade: 1.05, wide: 3.5 };
const CLODS = [
  [0.05, 0.035, 0.02],
  [0.075, 0.055, 0.03],
  [0.05, 0.08, 0.02],
];

export class Skills {
  /**
   * @param o  { him, mover, follow, scene, light, ground, camera, sound,
   *           weapon, impact }, and
   *           plunge() => out of the sky straight down, if he can,
   *           roof() => whether there's one close over his head
   *           things() => what can be hit here
   *           sea(x, z) => how high the water stands there, or null
   *           wet(at, k): something goes into the water
   *           shake(k), tell(what)
   */
  constructor(o) {
    Object.assign(this, o);
    this.walker = o.him.walker;
    this.crescent = new Crescent(o.scene);
    this.scars = new Scars(o.scene);
    this.trail = new Slash(o.scene, TRAIL);
    this.ghosts = new Ghosts(o.him, o.scene);
    this.strokes = new Strokes(o.scene);
    this.quake = new Quake(o.scene, o.light);
    this.wyrm = new Wyrm(o.scene);
    /** The blade while it burns: what lies on it, and how far it has caught. */
    this.burning = null;
    /** How much further than usual the leap goes. */
    this.reach = 1;
    /** The storm, from when he is gone until all has fallen apart. */
    this.storm = null;
    /** The world holds its breath: all but what is red goes dark, 0 to 1. */
    this.hush = 0;
    /** Where the lens should be meanwhile: see `over` in Follow. */
    this.view = null;
    /** Its light on him. */
    this.glow = { at: new V(), tone: new V(1, 0.08, 0.1), k: 0 };
    o.light.glows.push(this.glow);
    this.due = [];
    this.blade = [new V(), new V()];
    this.t = 0;
    /** For a blink the time stands still when it cuts: seconds, and how slow. */
    this.stop = { t: 0, k: 1 };
    this.slow = 1;
  }

  /** Which of them he does just now. */
  get now() {
    const { act, once } = this.walker;
    return (act && once[act.name]?.skill) ?? null;
  }

  /** How fast the time goes, 1 as always. */
  time() {
    return this.stop.t > 0 ? this.stop.k : this.slow;
  }

  hold(sec, k = 0.06) {
    this.stop = { t: sec, k };
  }

  // ---- what he is asked to do

  /**
   * @param name  one of SKILLS
   * @param push  where he is steered, { x, y } as the lens sees it
   */
  use(name, push = null) {
    const { walker, mover, follow } = this;
    const away_ =
      push && Math.hypot(push.x, push.y) > 0.4 ? Math.atan2(push.x, push.y) : 0;
    const { yaw: to, far } = this.see(wrap(follow.yaw - away_));
    if (name === "leap" && walker.flies) return this.plunges();
    if (!walker.skill(name)) return false;
    // under a roof he stays under it
    this.low = this.roof?.() ? 0.3 : 0;
    this.reach =
      far === null ? 1 : clamp((far - LEAP.blade) / LEAP.far, 0.45, 2.6);
    mover.aim = { way: to, act: null };
    this.tell?.(name);
    return true;
  }

  // what is in that direction, more or less, draws him to it
  see(yaw) {
    const { p } = this.mover;
    let best = { yaw, far: null };
    let least = 0.3;
    for (const t of this.things())
      for (const { at } of t.near?.(p, null) ?? []) {
        const [x, z] = [at.x - p.x, at.z - p.z];
        const far = Math.hypot(x, z);
        if (far > FLIES.far || far < 0.4) continue;
        const off = Math.abs(wrap(Math.atan2(x, z) - yaw)) + far * 0.006;
        if (off < least) [least, best] = [off, { yaw: Math.atan2(x, z), far }];
      }
    return best;
  }

  /**
   * The walker says that a moment of a skill has come. He isn't there yet in
   * this picture, so it waits for update().
   */
  mark(what, how = "cast") {
    this.due.push([what, how]);
  }

  // ---- the crescent

  throw(name) {
    const { mover, crescent, ground, camera, walker } = this;
    const { high, roll } = FLIES[name] ?? FLIES.skill_crescent;
    const { yaw, p } = mover;
    const ahead = new V(Math.sin(yaw), 0, Math.cos(yaw));
    const right = new V(-ahead.z, 0, ahead.x);
    const a = (roll * Math.PI) / 180;
    const side = right
      .clone()
      .multiplyScalar(Math.cos(a))
      .addScaledVector(UP, Math.sin(a));
    const from = new V(p.x, p.y + high, p.z).addScaledVector(ahead, 0.75);
    let way = ahead;
    if (walker.flies) {
      // up there it goes where the lens looks
      way = new V(0, 0, -1).applyQuaternion(camera.quaternion);
      from.y = p.y + 1.1;
    }
    const end = cast(
      ground,
      from,
      way,
      walker.flies ? FLIES.air : FLIES.far,
      this.sea,
    );
    const big = walker.flies ? 1.5 : 1;
    crescent.fly(from, way, side, Math.max(0.8, end.far), big);
    this.flight = { from, way: way.clone(), side, end, scar: null, owed: 0 };
    this.shake?.(0.42);
    this.sound?.skill("crescent");
  }

  // on its way it cuts, ploughs and sheds sparks
  sweeps(dt) {
    const { crescent: c, flight: f, ground, weapon } = this;
    const [a, b] = [c.was + (c.was ? 0.1 : -0.5), c.s + 0.1];
    const flat = Math.hypot(f.side.x, f.side.z);
    const wide = c.wide * flat;
    if (Math.abs(f.way.y) < 0.25)
      for (const t of this.things()) {
        for (const at of t.cleave?.(f.from, f.way, f.side, a, b, wide) ?? []) {
          weapon.blast.hit(at, f.way.clone().negate(), 0.7);
          this.hold(0.03, 0.12);
        }
        t.through?.(f.from, f.way, b, 1.1, a);
      }
    const mid = f.from.clone().addScaledVector(f.way, c.s);
    // where its lower end meets the ground it leaves a furrow
    const steep = f.side.y / flat;
    const low = ground.height(mid.x, mid.z);
    const out = clamp((low - mid.y) / Math.max(steep, 0.05), -wide, 0);
    const at = mid
      .clone()
      .addScaledVector(f.side, out / flat)
      .addScaledVector(f.way, -c.size(c.s) * 0.35);
    const floor = ground.height(at.x, at.z);
    const wet = this.sea?.(at.x, at.z) ?? null;
    const touches = steep > 0.4 && out > -wide * 0.98 && mid.y - floor < 1.6;
    if (wet !== null && mid.y - wet < 1.5) {
      f.owed += c.s - c.was;
      if (f.owed > 0.8) {
        f.owed = 0;
        this.wet?.(new V(at.x, wet, at.z), 1.1);
      }
      f.scar = null;
    } else if (touches) {
      f.scar ??= this.scars.begin(0.085);
      at.y = floor + 0.03;
      this.scars.add(f.scar, at, UP);
      f.owed += c.s - c.was;
      if (f.owed > 0.3) {
        f.owed = 0;
        const { chips, blast } = weapon;
        chips.throw(at, 3, f.way.clone().multiplyScalar(2.6).setY(1.6), {
          tones: CLODS,
          size: [0.02, 0.07],
          thin: 0.7,
          wild: 1.2,
          life: 1.8,
          r: 0.06,
        });
        blast.sparks.floor = floor;
        blast.sparks.throw(at, 3, 3.4, f.way);
        this.impact?.smoke.puff(at, 1, new V(0, 0.7, 0), {
          r: 0.08,
          size: 0.4,
          life: 0.9,
          wild: 0.5,
          k: 0.3,
        });
      }
    } else f.scar = null;
    // sparks off both its ends
    f.sheds = (f.sheds ?? 0) + dt * 46;
    while (f.sheds > 1) {
      f.sheds--;
      const e = (Math.random() * 2 - 1) * c.size(c.s) * 0.95;
      weapon.blast.sparks.throw(
        mid.clone().addScaledVector(f.side, e),
        1,
        1.6,
        f.way,
      );
    }
    weapon.flare = { at: mid, k: 1.5 };
  }

  // it is where it ends
  lands() {
    const { crescent: c, flight: f, weapon } = this;
    const { at, n, what } = f.end;
    c.tear();
    const { blast } = weapon;
    if (what === "wall") {
      const l = c.size(c.s) * 0.8;
      const p = at.clone().addScaledVector(n, 0.03);
      this.scars.line(
        p.clone().addScaledVector(f.side, -l),
        p.clone().addScaledVector(f.side, l),
        n,
        0.07,
      );
      blast.hit(at, n, 1.7);
      this.shake?.(0.5);
      this.sound?.struck(1, at.distanceTo(this.mover.p));
    } else if (what === "water") this.wet?.(at, 1.8);
    else if (what) blast.hit(at, n, 1.5, true);
    for (let i = 0; i < 26; i++)
      blast.sparks.throw(
        f.from
          .clone()
          .addScaledVector(f.way, c.s)
          .addScaledVector(f.side, (Math.random() * 2 - 1) * c.size(c.s)),
        1,
        2.6,
        f.way,
      );
  }

  // ---- the storm of cuts

  // it is round what stands near in that direction, or before him
  begins() {
    const { mover, camera, ground, sound } = this;
    const { p, yaw } = mover;
    const ahead = new V(Math.sin(yaw), 0, Math.cos(yaw));
    const near = this.things()
      .flatMap((t) => t.near?.(p, null) ?? [])
      .map(({ at }) => {
        const d = at.clone().sub(p).setY(0);
        const far = d.length();
        return { at, far, off: d.angleTo(ahead) };
      })
      .filter((q) => q.far < STORM.far && q.off < 0.5 + 0.6 / (q.far + 0.1))
      .sort((a, b) => a.far - b.far);
    const mid = p.clone().addScaledVector(ahead, 2.9);
    if (near.length) {
      // in the middle of all that is within reach of the first of them
      const all = near.filter((q) => q.at.distanceTo(near[0].at) < STORM.wide);
      mid.set(0, 0, 0);
      for (const q of all) mid.addScaledVector(q.at, 1 / all.length);
    }
    const air = this.walker.flies;
    mid.y = (air ? p.y : ground.height(mid.x, mid.z)) + 1.1;
    this.storm = {
      air,
      mid,
      yaw,
      hop: -1,
      first: Math.random() * 6,
      left: false,
      done: 0,
      fall: this.things().flatMap((t) => t.mince?.(mid, STORM.wide) ?? []),
    };
    this.ghosts.leave(0.42);
    if (!air) this.impact?.dust(p, 0.2);
    this.strokes.begin();
    web(mid, camera.position, STORM.wide, STORM.lines).forEach((l, i) =>
      this.strokes.cut(
        l.mid,
        l.along,
        l.half,
        l.bow,
        0.03 + i * (0.6 / STORM.lines),
        l.wide,
      ),
    );
    sound?.skill("flurry");
    this.view = { side: 1, near: 1.3 };
  }

  /**
   * Where he is to be seen, after he was put where he is: in the storm that is
   * somewhere else several times a second.
   */
  pose(hero) {
    const { storm: s, walker, mover, ground } = this;
    if (!s || s.done) return;
    const { act } = walker;
    if (act?.name !== "iai_storm") return;
    const hop = HOPS.findLastIndex((t) => act.t >= t);
    if (hop !== s.hop) {
      s.hop = hop;
      s.left = false;
      s.fresh = true;
      walker.dress.fresh();
      if (hop === HOPS.length - 1) {
        // back where he was, and he doesn't look
        mover.yaw = wrap(s.yaw + Math.PI);
        mover.pose(hero);
        if (!s.air) this.impact?.dust(mover.p, 0.25);
        // the lens comes close while the sword goes home
        this.view = { side: 1, near: 0.86 };
      }
    }
    if (hop < 0 || hop >= HOPS.length - 1) return;
    const a = s.first + hop * 2.4;
    const far = 1.25 + 0.75 * ((hop * 0.618) % 1);
    const [x, z] = [s.mid.x + Math.sin(a) * far, s.mid.z + Math.cos(a) * far];
    const y = s.air
      ? s.mid.y - 1.1 + 0.5 * Math.sin(hop * 2.1)
      : Math.max(ground.height(x, z), ground.low);
    hero.position.set(x, y, z);
    hero.rotation.set(0, a + Math.PI, 0, "YXZ");
    hero.updateMatrixWorld(true);
  }

  // and while it lasts
  storms(dt) {
    const { storm: s, walker, strokes, weapon } = this;
    const { act, once } = walker;
    const on = act?.name === "iai_storm";
    const t = on ? act.t : 9;
    if (on && s.hop >= 0 && s.hop < HOPS.length - 1) {
      const from = HOPS[s.hop];
      if (!s.left && t > from + 0.62 * (HOPS[s.hop + 1] - from)) {
        s.left = true;
        this.ghosts.leave(0.3);
      }
      this.shake?.(0.22);
      weapon.flare = { at: s.mid.clone(), k: 0.9 };
    }
    // the sword is home, or he was torn out of it: now all of it falls
    if (!s.done && t >= once.iai_storm.click) {
      s.done = 1e-3;
      strokes.break();
      this.view = null;
      this.hold(0.07, 0.04);
      this.shake?.(1);
      this.sound?.skill("apart");
      const { blast } = weapon;
      const up = new V(0, 1, 0);
      blast.ring(s.mid, up, 0.3, STORM.wide * 1.25, { sec: 0.42, n: 5 });
      blast.sparks.floor = s.mid.y - 1.08;
      blast.sparks.throw(s.mid, 70, 6.5);
      for (const x of this.things()) x.felt?.(s.mid, 3);
      weapon.flare = { at: s.mid.clone(), k: 2.6 };
    }
    if (!s.done) return;
    s.done += dt;
    for (let i = 0; i < 6 && s.fall.length; i++) s.fall.shift().act();
    if (s.done > 0.7) this.storm = null;
  }

  // ---- the leap

  // out of the sky, the sword over his head
  plunges() {
    const { walker } = this;
    if (!this.plunge?.()) return false;
    if (walker.out && walker.slash("skill_leap")) {
      walker.arms.t = 0.6;
      walker.arms.wait = 0.76;
    }
    this.sound?.skill("whirl");
    this.shake?.(0.5);
    this.tell?.("leap");
    return true;
  }

  leaps(how) {
    const { mover, impact, sound, ground, weapon } = this;
    const { p, yaw } = mover;
    const up = new V(0, 1, 0);
    if (how === "rises") {
      impact?.dust(p, 0.7);
      impact?.ring(p.clone().setY(p.y + 0.12), up, 1.7, 0.34, 0.5);
      this.shake?.(0.35);
      sound?.skill("whirl");
      this.view = this.low ? { near: 1.1 } : { near: 1.34, rise: 1.0 };
    } else if (how === "dives") {
      this.view = { near: 1.3, rise: 0 };
      // the air is torn from up there to where he comes down
      this.strokes.begin();
      const ahead = new V(Math.sin(yaw), 0, Math.cos(yaw));
      const still = new V();
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4 + Math.random() * 0.5;
        const r = 0.3 + 0.75 * ((i * 0.618) % 1);
        const half = 0.9 + Math.random() * 0.9;
        const at = p
          .clone()
          .addScaledVector(ahead, 0.5)
          .add(new V(Math.sin(a) * r, 0.5 + half, Math.cos(a) * r));
        this.strokes.cut(
          at,
          new V(0, -1, 0),
          half,
          still,
          0.02 + i * 0.008,
          0.026,
        );
      }
    } else if (how === "strikes") {
      const at = new V(Math.sin(yaw), 0, Math.cos(yaw))
        .multiplyScalar(LEAP.blade)
        .add(p);
      this.strikes(at);
      this.strokes.break();
      this.view = null;
      weapon.flare = {
        at: at.clone().setY(ground.height(at.x, at.z) + 0.6),
        k: 3,
      };
    }
  }

  /** The ground breaks there. k: how hard. */
  strikes(at, k = 1) {
    const { ground, quake, impact, weapon, sound } = this;
    const wet = this.sea?.(at.x, at.z) ?? null;
    this.hold(0.085, 0.03);
    this.shake?.(1.5 * k);
    sound?.skill("quake");
    const up = new V(0, 1, 0);
    const p = new V(at.x, ground.height(at.x, at.z), at.z);
    const { blast } = weapon;
    if (wet !== null) {
      this.wet?.(p.clone().setY(wet), 3);
      impact?.ring(p.clone().setY(wet + 0.1), up, 5, 0.6, 0.8);
      return;
    }
    // (his blade may be in a wall already: what he stands on counts)
    const on = ground.kind(this.mover.p.x, this.mover.p.z);
    quake.break(p, on, ground);
    impact?.ring(p.clone().setY(p.y + 0.14), up, 5.2, 0.5, 1);
    impact?.ring(p.clone().setY(p.y + 0.3), up, 3, 0.36, 0.7);
    impact?.dust(p, 2.1);
    blast.sparks.floor = p.y;
    blast.sparks.throw(p.clone().setY(p.y + 0.1), 60, 7.5);
    impact?.clods(p, on, 70);
    // whatever stands round it flies away from it
    for (const t of this.things()) {
      for (const m of t.round?.(p, LEAP.wide) ?? []) {
        const near = 1 - m.far / (LEAP.wide + 0.5);
        weapon.soon.push({
          t: 0.015 + m.far * 0.028,
          act: () => m.hit(m.way, 1.45 + 1.1 * near),
        });
      }
      t.felt?.(p.clone().setY(p.y + 2.2), 3);
    }
  }

  // ---- the dragon

  // where on the blade, 0 at its guard and 1 at its tip
  edge(k, out) {
    const [a, b] = [new V(), new V()];
    this.walker.blade(a, b);
    return out.lerpVectors(a, b, k);
  }

  dragons(how) {
    const { mover, walker, camera, weapon, sound, impact } = this;
    const { p, yaw } = mover;
    const { blast } = weapon;
    const up = new V(0, 1, 0);
    if (how === "gathers") {
      sound?.skill("gather");
      this.burning = { t: 0, k: 0, owed: 0 };
      const l = blast.comet(p, up, 1.4, { wide: 0.045 });
      l.from = (v) => this.edge(-0.05, v);
      l.to = (v) => this.edge(Math.max(0.02, this.burning?.k ?? 0), v);
      this.burning.lance = l;
      this.view = { side: 0.85, near: 1.22, rise: 0.2 };
    } else if (how === "cast") {
      let way = new V(Math.sin(yaw), 0, Math.cos(yaw));
      if (walker.flies)
        way = new V(0, 0, -1).applyQuaternion(camera.quaternion);
      this.wyrm.start(p, yaw, way);
      this.thrust = { way, from: null, met: new Set() };
      impact?.dust(p, 0.5);
      this.shake?.(0.3);
    } else if (how === "goes") {
      if (this.burning) {
        const { lance } = this.burning;
        lance.sec = lance.t + 0.2;
        this.burning = null;
      }
      const tip = this.edge(1, new V());
      const { way } = this.thrust ?? { way: up };
      this.hold(0.05, 0.05);
      this.shake?.(1.1);
      sound?.skill("roar");
      impact?.ring(tip, way, 1.5, 0.32, 0.9);
      impact?.ring(tip.clone().addScaledVector(way, 0.7), way, 1.0, 0.3, 0.8);
      blast.stars[0].flash((v) => v.copy(tip), {
        tone: [1, 0.2, 0.16],
        size: 1.6,
        sec: 0.3,
      });
      blast.sparks.throw(tip, 40, 7, way);
      this.view = { side: 0.75, near: 1.5, rise: 0.6, tilt: 0.24 };
      this.after = 1.5;
    }
  }

  // while the light is drawn into the blade, and while it flies
  serves(dt) {
    const { burning: b, wyrm, weapon, walker, thrust } = this;
    const { blast } = weapon;
    if (b) {
      if (walker.act?.name !== "skill_dragon" && !walker.arms) {
        b.lance.sec = b.lance.t + 0.1;
        this.burning = null;
      } else {
        b.t += dt;
        b.k = clamp((b.t - 0.04) / 0.32, 0, 1);
        b.owed += dt * 5;
        if (b.owed > 1) {
          b.owed--;
          // rings of light close round him
          const at = this.mover.p.clone();
          at.y += 0.3 + 1.3 * Math.random();
          blast.ring(at, new V(0, 1, 0), 1.5, 0.3, { sec: 0.3, n: 3 });
        }
        if (Math.random() < dt * 40)
          blast.sparks.throw(this.edge(b.k, new V()), 1, 1.4);
      }
    }
    if (!wyrm.on) return;
    const was = wyrm.at.clone();
    wyrm.update(dt, this.t);
    if (!wyrm.on) return;
    const { at } = wyrm;
    if (at.y - this.mover.p.y < 9) weapon.flare = { at: at.clone(), k: 1.9 };
    // it sheds sparks all along
    for (let i = 0; i < 2; i++) {
      const s = wyrm.spine[Math.floor(Math.random() ** 2 * wyrm.spine.length)];
      if (s.w > 0) blast.sparks.throw(new V(s.x, s.y, s.z), 1, 1.7, wyrm.way);
    }
    // and goes through whatever is in its way
    const step = at.distanceTo(was);
    if (wyrm.far < wyrm.round || step > 3) return;
    const way = at
      .clone()
      .sub(was)
      .divideScalar(step || 1);
    for (const t of this.things()) {
      for (const m of t.all?.(was, way, step, 0.55) ?? []) {
        if (thrust.met.has(m.key)) continue;
        thrust.met.add(m.key);
        m.hit(way, 2.3);
        blast.hit(m.at, m.n, 1.4);
        this.shake?.(0.5);
      }
      t.through?.(was, way, step, 1.6, 0);
    }
  }

  // ---- once a frame, after he has moved

  /** @param real  how long it was for the visitor, however slow the garden is */
  update(dt, real = dt) {
    this.t += dt;
    if (this.stop.t > 0) this.stop.t -= real;
    const { walker, crescent } = this;
    for (const [what, how] of this.due.splice(0))
      if (/crescent$/.test(what)) this.throw(what);
      else if (/storm$/.test(what)) this.begins();
      else if (/leap$/.test(what)) this.leaps(how);
      else if (/dragon$/.test(what)) this.dragons(how);
    if (walker.act?.name === "skill_leap") {
      walker.act.k ??= this.reach;
      walker.act.low = this.low;
      // up there it hangs for a moment
      const { t } = walker.act;
      this.slow = t > 0.58 && t < 0.74 ? 0.6 : 1;
    } else {
      this.slow = 1;
      // (the lens stays with the dragon for a while)
      this.after = Math.max(0, (this.after ?? 0) - dt);
      const now = this.now;
      if (now !== "dragon" && now !== "storm" && !this.after && this.view?.near)
        this.view = null;
    }
    this.serves(dt);
    // (in the storm each place he is in has a stroke of its own)
    const { storm } = this;
    const on = !!this.now && walker.edges.sword && !storm?.fresh;
    if (storm) storm.fresh = false;
    if (on) walker.blade(...this.blade);
    this.trail.update(dt, on, ...this.blade);
    if (storm) this.storms(dt);
    const { act } = walker;
    let to = 0;
    if (this.now === "storm" && !storm?.done)
      to = clamp((act.t - 0.06) / 0.2, 0, 1);
    // the dragon takes only some of the light
    else if (this.now === "dragon" && act.t < 1.03)
      to = 0.62 * clamp((act.t - 0.16) / 0.3, 0, 1);
    if (this.follow.calm) to = 0;
    this.hush += (to - this.hush) * (1 - Math.exp(-dt * (to ? 26 : 13)));
    this.strokes.update(dt);
    this.ghosts.update(dt);
    this.quake.update(dt);
    if (crescent.on) {
      const there = crescent.update(dt, this.t);
      if (crescent.on && !crescent.gone) this.sweeps(dt);
      if (there) this.lands();
    }
    this.scars.update(dt);
    // the light of it on him
    const near =
      crescent.on && !crescent.gone ? Math.exp(-crescent.s * 0.5) : 0;
    if (near)
      this.glow.at
        .copy(this.flight.from)
        .addScaledVector(this.flight.way, crescent.s);
    this.glow.k = near * 1.9;
    if (this.hush > 0.02 && !near) {
      // in the dark something crimson still falls on him, from the lens's side
      const { p } = this.mover;
      this.glow.at.lerpVectors(p, this.camera.position, 0.45);
      this.glow.at.y = p.y + 1.9;
      this.glow.k = this.hush * 2.2;
    }
  }

  dispose() {
    this.crescent.dispose();
    this.scars.dispose();
    this.strokes.dispose();
    this.quake.dispose();
    this.wyrm.dispose();
    this.ghosts.dispose();
    this.trail.dispose();
  }
}
