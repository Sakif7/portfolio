// A duel on the terrace against one of the machines from the kit table. First
// both stand still, and whoever moves too soon has lost the moment. Then blow
// against blow: stopped in time they cost it its balance, and off balance it
// can be cut. When its armour is gone there is one last cut.
//
// Each of the drawn machines fights in its own way: see styles.mjs. Some of
// them shoot, and what they shoot he can cut out of the air as well.
//
// His metal arm fights along. What he stops goes into it, and out of it comes a
// shot that throws the machine out of its blow; full, it is the cannon.
//
// They stand on a line from south to north, he on its southern end; the lens
// looks at them from the east, into the setting sun.
import * as THREE from "three";
import { Blast, heat } from "../blast.mjs";
import { DROP } from "./blows.mjs";
import { inside, LOOKED, numberOf, RARE, SIX, SLOTS } from "./boxes.mjs";
import { Glint, Slash, steel } from "./flair.mjs";
import { Foe } from "./foe.mjs";
import { ease } from "./keys.mjs";
import { Kits } from "./kits.mjs";
import { Sparks } from "./sparks.mjs";
import { upright } from "../upright.mjs";

const { Vector3: V } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
const NORTH = Math.PI;

export const moves = "duel";
export const once = {
  parry_high: { free: 0.52, fade: 0.05 },
  parry_left: { free: 0.52, fade: 0.05 },
  parry_right: { free: 0.52, fade: 0.05 },
  hurt: { free: 0.9, fade: 0.05, back: true },
  slip: { free: 0.52, fade: 0.04, back: true, rate: 1.2 },
  duck: { free: 0.6, fade: 0.04, rate: 1.12 },
};

/** The machines that were always there: the six, one after the other. */
const HOUSE = ["ronin", "mantis", "bastion", "kite", "wraith", "barrage"].map(
  (w) => numberOf(w),
);
/** And when there is nobody else, a stranger with parts of several of them. */
const stranger = (n) => {
  const from = {};
  SLOTS.forEach((slot, i) => {
    from[slot] = SIX[(n * (2 * i + 1) + i * i + (n >> 2)) % SIX.length];
  });
  return numberOf(from, 1 + (n % LOOKED));
};
/** Whose weapon a machine has; nobody's for the old ones. */
const armsOf = (seed) => inside(seed)?.from?.weapon;
const HOME = 1.35; // how far from the middle he likes to stand
const DASH = 4.7; // how far his dash takes him
const BACK = 0.85; // and a step back
const LIVES = 3;
/** What his arm can do here: little comes back by itself. See weapon.mjs. */
const ARM = { fill: 0.02, palm: 0.3, least: 0.28, big: 0.9, ray: [1, 1] };
/** So long a machine waits when it sees the cannon. */
const FEAR = 0.85;
/** What a blow he stops puts into it, and one he stops at the last moment. */
const FED = [0.17, 0.34];
const RED = [1, 0.12, 0.05];

export default class Duel {
  constructor(tools) {
    /** He may keep his flight suit on for it. */
    this.suits = true;
    this.k = tools;
    this.at = "dojo";
    this.site = tools.place;
    this.kits = new Kits(tools.base);
    const { scene } = tools.world;
    this.sparks = new Sparks(scene, 0, 260, true);
    this.glint = new Glint(scene);
    // it may have a blade in each hand
    this.its = [0, 1].map(() => new Slash(scene, { keep: 0.22 }));
    this.tips = [null, null];
    /** Its shots: the light, and what is on its way. */
    this.fire = new Blast(scene, 10);
    this.flights = [];
    this.eye = { p: new V(6.4, 1.1, 0), to: new V(-1.5, 1.2, 0), fov: 31 };
    this.v = [new V(), new V(), new V(), new V()];
    /** What a shot out of his arm can hit: see Weapon. */
    this.targets = [
      {
        near: () => (this.foe ? [{ at: this.heart(), r: 0.4 }] : []),
        meet: (...line) => this.meets(...line),
        all: (...line) => [this.meets(...line)].filter(Boolean),
      },
    ];
    this.wins = tools.duels.length;
    this.soft = 3;
  }

  // ---- who comes next

  /**
   * The newest machine he has built and not beaten yet; when there is none, a
   * stranger. Kuro-Oni never fights him: that one is his own.
   */
  choose() {
    const { built, duels } = this.k;
    const open = [...built].reverse().concat(HOUSE);
    return (
      open.find((s) => !duels.includes(s) && s !== RARE) ??
      stranger(duels.length)
    );
  }

  async ready() {
    const seed = this.choose();
    if (this.order?.seed !== seed)
      this.order = { seed, kit: await this.kits.limbs(seed) };
    this.k.sound.bring("dojo");
  }

  // ---- from outside

  start() {
    const { walker, mover, him, follow, ground, weapon } = this.k;
    weapon.rule(ARM);
    weapon.power = 0.6;
    this.clock = 0;
    this.slow = { k: 1, left: 0 };
    this.level = this.k.duels.length;
    this.lives = LIVES;
    this.parts = this.armour = Math.min(15, 10 + this.level);
    this.need = Math.min(7, 3 + Math.floor(this.level / 2));
    this.balance = 0;
    this.held = false;
    this.lock = 0;
    this.coming = null;
    this.up = this.away = null;
    this.reels = 0; // a shot has just hit it: 1, the cannon: 2
    this.push = 0;
    this.dip = 0;
    this.goal = null;
    this.foe?.dispose();
    const { kit } = this.order;
    for (const s of this.its) s.paint(steel(kit.glows));
    this.fire.paint(heat(kit.glows));
    this.flights = [];
    this.seen = 0;
    this.foe = new Foe(this.site, kit, {
      // those that were drawn are taller by nature
      size: (kit.measures ? 0.87 : 1) * (0.96 + 0.03 * Math.min(6, this.level)),
      tell: (what, d) => this.noise(what, d),
    });
    this.foe.pose = { ...this.foe.guard, ...this.foe.style.kneel };
    this.foe.place(-2.2);
    ground.posts.push((this.post = { x: 0, z: -2.2, r: 0.35, on: false }));
    mover.place(0, 2.2, NORTH);
    mover.aim = null;
    follow.yaw = NORTH;
    walker.show(false);
    walker.begin(null, 0);
    walker.first = true;
    walker.fit = { body: (dt) => this.sink(dt) };
    him.lamp.wide = { mid: new V(0, 1.1, 0), half: 3.3 };
    this.k.face.base = "focused";
    this.view = "wake";
    this.shot = 0;
    this.eyeAt(0);
    this.script = this.duel();
    this.tell({
      phase: "wake",
      name: kit.name,
      meaning: kit.meaning,
      lives: this.lives,
      armour: this.armour,
      of: this.parts,
      balance: 0,
      cue: null,
      wins: this.level,
      arm: weapon.power,
      shoots: !!this.foe.style.shoots,
      fresh: !this.k.duels.some((s) => armsOf(s) === armsOf(this.order.seed)),
    });
  }

