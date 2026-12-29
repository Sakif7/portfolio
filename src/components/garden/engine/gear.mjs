// What the flight suits have on their backs. Four kinds: the engines and the
// tail of Kuro-Oni, wings of knives, a jet, and a halo with six blades that
// float behind him. All of them fold away when he stands, open when he takes
// off, and follow how he flies.
//
// The numbers of the wings and the halo are those they were built with, in the
// axes of the workshop: x to his left, y behind him, z up, in metres.
import * as THREE from "three";
import { Trail } from "./jets.mjs";

const { Vector3: V, Quaternion: Q, Matrix4: M4 } = THREE;
const RAD = Math.PI / 180;
const X = new V(1, 0, 0);
const Y = new V(0, 1, 0);
const Z = new V(0, 0, 1);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mix = (a, b, k) => a + (b - a) * k;
const near = (k, dt) => 1 - Math.exp(-dt * k);
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
const turn = (axis, deg) => new Q().setFromAxisAngle(axis, deg * RAD);
const unit = (x, y, z) => new V(x, y, z).normalize();

/** Something that swings: it is drawn to where it should be and goes a little past it. */
class Spring {
  /** @param w  how stiff; damp: 1 comes to rest without a swing */
  constructor(x, w, damp) {
    Object.assign(this, { x, w, damp, v: 0 });
  }

  to(goal, dt) {
    const h = Math.min(dt, 1 / 30);
    const { w, damp } = this;
    this.v += (w * w * (goal - this.x) - 2 * damp * w * this.v) * h;
    this.x += this.v * h;
    return this.x;
  }
}

/** What all of them have in common. */
class Gear {
  /**
   * @param o.nano   its plates
   * @param o.jets   the fire of all engines
   * @param o.scene  where its light hangs in the air
   * @param o.res    how large the picture is: a uniform
   * @param o.him    who wears it
   */
  constructor(o) {
    Object.assign(this, o);
    /** Its flames: { jet, side, k }, k is how hard each burns beside the others. */
    this.burn = [];
    /** Lines of light: { trail, on, at }: a point of something that moves. */
    this.lines = [];
    this.t = 0;
    this.make();
  }

  get joints() {
    return this.nano.joints;
  }

  // a flame at a place the file names
  flame(side, on, { at, way }, wide, long, k = 1) {
    const { size } = this.nano;
    const jet = this.jets.add(
      on,
      new V(...at).multiplyScalar(size),
      new V(...way),
      wide,
      long,
    );
    this.burn.push({ jet, side, k });
  }

  line(on, at, wide) {
    const trail = new Trail(this.scene, { res: this.res, wide });
    this.lines.push({ trail, on, at });
  }

  /**
   * @param dt  how much time has passed
   * @param s   how he flies, see Flyer.engines; or null on the ground
   * @param o   push: how hard the engines work; quick: how flat he lies, 0 to
   *            1; pace: how fast he walks, in metres a second; low: how much
   *            lower his chest is than when he stands, in metres
   */
  update(dt, s, o) {
    this.t += dt;
    this.move(dt, s, o);
    for (const { jet, side, k } of this.burn)
      jet.push =
        this.lit(side) * o.push * k * (1 + side * (s?.turn ?? 0) * 0.18);
    for (const { trail, on, at } of this.lines)
      trail.update(dt, on.localToWorld(at.clone()), s ? (s.fast ?? 0) : 0);
  }

  /**
   * How far his chest leans forward, in degrees. What hangs on his back turns
   * against it, so that it doesn't go into the ground when he kneels.
   */
  lean() {
    const { b, B } = this.him.poser;
    // from how he stood when the bone was made to how he is now
    const q = b.spine_03x.getWorldQuaternion(new Q());
    q.multiply(B.spine_03x.q.clone().invert());
    const up = Y.clone().applyQuaternion(q);
    const ahead = Z.clone().applyQuaternion(q);
    return Math.atan2(-ahead.y, up.y) / RAD;
  }

  /** Whether an engine points where it may burn. */
  lit() {
    return 1;
  }

  /** The fire goes out, the lines fade. */
  rest(dt) {
    for (const { jet } of this.burn) jet.push = 0;
    for (const { trail, on, at } of this.lines)
      trail.update(dt, on.localToWorld(at.clone()), 0);
  }

