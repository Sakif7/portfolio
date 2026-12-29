// How he holds himself in the air: hanging upright, leaning into the wind,
// stretched out when he is fast, thrown back when he brakes. Nothing here is
// a recording. A few shapes are mixed by how he moves just now, and legs and
// arms follow on springs, so that a turn or a stop goes through all of him.
//
// Directions are in his own axes: x to his left, y up, z the way he faces, as
// long as he stands upright. The lean of the whole man comes on top.
import * as THREE from "three";
import { X, Y, D2R } from "./rig.mjs";

const { Quaternion: Q, Vector3: V } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mix = (a, b, k) => a + (b - a) * k;
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
const FINGERS = ["index", "middle", "ring", "pinky", "thumb"];
const MIDDLE = new V(0, 1.06, 0);

// back: his back bends forward. chest: turned to his left. nod: his head
// down. leg: thigh, shin, foot. arm: upper arm, forearm. hand: bent toward
// the palm, to the side, and the turn of his forearm. grip: his fingers, 0
// open to 1 a fist. case: how steep the scabbard hangs.
const SHAPES = {
  hover: {
    back: -3,
    chest: -4,
    nod: 2,
    l: {
      leg: [
        [0.1, -0.985, 0.12],
        [0.07, -0.95, -0.3],
        [0.12, -0.9, 0.42],
      ],
      arm: [
        [0.74, -0.66, -0.12],
        [0.6, -0.68, 0.42],
      ],
      hand: [4, 0, -24],
      grip: 0.22,
    },
    r: {
      leg: [
        [-0.13, -0.72, 0.68],
        [-0.06, -0.82, -0.57],
        [-0.06, -1, 0.04],
      ],
      arm: [
        [-0.62, -0.76, -0.2],
        [-0.46, -0.76, 0.46],
      ],
      hand: [6, 2, -20],
      grip: 0.3,
    },
    case: 56,
  },
  // on his way, not in a hurry
  glide: {
    back: -6,
    chest: 3,
    nod: -8,
    l: {
      leg: [
        [0.08, -0.98, -0.2],
        [0.05, -0.9, -0.42],
        [0.06, -0.98, 0.05],
      ],
      arm: [
        [0.66, -0.68, -0.34],
        [0.54, -0.82, 0.06],
      ],
      hand: [6, 0, -14],
      grip: 0.35,
    },
    r: {
      leg: [
        [-0.1, -0.95, 0.28],
        [-0.05, -0.72, -0.7],
        [-0.04, -0.95, -0.3],
      ],
      arm: [
        [-0.6, -0.7, -0.4],
        [-0.46, -0.86, 0.04],
      ],
      hand: [6, 0, -12],
      grip: 0.4,
    },
    case: 66,
  },
  // flat out
  dash: {
    back: -15,
    chest: 0,
    nod: -24,
    l: {
      leg: [
        [0.055, -0.985, -0.16],
        [0.035, -0.975, -0.22],
        [0.02, -0.99, -0.12],
      ],
      arm: [
        [0.46, -0.84, -0.3],
        [0.3, -0.945, -0.1],
      ],
      hand: [2, 0, -8],
      grip: 0.7,
    },
    r: {
      leg: [
        [-0.055, -0.995, 0.02],
        [-0.035, -0.92, -0.39],
        [-0.02, -0.96, -0.28],
      ],
      arm: [
        [-0.46, -0.84, -0.3],
        [-0.3, -0.945, -0.1],
      ],
      hand: [2, 0, -8],
      grip: 0.7,
    },
    case: 76,
  },
  // against his own speed: feet first, his palms before him
  brake: {
    back: 12,
    chest: -6,
    nod: 10,
    l: {
      leg: [
        [0.15, -0.74, 0.65],
        [0.08, -0.93, 0.36],
        [0.1, -0.45, 0.89],
      ],
      arm: [
        [0.8, -0.3, 0.5],
        [0.36, 0.3, 0.88],
      ],
      hand: [-34, 0, -30],
      grip: 0.05,
    },
    r: {
      leg: [
        [-0.17, -0.5, 0.85],
        [-0.08, -0.98, 0.1],
        [-0.1, -0.6, 0.8],
      ],
      arm: [
        [-0.84, -0.32, 0.44],
        [-0.5, 0.12, 0.86],
      ],
      hand: [-26, 0, -26],
      grip: 0.05,
    },
    case: 46,
  },
  // down to the ground, looking for it with his feet
  sink: {
    back: 5,
    chest: -3,
    nod: 14,
    l: {
      leg: [
        [0.13, -0.95, 0.28],
        [0.07, -0.99, -0.08],
        [0.1, -0.72, 0.69],
      ],
      arm: [
        [0.82, -0.54, -0.1],
        [0.76, -0.4, 0.5],
      ],
      hand: [-8, 0, -30],
      grip: 0.12,
    },
    r: {
      leg: [
        [-0.13, -0.9, 0.42],
        [-0.08, -0.96, -0.26],
        [-0.1, -0.85, 0.52],
      ],
      arm: [
        [-0.8, -0.56, -0.14],
        [-0.72, -0.44, 0.5],
      ],
      hand: [-6, 0, -28],
      grip: 0.12,
    },
    case: 52,
  },
  // the suit comes: he draws himself together
  gather: {
    back: 32,
    chest: 5,
    nod: 24,
    l: {
      leg: [
        [0.13, -0.42, 0.9],
        [0.04, -0.86, -0.5],
        [0.03, -0.98, 0.1],
      ],
      arm: [
        [0.42, -0.84, 0.34],
        [-0.72, 0.34, 0.6],
      ],
      hand: [14, 0, -20],
      grip: 0.95,
    },
    r: {
      leg: [
        [-0.14, -0.66, 0.74],
        [-0.05, -0.72, -0.69],
        [-0.04, -0.95, -0.2],
      ],
      arm: [
        [-0.42, -0.86, 0.28],
        [0.72, 0.18, 0.66],
      ],
      hand: [14, 0, -20],
      grip: 0.95,
    },
    case: 40,
  },
  // and throws himself open when it is shut
  burst: {
    back: -24,
    chest: 0,
    nod: -16,
    l: {
      leg: [
        [0.16, -0.98, -0.1],
        [0.13, -0.93, -0.34],
        [0.12, -0.99, 0],
      ],
      arm: [
        [0.86, -0.36, -0.36],
        [0.86, -0.24, -0.05],
      ],
      hand: [-18, 0, -40],
      grip: 0.0,
    },
    r: {
      leg: [
        [-0.2, -0.9, 0.38],
        [-0.12, -0.74, -0.66],
        [-0.1, -0.96, -0.2],
      ],
      arm: [
        [-0.86, -0.38, -0.34],
        [-0.86, -0.28, -0.02],
      ],
      hand: [-18, 0, -40],
      grip: 0.0,
    },
    case: 48,
  },
};
/**
 * His right arm with the sword in it.
 */