  stop() {
    const { walker, him, ground, mover, weapon } = this.k;
    this.script = null;
    this.sheathe();
    weapon.loose();
    weapon.rule();
    this.foe?.dispose();
    this.foe = null;
    this.flights = [];
    for (const s of this.its) s.clear();
    this.glint.mesh.visible = false;
    ground.posts.splice(ground.posts.indexOf(this.post), 1);
    walker.fit = null;
    mover.aim = null;
    him.lamp.wide = null;
    if (walker.act) walker.begin(null, 0);
    walker.show(false);
    this.k.face.base = "serious";
    this.k.sound.suspense(false);
  }

  dispose() {
    this.foe?.dispose();
    this.kits.dispose();
    for (const x of [this.sparks, this.glint, this.fire, ...this.its])
      x.dispose();
  }

  tell(news) {
    this.k.tell({ id: "duel", ...news });
  }

  /** How fast time goes. */
  time() {
    return this.slow.k;
  }

  get gaze() {
    return this.foe
      ? this.v[3].set(0, 1.9, this.foe.z + (this.foe.pose.z ?? 0))
      : null;
  }

  // he walks up when he was pushed back too far
  go() {
    const { mover } = this.k;
    if (this.goal === null || mover.p.z < this.goal + 0.05) {
      this.goal = null;
      return null;
    }
    return { x: 0, y: 1, pace: "walk" };
  }

  // ---- keys

  key(name) {
    if (name === " " || name === "up") {
      this.hand(name === " ");
      return true;
    }
    if (name === "r" || name === "arm") {
      this.shoot();
      return true;
    }
    if (name === "v" || name === "blade" || name === "sword") {
      if (this.fights && this.clock >= this.lock) this.k.weapon.blade();
      return true;
    }
    if (/^([wasdq]|high|low|left|right)$/.test(name)) {
      this.evade();
      return true;
    }
    if (name === "e" || name === "enter") {
      if (this.phase !== "won" && this.phase !== "lost") return true;
      this.again();
      return true;
    }
    return false;
  }

  /** It is blow against blow, or it stands open. */
  get fights() {
    return this.phase === "fight" || this.phase === "open";
  }

  /** The key for his arm goes down. When it is let go the weapon hears itself. */
  shoot() {
    const { walker, weapon } = this.k;
    if (!this.fights || this.clock < this.lock) return;
    if (walker.act?.name === "hurt") return;
    if (weapon.power >= ARM.least) {
      this.up = null;
      this.lock = this.clock + 0.24;
    }
    weapon.press();
  }

  // his arm is a hand again
  sheathe() {
    if (this.k.walker.bladed) this.k.weapon.blade();
  }

  hand(on) {
    this.held = on;
    if (!on) {
      this.freed = this.clock;
      this.k.walker.loose();
      return;
    }
    if (this.phase === "fight") this.stopIt();
    else if (this.phase === "open") this.cut();
  }

  again() {
    if (this.waits) return;
    this.waits = true;
    void this.ready().then(() => {
      this.waits = false;
      this.k.veil(() => {
        this.stop();
        this.start();
      });
    });
  }

  /** His blade goes up. */
  stopIt() {
    const { walker, sound } = this.k;
    const { clock, coming } = this;
    if (clock < this.lock || walker.act?.name === "hurt") return;
    const how = coming && !coming.S.dodge ? coming.S.stop : "parry_left";
    const left = coming ? coming.at - clock : 1;
    this.up = { t: clock };
    this.lock = clock + 0.36;
    walker.begin(how, 0.045, clamp(0.095 - left, 0, 0.09));
    sound.play("swing", { loud: -30, rate: 1.25, air: 0.3 });
  }

  /** Out of the way. */
  evade() {
    const { walker, sound } = this.k;
    const { clock, coming, phase } = this;
    if (phase !== "fight" || clock < this.lock) return;
    if (walker.act?.name === "hurt") return;
    this.away = { t: clock };
    this.up = null;
    this.lock = clock + 0.52;
    walker.begin(coming?.S.dodge ?? (coming?.S.shot ? "duck" : "slip"), 0.05);
    sound.play("cloth", { loud: -24, rate: 1.1 });
  }

  cut() {
    const { walker, mover, face } = this.k;
    const after = walker.cutting ? walker.act : null;
    walker.cut();
    face.show("angry", 0.7);
    mover.aim = { x: 0, z: this.foe.z, after, reach: 1.42 };
  }

  // ---- the course of it

  *wait(sec) {
    let t = 0;
    while (t < sec) t += yield;
  }

  *duel() {
    yield* this.wake();
    yield* this.stand();
    while (this.lives > 0 && this.armour > 0) {
      yield* this.exchange();
      if (this.lives > 0) yield* this.opening();
    }
    while (this.lives > 0) if (yield* this.last()) return yield* this.win();
    yield* this.lose();
  }

  /** Something happens while the picture is black. */
  *black(change) {
    let done = false;
    this.k.veil(() => {
      change();
      done = true;
    });
    while (!done) yield;
  }

  turn(phase, news = {}) {
    this.phase = phase;
    this.tell({ phase, ...news });
  }

  *wake() {
    const { foe } = this;
    const { sound, walker } = this.k;
    yield* this.wait(0.7);
    foe.power.to = 1;
    sound.play("power", { loud: -20 });
    this.drum(0, -20);
    yield* this.wait(0.7);
    foe.go({}, 1.15);
    sound.play("servo", { loud: -24 });
    yield* this.wait(1.0);
    this.view = "side";
    walker.begin("ready_to_draw", 0.8);
    yield* this.wait(0.9);
  }