  dispose() {
    this.nano.dispose();
    for (const { trail } of this.lines) trail.dispose();
  }
}

// ---- Kuro-Oni: two cannons that turn round and burn as engines, and a tail

/** So far the engines are turned when they push him straight up. */
const LEVEL = 19;
const STRAIGHT = new Q();

class Oni extends Gear {
  make() {
    const { nano } = this;
    this.turned = { l: 170, r: 170 };
    this.flare = { l: 0, r: 0 };
    for (const [g, side] of SIDES) {
      const shaft = nano.joints[`shaft${g}`];
      const at = nano.head.jets.mouth[g];
      this.flame(side, shaft, { at, way: [0, 0, -1] }, 0.034, 0.95);
      this.line(shaft, new V(...at).multiplyScalar(nano.size), 0.016);
    }
    this.chain();
  }

  // nine joints that follow each other: bent up at rest, stretched out behind
  // him when he is fast, always a little late
  chain() {
    const { joints } = this;
    // stretched out it lies along his back, a hand above his legs
    const { tail1, tail2 } = joints;
    const way = tail2.position.clone().normalize();
    const back = new V(0, -0.94, -0.34).applyQuaternion(
      this.him.poser.B.rootx.q.clone().invert(),
    );
    const now = way.applyQuaternion(tail1.userData.q);
    this.out = new Q().setFromUnitVectors(now, back).multiply(tail1.userData.q);
    this.tail = [];
    for (let i = 1; joints[`tail${i}`]; i++)
      this.tail.push({
        o: joints[`tail${i}`],
        rest: joints[`tail${i}`].userData.q,
        x: new Spring(0, 0, 0.42),
        z: new Spring(0, 0, 0.42),
      });
  }

  lit(side) {
    return this.turned[side > 0 ? "l" : "r"] < 60 ? 1 : 0;
  }

  move(dt, s, { quick }) {
    const { joints } = this;
    for (const [g, side] of SIDES) {
      // as cannons they stand up over his shoulders, as engines they hang down
      const goal = s ? LEVEL + s.swing + side * s.turn * 14 : 168;
      this.turned[g] += (goal - this.turned[g]) * near(s ? 8.5 : 5, dt);
      const gun = joints[`gun${g}`];
      gun.quaternion.copy(gun.userData.q).multiply(turn(X, this.turned[g]));
      const flare = (s?.flare ?? 0) + side * (s?.turn ?? 0) * 0.35;
      this.flare[g] += (flare - this.flare[g]) * near(10, dt);
      const wing = joints[`wing${g}`];
      // up at his shoulders; flat out they lie back
      wing.quaternion
        .copy(wing.userData.q)
        .multiply(turn(X, this.flare[g] * 26 - 66 * quick));
    }
    this.sway(dt, s);
  }

  // the tail: each joint is drawn back to its place, thrown about by how he
  // turns and pushed out by the wind
  sway(dt, s) {
    const fast = s?.fast ?? 0;
    const { t } = this;
    this.tail.forEach(({ o, rest, x, z }, i) => {
      const n = i / (this.tail.length - 1);
      x.w = z.w = 13 - 6 * n;
      const beat = (0.8 + 0.7 * fast) * t * 2.1 - i * 0.62;
      x.to((3.2 + 2.2 * n) * Math.sin(beat) + (s?.lift ?? 0) * (2 + 5 * n), dt);
      z.to(
        (4 + 4 * n) * Math.sin(beat * 0.73 + 1.1) * (1 - 0.6 * fast) +
          (s?.turn ?? 0) * (5 + 8 * n),
        dt,
      );
      // stretched out: the curl of its rest goes
      o.quaternion.copy(rest).slerp(i ? STRAIGHT : this.out, 0.8 * fast);
      o.quaternion.multiply(
        new Q().setFromEuler(new THREE.Euler(x.x * RAD, z.x * RAD, 0)),
      );
    });
  }
}

// ---- wings of knives: two joints in each arm, ten knives, six plates over
// their roots. Folded they hang behind him like a cloak

