// Puts his hands exactly where a game wants them. His moves bring them close;
// this does the last bit, once a frame, before his coat is hung: shoulder,
// elbow and wrist by where the hand has to be, and the fingers by shape.
import * as THREE from "three";
import { grip } from "./stance.mjs";

const { Quaternion: Q, Vector3: V, Matrix4: M4 } = THREE;
const FINGERS = ["thumb", "index", "middle", "ring", "pinky"].flatMap((f) =>
  [1, 2, 3].map((j) => f + j),
);
const ARM = ["arm_stretch", "forearm_stretch", "forearm_twist", "hand"];
const LAST = {
  thumb: 0.034,
  index: 0.03,
  middle: 0.032,
  ring: 0.03,
  pinky: 0.026,
};
/** Half as thick as a finger is. */
const SKIN = 0.0085;
const UP = new V(0, 1, 0);
const ACROSS = new V(1, 0, 0);
const OUT = new V(0, 0, 1);
const D2R = Math.PI / 180;

/**
 * His thumb and fingers round the edge of something thin, and of something
 * thick (see bent).
 */
export const THIN = [
  [24, -4, -5, -9, -31],
  [38, 30, 30],
  [40, 32, 32],
  [45, 37, 34],
  [50, 41, 37],
];
export const THICK = [
  [-1, 30, 15, -1, -27],
  [25, 27, 11],
  [27, 29, 13],
  [32, 34, 15],
  [37, 38, 18],
];

/** Which way a hand is turned: where its fingers point, where its palm looks. */
export function turned(fingers, palm) {
  const y = new V(...fingers).normalize();
  const z = new V(...palm);
  z.addScaledVector(y, -z.dot(y)).normalize().negate();
  const x = new V().crossVectors(y, z);
  return new Q().setFromRotationMatrix(new M4().makeBasis(x, y, z));
}

/**
 * Which way a bar is turned: where its far end points, and how far it's rolled
 * from where it looks up. (One that stands upright has no up: it looks ahead.)
 */
export function aimed(to, roll = 0, up = UP) {
  const z = to.clone().normalize();
  const x = new V().crossVectors(up, z).normalize();
  return new Q()
    .setFromAxisAngle(z, roll * D2R)
    .multiply(
      new Q().setFromRotationMatrix(
        new M4().makeBasis(x, new V().crossVectors(z, x), z),
      ),
    );
}

export class Hands {
  /** @param walker  who plays his moves (walker.mjs) */
  constructor(walker) {
    this.walker = walker;
    this.P = walker.P;
    /** By how much each hand missed its place, in metres. */
    this.off = { l: 0, r: 0 };
    // where each elbow is: an angle, 0 straight down, more is outward
    this.swing = { l: null, r: null };
    const { N } = this.P;
    this.upper = N.forearm_stretchl.p.length();
    this.lower = N.handl.p.length();
  }

  /**
   * Works something out with him at the middle of the page in his neutral
   * stance. Nothing of it stays: the next frame sets every bone again.
   */
  aside(work) {
    const { hero } = this.P;
    const at = hero.position.clone();
    const q = hero.quaternion.clone();
    hero.position.set(0, 0, 0);
    hero.quaternion.identity();
    hero.updateMatrixWorld(true);
    this.P.bind();
    const out = work(this.P);
    hero.position.copy(at);
    hero.quaternion.copy(q);
    hero.updateMatrixWorld(true);
    return out;
  }

  /**
   * Fingers by numbers: how far each joint is bent, in degrees, from the thumb
   * to the little finger. The thumb has two more: how far it's turned round
   * itself, and how far it stands off.
   */
  bent(s, numbers) {
    const { b, N } = this.P;
    const side = s === "l" ? 1 : -1;
    const turn = new Q();
    FINGERS.forEach((f, i) => {
      const [bend, j] = [numbers[Math.floor(i / 3)], i % 3];
      const bone = b[f + s].quaternion.copy(N[f + s].q);
      if (i === 0)
        bone
          .multiply(turn.setFromAxisAngle(UP, side * (bend[3] ?? 0) * D2R))
          .multiply(turn.setFromAxisAngle(OUT, side * (bend[4] ?? 0) * D2R));
      bone.multiply(turn.setFromAxisAngle(ACROSS, -bend[j] * D2R));
    });
    b["hand" + s].updateMatrixWorld(true);
    return this.now(s);
  }