  // both stand still; then it strikes, and he has to be first
  *stand() {
    const { foe } = this;
    const { sound, walker, mover } = this.k;
    sound.suspense(true);
    this.view = "still";
    this.shot = 0;
    this.turn("stand", { cue: "hold" });
    this.drum(1, -15);
    let t = 0;
    while (!this.held && t < 9) t += yield;
    this.tell({ phase: "stand", cue: "wait" });
    const open = this.held;
    // while he waits it may only pretend
    const quiet = function* (sec) {
      let s = 0;
      while (s < sec) {
        s += yield;
        if (open && !this.held) return true;
      }
      return false;
    }.bind(this);
    let early = yield* quiet(rnd(2.4, 1.2));
    let feints = Math.floor(rnd(1.4 + Math.min(1.6, this.level * 0.5)));
    const { strikes, finale } = foe.style;
    const S = strikes.shot ?? strikes[finale];
    while (!early && feints-- > 0) {
      const { top } = Math.random() < 0.5 ? S : (strikes.right ?? S);
      foe.go(blend(foe.guard, { ...foe.guard, ...top }, 0.42), 0.13);
      sound.play("servo", { loud: -28, rate: 1.4, sec: 0.3 });
      early = yield* quiet(0.2);
      foe.go({}, 0.3);
      if (!early) early = yield* quiet(rnd(1.5, 0.6));
    }
    // now
    const wind = Math.max(0.27, 0.37 - 0.02 * this.level);
    const total = wind + DROP;
    foe.go(S.top, wind);
    foe.stride(mover.p.z - S.far, total, (x) => x * x * (3 - 2 * x));
    foe.body.pace = 0.16;
    this.flare(false, S);
    sound.suspense(false);
    sound.play("servo", { loud: -22, rate: 1.5, sec: 0.5 });
    if (!early) this.tell({ phase: "stand", cue: "now" });
    let let_go = null;
    let fell = false;
    t = 0;
    while (t < total) {
      t += yield;
      if (!fell && t >= wind) {
        fell = true;
        if (S.shot) this.shoots(S, DROP);
        else {
          foe.drop(S);
          this.whoosh();
        }
      }
      if (!early && open && !this.held && let_go === null) {
        let_go = t;
        break;
      }
    }
    foe.body.pace = 0.28;
    this.tell({ phase: "stand", cue: null });
    if (let_go !== null) {
      // he is quicker
      foe.stride(foe.z, 0.01);
      const far = mover.p.z - foe.z;
      this.lash(clamp(far - 1.15, 0.9, 4));
      this.drum(2, -11);
      this.slowly(0.32, 0.4);
      // right through its shot
      if (this.bolt) this.splits(this.bolt);
      yield* this.wait(0.16);
      this.land(2);
      foe.play([[0.2, S.back]], true);
      foe.stride(foe.z - 0.7, 0.5);
      yield* this.wait(0.5);
      foe.go({}, 0.6);
      yield* this.wait(0.3);
      yield* this.away_();
    } else {
      this.struck();
      walker.show(true);
      yield* this.wait(0.55);
      foe.go({}, 0.5);
      foe.stride(mover.p.z - foe.style.rest, 0.6);
      yield* this.wait(0.6);
    }
    sound.suspense(false);
    this.view = "side";
    this.goal = HOME;
  }

  /** He gets himself out of reach again, back to where he likes to stand. */
  *away_() {
    const { walker, mover, sound } = this.k;
    walker.begin("slip", 0.08);
    walker.act.k = clamp((HOME - mover.p.z) / BACK, 1, 2.9);
    sound.play("cloth", { loud: -24 });
    yield* this.wait(0.55);
  }

  // blow after blow, until one of them can't any more
  *exchange() {
    const { foe } = this;
    const { mover } = this.k;
    const { strikes, plan, rest } = foe.style;
    this.turn("fight", { cue: null });
    const goes = () =>
      this.lives > 0 && this.armour > 0 && this.balance < this.need;
    while (goes()) {
      const row = plan(this.level, this.seen);
      for (const [i, name] of row.entries()) {
        this.seen++;
        const S = strikes[name];
        yield* S.salvo ? this.salvo(S) : this.blow(S, i === 0);
        if (!goes()) break;
      }
      if (!goes()) break;
      // a breath
      foe.go({}, 0.45);
      foe.stride(mover.p.z - rest, 0.7);
      if (mover.p.z > HOME + 0.5) this.goal = HOME;
      for (let t = rnd(1.1, 0.6); t > 0 && !this.reels;) t -= yield;
      if (this.reels) yield* this.recoil();
    }
  }

  *blow(S, first) {
    const { foe, level } = this;
    const { mover, sound } = this.k;
    const red = !!S.dodge;
    const quick = (1 - Math.min(0.34, level * 0.045)) * (S.quick ?? 1);
    let wind = (first ? 0.67 : S.shot ? 0.36 : 0.49) * quick;
    const hold = (first ? rnd(0.42, 0.14) : rnd(0.24, 0.04)) * quick;
    // a shot is on its way for as long as it is far
    const drop = S.shot ? Math.max(DROP, (S.far - 0.9) / S.shot.fast) : DROP;
    if (S.ghost && first) {
      yield* this.gone(S);
      wind = 0.3;
    }
    const lead = Math.min(
      wind + hold + drop - DROP,
      (red ? 0.52 : 0.4) * Math.max(0.75, quick) + 0.06,
    );
    const total = wind + hold + drop;
    foe.go(S.top, wind);
    foe.stride(mover.p.z - S.far - (S.shot ? 0 : 0.35), wind + hold);
    sound.play("servo", { loud: -29, rate: rnd(1.25, 0.95), sec: wind });
    const coming = { S, at: this.clock + total };
    this.coming = coming;
    let shone = false;
    let fell = false;
    let high = false;
    // it hesitates before the cannon, but not for long
    let fear = FEAR;
    while (this.clock < coming.at && !this.reels) {
      if (fear > 0 && this.loads && coming.at - this.clock > drop + 0.1) {
        const dt = yield;
        coming.at += dt;
        fear -= dt;
        continue;
      }
      const left = coming.at - this.clock;
      if (!high && left <= hold + drop) {
        high = true;
        foe.wait(S, hold);
      }
      if (!shone && left <= lead) {
        shone = true;
        this.flare(red, S);
        this.tell({ phase: "fight", cue: red ? "dodge" : "stop" });
      }
      if (!fell && left <= drop) {
        fell = true;
        if (S.shot) this.shoots(S, left);
        else {
          foe.drop(S);
          foe.stride(this.k.mover.p.z - S.far, DROP);
          this.whoosh(red);
        }
      }
      yield;
    }
    this.coming = null;
    this.tell({ phase: "fight", cue: null });
    if (this.reels) {
      yield* this.recoil();
      return;
    }
    const { clock, up, away } = this;
    const late = up ? clock - up.t : 9;
    const gone = away ? clock - away.t : 9;
    const reach = Math.max(0.13, 0.2 - 0.008 * level);
    if (!red && late <= reach) {
      if (S.shot) this.parried(S, late < 0.085);
      else this.stopped(S, late < 0.085);
      yield* this.wait(0.16);
    } else if (gone > 0.02 && gone < 0.46) {
      // past him
      if (red) this.gain(1);
      if (S.shot) this.goesOn();
      else if (S.heavy || S === foe.style.strikes.crown) {
        yield* this.wait(0.06);
        this.bite();
      }
      yield* this.wait(S.shot ? 0.24 : 0.42);
    } else {
      if (S.shot) this.bursts(S);
      this.struck();
      yield* this.wait(0.66);
    }
  }

