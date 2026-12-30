// Where he is, which way he faces and how fast he goes. He always moves the
// way he faces and turns into a new direction, so he runs in curves, not on
// rails.
import * as THREE from "three";

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/** The short way round from one heading to another. */
export const wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

export const PACE = { walk: 1.75, run: 4.3, sprint: 6.6 };
/** With the sword in his hand he is in a hurry. */
const ARMED = { walk: 1.75, run: 4.6, sprint: 7.4 };
const WIDTH = 0.24;
/** No key is down. */
const STILL = { x: 0, y: 0, pace: "walk" };

export class Mover {
  constructor(ground, walker) {
    this.ground = ground;
    this.walker = walker;
    this.p = new THREE.Vector3();
    this.yaw = Math.PI;
    this.speed = 0;
    this.drop = 0; // how fast he falls
    this.tilt = { side: 0, front: 0 };
    this.push = new THREE.Vector3();
    this.was = new THREE.Vector3();
    this.turned = 0;
    /** How much higher than anyone he can jump: 1 is nothing, 2 is far up. */
    this.spring = 1;
    this.leap = false;
    /** From a roof, not out of a jump of that kind. */
    this.falling = false;
    /** On a lift, or on a seat: how high its floor is. Null anywhere else. */
    this.lift = null;
    /**
     * A cut's target: he turns to it and closes the distance, up to `reach`.
     * { x, z, after, reach }
     */
    this.aim = null;
    /** Who steers him while he flies (flyer.mjs), or null. */
    this.air = null;
    this.under = (x, z) => {
      const c = Math.cos(this.yaw);
      const s = Math.sin(this.yaw);
      if (this.lift !== null) return 0;
      // up there it can be far down, and beyond the map
      const { p, ground, air } = this;
      const a = p.x + x * c + z * s;
      const b = p.z + z * c - x * s;
      const h = (air?.on ? air.floor(a, b) : ground.height(a, b)) - p.y;
      // seen from above a wall beside him is as high as its roof
      return h > 0.6 && ground.perch ? 0 : h;
    };
  }

  place(x, z, yaw) {
    this.p.set(x, this.ground.height(x, z), z);
    this.yaw = yaw;
    this.speed = this.drop = 0;
    this.was.set(0, 0, 0);
  }