  /**
   * How hand s closes round a bar that runs along z, its far end on the side
   * of the thumb. Its place and turn are seen from the middle of the fist.
   * @param r     half as thick as the bar is
   * @param tilt  how far it lies along the fingers, in degrees
   */
  round(s, r, tilt) {
    return this.aside((P) => {
      const side = s === "l" ? 1 : -1;
      const at = new V(side * 0.2, 1.22, 0.38);
      grip(
        P,
        s,
        at,
        new V(0, 0, 1),
        new V(-side, 0, 0),
        new V(side * 0.4, -1, -0.4),
        { r, tilt },
      );
      return {
        q: P.quat("hand" + s),
        wrist: P.pos("hand" + s).sub(at),
        shape: this.now(s),
      };
    });
  }

  /** How a bar has to be rolled in his fist so that the wrist is most at ease. */
  roll(s, fist, at, to, up = UP) {
    const from = this.P.pos("arm_stretch" + s);
    let [best, least] = [0, Infinity];
    for (let a = -180; a < 180; a += 12) {
      const q = aimed(to, a, up);
      const c = this.easiest(
        s,
        from,
        fist.wrist.clone().applyQuaternion(q).add(at),
        q.multiply(fist.q),
        0.2,
      ).least;
      if (c < least) [best, least] = [a, c];
    }
    return best;
  }

  /** Hand s round a bar: at is the middle of the fist, q how the bar is turned. */
  hold(s, fist, at, q, dt, k = 1) {
    this.reach(
      s,
      fist.wrist.clone().applyQuaternion(q).add(at),
      q.clone().multiply(fist.q),
      dt,
      k,
    );
    this.fingers(s, fist.shape);
  }

  /**
   * Something between his thumb and his fingers: how they stand, how thick it
   * is, and where it is, seen from the wrist.
   */
  pinch(s, numbers) {
    return this.aside(() => {
      const shape = this.bent(s, numbers);
      const [i, m, t] = ["index", "middle", "thumb"].map((f) => this.pad(s, f));
      const tips = i.p.clone().add(m.p).multiplyScalar(0.5);
      return {
        shape,
        wide: tips.distanceTo(t.p),
        at: tips.add(t.p).multiplyScalar(0.5),
      };
    });
  }

  // where a finger's joints are and how they lie, seen from the wrist
  joints(s) {
    this.bones ??= {};
    return (this.bones[s] ??= this.aside((P) => {
      const [at, q] = [P.pos("hand" + s), P.quat("hand" + s).invert()];
      const { N } = P;
      return ["index", "middle", "ring", "pinky"].map((f) => {
        const [n1, n2, n3] = [1, 2, 3].map((j) => f + j + s);
        return {
          names: [n1, n2, n3],
          at: P.pos(n1).sub(at).applyQuaternion(q),
          q: q.clone().multiply(P.quat(n1)),
          next: [N[n2], N[n3]],
          own: [N[n1].q, N[n2].q, N[n3].q],
          long: [N[n2].p.length(), N[n3].p.length(), LAST[f]],
        };
      });
    }));
  }

  /**
   * Closes the four fingers of hand s until they touch something.
   * @param far    how far a point in his own axes is from it, less is nearer
   * @param least  how far each joint is bent in any case, in degrees
   * @param most   and at most
   * @param loose  how they stand where there is nothing to touch
   */
  wrap(
    s,
    far,
    { least = [6, 8, 5], most = [78, 92, 58], loose = [30, 34, 18] } = {},
  ) {
    const { P } = this;
    const [at, turned_] = [P.pos("hand" + s), P.quat("hand" + s)];
    const bend = new Q();
    const way = new V();
    const spot = new V();
    let last = loose;
    for (const f of this.joints(s)) {
      const p = f.at.clone().applyQuaternion(turned_).add(at);
      const q = turned_.clone().multiply(f.q);
      const now = [];
      for (let j = 0; j < 3; j++) {
        const l = f.long[j];
        const gap = (deg) => {
          bend.setFromAxisAngle(ACROSS, -deg * D2R);
          way.set(0, 1, 0).applyQuaternion(bend).applyQuaternion(q);
          return (
            Math.min(
              far(spot.copy(p).addScaledVector(way, l)),
              far(spot.copy(p).addScaledVector(way, l * 0.5)),
            ) - SKIN
          );
        };
        let [open, shut] = [least[j], null];
        if (gap(open) <= 0) shut = open;
        else
          for (let i = 1; i <= 5 && shut === null; i++) {
            const deg = least[j] + ((most[j] - least[j]) * i) / 5;
            if (gap(deg) <= 0) shut = deg;
            else open = deg;
          }
        if (shut === null) shut = last[j];
        else if (shut > open)
          for (let i = 0; i < 5; i++) {
            const deg = (open + shut) / 2;
            if (gap(deg) <= 0) shut = deg;
            else open = deg;
          }
        now.push(shut);
        bend.setFromAxisAngle(ACROSS, -shut * D2R);
        P.b[f.names[j]].quaternion.copy(f.own[j]).multiply(bend);
        q.multiply(bend);
        if (j === 2) break;
        p.add(f.next[j].p.clone().applyQuaternion(q));
        q.multiply(f.next[j].q);
      }
      last = now;
    }
    P.b["hand" + s].updateMatrixWorld(true);
  }