const ARMED = {
  hover: {
    arm: [
      [-0.66, -0.74, -0.12],
      [-0.5, -0.74, 0.44],
    ],
    hand: [0, 6, -8],
  },
  glide: {
    arm: [
      [-0.62, -0.64, -0.46],
      [-0.52, -0.84, -0.14],
    ],
    hand: [0, 8, -4],
  },
  dash: {
    arm: [
      [-0.55, -0.7, -0.45],
      [-0.4, -0.9, -0.18],
    ],
    hand: [6, -22, 34],
  },
  brake: {
    arm: [
      [-0.86, -0.42, 0.26],
      [-0.62, -0.1, 0.78],
    ],
    hand: [0, 4, -10],
  },
  sink: {
    arm: [
      [-0.78, -0.6, -0.16],
      [-0.68, -0.6, 0.42],
    ],
    hand: [0, 6, -8],
  },
  gather: {
    arm: [
      [-0.55, -0.82, 0.12],
      [-0.2, -0.5, 0.84],
    ],
    hand: [0, 4, -10],
  },
  burst: {
    arm: [
      [-0.86, -0.42, -0.28],
      [-0.8, -0.5, 0.1],
    ],
    hand: [0, 6, -10],
  },
};
/**
 * In a dash the sword trails behind him: so far it turns in his loose fingers,
 * in degrees, and round this point of its grip.
 */
const LET = 14;
const PALM = new V(-0.035, 0, 0);
const NAMES = Object.keys(SHAPES);

// one shape as a row of numbers
const flat = (s, armed) => [
  s.back,
  s.chest,
  s.nod,
  s.case,
  ...["l", "r"].flatMap((k) => {
    const a = k === "r" && armed ? { ...s.r, ...armed } : s[k];
    return [...a.leg.flat(), ...a.arm.flat(), ...a.hand, a.grip];
  }),
];
const FREE = Object.fromEntries(NAMES.map((n) => [n, flat(SHAPES[n])]));
const SWORD = Object.fromEntries(
  NAMES.map((n) => [n, flat(SHAPES[n], ARMED[n])]),
);
const SIZE = FREE.hover.length;
/** Where in that row each side begins, and what follows. */
const SIDE = { l: 4, r: 4 + 19 };
const [LEG, ARM, HAND, GRIP] = [0, 9, 15, 18];