  /** It dissolves, and is there again right in front of him. */
  *gone(S) {
    const { foe } = this;
    const { mover, sound } = this.k;
    sound.play("cloth", { loud: -20, rate: 0.7 });
    foe.vanish(true);
    foe.go({ y: 0.62, lean: 26 }, 0.16);
    yield* this.wait(0.16);
    foe.body.pace = 0.09;
    foe.stride(mover.p.z - S.far - 0.5, 0.14);
    yield* this.wait(rnd(0.5, 0.22));
    foe.body.pace = 0.28;
    foe.vanish(false, 16);
    sound.play("swing", { loud: -22, rate: 0.7 });
  }

  // ---- what it shoots

  /** Something of light on its way: sec seconds from one place to another. */
  sends(from, to, sec, { long = 1.5, wide = 0.105, then } = {}) {
    const at = from.clone();
    const way = to.clone().sub(from).normalize();
    this.fire.comet(at, way, sec, { long, wide });
    const f = { at, way, from: from.clone(), to: to.clone(), t: 0, sec, then };
    this.flights.push(f);
    return f;
  }

  fly(dt) {
    this.flights = this.flights.filter((f) => {
      f.t += dt;
      f.at.lerpVectors(f.from, f.to, Math.min(1, f.t / f.sec));
      if (f.t < f.sec) return true;
      f.then?.(f);
      return false;
    });
  }

  /** It fires, and in sec seconds that is where he stands. */
  shoots(S, sec, off = null) {
    const { foe, fire } = this;
    const { sound, mover, shake } = this.k;
    const { from, big } = S.shot;
    foe.drop(S);
    const at = foe.body.muzzle(from, new V());
    const to = new V(0, 1.24, mover.p.z - 0.34);
    if (off) to.add(off);
    const way = to.clone().sub(at).normalize();
    this.bolt = this.sends(at, to, sec, big ? { long: 1.5, wide: 0.3 } : {});
    fire.stars[0].flash((p) => p.copy(at), {
      tone: fire.star,
      size: big ? 1.5 : 0.8,
      sec: big ? 0.3 : 0.16,
    });
    fire.ring(at, way, 0.05, big ? 1.1 : 0.42, { sec: 0.24 });
    if (big) fire.smoke.puff(at, 7, way.clone().multiplyScalar(1.6));
    sound.play(
      big ? "cannon" : from === "tool" && !foe.body.rounds ? "line" : "palm",
      {
        loud: big ? -11 : -15,
        rate: big ? 1.1 : 1.35,
      },
    );
    shake(big ? 0.7 : 0.22);
  }

  /** He cuts it out of the air. Just in time it goes back where it came from. */
  parried(S, just) {
    const { foe, fire, bolt } = this;
    const { sound, shake } = this.k;
    const { big } = S.shot;
    const at = bolt.to;
    this.glint.flash((p) => p.copy(at), {
      size: just ? 0.95 : 0.6,
      sec: just ? 0.34 : 0.2,
      tone: fire.star,
    });
    this.sparks.throw(at, just ? 40 : 24, just ? 5 : 3.8, new V(0.2, 0.6, 0.4));
    sound.play("clash", { loud: just ? -12 : -15, rate: 1.25, air: 1 });
    if (just) sound.play("ring", { loud: -17, air: 1.4, rate: 1.2 });
    shake(big ? 0.8 : just ? 0.55 : 0.32);
    this.push = big ? 2.4 : just ? 0.4 : 0.9;
    this.dip = big ? 1 : 0.35;
    this.k.weapon.feed(FED[just || big ? 1 : 0]);
    this.lock = this.clock;
    this.up = null;
    this.slowly(just ? 0.14 : 0.3, just ? 0.13 : 0.04);
    if (big) this.splits(bolt);
    else if (just)
      this.sends(at, this.heart(), 0.14, {
        then: ({ to, way }) => {
          if (this.foe !== foe) return;
          fire.hit(to, way.clone().negate(), 0.8);
          foe.knock(0.8, rnd() < 0.5 ? 1 : -1);
          sound.play("struck", { loud: -15 });
        },
      });
    else {
      // off to one side
      const o = S.stop === "parry_left" ? 1 : S.stop === "parry_right" ? -1 : 0;
      const to = at
        .clone()
        .add(new V(o * 3.4 + rnd(0.6, -0.6), rnd(3.4, 1.6), rnd(2, -1)));
      this.sends(at, to, 0.16);
    }
    this.gain((just ? 2 : 1) + (big ? 1 : 0));
  }

  /** Cut in two: the halves go past him on both sides. */
  splits({ to, at }) {
    this.bolt = null;
    const from = (this.flights.length ? at : to).clone();
    for (const f of this.flights) f.t = f.sec;
    for (const o of [1, -1])
      this.sends(from, from.clone().add(new V(o * 1.7, -0.9, 3.6)), 0.2, {
        wide: 0.12,
        then: ({ to: p }) => {
          this.fire.bang(p.setY(0.06), new V(0, 1, 0), 0.42, false);
          this.k.sound.play("bang", { loud: -19, rate: 1.25 });
        },
      });
  }

  /** Nobody was in its way. */
  goesOn() {
    const { bolt } = this;
    if (!bolt) return;
    const to = bolt.to.clone().addScaledVector(bolt.way, 6);
    this.sends(bolt.to, to, 0.2);
  }