  /** The thumb by its numbers alone (see bent). */
  thumb(s, bend) {
    const { b, N } = this.P;
    const side = s === "l" ? 1 : -1;
    const turn = new Q();
    [1, 2, 3].forEach((j) => {
      const bone = b["thumb" + j + s].quaternion.copy(N["thumb" + j + s].q);
      if (j === 1)
        bone
          .multiply(turn.setFromAxisAngle(UP, side * (bend[3] ?? 0) * D2R))
          .multiply(turn.setFromAxisAngle(OUT, side * (bend[4] ?? 0) * D2R));
      bone.multiply(turn.setFromAxisAngle(ACROSS, -bend[j - 1] * D2R));
    });
    b["thumb1" + s].updateMatrixWorld(true);
  }

  /** The soft end of a finger, seen from its wrist, and which way it looks. */
  pad(s, finger) {
    const { P } = this;
    const [at, q] = [P.pos("hand" + s), P.quat("hand" + s).invert()];
    const last = P.quat(finger + "3" + s);
    const l = LAST[finger];
    return {
      p: new V(0, l * 0.62, -0.0075)
        .applyQuaternion(last)
        .add(P.pos(finger + "3" + s))
        .sub(at)
        .applyQuaternion(q),
      n: new V(0, 0, -1).applyQuaternion(last).applyQuaternion(q),
    };
  }

  /** A point of the page in his own axes, with him where mover says. */
  static own({ p, yaw }, point) {
    return point.clone().sub(p).applyAxisAngle(UP, -yaw);
  }

  /** How the fingers of hand s stand in a move, at one moment of it. */
  shape(s, clip, t) {
    const { walker } = this;
    walker.read(clip, t, walker.two);
    return FINGERS.map((f) =>
      new Q().fromArray(walker.two, walker.index[f + s] * 4),
    );
  }

  /** How they stand now. */
  now(s) {
    return FINGERS.map((f) => this.P.b[f + s].quaternion.clone());
  }

  /** The fingers of hand s between two shapes, k of the way. */
  fingers(s, a, b = a, k = 0) {
    FINGERS.forEach((f, i) =>
      this.P.b[f + s].quaternion.slerpQuaternions(a[i], b[i], k),
    );
    this.P.b["hand" + s].updateMatrixWorld(true);
  }

  /**
   * Hand s to a place, in his own axes. His elbow goes where his wrist is most
   * at ease; and if his arm is too short, his shoulder comes along.
   * @param wrist  where its wrist goes
   * @param q      how it is turned
   * @param dt     the step: an elbow takes its time
   * @param k      how much of all this: 0 leaves the move as it is
   */
  reach(s, wrist, q, dt, k = 1) {
    const { P } = this;
    const [arm, fore, twist, hand] = ARM.map((n) => n + s);
    const all = ["shoulder" + s, arm, fore, twist, hand];
    const was = k < 1 ? all.map((n) => P.b[n].quaternion.clone()) : null;
    this.stretch(s, wrist);
    const pole = this.elbow(s, wrist, q, dt);
    this.off[s] = P.ik(arm, fore, hand, wrist, pole);
    P.setQ(hand, q);
    P.twist(s);
    if (was) {
      all.forEach((n, i) => {
        const { quaternion } = P.b[n];
        quaternion.slerpQuaternions(was[i], quaternion.clone(), k);
      });
      P.b[all[0]].updateMatrixWorld(true);
    }
  }

  // his shoulder comes forward when something is further than his arm is long
  stretch(s, wrist) {
    const { P } = this;
    const [from, at] = [P.pos("shoulder" + s), P.pos("arm_stretch" + s)];
    const bone = at.clone().sub(from);
    const to = wrist.clone().sub(at);
    const short = to.length() - 0.955 * (this.upper + this.lower);
    if (short <= 0) return;
    const axis = bone.clone().cross(to).normalize();
    const turn = Math.min(0.42, (short * 1.25) / bone.length());
    P.setQ(
      "shoulder" + s,
      new Q().setFromAxisAngle(axis, turn).multiply(P.quat("shoulder" + s)),
    );
  }