class Spring {
  constructor(n, f, z) {
    this.x = new Float64Array(n);
    this.v = new Float64Array(n);
    this.w = f * 6.283;
    this.z = z;
  }
  step(to, dt, first) {
    const { x, v, w, z } = this;
    if (first) {
      for (let i = 0; i < x.length; i++) [x[i], v[i]] = [to[i], 0];
      return x;
    }
    const n = Math.max(1, Math.ceil(dt * 120));
    const h = dt / n;
    for (let s = 0; s < n; s++)
      for (let i = 0; i < x.length; i++) {
        v[i] += (w * w * (to[i] - x[i]) - 2 * z * w * v[i]) * h;
        x[i] += v[i] * h;
      }
    return x;
  }
}

export class Flight {
  /** @param walker  who flies (walker.mjs) */
  constructor(walker) {
    this.walker = walker;
    this.P = walker.P;
    /** Whether he is up there: then this says how he is held. */
    this.on = false;
    /**
     * How he moves, told by who steers him: v and acc, his speed and how it
     * changes, in his own axes; fast and brake, 0 to 1; turn, to his left, in
     * radians a second; near, how close the ground is, 0 to 1; gather and
     * burst, 0 to 1; roll, a turn about his own length, in radians.
     */
    this.s = {
      v: new V(),
      acc: new V(),
      fast: 0,
      brake: 0,
      turn: 0,
      near: 0,
      gather: 0,
      burst: 0,
      roll: 0,
    };
    this.w = Object.fromEntries(NAMES.map((n) => [n, n === "hover" ? 1 : 0]));
    this.goal = new Float64Array(SIZE);
    this.held = new Spring(SIZE, 2.5, 0.72);
    this.lean = new Spring(3, 1.9, 0.78);
    this.first = true;
    const { P } = this;
    // his fingers: open, and a fist
    this.fist = {};
    for (const s of ["l", "r"])
      this.fist[s] = [
        shape(P, s, [
          [5, 9, 6],
          [7, 11, 8],
          [10, 14, 9],
          [13, 17, 10],
          [4, 8, 6, 8],
        ]),
        shape(P, s, [
          [76, 92, 60],
          [80, 96, 62],
          [82, 96, 62],
          [82, 94, 60],
          [22, 34, 40, 46],
        ]),
      ];
    P.bind();
  }

  // how his right hand holds the sword: as he does when he stands with it
  get grip() {
    if (this.hold) return this.hold;
    const { walker } = this;
    const buf = new Float32Array(walker.shown.length);
    walker.read("sword_idle", 0, buf);
    const q = (n) => new Q().fromArray(buf, walker.index[n] * 4);
    const at = walker.nq + 3;
    return (this.hold = {
      fingers: FINGERS.flatMap((f) => [1, 2, 3].map((j) => `${f}${j}r`)).map(
        (n) => [n, q(n)],
      ),
      q: q("cc_sword"),
      p: new V().fromArray(buf, at),
    });
  }

  // how much of each shape there is just now
  share(dt) {
    const { s, w } = this;
    const { v } = s;
    const flat_ = Math.hypot(v.x, v.z);
    const up = soft((v.y - 1.2) / 3.5);
    const to = {
      gather: s.gather,
      burst: s.burst * (1 - s.gather),
    };
    let left = 1 - to.gather - to.burst;
    const take = (name, k) => {
      to[name] = left * clamp(k, 0, 1);
      left -= to[name];
    };
    take("brake", s.brake);
    take("sink", s.near * soft((0.6 - v.y) / 1.2));
    take("dash", Math.max(s.fast, 0.85 * up));
    take("glide", soft((flat_ - 0.8) / 4.2));
    to.hover = left;
    const k = this.first ? 1 : 1 - Math.exp(-dt * 11);
    for (const n of NAMES) w[n] += (to[n] - w[n]) * k;
  }