  /**
   * @param go    { x, y, pace }: right and forward as seen by the camera, -1 to
   *              1, and walk, run or sprint
   * @param view  the camera's heading
   */
  update(t, dt, go, view, look) {
    const { walker, ground, p } = this;
    if (this.air?.on) return this.fly(t, dt, go, look);
    const size = Math.min(1, Math.hypot(go.x, go.y));
    const held = walker.busy && walker.act.name !== "jump";
    const wants = size > 0.08 && !held;
    const before = this.yaw;
    let goal = 0;
    // a cut goes where he is sent, and a heavy one where he looks as well
    if (held && !this.aim && (walker.turns || walker.waits)) {
      const way = size > 0.08 ? view - Math.atan2(go.x, go.y) : view;
      if (size > 0.08 || walker.waits) {
        const diff = wrap(way - this.yaw);
        const rate = walker.waits ? 5 : walker.dodging ? 60 : 22;
        this.yaw += clamp(
          diff *
            (1 - Math.exp(-dt * (walker.waits ? 9 : walker.dodging ? 45 : 24))),
          -rate * dt,
          rate * dt,
        );
      }
    }
    const pace = walker.out ? ARMED : PACE;
    if (wants) {
      const diff = wrap(view - Math.atan2(go.x, go.y) - this.yaw);
      const fast = clamp(this.speed / PACE.sprint, 0, 1);
      const rate = walker.airborne ? 2.2 : 12 - 7 * fast;
      this.yaw += clamp(diff * (1 - Math.exp(-dt * 12)), -rate * dt, rate * dt);
      const ahead = Math.cos(wrap(view - Math.atan2(go.x, go.y) - this.yaw));
      goal = pace[go.pace] * size * clamp(0.12 + 0.95 * ahead, 0.1, 1);
    }
    // he comes out of a dodge running
    if (walker.dodging && size > 0.08) goal = pace[go.pace] * size * 0.8;
    const lunge = this.strike(dt);
    const up = goal > this.speed;
    // out of a run a cut carries him on
    const rate = walker.airborne
      ? 1.5
      : up
        ? 11
        : walker.cutting && !walker.waits
          ? 9
          : held
            ? 16
            : 11;
    this.speed += clamp(goal - this.speed, -rate * dt, rate * dt);
    if (this.speed < 0.02 && !wants) this.speed = 0;

    // forward, along walls instead of into them
    const x0 = p.x;
    const z0 = p.z;
    const far = this.speed * dt + (lunge ?? this.carried(dt));
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    // (on a lift, or sitting where nobody could stand, nothing pushes him)
    if (this.lift === null || far > 1e-5)
      ground.slide(
        p,
        sin * far,
        cos * far,
        WIDTH,
        // from roof to roof he takes higher steps, higher still in a jump
        ground.perch ? (walker.airborne ? 0.85 : 0.62) : 0.3,
      );
    const went = Math.hypot(p.x - x0, p.z - z0);
    /** At full speed into something that does not give way. */
    this.bumped = false;
    if (far > 1e-5 && this.speed > 0.3) {
      const real = went / Math.max(1e-5, dt);
      this.bumped = this.speed > 5.5 && real < this.speed * 0.35;
      if (real < this.speed * 0.7)
        this.speed = Math.max(real, this.speed - 22 * dt);
    }

    // down with gravity, up as a step
    const floor = this.lift ?? ground.height(p.x, p.z);
    if (this.lift !== null) {
      this.drop = 0;
      p.y = floor;
      this.leap = false;
    } else if (this.leap) {
      // the earth hardly holds him
      if (this.falling) this.wait(p.y - floor);
      this.drop += 6.4 * dt;
      p.y -= this.drop * dt;
      if (this.drop > 0 && p.y <= floor) {
        // (a roof he only just gets onto takes him a moment)
        p.y = floor - p.y > 0.12 ? p.y : floor;
        this.drop = 0;
        this.leap = this.falling = false;
      }
    } else if (
      p.y > floor + 0.9 &&
      (!walker.busy || walker.act.name === "jump")
    )
      this.falls();
    else if (p.y > floor + 0.1) {
      this.drop += 9.8 * dt;
      p.y = Math.max(floor, p.y - this.drop * dt);
    } else {
      this.drop = 0;
      p.y += (floor - p.y) * (1 - Math.exp(-dt * (6 + 2.2 * this.speed)));
    }

    // what the coat and his back feel: speeding up, stopping, turning
    const v = new THREE.Vector3(sin * this.speed, 0, cos * this.speed);
    const a = v.clone().sub(this.was).divideScalar(Math.max(dt, 1e-3));
    this.was.copy(v);
    const k = 1 - Math.exp(-dt * 12);
    this.push.x += (a.x * cos - a.z * sin - this.push.x) * k;
    this.push.z += (a.x * sin + a.z * cos - this.push.z) * k;
    this.turned = wrap(this.yaw - before);
    const spin = this.turned / Math.max(dt, 1e-3);
    const lean = 1 - Math.exp(-dt * 7);
    const side = clamp((-spin * this.speed) / 9.8, -0.5, 0.5) * 0.38;
    const front = clamp(this.push.z / 9.8, -0.6, 0.6) * 0.16;
    this.tilt.side += (side - this.tilt.side) * lean;
    this.tilt.front += (front - this.tilt.front) * lean;

    this.step = walker.update(t, dt, {
      speed: this.speed,
      turned: this.turned,
      push: this.push,
      yaw: this.yaw,
      ground: this.under,
      look,
    });
  }