/** For each knife: its angle when the wing is open, and folded. */
const KNIVES = [
  [30, -91.5],
  [15, -90.3],
  [0, -89.1],
  [-15, -87.9],
  [-29, -86.7],
  [-44, -90],
  [-55, -88.4],
  [-64, -86.8],
  [-72, -85.2],
  [-79, -83.6],
];
/** The plates: their angle, open, and how far along the arm they lie. */
const COVERS = [
  [24, 0.02],
  [2, 0.06],
  [-22, 0.16],
  [-42, 0.34],
  [-58, 0.56],
  [-70, 0.8],
];
/** Where the wing hangs, its elbow and its wrist when it is open; and which way the two parts go when it's folded. For his left side. */
const ROOT = new V(0.06, 0.2, 1.392);
const ELBOW = new V(0.36, 0.33, 1.61);
const WRIST = new V(0.74, 0.3, 1.69);
const FOLDED = [unit(0.7, 0.36, 0.5), unit(-0.86, 0.12, -0.4)];
/** Folded, their tips are so far from the root, and hang so many degrees behind it. */
const TIPS = { far: 1.18, behind: 22 };

class Knives extends Gear {
  make() {
    const { nano } = this;
    const { mouth } = nano.head.jets;
    const back = this.him.poser.b.spine_02x;
    this.arm = ELBOW.clone().sub(ROOT);
    this.fore = WRIST.clone().sub(ELBOW);
    this.wing = {};
    for (const [g, side] of SIDES) {
      this.wing[g] = {
        fold: new Spring(1, 11, 0.62),
        flap: new Spring(0, 16, 0.75),
        sweep: new Spring(0, 9, 0.8),
        bend: new Spring(0, 11, 0.45),
      };
      this.flame(side, back, mouth[g], 0.024, 0.5, 0.9);
      // the longest knife draws a line
      this.line(
        nano.joints[`k${g}1`],
        new V(1.18 * nano.size, 0.03 * nano.size, 0),
        0.011,
      );
    }
    this.beat = 0;
    this.tilt = new Spring(0, 13, 0.8);
    for (const [g, side] of SIDES) this.place(g, side, 1, 0);
  }

  move(dt, s, { quick, pace, low }) {
    const gather = s?.gather ?? 0;
    const burst = s?.burst ?? 0;
    const brake = s?.brake ?? 0;
    const lift = s?.lift ?? 0;
    const rolls = s?.rolls ?? 0;
    // how it beats: slowly while he hangs there, hard while he climbs, hardly
    // at all when he lies in the wind
    const calm = 1 - quick;
    this.beat += dt * Math.PI * 2 * (0.62 + 0.55 * Math.max(0, lift) * calm);
    const wave = Math.sin(this.beat + 0.38 * Math.sin(this.beat));
    const reach = (12 + 15 * Math.max(0, lift) + 5 * Math.min(0, lift)) * calm;
    let fold = 1 - 0.06 * clamp(pace / 6, 0, 1);
    let flap = 3 * clamp(pace / 6, 0, 1);
    let sweep = 0;
    if (s) {
      fold = mix(0.05, 0.4, quick) + 0.16 * clamp(-lift, 0, 1) * quick;
      fold = mix(fold, 0.3, gather);
      fold = mix(fold, -0.05, Math.max(brake, burst));
      fold = mix(fold, 0.9, rolls);
      flap = mix(9 - 16 * Math.min(0, lift), 13, quick) + reach * wave;
      flap = mix(flap, 46, gather);
      flap = mix(flap, -24, burst);
      flap = mix(flap, 30, brake);
      sweep = mix(-4, 13, quick) - 20 * brake;
    }
    let tilt = 0;
    if (!s || s.held) {
      // on the ground they hang down whatever he does; when he runs, less so.
      // If there is no room for them, their tips slide back over the ground
      const lean = clamp(this.lean(), -25, 80);
      const hang = s ? 0.8 : 0.6 * (1 - clamp(pace / 3, 0, 1));
      const room = clamp((ROOT.z - low - 0.05) / TIPS.far, 0, 1);
      const back = s ? 0 : Math.acos(room) / RAD - TIPS.behind;
      tilt = lean - Math.max(lean * (1 - hang), back);
    }
    const against = turn(X, -this.tilt.to(tilt, dt));
    for (const [g, side] of SIDES) {
      const w = this.wing[g];
      const was = w.flap.x;
      w.fold.to(fold, dt);
      w.flap.to(flap - side * (s?.turn ?? 0) * 13, dt);
      w.sweep.to(sweep, dt);
      // its outer half comes after the inner one
      w.bend.to(clamp(-(w.flap.x - was) / Math.max(dt, 1e-3) / 9, -26, 26), dt);
      this.place(g, side, clamp(w.fold.x, -0.1, 1.04), w.bend.x);
      const o = this.joints[`wing${g}`];
      const open = 1 - clamp(w.fold.x, 0, 1);
      o.quaternion
        .copy(o.userData.q)
        .multiply(against)
        .multiply(turn(Z, side * w.sweep.x * (0.3 + 0.7 * open)))
        .multiply(turn(Y, -side * w.flap.x * (0.12 + 0.88 * open)));
    }
  }