  pose(t, dt) {
    const { P, s, w, goal } = this;
    const { b, B } = P;
    const armed = this.walker.out;
    this.share(dt);
    goal.fill(0);
    let sum = 0;
    for (const n of NAMES) {
      const list = (armed ? SWORD : FREE)[n];
      for (let i = 0; i < SIZE; i++) goal[i] += list[i] * w[n];
      sum += w[n];
    }
    for (let i = 0; i < SIZE; i++) goal[i] /= sum;
    // he is never quite still, and what pushes him moves his limbs after him
    const calm = 1 - 0.7 * s.fast;
    const a = s.acc;
    for (const k of ["l", "r"]) {
      const o = SIDE[k];
      const g = k === "l" ? 1 : -1;
      const p = k === "l" ? 0 : 2.1;
      const kick = 0.045 * calm * Math.sin(t * 1.7 + p);
      const sway = 0.03 * calm * Math.sin(t * 1.13 + p + 1);
      for (const [at, k1] of [
        [0, 0.4],
        [3, 1],
        [6, 0.8],
      ]) {
        goal[o + LEG + at] += sway - a.x * 0.011 * k1 - s.turn * 0.05 * k1;
        goal[o + LEG + at + 2] += kick * k1 * g - a.z * 0.012 * k1;
      }
      for (const [at, k1] of [
        [0, 0.6],
        [3, 1],
      ]) {
        goal[o + ARM + at] -= a.x * 0.008 * k1;
        goal[o + ARM + at + 1] +=
          0.03 * calm * Math.sin(t * 1.5 + p * 0.7) * k1 - a.y * 0.014 * k1;
        goal[o + ARM + at + 2] -= a.z * 0.009 * k1;
      }
      // in a hard turn the inner arm goes out
      goal[o + ARM] += g * clamp(s.turn * g, 0, 2.4) * 0.12;
    }
    const x = this.held.step(goal, dt, this.first);

    P.bind();
    const breath = Math.sin(t * 1.9);
    P.add("spine_01x", x[0] * 0.3, x[1] * 0.3, 0);
    P.add("spine_02x", x[0] * 0.35 - 0.5 * breath, x[1] * 0.35, 0);
    P.add("spine_03x", x[0] * 0.35, x[1] * 0.35, 0);
    P.add("neckx", x[2] * 0.45 - x[0] * 0.35, -x[1] * 0.45, 0);
    P.add("headx", x[2] * 0.55 - x[0] * 0.35, -x[1] * 0.45, 0);
    for (const k of ["l", "r"]) this.leg(k, x);
    const chest = P.quat("spine_03x").multiply(B.spine_03x.q.clone().invert());
    for (const k of ["l", "r"]) this.arm(k, x, chest, armed);
    this.belt(x[3]);

    // and now all of him: how he leans, and into which turn
    const { v } = s;
    const elev = Math.atan2(v.y, Math.hypot(v.x, v.z) + 0.6) / D2R;
    const slow = clamp(6 + 5.4 * v.z + 1.1 * a.z, -30, 56);
    const quick = 80 - elev * 0.92;
    const open = 1 - Math.max(s.gather, s.burst * 0.8);
    const [pitch, bank, yaw] = this.lean.step(
      [
        mix(slow, quick, s.fast) * open + 14 * s.gather - 8 * s.burst,
        clamp(
          mix(4.2 * v.x + 0.9 * a.x, 0, s.fast) + mix(5, 27, s.fast) * s.turn,
          -72,
          72,
        ),
        0,
      ],
      dt,
      this.first,
    );
    void yaw;
    const all = new Q()
      .setFromAxisAngle(X, pitch * D2R)
      .premultiply(new Q().setFromAxisAngle(new V(0, 0, 1), -bank * D2R));
    // a roll goes round the way he flies
    if (s.roll)
      all.premultiply(new Q().setFromAxisAngle(new V(0, 0, 1), s.roll));
    const root = b.rootx;
    const at = P.pos("rootx").sub(MIDDLE).applyQuaternion(all).add(MIDDLE);
    at.y += 0.035 * Math.sin(t * 1.35) * (1 - s.fast);
    const q = P.quat("rootx").premultiply(all);
    P.setP("rootx", at);
    P.setQ("rootx", q);
    root.updateMatrixWorld(true);
    this.pitch = pitch;
    this.bank = bank;
    this.first = false;
  }

