// At the shrine: he takes the rope in both hands, shakes the bell twice, lets
// it swing and bows.
import * as THREE from "three";
import { Hands, aimed } from "../hero/hands.mjs";

const { Vector3: V } = THREE;
const D2R = Math.PI / 180;
const AHEAD = new V(0, 0, 1);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};

/** How far from the rope he stands, and how thick it is (half of it). */
const AWAY = 0.57;
const THICK = 0.031;
/** Where his hands hold it, measured from where it hangs: right, left. */
const HOLDS = { r: 0.315, l: 0.448 };
/** Both hands are at the rope, the two times it rings, hands off, the end. */
const TAKEN = 0.42;
const RINGS = [0.68, 1.3];
const OFF = 1.72;
const END = 2.06;
/** How far the rope is pulled to him, in degrees, over time. */
const PULL = [
  [0, 0],
  [0.4, 3],
  [0.68, 19],
  [0.98, 3],
  [1.3, 20],
  [1.62, 3],
  [1.8, 0],
];

function pulled(t) {
  for (let i = 1; i < PULL.length; i++) {
    const [t1, b] = PULL[i];
    if (t > t1) continue;
    const [t0, a] = PULL[i - 1];
    return a + (b - a) * soft((t - t0) / (t1 - t0));
  }
  return PULL.at(-1)[1];
}

export class Prayer {
  /**
   * @param k  { mover, walker, props, ring(k), done() }: him, the rope, what
   *           happens when it rings (k: 0 the first time) and at the end
   */
  constructor(k) {
    this.k = k;
    const { hang } = k.props;
    hang.updateWorldMatrix(true, false);
    this.top = new V().setFromMatrixPosition(hang.matrixWorld);
    this.hands = new Hands(k.walker);
    /** Where he stands for it: before the steps, to the east of the rope. */
    this.stand = [this.top.x + AWAY, this.top.z, -Math.PI / 2];
    /** The lens stands at his side, so that one sees what his hands do. */
    const { x, y, z } = this.top;
    this.view = {
      p: new V(x + 1.4, y + 0.1, z + 1.95),
      to: new V(x + 0.4, y - 0.42, z),
      fov: 36,
    };
    this.on = this.seen = false;
  }

  start() {
    const { walker } = this.k;
    const { hands } = this;
    this.fist ??= {
      r: hands.round("r", THICK, 2),
      l: hands.round("l", THICK, 2),
    };
    hands.swing = { l: null, r: null };
    this.on = this.seen = true;
    this.t = 0;
    this.rung = 0;
    this.roll = null;
    walker.fit = {
      body: () => {
        const { t } = this;
        const k = soft(t / 0.4) * (1 - soft((t - OFF) / 0.3));
        hands.shift(0, -0.008 * k, 0.045 * k);
        hands.bend(k * (10 - pulled(t) * 0.5), 0, 0);
      },
      hands: (dt) => this.hold(dt),
    };
  }

  /** Lets go of the rope, if he still holds it. */
  leave() {
    if (this.t < OFF) this.t = OFF;
    this.left = true;
  }

  end() {
    const { walker, props } = this.k;
    this.on = this.left = this.seen = false;
    walker.fit = null;
    props.held = null;
  }

  hold(dt) {
    const { hands, t } = this;
    const pull = pulled(t) * D2R;
    // the rope's own line, in his axes: he faces it, so it swings along z
    const top = Hands.own(this.k.mover, this.top);
    const up = new V(0, Math.cos(pull), Math.sin(pull));
    for (const s of ["r", "l"]) {
      const late = s === "l" ? 0.07 : 0;
      const k = soft((t - late) / (TAKEN - 0.07)) * (1 - soft((t - OFF) / 0.3));
      if (k <= 0) continue;
      const point = top.clone().addScaledVector(up, -HOLDS[s]);
      this.roll ??= {
        r: hands.roll("r", this.fist.r, point, up, AHEAD),
        l: hands.roll("l", this.fist.l, point, up, AHEAD),
      };
      const fist = this.fist[s];
      const q = aimed(up, this.roll[s], AHEAD);
      const now = hands.now(s);
      // on the way there his hand is a little open and comes from his side
      const wrist = fist.wrist.clone().applyQuaternion(q).add(point);
      wrist.z -= 0.05 * (1 - k);
      hands.reach(s, wrist, q.multiply(fist.q), dt, k);
      hands.fingers(s, now, fist.shape, soft((k - 0.55) / 0.45));
    }
  }

  update(dt) {
    const { props, walker, ring, done } = this.k;
    if (!this.on && walker.act?.name !== "bow") this.seen = false;
    if (!this.on) return;
    this.t += dt;
    const { t, left } = this;
    props.held = t > TAKEN - 0.06 && t < OFF ? pulled(t) * D2R : null;
    while (this.rung < RINGS.length && t >= RINGS[this.rung] && !left)
      ring(this.rung++);
    if (t < END) return;
    this.end();
    if (left) return;
    done();
    this.seen = true; // until he has bowed
  }
}