  // every part of one wing, folded so far, its outer half bent by so much
  place(g, side, fold, bend) {
    const { joints } = this;
    const { size } = this.nano;
    const k = soft(fold) + (fold < 0 ? fold : 0);
    const flip = (v) => ((v.x *= side), v);
    // the two halves of the arm
    const half = (open, shut, more) => {
      const l = open.length();
      const d = open.clone().divideScalar(l);
      const q = new Q().setFromUnitVectors(d, shut);
      d.applyQuaternion(new Q().slerp(q, clamp(k, 0, 1)));
      // it lifts its hand for that, so that it doesn't go through him
      return d.applyQuaternion(turn(Y, -more)).multiplyScalar(l);
    };
    const e = flip(half(this.arm, FOLDED[0], 0));
    const w = flip(half(this.fore, FOLDED[1], bend * (1 - k))).add(e);
    const put = (name, at, x, y) => {
      const o = joints[name];
      const z = x.clone().cross(y).normalize();
      y = z.clone().cross(x);
      o.position.copy(at).multiplyScalar(size);
      o.quaternion.setFromRotationMatrix(BASE.makeBasis(x, y, z));
    };
    for (const [name, a, b] of [
      [`arm${g}`, new V(), e],
      [`fore${g}`, e, w],
    ]) {
      const x = b.clone().sub(a).normalize();
      const y = Y.clone().cross(x).multiplyScalar(-side).normalize();
      // it turns round itself as it folds: the plates always lie on top
      if (a === e) y.applyAxisAngle(x, Math.PI * side * soft((k - 0.5) / 0.5));
      put(name, a, x, y);
    }
    const way = (open, shut) => {
      const a = (mix(open, shut, k) + bend * (1 - k)) * RAD;
      return unit(side * Math.cos(a), 0.1 + 0.08 * k, Math.sin(a));
    };
    const on = (t, behind) =>
      w
        .clone()
        .lerp(e, t)
        .addScaledVector(Y, behind + (side < 0 ? 0.022 * k : 0));
    const across = (x) =>
      Y.clone()
        .cross(x)
        .multiplyScalar(-side)
        .addScaledVector(Y, 0.13)
        .normalize();
    KNIVES.forEach(([open, shut], i) => {
      const x = way(open, shut);
      const j = i % 5;
      const [t, behind] =
        i < 5
          ? [
              (0.045 + 0.075 * k) * j,
              0.03 + 0.0105 * (j % 3) * (j % 2 ? 1 : -1),
            ]
          : [
              mix(0.36 + 0.13 * j, 0.12 + 0.2 * j, k),
              0.034 + 0.01 * ((j + 1) % 3),
            ];
      put(`k${g}${i}`, on(t, behind), x, across(x));
    });
    COVERS.forEach(([open, t], j) => {
      const x = way(open, -90 + 1.4 * j);
      put(`c${g}${j}`, on(t, 0.034), x, across(x));
    });
  }
}

// ---- the jet: two slim engines along his back and a swept wing that swings
// out of its folds

class Jet extends Gear {
  make() {
    const { nano } = this;
    const { mouth, tip } = nano.head.jets;
    const back = this.him.poser.b.spine_03x;
    this.side = {};
    for (const [g, side] of SIDES) {
      this.side[g] = {
        open: new Spring(0, 15, 0.5),
        bank: new Spring(0, 12, 0.6),
        back: new Spring(0, 8, 0.8),
      };
      this.flame(side, back, mouth[g], 0.036, 1.15);
      this.line(
        nano.joints[`delta${g}`],
        new V(...tip[g]).multiplyScalar(nano.size),
        0.012,
      );
    }
  }