  leg(k, x) {
    const { P } = this;
    const { B } = P;
    const o = SIDE[k] + LEG;
    const [th, sh, ft] = [0, 3, 6].map((i) =>
      new V(x[o + i], x[o + i + 1], x[o + i + 2]).normalize(),
    );
    const [hip, knee, ankle] = ["thigh_stretch", "leg_stretch", "foot"].map(
      (n) => n + k,
    );
    const at = P.pos(hip);
    const l1 = B[knee].p.distanceTo(B[hip].p);
    const l2 = B[ankle].p.distanceTo(B[knee].p);
    const mid = at.clone().addScaledVector(th, l1);
    const end = mid.clone().addScaledVector(sh, l2);
    const pole = mid.sub(at.lerp(end, 0.5));
    // a straight knee still knows which way it bends
    pole.addScaledVector(new V(k === "l" ? 0.12 : -0.12, 0, 1), 0.02);
    P.ik(hip, knee, ankle, end, pole);
    const d0 = B[`toes_01${k}`].p.clone().sub(B[ankle].p);
    const turn = basis(ft, X).multiply(basis(d0, X).invert());
    for (const n of [ankle, `toes_01${k}`])
      P.setQ(n, turn.clone().multiply(B[n].q));
  }

  arm(k, x, chest, armed) {
    const { P } = this;
    const { B } = P;
    const o = SIDE[k];
    const g = k === "l" ? 1 : -1;
    const [up, fo] = [0, 3].map((i) =>
      new V(x[o + ARM + i], x[o + ARM + i + 1], x[o + ARM + i + 2]).normalize(),
    );
    const [sh, el, ha] = ["arm_stretch", "forearm_stretch", "hand"].map(
      (n) => n + k,
    );
    // his shoulder goes up with his arm, and forward or back
    P.add(
      `shoulder${k}`,
      0,
      -g * 7 * clamp(up.z, -0.6, 0.8),
      g * clamp(up.y + 0.55, 0, 1) * 10,
    );
    const at = P.pos(sh);
    const l1 = B[el].p.distanceTo(B[sh].p);
    const l2 = B[ha].p.distanceTo(B[el].p);
    const mid = at.clone().addScaledVector(up.applyQuaternion(chest), l1);
    const end = mid.clone().addScaledVector(fo.applyQuaternion(chest), l2);
    const pole = mid.sub(at.lerp(end, 0.5));
    pole.addScaledVector(
      new V(g * 0.35, -0.3, -1).applyQuaternion(chest),
      0.02,
    );
    P.ik(sh, el, ha, end, pole);
    const [flex, side, turn] = [0, 1, 2].map((i) => x[o + HAND + i]);
    P.wrist(k, flex, side * g, turn * g);
    if (k === "r" && armed) {
      const { fingers, q, p } = this.grip;
      for (const [n, f] of fingers) P.b[n].quaternion.copy(f);
      const loose = new Q().setFromAxisAngle(Y, LET * soft(this.w.dash) * D2R);
      P.b.cc_sword.quaternion.copy(q).multiply(loose);
      // round the middle of the grip, not round the guard
      P.b.cc_sword.position
        .copy(PALM)
        .applyQuaternion(q)
        .add(p)
        .sub(PALM.clone().applyQuaternion(P.b.cc_sword.quaternion));
    } else {
      const [open, fist] = this.fist[k];
      const shut = clamp(x[o + GRIP], 0, 1);
      for (const n in open)
        P.b[n].quaternion.copy(open[n]).slerp(fist[n], shut);
    }
    P.b[ha].updateMatrixWorld(true);
  }

  // the scabbard at his belt, steeper the faster he is
  belt(tilt) {
    const { life } = this.walker;
    const was = life.tilt;
    life.tilt = tilt;
    life.sheath();
    life.tilt = was;
  }
}

// a turn whose y goes along d, and whose x lies as close to side as it can
function basis(d, side) {
  const y = d.clone().normalize();
  const x = side.clone().addScaledVector(y, -side.dot(y)).normalize();
  return new Q().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(x, y, new V().crossVectors(x, y)),
  );
}

// the fingers of one hand, each joint bent by so many degrees
function shape(P, s, c) {
  const out = {};
  FINGERS.forEach((f, i) =>
    [1, 2, 3].forEach((j) => {
      const n = `${f}${j}${s}`;
      const q = P.N[n].q.clone();
      if (f === "thumb" && j === 1)
        q.multiply(
          new Q().setFromAxisAngle(Y, (s === "l" ? 1 : -1) * c[4][3] * D2R),
        );
      out[n] = q.multiply(new Q().setFromAxisAngle(X, -c[i][j - 1] * D2R));
    }),
  );
  return out;
}