  /** It hits him. */
  bursts(S) {
    const { to, way } = this.bolt;
    if (S.shot.big) this.fire.bang(to, way.clone().negate(), 0.55, false);
    else this.fire.hit(to, way.clone().negate(), 1);
    this.k.sound.play(S.shot.big ? "bang" : "struck", { loud: -14 });
  }

  /** It keeps firing with both guns: as long as his sword goes round, nothing comes through. */
  *salvo(S) {
    const { foe, level, fire } = this;
    const { mover, sound, walker, shake, weapon } = this.k;
    const quick = 1 - Math.min(0.34, level * 0.045);
    const wind = 0.85 * quick;
    const fly = (S.far - 0.9) / S.shot.fast;
    const many = 9 + Math.min(7, level);
    const gap = 0.1;
    foe.go(S.top, wind * 0.6);
    foe.stride(mover.p.z - S.far, wind);
    sound.play("servo", { loud: -23, rate: 1.7, sec: wind });
    const first = this.clock + wind + fly;
    const coming = { S, at: first };
    this.coming = coming;
    let shone = false;
    let [sent, come] = [0, 0];
    let through = false;
    const ways = ["parry_left", "parry_right", "parry_high"];
    while (come < many && !this.reels) {
      const { clock } = this;
      if (!shone && first - clock <= 0.5) {
        shone = true;
        this.flare(false, S);
        this.tell({ phase: "fight", cue: "guard" });
      }
      while (sent < many && clock >= first + sent * gap - fly) {
        const from = sent % 2 ? "tool2" : "tool";
        const at = foe.body.muzzle(from, new V());
        const to = new V(
          rnd(0.16, -0.16),
          1.24 + rnd(0.26, -0.26),
          mover.p.z - 0.34,
        );
        this.sends(at, to, fly, { long: 1.1, wide: 0.07 });
        fire.stars[sent % 2].flash((p) => p.copy(at), {
          tone: fire.star,
          size: 0.5,
          sec: 0.08,
        });
        foe.knock(0.12, sent % 2 ? 1 : -1);
        foe.u.hurt.value = 0;
        sound.play("palm", { loud: -19, rate: rnd(2.1, 1.8), sec: 0.16 });
        shake(0.12);
        sent++;
      }
      if (clock >= first + come * gap) {
        const at = this.v[0].set(
          rnd(0.2, -0.2),
          1.25 + rnd(0.3, -0.3),
          mover.p.z - 0.4,
        );
        const ducks = this.away && clock - this.away.t < 0.5;
        if (this.held && walker.act?.name !== "hurt") {
          if (come % 2 === 0) walker.begin(ways[(come / 2) % 3], 0.03, 0.05);
          this.sparks.throw(at, 9, 4.2, new V(0.3, 0.6, 0.2));
          this.sends(
            at,
            at.clone().add(new V(rnd(3, -3), rnd(3.4, 1), rnd(1, -2.4))),
            0.11,
            { long: 0.8, wide: 0.055 },
          );
          sound.play("clash", { loud: -21, rate: rnd(1.7, 1.4), sec: 0.2 });
          this.push = Math.min(0.7, this.push + 0.16);
          weapon.feed(0.035);
        } else if (!ducks) {
          through = true;
          break;
        }
        come++;
      }
      yield;
    }
    this.coming = null;
    this.tell({ phase: "fight", cue: null });
    if (this.reels) {
      yield* this.recoil();
      return;
    }
    if (through) {
      fire.hit(this.v[0].clone(), new V(0, 0, -1), 0.8);
      this.struck();
      yield* this.wait(0.6);
      return;
    }
    // its guns are empty: a moment of peace
    this.lock = this.clock;
    this.gain(2);
    sound.play("vent", { loud: -20 });
    foe.play([[0.3, S.back]], true);
    yield* this.wait(0.5);
  }

  // ---- his arm

  /** He holds the cannon and it isn't full yet. */
  get loads() {
    return !!this.k.walker.act?.name.endsWith("cannon") && this.k.weapon.down;
  }

  /** The middle of its chest. */
  heart() {
    const { foe } = this;
    return new V(0, 1.42 * foe.size, foe.z + (foe.pose.z ?? 0));
  }

  meets(from, way, far, wide) {
    const { foe } = this;
    if (!foe) return null;
    const m = upright(this.heart(), 0.36 * foe.size, from, way, far, wide);
    if (!m || m.y < 0.2 || m.y > 2.4 * foe.size) return null;
    const at = from.clone().addScaledVector(way, m.far);
    return {
      key: foe,
      far: m.far,
      at,
      n: way.clone().negate(),
      what: "steel",
      hit: (_, k) => this.shotAt(at, k),
    };
  }

  // a shot has met it. k: 1 out of the palm, more out of the cannon
  shotAt(at, k) {
    const { foe } = this;
    const { sound, shake } = this.k;
    const big = k > 1.4;
    if (this.phase === "open") {
      this.land(big ? 4 : 1);
      return;
    }
    this.sparks.throw(at, big ? 80 : 30, big ? 6 : 4.4, new V(0, 0.5, 0.6));
    foe.knock(big ? 1.5 : 0.9, rnd() < 0.5 ? 1 : -1);
    sound.play("clash", { loud: big ? -10 : -16, rate: 0.72, air: 1 });
    shake(big ? 1 : 0.55);
    if (this.phase !== "fight") return;
    this.reels = big ? 2 : 1;
    if (big) {
      this.land(4);
      this.slowly(0.16, 0.22);
    }
    // in the middle of a blow it costs it more
    this.gain(big ? this.need : this.coming ? 2 : 1);
  }

  // thrown out of what it was doing, it finds its feet again
  *recoil() {
    const { foe } = this;
    const big = this.reels > 1;
    const { back } = foe.style.strikes[foe.style.finale];
    this.coming = null;
    this.tell({ phase: "fight", cue: null });
    foe.play(
      [
        [0.11, back],
        [0.3, back],
      ],
      true,
    );
    foe.stride(foe.z - (big ? 1.1 : 0.65), 0.34);
    foe.body.pace = 0.28;
    yield* this.wait(big ? 0.3 : 0.42);
    while (this.k.weapon.beam) yield;
    this.reels = 0;
  }