  move(dt, s, { quick, low }) {
    const { joints, t } = this;
    // folded they need room under them
    const folded = 0.8 * soft((low - 0.08) / 0.4);
    for (const [g, side] of SIDES) {
      const o = this.side[g];
      const ready = s ? 1 - 0.7 * (s.gather ?? 0) : folded;
      const open = o.open.to(ready * (1 - 0.75 * (s?.rolls ?? 0)), dt);
      // it steers with them: one goes up, the other down
      const bank = o.bank.to(
        side * (s?.turn ?? 0) * 15 +
          (s ? 10 * (s.brake ?? 0) - 4 * (s.lift ?? 0) : 0) +
          (s ? 0.7 * Math.sin(t * 31 + side) * quick : 0),
        dt,
      );
      const back = o.back.to(
        s ? mix(0, 11, quick) - 9 * (s.brake ?? 0) : 0,
        dt,
      );
      const delta = joints[`delta${g}`];
      // folded it hangs down beside the engines, its flat side to his back
      delta.quaternion
        .copy(delta.userData.q)
        .multiply(turn(Y, side * 24 * (1 - open)))
        .multiply(turn(Z, -58 * (1 - open) - back))
        .multiply(turn(X, side * bank * open));
      const fin = joints[`fin${g}`];
      fin.quaternion
        .copy(fin.userData.q)
        .multiply(turn(Z, -34 * (1 - open)))
        .multiply(turn(X, -side * bank * 1.6));
      const front = joints[`canard${g}`];
      front.quaternion
        .copy(front.userData.q)
        .multiply(turn(X, side * bank * 1.2 - 8 * (s?.lift ?? 0)));
    }
  }
}

// ---- the halo: a broken ring and six great blades that float behind him.
// Open they stand like a star, in flight each side closes to one wing, flat
// out they trail behind him, and when he walks they hang down like a cloak

const MIDDLE = new V(0, 0.33, 1.44);
/**
 * The ways they stand: for each blade of a side its angle from straight up and
 * how far its root is from the middle; how far they lean back; how far behind
 * each other they lie.
 */
const STANDS = {
  star: { f: [37, 80, 127], r: [0.335, 0.345, 0.335], lean: 0.1, deep: 0.35 },
  wing: { f: [82, 100, 120], r: [0.24, 0.2, 0.2], lean: 0.16, deep: 0.95 },
  dive: { f: [148, 159, 170], r: [0.2, 0.16, 0.14], lean: 0.2, deep: 1.35 },
  rest: { f: [146, 159, 171], r: [0.27, 0.22, 0.19], lean: 0.03, deep: 1.2 },
};
const NEEDLES = {
  star: [58, 104, 148],
  wing: [91, 110, 131],
  dive: [142, 154, 165],
  rest: [139, 152, 165],
};

class Halo extends Gear {
  make() {
    const { nano } = this;
    const { mouth } = nano.head.jets;
    const back = this.him.poser.b.spine_02x;
    const { B } = this.him.poser;
    /** From the workshop's axes into those of the bone they float behind. */
    const rest = B.spine_03x;
    this.into = rest.q.clone().invert();
    this.zero = rest.p.clone();
    /** How much of each stand there is now. */
    this.now = { star: 0, wing: 0, dive: 0, rest: 1 };
    this.spin = 0;
    this.blades = [];
    for (const [g, side] of SIDES) {
      for (let i = 0; i < 3; i++) {
        const row = { g, side, i };
        this.blades.push({
          ...row,
          name: `s${g}${i}`,
          f: new Spring(STANDS.rest.f[i], 13 - 1.7 * i, 0.5),
          r: new Spring(STANDS.rest.r[i], 10, 0.6),
          sway: new Spring(0, 6 - i * 0.6, 0.45),
        });
        this.blades.push({
          ...row,
          name: `n${g}${i}`,
          thin: true,
          f: new Spring(NEEDLES.rest[i], 17 - 2 * i, 0.4),
          r: new Spring(0.35, 12, 0.5),
          sway: new Spring(0, 8, 0.35),
        });
      }
      this.flame(side, back, mouth[g], 0.022, 0.5, 0.9);
      this.line(
        nano.joints[`s${g}1`],
        new V(1.12 * nano.size, 0.02 * nano.size, 0),
        0.011,
      );
    }
    this.move(0, null, { quick: 0, pace: 0, low: 0 });
  }