  // in the air: only where he goes is decided elsewhere
  fly(t, dt, go, look) {
    // (in his storm of cuts he is everywhere, and goes nowhere)
    const stays = this.walker.act?.name === "iai_storm";
    this.air.update(dt, stays ? STILL : go);
    this.push.set(0, 0, 0);
    this.was.set(0, 0, 0);
    this.aim = null;
    this.bumped = false;
    for (const k in this.tilt) this.tilt[k] *= Math.exp(-dt * 9);
    this.walker.update(t, dt, {
      speed: this.speed,
      turned: this.turned,
      push: this.push,
      yaw: this.yaw,
      ground: this.under,
      look,
    });
  }

  // turns him to what he is about to cut, and brings him within reach
  strike(dt) {
    const a = this.aim;
    if (!a) return null;
    const { act, cutting, fires, once } = this.walker;
    if (a.after && act === a.after) return null;
    // one of his skills: only which way, and until it leaves the blade
    if (a.way !== undefined) {
      const { aims } = this.walker;
      if (aims) a.seen = true;
      if (!act || (a.seen && !aims)) {
        this.aim = null;
        return null;
      }
      const diff = wrap(a.way - this.yaw);
      this.yaw += clamp(diff * (1 - Math.exp(-dt * 22)), -20 * dt, 20 * dt);
      return null;
    }
    // to shoot at it he only turns to it
    if (fires) {
      if (act.t > once[act.name].fire) {
        this.aim = null;
        return null;
      }
      const diff = wrap(Math.atan2(a.x - this.p.x, a.z - this.p.z) - this.yaw);
      // with the cannon on his arm not as quickly
      const [k, most] = a.heavy ? [10, 4.5] : [24, 22];
      this.yaw += clamp(diff * (1 - Math.exp(-dt * k)), -most * dt, most * dt);
      return null;
    }
    // until the edge is through
    if (!act || (cutting && act.t > once[act.name].bite[0] + 0.06)) {
      this.aim = null;
      return null;
    }
    const dx = a.x - this.p.x;
    const dz = a.z - this.p.z;
    // a dash goes past it, so that it is on his left
    const past = act.name === "iai_dash";
    const off = past ? Math.asin(Math.min(1, 0.44 / Math.hypot(dx, dz))) : 0;
    const diff = wrap(Math.atan2(dx, dz) - off - this.yaw);
    this.yaw += clamp(diff * (1 - Math.exp(-dt * 26)), -24 * dt, 24 * dt);
    if (past) return null;
    this.step = 0;
    const gap = Math.hypot(dx, dz) - (a.reach ?? 1.02);
    return cutting
      ? clamp(gap, -0.3, 1.4) *
          (1 - Math.exp(-dt * 17)) *
          Math.max(0, Math.cos(diff))
      : 0;
  }

  // a cut takes him a step forward
  carried(dt) {
    const far = this.step || 0;
    this.step = 0;
    return dt > 0 ? far : 0;
  }

  // over the edge of a roof, walking or in a jump
  falls() {
    const { walker } = this;
    const { leave } = walker.once.jump;
    if (!walker.airborne) walker.begin("jump", 0.2, leave + 0.06);
    this.leap = this.falling = true;
    this.drop = 0;
  }

  // so far above the ground his legs wait with landing
  wait(high) {
    const { act, once } = this.walker;
    if (act?.name !== "jump") return;
    const { drop } = this;
    const left = (Math.sqrt(drop * drop + 12.8 * high) - drop) / 6.4;
    this.walker.float = clamp((once.jump.land - act.t) / left, 0.04, 2);
  }

  /** He leaves the ground. As long as he's up, his legs wait with landing. */
  leaves() {
    const { walker } = this;
    if (this.spring < 1.05) {
      walker.float = 1;
      return;
    }
    const up = 5.1 * (this.spring - 1);
    this.leap = true;
    this.drop = -up;
    const { leave, land } = walker.once.jump;
    walker.float = (land - leave) / Math.max(land - leave, (2 * up) / 6.4);
  }

  /** Puts his body where he is, leaning into the turn. */
  pose(hero) {
    hero.position.copy(this.p);
    hero.rotation.set(this.tilt.front, this.yaw, this.tilt.side, "YXZ");
    hero.updateMatrixWorld(true);
  }
}