  // steel on steel
  stopped(S, just) {
    const { foe } = this;
    const { sound } = this.k;
    const at = this.meet(S);
    this.sparks.throw(
      at,
      just ? 46 : 26,
      just ? 5.2 : 3.8,
      new V(0.2, 0.5, 0.5),
    );
    this.glint.flash((p) => p.copy(at), {
      size: just ? 0.86 : 0.52,
      sec: just ? 0.34 : 0.2,
      tone: [1, 0.72, 0.42],
    });
    sound.play("clash", { loud: just ? -10 : -13, air: 1 });
    if (just) sound.play("ring", { loud: -17, air: 1.4 });
    this.k.shake(just ? 0.75 : 0.5);
    this.push = just ? 0.7 : 1.9;
    this.dip = just ? 0.4 : 1;
    this.k.weapon.feed(FED[just ? 1 : 0]);
    this.lock = this.clock;
    this.up = null;
    this.slowly(just ? 0.12 : 0.06, just ? 0.16 : 0.06);
    foe.play(
      [
        [0.1, S.back],
        [0.24, S.back],
      ],
      true,
    );
    foe.stride(foe.z - (just ? 0.4 : 0.16), 0.22);
    this.gain((just ? 2 : 1) + (S.heavy ? 1 : 0));
  }

  /** Its blade goes into the floor. */
  bite() {
    const [, , a, b] = this.v;
    this.edge(this.foe.S, a, b);
    b.y = 0.06;
    this.sparks.throw(b, 30, 3.6, new V(0, 0.8, 0.5));
    this.k.sound.play("stomp", { loud: -13, rate: 1.3 });
    this.k.sound.play("scrap", { loud: -17, rate: 0.8 });
    this.k.shake(0.8);
  }

  gain(n) {
    this.balance = Math.min(this.need, this.balance + n);
    this.tell({ phase: "fight", balance: this.balance / this.need });
  }

  // a blow he did not stop
  struck() {
    const { walker, sound, face, shake } = this.k;
    this.lives--;
    this.up = this.away = null;
    this.lock = this.clock + 0.75;
    walker.show(true);
    walker.begin("hurt", 0.04);
    const at = this.v[0].set(0, 1.25, this.k.mover.p.z - 0.2);
    this.sparks.throw(at, 16, 3.2, new V(0, 0.4, 0.8));
    sound.play("hit", { loud: -11 });
    face.show("angry", 1.1);
    shake(1);
    this.slowly(0.18, 0.16);
    this.tell({
      phase: this.phase,
      lives: this.lives,
      cue: null,
      hit: this.clock,
    });
  }

  // it has lost its balance: now he may cut
  *opening() {
    const { foe } = this;
    const { sound, walker, mover } = this.k;
    this.balance = 0;
    foe.go(foe.style.reel, 0.3);
    // one that fights from far away stumbles towards him
    foe.stride(Math.max(foe.z - 0.3, mover.p.z - 2.35), 0.4);
    foe.power.weak = true;
    this.drum(1, -13);
    sound.play("servo", { loud: -20, rate: 0.62 });
    this.turn("open", { cue: "cut", balance: 0 });
    this.slowly(0.3, 0.32);
    this.cuts = 0;
    const until = this.clock + 2.35;
    while (this.clock < until && this.cuts < 5 && this.armour > 0) yield;
    this.tell({ phase: "open", cue: null });
    this.phase = "between";
    walker.loose();
    walker.want = null;
    while (walker.cutting && walker.busy) yield;
    mover.aim = null;
    foe.power.weak = false;
    if (this.armour <= 0) return;
    foe.go({}, 0.42);
    foe.stride(foe.z - 0.25, 0.4);
    yield* this.away_();
    this.goal = HOME;
    yield* this.wait(0.35);
  }

  /** His edge has met it. n: how much that was worth. */
  land(n = 1) {
    const { foe } = this;
    const { sound, shake } = this.k;
    this.cuts = (this.cuts ?? 0) + 1;
    this.armour = Math.max(0, this.armour - n);
    const side = this.cuts % 2 ? 1 : -1;
    const at = this.v[0].set(0.05 * side, 1.35, foe.z + foe.pose.z + 0.3);
    const way = new V(0.25 * side, 0.25, -1);
    this.sparks.throw(at, 34, 4.6, new V(0.3 * side, 0.6, 0.4));
    this.glint.flash((p) => p.copy(at), {
      size: 0.8,
      sec: 0.2,
      tone: [1, 0.55, 0.25],
    });
    // every other blow takes a plate of it along
    if (n > 1 || this.armour % 2 === 0) foe.shed(way);
    foe.knock(n > 1 ? 1.2 : 0.8, side);
    sound.play("slash", { loud: -11, air: 0.8 });
    sound.play("clash", { loud: -19, rate: 0.8, air: 0.8 });
    shake(0.7);
    this.slowly(0.06, 0.05);
    this.tell({ phase: this.phase, armour: this.armour });
  }

  // its armour is gone. Both know there is only one cut left.
  *last() {
    const { foe } = this;
    const { sound, walker, mover } = this.k;
    this.turn("last", { cue: null });
    this.sheathe();
    foe.power.weak = true;
    foe.go(foe.style.reel, 0.3);
    foe.stride(foe.z - 0.5, 0.6);
    yield* this.away_();
    // both of them apart again
    yield* this.black(() => {
      foe.pose = { ...foe.guard, ...foe.style.kneel };
      foe.move = null;
      foe.place(-2.6);
      mover.place(0, 2.45, NORTH);
      walker.show(true);
      walker.begin(null, 0);
      walker.first = true;
      this.view = "still";
      this.shot = 0;
      this.eyeAt(0);
    });
    sound.suspense(true);
    this.drum(1, -14);
    yield* this.wait(0.35);
    walker.begin("sheathe", 0.25);
    yield* this.wait(1.15);
    walker.begin("ready_to_draw", 0.5);
    this.held = false;
    this.tell({ phase: "last", cue: "hold" });
    let t = 0;
    while (!this.held && t < 12) t += yield;
    const open = this.held;
    this.tell({ phase: "last", cue: "wait" });
    yield* this.wait(rnd(1.3, 0.6));
    foe.power.weak = false;
    foe.power.to = 1.5;
    const S = foe.style.strikes[foe.style.finale];
    foe.go(S.top, 0.75);
    foe.stride(foe.z + 0.2, 0.7);
    sound.play("power", { loud: -17, rate: 1.2 });
    yield* this.wait(0.75);
    // it comes
    this.view = "charge";
    foe.body.pace = 0.17;
    const from = foe.z;
    const to = mover.p.z - 1.9;
    const sec = 1.0;
    foe.stride(to, sec, (x) => x * x * (1.55 - 0.55 * x));
    sound.play("servo", { loud: -18, rate: 1.3 });
    let freed = null;
    let near = false;
    t = 0;
    while (t < sec) {
      t += yield;
      const far = mover.p.z - foe.z;
      if (!near && far < 3.7) {
        near = true;
        this.flare(false, S);
        this.slow = { k: 0.24, left: 9 };
        this.tell({ phase: "last", cue: "now" });
      }
      if (open && !this.held) {
        freed = far;
        break;
      }
    }
    this.slow = { k: 1, left: 0 };
    sound.suspense(false);
    this.tell({ phase: "last", cue: null });
    foe.body.pace = 0.28;
    if (freed !== null && freed < 3.7 && from < 0) return true;
    // too soon, or too late
    foe.drop(S);
    foe.stride(mover.p.z - 2.1, DROP);
    this.whoosh();
    yield* this.wait(DROP);
    this.struck();
    yield* this.wait(0.9);
    return false;
  }

