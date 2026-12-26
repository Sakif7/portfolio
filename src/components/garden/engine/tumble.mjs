// A solid thing that falls, tumbles and comes to rest. It's a few corners that
// keep their places to each other: each falls on its own, then the whole is
// fitted back over them.
import * as THREE from "three";

const { Vector3: V, Quaternion: Q } = THREE;
const STEP = 1 / 120;

export class Tumble {
  /**
   * @param half  half its size along its own three axes, or its own corners
   * @param at    its middle
   * @param turn  how it's turned
   * @param push  metres a second
   * @param spin  radians a second, round the world's axes
   */
  constructor(half, at, turn, push = new V(), spin = new V()) {
    this.at = at.clone();
    this.turn = turn.clone();
    this.corners = half[0].isVector3 ? half.map((c) => c.clone()) : [];
    if (this.corners.length) {
      const mid = new V();
      for (const c of this.corners) mid.add(c);
      mid.divideScalar(this.corners.length);
      for (const c of this.corners) c.sub(mid);
      this.at.add(mid.applyQuaternion(turn));
    } else
      for (let i = 0; i < 8; i++)
        this.corners.push(
          new V(
            i & 1 ? half[0] : -half[0],
            i & 2 ? half[1] : -half[1],
            i & 4 ? half[2] : -half[2],
          ),
        );
    this.p = this.corners.map((c) =>
      c.clone().applyQuaternion(turn).add(this.at),
    );
    this.o = this.p.map((p) => {
      const v = spin.clone().cross(p.clone().sub(this.at)).add(push);
      return p.clone().addScaledVector(v, -STEP);
    });
    this.still = 0;
    this.left = 0;
    this.knocks = 0;
  }

  /**
   * @param floor (x, z) => height
   * @param hit   called with how hard it hits the ground, 0 to 1
   */
  step(dt, floor, hit) {
    if (this.still > 0.7) return;
    this.left += Math.min(dt, 0.06);
    const { p, o } = this;
    while (this.left >= STEP) {
      this.left -= STEP;
      let moved = 0;
      for (let i = 0; i < p.length; i++) {
        const { x, y, z } = p[i];
        p[i].x += (x - o[i].x) * 0.999;
        p[i].y += (y - o[i].y) * 0.999 - 9.8 * STEP * STEP;
        p[i].z += (z - o[i].z) * 0.999;
        o[i].set(x, y, z);
        const f = floor(p[i].x, p[i].z) + 0.006;
        if (p[i].y < f) {
          const deep = o[i].y - p[i].y;
          if (deep > 0.012 && this.knocks < 5) {
            this.knocks++;
            hit?.(Math.min(1, deep * 24));
          }
          p[i].y = f;
          o[i].y = f + Math.max(0, deep) * -0.18;
          o[i].x += (p[i].x - o[i].x) * 0.5;
          o[i].z += (p[i].z - o[i].z) * 0.5;
        }
      }
      this.fit();
      for (let i = 0; i < p.length; i++) moved += p[i].distanceToSquared(o[i]);
      this.still = moved < 2.5e-7 * p.length ? this.still + STEP : 0;
    }
  }

  // The turn that lays the corners best over where they are now, starting from
  // the last one: a few small steps are enough (Müller, 2016).
  fit() {
    const { p, corners, at, turn } = this;
    at.set(0, 0, 0);
    for (const q of p) at.add(q);
    at.divideScalar(p.length);
    const w = new V();
    const a = new V();
    const b = new V();
    const c = new V();
    for (let n = 0; n < 4; n++) {
      w.set(0, 0, 0);
      let k = 1e-9;
      for (let i = 0; i < p.length; i++) {
        a.copy(corners[i]).applyQuaternion(turn);
        b.subVectors(p[i], at);
        w.add(c.crossVectors(a, b));
        k += a.dot(b);
      }
      w.multiplyScalar(1 / Math.abs(k));
      const l = w.length();
      if (l < 1e-6) break;
      turn
        .premultiply(new Q().setFromAxisAngle(w.multiplyScalar(1 / l), l))
        .normalize();
    }
    for (let i = 0; i < p.length; i++)
      p[i].copy(corners[i]).applyQuaternion(turn).add(at);
  }
}
