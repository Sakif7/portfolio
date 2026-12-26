// The lift in the back corner of the workshop: its folding gate, which way it
// faces, and what one sees while it goes down to the hall or up again.
import * as THREE from "three";
import { live } from "./things.mjs";

const { Vector3: V } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
const mid = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

const WIDE = 1.46;
const HIGH = 1.72;
const SLATS = 9;
const LINK = 0.36;
const IRON = [0.05, 0.048, 0.046, 0.75];

/** A gate of thin bars that folds up against one post. */
class Gate {
  constructor(material) {
    this.rows = [0.4, 1.02, 1.64];
    this.n = SLATS + (SLATS - 1) * 2 * this.rows.length;
    const cube = new THREE.BoxGeometry(1, 1, 1);
    this.at = cube.attributes.position.array;
    this.facing = cube.attributes.normal.array;
    const many = this.at.length / 3;
    const g = new THREE.BufferGeometry();
    const index = [];
    for (let i = 0; i < this.n; i++)
      for (const k of cube.index.array) index.push(k + i * many);
    g.setIndex(index);
    for (const name of ["position", "normal"])
      g.setAttribute(
        name,
        new THREE.BufferAttribute(
          new Float32Array(this.n * many * 3),
          3,
        ).setUsage(THREE.DynamicDrawUsage),
      );
    const c = new Float32Array(this.n * many * 4);
    for (let i = 0; i < c.length; i++) c[i] = IRON[i % 4];
    g.setAttribute("color", new THREE.BufferAttribute(c, 4));
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(1);
    this.many = many;
    this.k = -1;
  }

  /** k: 0 folded, 1 drawn all the way across. */
  set(k) {
    if (k === this.k) return;
    this.k = k;
    const step = 0.026 + (WIDE / (SLATS - 1) - 0.026) * k;
    const up = Math.sqrt(LINK * LINK - step * step) / 2;
    const { position, normal } = this.mesh.geometry.attributes;
    let i = 0;
    const bar = (x0, y0, x1, y1, w, z) => {
      const l = Math.hypot(x1 - x0, y1 - y0);
      const [s, c] = [(x1 - x0) / l, (y1 - y0) / l];
      for (let j = 0; j < this.many; j++) {
        const [a, b, d] = [
          this.at[j * 3] * w,
          this.at[j * 3 + 1] * l,
          this.at[j * 3 + 2] * 0.007,
        ];
        const o = (i * this.many + j) * 3;
        position.array.set(
          [(x0 + x1) / 2 + a * c + b * s, (y0 + y1) / 2 - a * s + b * c, d + z],
          o,
        );
        const [p, q, r] = [
          this.facing[j * 3],
          this.facing[j * 3 + 1],
          this.facing[j * 3 + 2],
        ];
        normal.array.set([p * c + q * s, -p * s + q * c, r], o);
      }
      i++;
    };
    for (let j = 0; j < SLATS; j++)
      bar(j * step, 0.06, j * step, HIGH + 0.06, 0.017, 0);
    for (const y of this.rows)
      for (let j = 0; j < SLATS - 1; j++) {
        bar(j * step, y - up, (j + 1) * step, y + up, 0.014, 0.009);
        bar(j * step, y + up, (j + 1) * step, y - up, 0.014, -0.009);
      }
    position.needsUpdate = normal.needsUpdate = true;
  }
}

/** One end of the ride: the workshop or the hall. */
class Stop {
  /**
   * @param o.at      the middle of the cage's floor, in the page's axes
   * @param o.yaw     which way its open side faces
   * @param o.half    half the cage's size
   * @param o.cage    the part that moves: (metres up) => void
   * @param o.gate    the gate's material
   * @param o.parent  what it all hangs in
   */
  constructor(o) {
    Object.assign(this, o);
    this.own = new THREE.Group();
    this.own.position.copy(o.at);
    this.own.rotation.y = o.yaw;
    o.parent.add(this.own);
    this.fold = new Gate(o.gate);
    // seen from inside it is folded against the left post
    this.fold.mesh.position.set(WIDE / 2, 0, o.half - 0.03);
    this.fold.mesh.rotation.y = Math.PI;
    this.own.add(this.fold.mesh);
    this.fold.set(0);
    this.own.updateMatrixWorld(true);
  }

  /** From the cage's axes (x to its left as one looks out, y up, z out of it) to the page's. */
  place(x, y, z) {
    return new V(x, y, z).applyMatrix4(this.own.matrixWorld);
  }

  move(up) {
    this.cage(up);
    this.fold.mesh.position.y = up;
  }
}

/** Where the lens is, in the cage's axes: from here to there, and what it looks at. */
const VIEWS = {
  // in the workshop, from the end of the long bench
  up: {
    lens: [
      [-1.35, 1.46, 2.72],
      [-1.2, 1.36, 2.5],
    ],
    look: [0, 1.08, 0],
    fov: 44,
  },
  // from the floor of the hall, looking up at it
  arrive: {
    lens: [
      [-1.9, 0.5, 4.6],
      [-1.55, 0.92, 4.0],
    ],
    look: [0, 1.15, 0],
    fov: 50,
  },
  // past him, from low down, when the lamps go on
  see: {
    lens: [
      [-0.46, 1.0, -0.77],
      [-0.42, 1.08, -0.7],
    ],
    look: [0.55, 2.95, 9],
    fov: 54,
  },
  leave: {
    lens: [
      [2.1, 1.1, 4.7],
      [1.9, 0.8, 4.3],
    ],
    look: [0, 1.2, 0],
    fov: 46,
  },
};