  /** Out of the scabbard and past it, so many metres far. */
  lash(far) {
    const { walker, sound, face } = this.k;
    const { hold } = walker.once.iai_dash;
    walker.show(false);
    walker.loose();
    walker.begin("iai_dash", 0.03, hold);
    walker.act.k = far / DASH;
    face.show("angry", 0.8);
    sound.play("cloth", { loud: -20 });
  }

  *win() {
    const { foe } = this;
    const { walker, sound, shake } = this.k;
    this.phase = "done";
    // through it: he on the side of the lens, his blade through its waist
    foe.body.pace = 0.15;
    foe.stride(foe.z + 0.32, 0.2);
    const { last, strikes, finale } = foe.style;
    foe.drop({ ...strikes[finale], hit: last, after: last, rest: last }, 0.2);
    this.whoosh();
    this.lash(4.1);
    this.aside = { t: 0, x: 0.62 };
    this.slowly(0.3, 0.55);
    yield* this.wait(0.2);
    const at = new V(0.12, 1.14, foe.z + 0.25);
    this.sparks.throw(at, 90, 5.5, new V(0.4, 0.5, -0.7));
    this.glint.flash((p) => p.copy(at), {
      size: 2.1,
      sec: 0.5,
      tone: [1, 0.5, 0.2],
    });
    sound.play("slash", { loud: -8, air: 1.4 });
    sound.play("ring", { loud: -15, air: 1.6, rate: 0.8 });
    this.drum(2, -10);
    shake(1);
    yield* this.wait(0.4);
    foe.split(at, new V(0.1, 0.9, 0.42));
    this.view = "after";
    this.shot = 0;
    this.k.tell({ id: "duel", phase: "done", cue: null });
    // it stands there as if nothing had happened. When the sword clicks home,
    // it falls
    const { act } = walker;
    while (walker.act === act && act.t < walker.once.iai_dash.click) yield;
    this.k.gleam.flash(
      new V(at.x - 0.75, at.y + 0.05, at.z + 0.3),
      new V(at.x + 0.75, at.y - 0.1, at.z + 0.3),
      { wide: 0.035, sec: 0.35 },
    );
    this.view = "fall";
    this.shot = 0;
    sound.play("servo", { loud: -22, rate: 0.5 });
    foe.falling = true;
    yield* this.wait(2.8);
    sound.suspense(false);
    this.k.beat(this.order.seed);
    this.wins++;
    this.k.face.show("smile", 3);
    this.turn("won", { wins: this.wins, seed: this.order.seed });
    sound.phrase();
    this.order = null;
    void this.ready();
  }

  *lose() {
    const { foe } = this;
    const { walker, sound } = this.k;
    this.phase = "done";
    this.view = "side";
    yield* this.wait(0.35);
    walker.begin("down", 0.55);
    sound.play("land", { loud: -16 });
    foe.go(
      foe.drawn
        ? {}
        : { ...foe.style.reel, nod: 12, bend: 4, lean: 2, tip: 0, y: 1.14 },
      0.8,
    );
    foe.stride(this.k.mover.p.z - 2.9, 0.9);
    yield* this.wait(1.2);
    this.turn("lost", { cue: null });
  }

  // ---- once a frame

  /** Slower for a moment. k: how fast time goes, for so many real seconds. */
  slowly(k, sec) {
    this.slow = { k, left: sec };
  }

  update(dt, real) {
    const { foe, slow } = this;
    if (!foe) return;
    this.clock += dt;
    if (slow.left > 0 && (slow.left -= real) <= 0) slow.back = true;
    if (slow.back) {
      slow.k = Math.min(1, slow.k + real * 5);
      if (slow.k >= 1) slow.back = false;
    }
    if (this.script?.next(dt).done) this.script = null;
    if (!this.foe) return;
    const { walker, mover, ground } = this.k;
    // blades that landed
    if (walker.biting && this.phase === "open") {
      const { act } = walker;
      const { bite } = walker.once[act.name];
      if (act.t > bite[0] + 0.45 * (bite[1] - bite[0]) && !act.told.duel) {
        act.told.duel = true;
        // with two blades every other cut takes two plates
        this.land(walker.bladed && this.cuts % 2 ? 2 : 1);
      }
    }
    const arm = Math.round(this.k.weapon.power * 24) / 24;
    if (this.fights && arm !== this.shown)
      this.tell({ phase: this.phase, arm: (this.shown = arm) });
    // what a stopped blow does to him
    if (this.push > 0.02) {
      ground.slide(mover.p, 0, this.push * dt, 0.24);
      this.push *= Math.exp(-dt * 7);
    }
    this.dip *= Math.exp(-dt * 8);
    const { aside } = this;
    if (aside) {
      aside.t += dt;
      mover.p.x = aside.x * ease(aside.t / 0.2);
      if (aside.t > 0.6) this.aside = null;
    } else if (this.phase !== "done" && this.phase !== "won")
      mover.p.x *= Math.exp(-dt * 6);
    mover.yaw = NORTH;
    foe.update(dt);
    const wide = this.k.him.lamp.wide;
    wide.mid.set(0, 1.1, (mover.p.z + foe.z) / 2);
    // its slash: only while the blade is really quick
    const [a, b] = this.v;
    const blades = foe.body.edges ? Object.keys(foe.body.edges) : [undefined];
    this.its.forEach((slash, i) => {
      const id = blades[i];
      if (i >= blades.length) return slash.update(dt, false, a, b);
      foe.body.edge(a, b, id);
      const was = this.tips[i];
      const speed = was ? b.distanceTo(was) / Math.max(dt, 1e-3) : 0;
      (this.tips[i] ??= new V()).copy(b);
      const cuts = foe.S?.cuts?.includes(id) ?? true;
      const on = foe.falls && cuts && speed > 7 && !foe.halves;
      return slash.update(dt, on, a, b);
    });
    this.fly(dt);
    this.fire.update(dt, this.clock);
    this.sparks.update(dt);
    this.glint.update(real);
  }

