// The last steps before he does something with his hands: he puts his sword
// away, walks up to the thing by himself and turns to it.
import { wrap } from "./mover.mjs";

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** As near as this counts as there, and longer than this he never takes. */
const NEAR = 0.07;
const LONG = 2.4;

export class Errand {
  constructor(mover, walker) {
    Object.assign(this, { mover, walker });
    this.on = false;
  }

  /**
   * @param x, z  where he goes, in the page's axes
   * @param yaw   which way he faces there
   * @param then  what comes when he is there
   * @param post  something he has to walk round: { x, z, r }, or null
   */
  start(x, z, yaw, then, post = null) {
    Object.assign(this, { x, z, yaw, then, post });
    this.on = true;
    this.t = 0;
    // keys that are down already don't mean that he should leave again
    this.idle = false;
    if (this.walker.out) this.walker.sword(false);
  }

  /** The visitor wants to go elsewhere (wants: a key is down): so be it. */
  leave(wants) {
    if (!wants) this.idle = true;
    else if (this.on && this.idle) this.on = false;
  }

  // where he heads for: straight on, or past what stands in his way
  aim() {
    const { p } = this.mover;
    const { x, z, post } = this;
    if (!post) return [x, z];
    const [dx, dz] = [x - p.x, z - p.z];
    const [ox, oz] = [post.x - p.x, post.z - p.z];
    const far = Math.hypot(dx, dz) || 1;
    const along = (ox * dx + oz * dz) / far;
    const beside = (ox * dz - oz * dx) / far;
    if (along < 0 || along > far || Math.abs(beside) > post.r) return [x, z];
    const side = beside > 0 ? -1 : 1;
    return [
      post.x + (side * dz * post.r * 1.2) / far,
      post.z - (side * dx * post.r * 1.2) / far,
    ];
  }

  /** How he goes there: like the visitor's keys, seen by the camera. */
  go(view) {
    const { p } = this.mover;
    if (Math.hypot(this.x - p.x, this.z - p.z) < 0.05)
      return { x: 0, y: 0, pace: "walk" };
    const [x, z] = this.aim();
    const way = view - Math.atan2(x - p.x, z - p.z);
    const size = clamp(Math.hypot(this.x - p.x, this.z - p.z) * 2.4, 0.16, 1);
    return { x: Math.sin(way) * size, y: Math.cos(way) * size, pace: "walk" };
  }

  update(dt) {
    if (!this.on) return;
    this.t += dt;
    const { mover, walker } = this;
    const { p } = mover;
    const far = Math.hypot(this.x - p.x, this.z - p.z);
    if ((far > NEAR && this.t < LONG) || mover.speed > 0.35) return;
    const k = 1 - Math.exp(-dt * 9);
    const turn = wrap(this.yaw - mover.yaw);
    mover.yaw += clamp(turn * k, -5 * dt, 5 * dt);
    p.x += (this.x - p.x) * k;
    p.z += (this.z - p.z) * k;
    if (Math.abs(turn) > 0.1 || far > NEAR * 2) return;
    if (walker.busy || walker.arms || walker.out) return;
    this.on = false;
    this.then();
  }
}