export class Lift {
  constructor(world, light, sound, shop) {
    Object.assign(this, { world, light, sound });
    const [x, y, z] = shop.lift.at;
    const at = new V(x, z, -y);
    const m = world.cage.material.uniforms.M;
    const full = m.value;
    this.deep = 2.7;
    this.shop = new Stop({
      at,
      yaw: shop.turn,
      half: shop.lift.half,
      cage: (up) => {
        world.cage.position.z = up;
        world.cage.updateMatrix();
        // the lamps stay behind
        m.value = full * (1 - 0.72 * soft(-up / this.deep));
      },
      gate: live(world, light, at.clone().add(new V(0, 1.1, 0)), {
        shine: 0.6,
      }),
      parent: world.scene,
    });
    /** Which end it stands at: "shop" or "hall". */
    this.now = "shop";
    this.seen = false;
    this.ride = null;
  }

  /** The other end, once the hall is there. */
  reach(hall) {
    const { meta } = hall;
    const at = hall.place(0, 0, 0.012);
    this.hall = new Stop({
      at,
      yaw: hall.heading(),
      half: meta.lift.half,
      cage: (up) => {
        hall.cage.position.z = up;
      },
      gate: live(this.world, hall.light, at.clone().add(new V(0, 1.1, 0)), {
        shine: 0.8,
        ...hall.u,
      }),
      parent: hall.group,
    });
  }

  get end() {
    return this[this.now];
  }

  /**
   * Sets off for the other end.
   * @param k  { place(stop), dark(on), isDark(), enter(name), ready(), done(sec), shake(k), wake() }
   */
  go(k) {
    const to = this.now === "shop" ? "hall" : "shop";
    this.ride = {
      k,
      to,
      t: 0,
      part: "leave",
      view: this.now === "shop" ? "up" : "leave",
    };
    k.place(this.end);
    this.fresh = to === "hall" && !this.seen;
  }

  /** How high he stands above the floor of the end he is at. */
  height(up) {
    return this.end.at.y + up;
  }

  /** Straight to where it was going. */
  skip() {
    const r = this.ride;
    if (!r) return;
    this.ride = null;
    this.end.move(0);
    this.end.fold.set(0);
    if (this.now !== r.to) {
      this.now = r.to;
      r.k.enter(r.to);
    }
    this.end.move(0);
    this.end.fold.set(0);
    r.k.place(this.end);
    r.k.level(0);
    if (r.to === "hall") {
      this.seen = true;
      r.k.wake(true);
    }
  }

  update(dt) {
    const r = this.ride;
    if (!r) return;
    const { k } = r;
    const was = r.t;
    r.t += dt;
    const now = (cue) => was < cue && r.t >= cue;
    const down = r.to === "hall";
    if (r.part === "leave") {
      if (now(0.25)) this.sound.gate(0.7);
      this.end.fold.set(soft((r.t - 0.25) / 0.75));
      if (now(1.15)) this.sound.winch(down ? 7.4 : 6.2);
      const u = Math.max(0, r.t - 1.25);
      const far = Math.min(1.35 * u, 0.62 * u * u) * (down ? -1 : 1);
      this.end.move(far);
      k.level(far);
      if (now(1.15)) k.shake(0.3);
      const end = down ? 3.35 : 3.9;
      if (r.t > end) k.dark(true);
      if (r.t > end + 0.2 && k.isDark() && k.ready()) {
        this.end.move(0);
        this.end.fold.set(0);
        this.now = r.to;
        k.enter(r.to);
        k.place(this.end);
        r.part = "arrive";
        r.view = down ? "arrive" : "up";
        r.t = 0;
        this.end.fold.set(1);
        this.end.move(down ? 5.4 : -this.deep);
        k.level(down ? 5.4 : -this.deep);
        if (down && this.fresh) k.wake(false);
        k.dark(false);
      }
    } else if (r.part === "arrive") {
      // it slows down before it stands
      const sec = down ? 3.7 : 2.3;
      const u = clamp(r.t / sec, 0, 1);
      const far = (down ? 5.4 : -this.deep) * (1 - u) ** 1.7;
      this.end.move(far);
      k.level(far);
      if (now(sec)) {
        this.sound.clank(0, 1.3);
        k.shake(down ? 0.8 : 0.45);
        this.sound.gate(0.6);
      }
      this.end.fold.set(1 - soft((r.t - sec - 0.1) / 0.65));
      if (r.t > sec + 0.7) {
        k.level(0);
        if (down && this.fresh) {
          r.part = "see";
          r.view = "see";
          r.t = 0;
          this.seen = true;
          k.wake(true);
        } else this.finish(1.3);
      }
    } else if (r.t > 6.2) this.finish(2.2);
  }

  finish(sec) {
    const { k } = this.ride;
    this.ride = null;
    k.done(sec);
  }

  /** The lens now. up: how high the cage is. */
  look(up) {
    const r = this.ride;
    const v = VIEWS[r?.view ?? "up"];
    const e = soft((r?.t ?? 9) / (r?.part === "see" ? 6.6 : 5));
    const lens = mid(...v.lens, e);
    const at = [...v.look];
    if (r?.view === "arrive" || r?.view === "leave") at[1] += up * 0.86;
    else if (r?.view === "up") at[1] += Math.max(up, -1.6) * 0.42;
    return {
      p: this.end.place(...lens),
      to: this.end.place(...at),
      fov: v.fov,
    };
  }

  dispose() {
    for (const s of [this.shop, this.hall])
      if (s) {
        s.own.removeFromParent();
        s.fold.mesh.geometry.dispose();
        s.fold.mesh.material.dispose();
      }
  }
}