  // his knees give when a heavy blow comes down on his blade
  sink() {
    if (this.dip < 0.01) return;
    const { P } = this.k.walker;
    P.b.rootx.position.y -= 0.075 * this.dip;
    P.b.rootx.position.z -= 0.03 * this.dip;
    P.b.rootx.updateMatrixWorld(true);
  }

  /** What it strikes with, from its root to its tip: a blade, or a fist, a foot, a shield. */
  edge(S, a, b) {
    const { body } = this.foe;
    const id = S?.cuts?.[0];
    if (!body.edges || id) return body.edge(a, b, id);
    const o = body.parts[S?.with ?? "fistR"];
    o.updateWorldMatrix(true, false);
    a.setFromMatrixPosition(o.matrixWorld);
    return b.copy(a).add(new V(0, 0.01, 0.12));
  }

  /** Where the two blades meet. */
  meet(S) {
    const { walker } = this.k;
    const [a, b, c, d] = [new V(), new V(), new V(), new V()];
    walker.blade(a, b);
    this.edge(S, c, d);
    // the points where two lines come closest
    const u = b.clone().sub(a);
    const w = d.clone().sub(c);
    const r = a.clone().sub(c);
    const [A, B, C, D, E] = [u.dot(u), u.dot(w), w.dot(w), u.dot(r), w.dot(r)];
    const n = A * C - B * B;
    const s = n > 1e-5 ? clamp((B * E - C * D) / n, 0, 1) : 0.5;
    const t = clamp((B * s + E) / Math.max(C, 1e-5), 0, 1);
    return a.addScaledVector(u, s).lerp(c.addScaledVector(w, t), 0.35);
  }

  /** The light that runs along its blade before a blow, or burns in its gun. */
  flare(red, S) {
    const { body } = this.foe;
    const [, , a, b] = this.v;
    this.glint.flash(
      (p) => {
        if (S.shot) return body.muzzle(S.shot.from, p);
        this.edge(S, a, b);
        return p.lerpVectors(a, b, clamp(0.25 + this.glint.t * 2, 0, 0.9));
      },
      red
        ? { tone: RED, size: 1.0, sec: 0.42 }
        : { tone: [1, 0.95, 0.85], size: 0.72, sec: 0.32 },
    );
    this.k.sound.play(red ? "warn" : "shing", {
      loud: red ? -17 : -23,
      air: 0.9,
    });
  }

  drum(take, loud) {
    this.k.sound.play("drum", { take, loud, air: 1.2, free: 0.3 });
  }

  whoosh(big = false) {
    this.k.sound.play("heavy", { loud: big ? -15 : -18, rate: big ? 0.8 : 1 });
  }

  // steps of iron, plates on wood
  noise(what, { at, hard }) {
    const { sound, shake } = this.k;
    const pan = clamp(-at.z / 5, -0.6, 0.6);
    if (what === "step") {
      sound.play("stomp", { loud: -27 + 7 * hard, pan });
      if (hard > 0.6) shake(0.12 * hard);
    } else if (what === "scrap")
      sound.play("scrap", { loud: -24 + 8 * hard, pan });
    else if (what === "fall") {
      sound.play("crash", { loud: -12, pan });
      this.sparks.throw(at, 40, 3, new V(0, 0.6, 0.3));
      shake(1);
    }
  }

  // ---- the lens

  look(dt) {
    this.shot += dt;
    this.eyeAt(dt);
    return this.eye;
  }

  eyeAt(dt) {
    const { eye, foe } = this;
    if (!foe) return;
    const { mover, calm } = this.k;
    const h = mover.p.z;
    const f = foe.z;
    const mid = (h + f) / 2;
    const far = Math.abs(h - f);
    const s = this.shot;
    let rate = 5;
    const p = this.pv ?? (this.pv = new V());
    const to = this.tv ?? (this.tv = new V());
    let fov = 31;
    if (this.view === "wake") {
      p.set(1.2 - 0.06 * s, 1.42 + 0.02 * s, h + 2.9 - 0.2 * s);
      to.set(0.42, 1.2, f);
      fov = 34;
      rate = s < 0.1 ? 1e3 : 6;
    } else if (this.view === "after") {
      // he, close, and behind him what he has just cut
      p.set(mover.p.x + 1.25 + 0.03 * s, 0.95, h - 2.5 - 0.05 * s);
      to.set(mover.p.x - 0.42, 1.08, h + 0.8);
      fov = 33;
      rate = s < 0.1 ? 1e3 : 6;
    } else if (this.view === "fall") {
      // and after it, as it goes down
      const down = ease((s - 0.8) / 1.3);
      p.set(4.7, 0.85, mid + 0.5 + 0.25 * down);
      to.set(-0.6, 1.0 - 0.12 * down, mid + 0.1 + 0.55 * down);
      fov = 34;
      rate = s < 0.1 ? 1e3 : 6;
    } else {
      const still = this.view === "still";
      const charge = this.view === "charge";
      const near = still ? Math.min(0.9, s * 0.09) : 0;
      const sway = calm ? 0 : 0.12 * Math.sin(this.clock * 0.35);
      p.set(
        (charge ? 5.7 : 5.75) + 0.62 * Math.max(0, far - 2.5) - near,
        still || charge ? 0.82 : 1.08,
        mid + 0.35 + sway,
      );
      to.set(-1.6, 1.16, mid - 0.04);
      rate = still ? 2.2 : 4.5;
    }
    const k = dt === 0 || rate > 100 ? 1 : 1 - Math.exp(-dt * rate);
    eye.p.lerp(p, k);
    eye.to.lerp(to, k);
    eye.fov += (fov - eye.fov) * k;
  }

  get focus() {
    return this.view === "after" ? null : this.v[3];
  }
}

/** Between two poses. */
function blend(a, b, k) {
  const o = { ...a };
  for (const n in b) o[n] = (a[n] ?? b[n]) * (1 - k) + b[n] * k;
  return o;
}
