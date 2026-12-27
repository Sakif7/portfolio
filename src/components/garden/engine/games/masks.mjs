// At the stall with the masks: he looks at what hangs there, takes one down,
// ties it on, and keeps it if he likes it.
import * as THREE from "three";
import { Mask } from "../masks.mjs";
import { heading } from "../places.mjs";

const { Vector3: V, Matrix4: M4, Quaternion: Q } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};

export const moves = "street";
export const once = {
  mask_on: { free: 2.35, fade: 0.25, rate: 1.3 },
  ramen_thanks: { free: 2.1, fade: 0.3, rate: 1.3 },
  ramen_drink: { free: 3.6, fade: 0.3, rate: 1.15 },
};

/** Where he stands, and the heading he has: before the counter. */
const STAND = [-2.03, 37.6, 270];
/** With his own eyes at the rack; then from the stall at him. */
const EYES = [-2.2, 37.6, 1.62];
const RACK = [-3.9, 37.6, 1.64];
const FACE = 1.5;
/** From when the mask is on his face, and no longer in his hands. */
const LIFT = [0.42, 1.08];
const PALM = new V(0, 0.085, -0.02);
const UP = new V(0, 1, 0);
const STEP = {
  a: [-1, 0],
  d: [1, 0],
  w: [0, 1],
  s: [0, -1],
  high: [0, 1],
  left: [-1, 0],
  low: [0, -1],
  right: [1, 0],
};

export default class Masks {
  constructor(tools) {
    this.k = tools;
    this.eye = { p: new V(), to: new V(), fov: 54 };
    this.focus = new V();
    this.soft = 0;
    this.v = new V();
    this.sway = { x: 0, y: 0 };
  }

  /** The shapes that fit him are fetched before the picture changes. */
  ready() {
    return this.k.mask.ready();
  }

  get hides() {
    return this.phase === "choose";
  }

  tell(news) {
    this.k.tell({ id: "masks", ...news });
  }

  start() {
    const { walker, mover, follow, light, face, mask } = this.k;
    this.rack = this.k.here().rack;
    walker.show(false);
    const [x, y, deg] = STAND;
    mover.place(x, -y, heading(deg));
    follow.snap(mover);
    walker.first = light.first = true;
    face.base = "serious";
    /** What he had on when he came. */
    this.had = { kind: mask.kind, how: mask.how };
    this.look_ = 0;
    this.sway = { x: 0, y: 0 };
    this.choose(this.at ?? 10);
  }

  stop() {
    const { walker, mask, face, light } = this.k;
    light.more(0);
    mask.follow = null;
    mask.show();
    face.base = "serious";
    this.rack.pick = this.rack.gone = null;
    this.phase = null;
    if (walker.act) walker.begin(null, 0);
  }

  /** Before the rack. */
  choose(at) {
    const { mask, walker } = this.k;
    this.phase = "choose";
    this.t = 0;
    mask.follow = null;
    void mask.wear(null);
    this.rack.gone = null;
    if (walker.act) walker.begin(null, 0);
    this.point(at);
  }

  point(at) {
    if (at === this.at && this.rack.pick === at) return;
    this.at = this.rack.pick = at;
    this.k.sound.tick();
    this.tell({ phase: "choose", kind: this.rack.list[at].kind });
  }

  key(name) {
    const { mask } = this.k;
    if (this.phase === "choose") {
      const step = STEP[name];
      if (step) {
        const { i, j } = this.rack.list[this.at];
        const [x, y] = [(i + step[0] + 7) % 7, clamp(j + step[1], 0, 2)];
        this.byKey = true;
        this.point(y * 7 + x);
      } else if (["e", "enter", " "].includes(name) && this.t > 0.35)
        this.take();
      return true;
    }
    if (this.phase !== "on") return true;
    if (["g", "left", "right"].includes(name)) {
      this.how = mask.turn(mask.how === "face" ? "side" : "face");
      this.k.sound.cloth(true);
      this.tell({ phase: "on", how: this.how });
    } else if (name === "q") this.back();
    else if (name === "e" || name === "enter") {
      this.phase = "kept";
      this.k.sound.page();
      this.k.masked();
      this.k.leave();
    }
    return true;
  }

  /** Back to the rack; from there he goes as he came. */
  back() {
    if (this.phase === "choose") {
      const { mask } = this.k;
      void mask.wear(this.had.kind, this.had.how);
      return false;
    }
    if (this.phase === "on" || this.phase === "tie") {
      this.phase = "wait";
      this.k.veil(() => this.choose(this.at));
    }
    return true;
  }

