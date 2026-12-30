// The camera, close behind him: over his right shoulder, never inside a wall,
// and easing back behind him when nobody steers it.
import * as THREE from "three";
import { wrap } from "./mover.mjs";

/** So far to his right the lens is, in metres. */
const SIDE = 0.42;
/** So far it climbs over a roof or a slope behind him; from there on it comes closer. */
const STEEP = 1.5;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = (dt, k) => 1 - Math.exp(-dt * k);

// The lines of the fence: which way is out (x, z), and how far. The lens may
// step a little outside; that side of the fence is not drawn then.
export const FENCE = [
  [0, 1, 12.4], // the side with the gate
  [-1, 0, 12.6],
  [1, 0, 13.6],
  ...[
    [-5.45, 13.2, 2.65, 10.9],
    [2.65, 10.9, 13.6, 9.75],
    [-12.6, 12.9, -5.45, 13.2], // the side with the way to the dojo
  ].map(([x0, y0, x1, y1]) => {
    const l = Math.hypot(x1 - x0, y1 - y0);
    const nx = (y0 - y1) / l;
    const ny = (x1 - x0) / l;
    return [nx, -ny, nx * x0 + ny * y0];
  }),
];
export const OUTSIDE = 1.7;

/** How far the lens may go from p along the direction d, given a fence. */
export function within(p, d, t, fence = FENCE) {
  for (const [x, z, c] of fence) {
    const k = d.x * x + d.z * z;
    if (k > 1e-3) t = Math.min(t, (c + OUTSIDE - p.x * x - p.z * z) / k);
  }
  return t;
}

export class Follow {
  constructor(camera, ground) {
    this.camera = camera;
    this.ground = ground;
    this.yaw = Math.PI;
    this.pitch = -0.13; // below zero looks down
    this.far = 3.9;
    this.now = 3.9;
    this.side = SIDE; // to his right; below zero to his left
    this.near = 1; // how much of the way back it goes
    this.rise = 0; // how much higher than usual it stands
    this.tilt = 0; // and how much further up it looks, in radians
    /**
     * Something may ask for another side of him, and closer: { side, near, to,
     * rise, tilt }; to: what stays in the middle of the picture on the way there
     * and back; rise and tilt: see above.
     */
    this.over = null;
    this.depth = 8; // how far off that is
    this.at = new THREE.Vector3();
    this.idle = 9; // seconds since somebody moved the camera
    this.fov = 44;
    /** For visitors who asked for less motion: speed doesn't widen the view. */
    this.calm = false;
    /** Who steers him while he flies (flyer.mjs), and how much of that view it has. */
    this.air = null;
    this.high = 0;
    this.quick = 0;
    this.bank = 0;
    this.shake = 0;
    this.eye = new THREE.Vector3();
    this.aim = new THREE.Vector3();
    /** For the fence's shader: out x, out z, how far, how much of it is gone. */
    this.cuts = FENCE.map(([x, z, c]) => new THREE.Vector4(x, z, c, 0));
  }

  /** Straight behind him, without a sweep. */
  snap(mover, pitch = -0.13) {
    this.yaw = mover.yaw;
    this.pitch = pitch;
    this.at.copy(mover.p);
    this.idle = 9;
    this.side = SIDE;
    this.near = 1;
    this.rise = this.tilt = 0;
    this.look(9, mover); // nine seconds pass at once: it has found its room
  }

  turn(dx, dy) {
    this.yaw = wrap(this.yaw - dx);
    this.pitch = clamp(this.pitch - dy, -0.95, 0.55);
    this.idle = 0;
  }

  zoom(by) {
    this.far = clamp(this.far * by, 2.2, 5.6);
  }

  update(dt, mover) {
    this.idle += dt;
    const { air } = this;
    const flies = !!air?.on;
    this.high += ((flies ? 1 : 0) - this.high) * ease(dt, flies ? 2.4 : 3.4);
    this.quick += ((flies ? air.fast : 0) - this.quick) * ease(dt, 3.2);
    const bank = flies ? (air.flight.bank ?? 0) * (0.1 + 0.16 * air.fast) : 0;
    this.bank += (bank - this.bank) * ease(dt, 4);
    if (this.idle > 1.3 && mover.speed > 0.4 && !flies) {
      const off = wrap(mover.yaw - this.yaw);
      // walking towards the camera leaves it where it is
      const k =
        clamp((2.3 - Math.abs(off)) / 1.2, 0, 1) *
        clamp((this.idle - 1.3) / 1.2, 0, 1);
      this.yaw = wrap(
        this.yaw + off * ease(dt, (0.55 + 0.22 * mover.speed) * k),
      );
      this.pitch += (-0.13 - this.pitch) * ease(dt, 0.7 * k);
    }
    const over = this.calm ? null : this.over;
    if (over?.to)
      this.depth = Math.max(
        3,
        Math.hypot(over.to.x - mover.p.x, over.to.z - mover.p.z),
      );
    const aside = ((over?.side ?? SIDE) - this.side) * ease(dt, over ? 8 : 3.5);
    this.side += aside;
    this.yaw = wrap(this.yaw + aside / this.depth);
    this.near += ((over?.near ?? 1) - this.near) * ease(dt, over ? 6 : 3);
    this.rise += ((over?.rise ?? 0) - this.rise) * ease(dt, over ? 7 : 5);
    this.tilt += ((over?.tilt ?? 0) - this.tilt) * ease(dt, over ? 5 : 3);
    const { at } = this;
    const flat = ease(dt, 13);
    at.x += (mover.p.x - at.x) * flat;
    at.z += (mover.p.z - at.z) * flat;
    at.y += (mover.p.y - at.y) * ease(dt, 6.5 + 3 * this.high);
    this.look(dt, mover);
  }