  /**
   * Which way the elbow points, so that the wrist bends least: found among the
   * places it can have round the line from the shoulder to the wrist.
   */
  elbow(s, wrist, q, dt) {
    const at = this.P.pos("arm_stretch" + s);
    const { best, pole } = this.easiest(s, at, wrist, q, 0.09);
    const now = this.swing[s] ?? best;
    this.swing[s] = now + (best - now) * (1 - Math.exp(-dt * 11));
    return pole(this.swing[s]);
  }

  easiest(s, at, wrist, q, step) {
    const line = wrist.clone().sub(at);
    const far = Math.min(line.length(), 0.9995 * (this.upper + this.lower));
    line.normalize();
    const down = new V(0, -1, 0).addScaledVector(line, line.y).normalize();
    const out = new V().crossVectors(line, down);
    if (out.x * (s === "l" ? 1 : -1) < 0) out.negate();
    const pole = (a) =>
      down
        .clone()
        .multiplyScalar(Math.cos(a))
        .addScaledVector(out, Math.sin(a));
    let [best, least] = [0, Infinity];
    for (let a = -0.5; a <= 1.75; a += step) {
      const c = this.strain(s, line, far, pole(a), q) + 0.55 * (a - 0.35) ** 2;
      if (c < least) [best, least] = [a, c];
    }
    return { best, least, pole };
  }

  /**
   * Turns a hand a little, so that its wrist is more at ease.
   * @param from   where his shoulder is
   * @param at     where the thing is that it holds
   * @param grasp  the same, seen from its wrist
   * @param q      how the hand is turned at first
   * @param give   how far it may turn from there, in degrees
   */
  eased(s, from, at, grasp, q, give) {
    const cost = (r) => {
      const wrist = at.clone().sub(grasp.clone().applyQuaternion(r));
      const short = wrist.distanceTo(from) - 0.95 * (this.upper + this.lower);
      return (
        this.easiest(s, from, wrist, r, 0.3).least +
        2 * (r.angleTo(q) / (give * D2R)) ** 2 +
        900 * Math.max(0, short) ** 2
      );
    };
    let best = q.clone();
    let least = cost(best);
    for (const deg of [22, 11, 5])
      for (let better = true, n = 0; better && n < 6; n++) {
        better = false;
        for (const axis of [ACROSS, UP, OUT])
          for (const side of [-1, 1]) {
            const r = new Q()
              .setFromAxisAngle(axis, side * deg * D2R)
              .premultiply(best);
            const c = cost(r);
            if (c < least - 1e-4) {
              [best, least] = [r, c];
              better = true;
            }
          }
      }
    return best;
  }

  // how hard it is for his wrist with the elbow on that side
  strain(s, line, far, pole, q) {
    const { upper: a, lower: b, P } = this;
    const cos = (a * a + far * far - b * b) / (2 * a * far);
    const sin = Math.sqrt(Math.max(0, 1 - cos * cos));
    const elbow = line
      .clone()
      .multiplyScalar(a * cos)
      .addScaledVector(pole, a * sin);
    const fore = line.clone().multiplyScalar(far).sub(elbow).normalize();
    const fold = new V().crossVectors(elbow, fore).normalize();
    // the forearm as rig.mjs turns it
    const own = P.nl["forearm_stretch" + s];
    const lx = own.clone().addScaledVector(UP, -own.y).normalize();
    const x = fold.addScaledVector(fore, -fold.dot(fore)).normalize();
    const turn = new Q().setFromRotationMatrix(
      new M4()
        .makeBasis(x, fore, new V().crossVectors(x, fore))
        .multiply(
          new M4().makeBasis(lx, UP, new V().crossVectors(lx, UP)).transpose(),
        ),
    );
    const w = P.wristOf(s, turn.invert().multiply(q));
    return (w.flex / 42) ** 2 + (w.side / 24) ** 2 + (w.turn / 62) ** 2;
  }

  /** Turns and leans his upper body: degrees forward, to his left, to his right. */
  bend(forward, left, right) {
    for (const [n, k] of [
      ["spine_01x", 0.3],
      ["spine_02x", 0.35],
      ["spine_03x", 0.35],
    ])
      this.P.add(n, forward * k, left * k, right * k);
  }

  /** Sets his hips aside, in metres. */
  shift(x, y, z) {
    const { rootx } = this.P.b;
    rootx.position.add(new V(x, y, z));
    rootx.updateMatrixWorld(true);
  }
}