  take() {
    const { walker, mask, face, light } = this.k;
    this.phase = "wait";
    this.k.sound.wood?.();
    this.k.veil(() => {
      const { kind } = this.rack.list[this.at];
      this.rack.gone = this.at;
      this.rack.pick = null;
      this.phase = "tie";
      this.t = 0;
      this.look_ = 0;
      this.sway = { x: 0, y: 0 };
      face.base = "serious";
      light.more(0.55, 0.4);
      walker.begin("mask_on", 0);
      walker.first = true;
      void mask.wear(kind, "face");
      mask.follow = () => this.inHand();
      this.tell({ phase: "tie", kind });
    });
  }

  /** Where it is while he holds it: between his palms, and then on his face. */
  inHand() {
    const { him, walker } = this.k;
    const t = walker.act?.name === "mask_on" ? walker.act.t : 9;
    const k = soft((t - LIFT[0]) / (LIFT[1] - LIFT[0]));
    if (k >= 1) return null;
    const { b } = him.poser;
    const [l, r] = ["handl", "handr"].map((n) =>
      PALM.clone().applyMatrix4(b[n].matrixWorld),
    );
    const x = l.clone().sub(r).normalize();
    const y = new V()
      .setFromMatrixColumn(b.handl.matrixWorld, 1)
      .add(new V().setFromMatrixColumn(b.handr.matrixWorld, 1));
    // upright, only a little as his fingers point
    y.normalize().multiplyScalar(0.3).add(UP);
    y.addScaledVector(x, -y.dot(x)).normalize();
    const q = new Q().setFromRotationMatrix(
      new M4().makeBasis(x, y, new V().crossVectors(x, y)),
    );
    // where it goes: his head, in the numbers of his model
    const seat = b.headx.matrixWorld
      .clone()
      .multiply(this.k.mask.bind)
      .multiply(Mask.seat(0));
    const [p1, q1, s1] = [new V(), new Q(), new V()];
    seat.decompose(p1, q1, s1);
    const mid = this.k.mask.middle.clone().applyMatrix4(seat);
    q.slerp(q1, k);
    const at = l.add(r).multiplyScalar(0.5).lerp(mid, k);
    return new M4()
      .makeTranslation(at)
      .multiply(new M4().makeRotationFromQuaternion(q))
      .multiply(new M4().makeScale(s1.x, s1.y, s1.z))
      .multiply(new M4().makeTranslation(this.k.mask.middle.clone().negate()));
  }

  update(dt, real) {
    if (!this.phase) return;
    this.t += real;
    const { pointer, camera, face, walker } = this.k;
    if (this.phase === "choose" && pointer.moved !== this.moved) {
      // the one nearest to the pointer
      const first = this.moved === undefined;
      this.moved = pointer.moved;
      if (!first && this.t > 0.3) {
        let [best, least] = [null, 0.16];
        this.rack.list.forEach((m, i) => {
          if (m.flat) return;
          this.v.copy(m.at).project(camera);
          const d = Math.hypot(
            (this.v.x - pointer.x) * camera.aspect,
            this.v.y + pointer.y,
          );
          if (d < least) [best, least] = [i, d];
        });
        if (best !== null) this.point(best);
      }
    }
    if (this.phase === "tie" && walker.act?.name !== "mask_on") {
      this.phase = "on";
      this.how = "face";
      face.base = "smile";
      this.tell({ phase: "on", how: "face" });
    }
    const k = 1 - Math.exp(-real * 3.2);
    this.sway.x += (pointer.x - this.sway.x) * k;
    this.sway.y += (pointer.y - this.sway.y) * k;
    if (this.phase === "tie" || this.phase === "on")
      this.look_ = Math.min(1, this.look_ + real / 1.7);
  }

  look() {
    const { eye, sway } = this;
    const place = (x, y, z) => eye.p.set(x, z, -y);
    if (this.phase === "choose" || (this.phase === "wait" && !this.look_)) {
      place(EYES[0], EYES[1] + 0.05 * sway.x, EYES[2] - 0.03 * sway.y);
      eye.to.set(RACK[0], RACK[2] - 0.05 * sway.y, -(RACK[1] + 0.1 * sway.x));
      eye.fov = 54;
      this.focus.copy(eye.to);
      this.soft = 0;
      return eye;
    }
    // from behind the counter; the lane is out of focus behind him
    const k = soft(this.look_);
    const p = this.k.mover.p;
    const a = -0.32 + 0.62 * sway.x;
    const far = 1.62 - 0.22 * k;
    const h = 1.3 + (FACE - 1.3) * k;
    eye.p.set(
      p.x - far * Math.cos(a),
      h + 0.06 - 0.12 * sway.y,
      p.z - far * Math.sin(a),
    );
    eye.to.set(p.x, h, p.z);
    eye.fov = 40 - 6 * k;
    this.focus.set(p.x - 0.12, h, p.z);
    this.soft = 5;
    return eye;
  }

  lay() {}
}