  /** Takes away the side of the fence that the lens stands behind. */
  open(dt) {
    const { position: eye } = this.camera;
    const { at } = this;
    for (const c of this.cuts) {
      const out = (p) => p.x * c.x + p.z * c.y - c.z;
      // not if he stands out there himself
      const to = eye.y < 3.4 && out(eye) > -0.3 && out(at) < 0.1 ? 1 : 0;
      c.w = clamp(c.w + Math.sign(to - c.w) * dt * 5, 0, 1);
    }
  }

  look(dt, mover) {
    const { at, ground, eye, aim, camera, high, quick } = this;
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const pitch = clamp(this.pitch + this.tilt, -0.95, 0.62);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const fast = clamp((mover.speed - 4.4) / 2.2, 0, 1) * (1 - high);
    const far = this.far * this.near + 0.45 * fast + high * (0.6 + 0.7 * quick);
    // over his shoulder; the pivot sits a little higher when looking down
    const pivot = aim.set(
      at.x,
      at.y + 1.46 - 0.1 * sp - 0.2 * quick + this.rise,
      at.z,
    );
    const right = new THREE.Vector3(-cos, 0, sin);
    const which = Math.sign(this.side) || 1;
    const out = Math.abs(this.side) * (1 - 0.45 * high);
    const room = ground.clear(
      pivot,
      pivot.clone().addScaledVector(right, which * (out + 0.25)),
    );
    const side = which * Math.min(out, Math.max(0, room - 0.25));
    pivot.addScaledVector(right, side);
    const back = new THREE.Vector3(-sin * cp, -sp, -cos * cp);
    // up there no fence holds it back, but a house does
    const roofs = high > 0.01 || ground.perch ? this.air?.over : null;
    let full =
      high > 0.3 || ground.perch
        ? far + 0.2
        : within(pivot, back, far + 0.2, ground.fence);
    if (roofs) full = Math.min(full, roofs.clear(pivot, back, full, STEEP));
    const goal = pivot.clone().addScaledVector(back, full);
    // four feelers side by side, further apart than a trunk is wide: only a wall
    // stops three of them. What is thinner fades when it is in front of him.
    const feel = [-0.6, -0.2, 0.2, 0.6]
      .map((s) =>
        ground.clear(
          pivot.clone().addScaledVector(right, s),
          goal.clone().addScaledVector(right, s),
        ),
      )
      .filter((t) => t < full - 0.01)
      .sort((a, b) => a - b);
    const free = clamp(
      (feel.length > 2 ? feel[feel.length - 3] : full) - 0.2,
      0.55,
      far,
    );
    this.now +=
      (free - this.now) * (free < this.now ? ease(dt, 26) : ease(dt, 3.2));
    // with little room behind him it looks over his head instead
    pivot.y += 0.46 * clamp((1.75 - this.now) / 1.1, 0, 1);
    eye.copy(pivot).addScaledVector(back, this.now);
    const floor =
      roofs && !ground.covers(eye.x, eye.z) ? -99 : ground.floor(eye.x, eye.z);
    let low = Math.max(floor, ground.low) + 0.28;
    if (roofs) {
      // over a roof or a slope, not in it
      const top = roofs.wide(eye.x, eye.z);
      if (eye.y > top - STEEP - 0.2) low = Math.max(low, top + 0.35);
    }
    if (eye.y < low) eye.y = low;
    camera.position.copy(eye);
    const tip = this.calm ? 0 : (this.bank * Math.PI) / 180;
    camera.up.set(cos * Math.sin(tip), Math.cos(tip), -sin * Math.sin(tip));
    camera.lookAt(
      pivot.x + sin * cp * 4,
      pivot.y + sp * 4,
      pivot.z + cos * cp * 4,
    );
    const fov = this.fov + (this.calm ? 0 : 5 * fast + 3 * high + 9 * quick);
    if (Math.abs(camera.fov - fov) > 0.02) {
      camera.fov += (fov - camera.fov) * ease(dt, 4);
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld(true);
  }
}
