// At a desk: his hand takes the stamp, dabs it on the ink pad, presses it on
// the sheet and puts it back. Seen with his own eyes.
import * as THREE from "three";
import { Hands, turned } from "../hero/hands.mjs";

const { Vector3: V, Quaternion: Q } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};

/**
 * The stamp's way over the desk: seconds, to the right, away from him, height
 * over the board (all in metres). It stands on the board, on the pad, on the
 * sheet and on the board again.
 */
export const REST = [0.135, 0.036, 0.013];
const PAD = [0.135, -0.085, 0.0325];
const SHEET = [-0.085, -0.012, 0.0154];
const WAY = [
  [0, ...REST],
  [0.05, ...REST],
  [0.2, 0.137, 0.0, 0.066],
  [0.36, ...PAD],
  [0.42, ...PAD],
  [0.62, 0.05, -0.075, 0.095],
  [0.84, SHEET[0], SHEET[1], 0.075],
  [0.96, ...SHEET],
  [1.14, ...SHEET],
  [1.32, -0.07, -0.02, 0.085],
  [1.62, 0.12, 0.03, 0.06],
  [1.76, ...REST],
  [3, ...REST],
];
/** When it touches the pad and the sheet, and when his hand is off it again. */
export const DAB = 0.35;
export const DOWN = 0.955;
const FREE = 1.78;
/** His hand has reached the stamp then: it comes this long before. */
const COMES = 0.42;
/** How the knob lies in his palm, seen from his wrist. */
const PALM = new V(0.004, 0.078, -0.022);
const KNOB = { h: 0.0795, r: 0.0205, mid: 0.0605 };

/** Smoothly through all of them, and never past one it has to stop at. */
export function through(keys, t) {
  let i = 1;
  while (i < keys.length - 1 && keys[i][0] < t) i++;
  const [a, b] = [keys[i - 1], keys[i]];
  const w = b[0] - a[0];
  const u = clamp((t - a[0]) / w, 0, 1);
  const slope = (j, x) => {
    if (j < 1 || j > keys.length - 2) return 0;
    const [p, q, r] = [keys[j - 1], keys[j], keys[j + 1]];
    const [s, e] = [
      (q[x] - p[x]) / (q[0] - p[0]),
      (r[x] - q[x]) / (r[0] - q[0]),
    ];
    return s * e <= 0 ? 0 : (2 * s * e) / (s + e);
  };
  return a.slice(1).map((v, k) => {
    const x = k + 1;
    const [m0, m1] = [slope(i - 1, x) * w, slope(i, x) * w];
    const [u2, u3] = [u * u, u * u * u];
    return (
      v * (2 * u3 - 3 * u2 + 1) +
      m0 * (u3 - 2 * u2 + u) +
      b[x] * (3 * u2 - 2 * u3) +
      m1 * (u3 - u2)
    );
  });
}

/** Where the stamp is, u seconds after his hand has it. */
export const path = (u) => through(WAY, u);

export class Stamping {
  /** @param k  { mover, walker, him, props } */
  constructor(k) {
    this.k = k;
    this.hands = new Hands(k.walker);
  }

  /** Where he stands for it: before the desk, as near as there is room. */
  stand(desk, ground) {
    const { frame } = desk;
    const at = (away) => new V(-0.02, -away, 0).applyMatrix4(frame);
    let away = 0.52;
    while (away > 0.42) {
      const p = at(away);
      if (ground.room(p.x, -p.y) > 0.235) break;
      away -= 0.02;
    }
    const [p, o] = [at(away), at(0)];
    return {
      x: p.x,
      z: -p.y,
      yaw: Math.atan2(o.x - p.x, p.y - o.y),
      post: { x: o.x, z: -o.y, r: 0.5 },
    };
  }

  /** @param now  how long the stamp is under way, in seconds; less than 0: not yet */
  start(desk, now) {
    this.desk = desk;
    const { walker } = this.k;
    this.hands.swing = { l: null, r: null };
    walker.fit = {
      body: () => {
        const u = now();
        const k = soft((u + COMES) / COMES) * (1 - soft((u - FREE) / 0.3));
        const press = soft((u - 0.8) / 0.16) * (1 - soft((u - 1.12) / 0.2));
        this.hands.bend(k * (9 + press * 5), k * 5, 0);
      },
      hands: (dt) => this.lead(now(), dt),
    };
  }

  stop() {
    const { walker } = this.k;
    walker.fit = null;
    this.desk = null;
  }

  lead(u, dt) {
    const k = soft((u + COMES) / COMES) * (1 - soft((u - FREE) / 0.3));
    if (k <= 0) return;
    const { hands } = this;
    const { mover } = this.k;
    const { frame } = this.desk;
    // the desk's axes, in his own
    const page = (v) => v.set(v.x, v.z, -v.y);
    const way = (x, y, z) =>
      page(new V(x, y, z).transformDirection(frame)).applyAxisAngle(
        new V(0, 1, 0),
        -mover.yaw,
      );
    const [right, away, up] = [way(1, 0, 0), way(0, 1, 0), way(0, 0, 1)];
    const here = path(u);
    const foot = Hands.own(mover, page(new V(...here).applyMatrix4(frame)));
    const knob = foot.clone().addScaledVector(up, KNOB.h);
    // palm down on the knob, fingers ahead; the further he reaches over to his
    // left, the more they point there
    const over = clamp((REST[0] - here[0]) / (REST[0] - SHEET[0]), 0, 1);
    const fingers = away
      .clone()
      .addScaledVector(right, -0.4 - 0.75 * over)
      .addScaledVector(up, -0.22);
    const q = turned(fingers.toArray(), up.clone().negate().toArray());
    const wrist = knob.clone().sub(PALM.clone().applyQuaternion(q));
    // from his side, and from above
    wrist
      .addScaledVector(up, 0.07 * (1 - k))
      .addScaledVector(right, 0.03 * (1 - k));
    const now = hands.now("r");
    hands.reach("r", wrist, q, dt, k);
    const mid = foot.clone().addScaledVector(up, KNOB.mid);
    const flat = new V();
    hands.wrap(
      "r",
      (p) => {
        flat.copy(p).sub(foot);
        const h = flat.dot(up);
        const r = flat.addScaledVector(up, -h).length();
        return Math.min(
          p.distanceTo(mid) - KNOB.r,
          Math.max(r - 0.0125, h - KNOB.mid),
          Math.max(r - 0.052, h - 0.016),
        );
      },
      { least: [16, 14, 8], most: [66, 78, 46], loose: [44, 44, 26] },
    );
    hands.thumb("r", [18, 24, 18, 34, 4]);
    if (k < 1) hands.fingers("r", now, hands.now("r"), soft((k - 0.4) / 0.6));
  }
}

/** How the stamp stands on a desk, with a slight turn while it's carried. */
export function upright(frame, turn) {
  return new Q()
    .setFromRotationMatrix(frame)
    .multiply(new Q().setFromAxisAngle(new V(0, 0, 1), turn));
}
