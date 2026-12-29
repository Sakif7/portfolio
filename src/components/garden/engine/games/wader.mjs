// A puppet that walks: every leg is put down on the bottom of the lake and
// stays there until the next step.
import * as THREE from "three";
import { ease } from "./keys.mjs";
import { Puppet } from "./puppet.mjs";

const { Vector3: V } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/** A puppet that walks: its steps have a beat, and lead where it's going. */
export class Wader extends Puppet {
  constructor(...all) {
    super(...all);
    this.v = new V();
    /** 0 to 1 for two steps: the left one begins at 0, the right one at a half. */
    this.phase = 0;
    this.goes = false;
    this.loose = this.still = false;
    this.depth = () => 0;
    /** Metres from one foot to the next, and how high it lifts them. */
    this.wide = 2.35;
    this.high = 0.62;
  }

  /** A foot is on the ground at once, where it is. */
  down(s) {
    const f = this.feet[s];
    this.home(s, f.now);
    f.now.y = this.depth(f.now.x, f.now.z);
    f.up = 0;
    f.t = 1;
  }

  raise(s, sec, high) {
    const f = this.feet[s];
    f.t = 0;
    f.sec = sec;
    f.high = high;
    f.from.copy(f.now);
    f.turn = [f.yaw, f.yaw];
    this.home(s, f.to);
    f.far = f.to.distanceTo(f.now);
  }

  walk(dt) {
    const { L: left, R: right } = this.feet;
    const goal = new V();
    const now = this.now;
    if (!this.loose) {
      if (this.goes) now.rup = 0;
      this.hold(dt);
    } else {
      // in the air its feet come along
      for (const s of ["L", "R"]) {
        const f = this.feet[s];
        this.home(s, goal);
        const k = dt === 0 ? 1 : 1 - Math.exp(-dt * 16);
        // it is quick, and its feet don't stay behind
        f.now.add(goal.clone().sub(f.last ?? goal));
        (f.last ??= new V()).copy(goal);
        f.now.lerp(goal, k);
        f.yaw +=
          turnTo(
            f.yaw,
            this.yaw + (now[s === "L" ? "lyaw" : "ryaw"] * Math.PI) / 180,
          ) * k;
        f.up = (now[s === "L" ? "lup" : "rup"] ?? 0) * this.size;
        f.hangs = false;
        f.t = 1;
      }
      this.goes = false;
      return;
    }
    left.last = right.last = undefined;
    const fast = Math.hypot(this.v.x, this.v.z);
    const goes = fast > 0.35 && !this.still;
    const T = goes ? clamp((2 * this.wide) / fast, 1.35, 2.7) : 0;
    if (goes) {
      if (!this.goes) {
        // the one that is further behind goes first
        const back = (f) => (f.now.x * this.v.x + f.now.z * this.v.z) / fast;
        this.phase = back(left) < back(right) ? 0.999 : 0.499;
      }
      const was = this.phase;
      this.phase = (was + dt / T) % 1;
      for (const [s, at] of [
        ["L", 0],
        ["R", 0.5],
      ])
        if (
          was > this.phase
            ? at >= was || at < this.phase
            : at >= was && at < this.phase
        )
          this.raise(s, 0.46 * T, this.high);
    } else if (left.t >= 1 && right.t >= 1 && !left.hangs && !right.hangs) {
      let best = null;
      let most = 0.09 * this.size;
      for (const s of ["L", "R"]) {
        const far = this.home(s, goal)
          .setY(this.feet[s].now.y)
          .distanceTo(this.feet[s].now);
        if (far > most) [best, most] = [s, far];
      }
      if (best) this.raise(best, 0.62, clamp(most * 0.35, 0.12, 0.4));
    }
    this.goes = goes;
    for (const s of ["L", "R"]) {
      const f = this.feet[s];
      const heel = s === "L" ? "lheel" : "rheel";
      if (f.t >= 1) continue;
      f.t = Math.min(1, f.t + dt / f.sec);
      this.home(s, goal);
      // it lands ahead: half of the way it will stand there still comes
      const ahead = (1 - f.t) * f.sec + (goes ? 0.27 * T : 0);
      goal.x += this.v.x * ahead;
      goal.z += this.v.z * ahead;
      f.to.lerp(goal, f.t < 0.15 ? 1 : 1 - Math.exp(-dt * 12));
      const k = ease(f.t);
      f.now.lerpVectors(f.from, f.to, k);
      f.now.y = this.depth(f.now.x, f.now.z);
      f.up = Math.sin(Math.PI * Math.pow(f.t, 0.8)) * f.high;
      const to = this.yaw + (now[s === "L" ? "lyaw" : "ryaw"] * Math.PI) / 180;
      f.yaw = f.turn[0] + turnTo(f.turn[0], to) * k;
      if (goes)
        now[heel] = Math.max(0, 42 * (1 - f.t) ** 1.5 * Math.min(1, f.t * 9));
      if (f.t >= 1) {
        f.up = 0;
        this.tell("step", {
          at: f.now,
          hard: clamp(goes ? 0.35 + fast * 0.2 : f.far * 0.5, 0.2, 1),
        });
      }
    }
  }
}