  move(dt, s, { quick, pace, low }) {
    const { joints, now, t } = this;
    const burst = s?.burst ?? 0;
    const gather = s?.gather ?? 0;
    const brake = s?.brake ?? 0;
    const rolls = s?.rolls ?? 0;
    const lift = s?.lift ?? 0;
    // the stand it goes to
    const to = { star: 0, wing: 0, dive: 0, rest: 0 };
    if (!s || gather > 0.5) {
      // when he kneels there is no room for them under the ring
      to.wing = soft((low - 0.08) / 0.4);
      to.rest = 1 - to.wing;
    } else {
      const flat = soft(quick * 1.5);
      const steep = Math.max(rolls, soft((quick - 0.72) / 0.28));
      to.star = (1 - flat) * (1 - steep);
      to.wing = flat * (1 - steep);
      to.dive = steep;
      const open = Math.max(burst, brake);
      for (const k in to) to[k] *= 1 - open;
      to.star += open;
    }
    for (const k in now) now[k] += (to[k] - now[k]) * near(9, dt);
    const of = (get) =>
      Object.keys(now).reduce((sum, k) => sum + now[k] * get(k), 0);
    const all = of(() => 1) || 1;
    const lean = of((k) => STANDS[k].lean) / all;
    const deep = of((k) => STANDS[k].deep) / all;
    // the ring turns, faster when he is
    this.spin += dt * (s ? 26 + 160 * quick + 260 * burst : 9);
    const put = (o, at, q) => {
      o.position
        .set(at.x, at.z, -at.y)
        .multiplyScalar(this.nano.size)
        .sub(this.zero)
        .applyQuaternion(this.into);
      o.quaternion.copy(this.into).multiply(UP).multiply(q);
    };
    const c = MIDDLE.clone();
    c.y += 0.02 * Math.sin(t * 1.3) + 0.03 * clamp(pace / 6, 0, 1);
    c.z += 0.012 * Math.sin(t * 1.7 + 1);
    put(
      joints.halo,
      c,
      turn(X, -18 * now.dive - 6 * lift).multiply(turn(Y, -this.spin)),
    );
    for (const b of this.blades) {
      const { side, i, thin } = b;
      const f = of((k) => (thin ? NEEDLES[k][i] : STANDS[k].f[i])) / all;
      const r = thin
        ? 0.35 - 0.07 * (now.dive + now.rest)
        : of((k) => STANDS[k].r[i]) / all;
      // each of them breathes, and is late when he turns
      const slow = Math.sin(t * (0.9 + 0.13 * i) + i * 2.1 + side) * now.star;
      const a = b.f.to(f + 2.4 * slow + 5 * gather, dt);
      const far = b.r.to(
        r + 0.02 * slow + 0.1 * burst - 0.05 * gather + 0.012 * now.rest * i,
        dt,
      );
      const swing = b.sway.to(
        (s?.turn ?? 0) * (thin ? 12 : 9) +
          2.2 * now.rest * Math.sin(t * 1.1 + i + side),
        dt,
      );
      const q = (a + side * swing) * RAD;
      const x = unit(side * Math.sin(q), lean + 0.02 * i, Math.cos(q));
      const root = mix(STANDS.star.f[i], a, 0.55 + 0.45 * now.rest) * RAD;
      const at = c
        .clone()
        .add(
          thin
            ? new V(side * Math.sin(q) * far, -0.012, Math.cos(q) * far)
            : new V(
                side * Math.sin(root) * far,
                0.03 + 0.028 * (i - 1) * deep,
                Math.cos(root) * far,
              ),
        );
      const y = Y.clone().cross(x);
      if (!thin) y.multiplyScalar(side);
      y.normalize();
      const z = x.clone().cross(y);
      put(
        joints[b.name],
        at,
        new Q().setFromRotationMatrix(BASE.makeBasis(x, y, z)),
      );
    }
  }
}

const BASE = new M4();
/** The workshop's axes, seen from the page: z is up there, y behind him. */
const UP = turn(X, -90);
const SIDES = [
  ["l", 1],
  ["r", -1],
];

/** By name: how long the longest side of a splinter may be, in metres, and what moves it. */
export const GEARS = {
  oni: { cell: 0.055, Make: Oni },
  knife: { cell: 0.075, Make: Knives },
  jet: { cell: 0.06, Make: Jet },
  halo: { cell: 0.075, Make: Halo },
};
/** The flight suits, in the order in which they follow each other. */
export const SUITS = Object.keys(GEARS);
