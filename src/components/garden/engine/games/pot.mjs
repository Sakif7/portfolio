// At the potter's wheel: hold and shape it, in, out and up; then a glaze, and
// into the kiln. The last six stand on the workshop's shelf.
import * as THREE from "three";
import { Hands, turned } from "../../hero/hands.mjs";
import { inShop } from "../things.mjs";
import { Clay, GLAZES, kind, LOW, lump, N, press, TALL } from "./clay.mjs";

const { Vector3: V } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export const moves = "pot";
const HANDS = ["pot_low_in", "pot_low_out", "pot_high_in", "pot_high_out"];

/** The wheel's middle and the height of its plate, in the workshop's axes. */
const WHEEL = [2.6, -1.82, 0.397];
const SEAT = [2.6, -1.115];
const VIEW = {
  shape: { p: [2.79, -3.44, 1.02], to: [2.58, -1.62, 0.57], fov: 35 },
  glaze: { p: [2.98, -3.26, 1.0], to: [2.52, -1.7, 0.6], fov: 37 },
};
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
/** Where his palms touch the clay, seen from their wrists. */
const PALM = {
  l: new V(0.002, 0.078, -0.022),
  r: new V(-0.002, 0.078, -0.022),
};
const THUMB = [6, 22, 20, 14, 4];

export default class Throwing {
  constructor(tools) {
    this.k = tools;
    const { world, light, meta } = tools;
    this.shop = meta.places.shop;
    this.mid = inShop(this.shop, ...WHEEL);
    this.clay = new Clay(world, light, this.mid.clone().setY(this.mid.y + 0.2));
    this.clay.mesh.position.copy(this.mid);
    this.clay.mesh.visible = false;
    world.scene.add(this.clay.mesh);
    // light from the front left, so that its lines can be read
    const from = inShop(this.shop, 3.6, -3.1, 1.9).sub(this.mid).normalize();
    this.clay.u.key.value.copy(from).multiplyScalar(1.5);
    // the plane his hands move in: through the wheel's axis, facing the lens
    this.across = inShop(this.shop, 1, 0)
      .sub(inShop(this.shop, 0, 0))
      .normalize();
    this.ray = new THREE.Raycaster();
    this.eye = { p: new V(), to: new V(), fov: 34 };
    this.focus = this.mid.clone().setY(this.mid.y + 0.12);
    this.soft = 4;
    this.hands = new Hands(tools.walker);
    this.fit = { hands: (dt) => this.lead(dt) };
  }

  // his palms on the clay, left and right, and his fingers round it
  lead(dt) {
    const { hands, hand, shape } = this;
    const mid = Hands.own(this.k.mover, this.mid);
    const wall = (y) => {
      const i = clamp((y / shape.h) * (N - 1), 0, N - 1.001);
      const a = Math.floor(i);
      return shape.r[a] + (shape.r[a + 1] - shape.r[a]) * (i - a);
    };
    // his little fingers stay above the wheel
    const y = Math.max(hand.y, 0.05);
    const off = hand.r - wall(hand.y);
    const far = (p) => {
      const up = p.y - mid.y;
      const r = Math.hypot(p.x - mid.x, p.z - mid.z) - off;
      if (up > shape.h) return Math.hypot(up - shape.h, r - wall(shape.h));
      return r - wall(Math.max(0, up));
    };
    // from above while it's low, level when it's high
    const down = 0.62 - 1.5 * y;
    for (const [s, side] of [
      ["l", 1],
      ["r", -1],
    ]) {
      const a = 0.2;
      const out = new V(side * Math.cos(a), 0, -Math.sin(a));
      const ahead = new V(side * Math.sin(a), -down, Math.cos(a));
      const q = turned(ahead.toArray(), out.clone().negate().toArray());
      const at = mid
        .clone()
        .addScaledVector(out, wall(y) + off)
        .setY(mid.y + y)
        .sub(PALM[s].clone().applyQuaternion(q));
      hands.reach(s, at, q, dt);
      hands.wrap(s, far, { least: [2, 4, 2] });
      hands.thumb(s, THUMB);
    }
  }

  start() {
    const { walker, mover, follow, light, face } = this.k;
    walker.show(false);
    this.clay.mesh.visible = true;
    const p = inShop(this.shop, ...SEAT);
    mover.place(p.x, p.z, Math.atan2(this.mid.x - p.x, this.mid.z - p.z));
    // he sits on the seat, but his feet are on the floor
    mover.lift = mover.p.y = this.mid.y - WHEEL[2];
    follow.snap(mover);
    walker.first = light.first = true;
    face.base = "calm";
    light.more(0.5);
    this.lump();
  }

  stop() {
    const { walker, light, sound, mover } = this.k;
    mover.lift = null;
    this.clay.mesh.visible = false;
    light.more(0);
    sound.wheel(0);
    this.phase = null;
    if (walker.act) walker.begin(null, 0);
  }

  dispose() {
    this.clay.mesh.removeFromParent();
    this.clay.dispose();
  }

  tell(news) {
    this.k.tell({ id: "pot", ...news });
  }

  lump() {
    const { walker } = this.k;
    this.shape = lump();
    this.clay.u.fired.value = 0;
    this.clay.u.wet.value = 1;
    this.clay.set(this.shape);
    this.phase = "shape";
    this.t = 0;
    this.spin = 0;
    this.near = 0;
    this.held = false;
    this.touched = false;
    this.hand = { y: 0.09, r: 0.09 };
    this.goal = { ...this.hand };
    this.hands.swing = { l: null, r: null };
    walker.begin(HANDS[1], 0);
    walker.act.fit = this.fit;
    // four moves at once: how far up his hands are, and how far apart
    walker.act.of = () => {
      const up = clamp((WHEEL[2] + this.hand.y - 0.455) / 0.225, 0, 1);
      const out = clamp((this.hand.r - 0.036) / 0.094, 0, 1);
      return [
        [HANDS[0], (1 - up) * (1 - out)],
        [HANDS[1], (1 - up) * out],
        [HANDS[2], up * (1 - out)],
        [HANDS[3], up * out],
      ];
    };
    this.tell({ phase: "shape", glaze: 0, touched: false });
  }

  key(name) {
    const { walker, sound } = this.k;
    if (this.phase === "shape") {
      if (name === " ") this.held = true;
      else if (name === "up") this.held = false;
      else if ((name === "enter" || name === "e") && this.t > 0.6) {
        this.phase = "glaze";
        this.t = 0;
        this.dip(0);
        walker.begin("pot_rest", 0.8);
        sound.page();
        this.tell({ phase: "glaze", glaze: 0 });
      }
      return true;
    }
    if (this.phase === "glaze") {
      const step = { a: -1, d: 1 }[name];
      const n = "123456".indexOf(name);
      if (step || n >= 0) {
        this.dip(n >= 0 ? n : (this.g + step + GLAZES.length) % GLAZES.length);
        this.k.sound.tick();
        this.tell({ phase: "glaze", glaze: this.g });
      } else if ((name === "enter" || name === "e") && this.t > 0.5)
        this.fire();
      return true;
    }
    if (
      this.phase === "done" &&
      ["enter", "e", " "].includes(name) &&
      this.t > 1
    ) {
      this.phase = "wait";
      this.k.veil(() => this.lump());
    }
    return true;
  }

  /** Another glaze is poured over it. */
  dip(g) {
    this.g = g;
    this.pour = 0;
    this.clay.glaze(g);
  }

  /** Into the kiln: a moment in the dark, and it's another thing. */
  fire() {
    this.phase = "kiln";
    this.k.sound.fire(0.9);
    this.k.veil(() => {
      const { sound, face } = this.k;
      sound.fire(0);
      sound.shine();
      this.clay.u.fired.value = 1;
      this.clay.u.wet.value = 0;
      this.phase = "done";
      this.t = 0;
      face.base = "smile";
      const pot = {
        r: this.shape.r.map((v) => Math.round(v * 1e4)),
        h: Math.round(this.shape.h * 1e4),
        g: this.g,
      };
      this.k.put?.(pot);
      this.tell({ phase: "done", what: kind(this.shape), glaze: this.g, pot });
    });
  }

  /** Where the pointer is, on the plane through the wheel. */
  aim(real) {
    const { pointer, camera, down } = this.k;
    const g = this.goal;
    const [dy, dr] = [
      (down("KeyW") || down("ArrowUp") ? 1 : 0) -
        (down("KeyS") || down("ArrowDown") ? 1 : 0),
      (down("KeyD") || down("ArrowRight") ? 1 : 0) -
        (down("KeyA") || down("ArrowLeft") ? 1 : 0),
    ];
    if (dy || dr) {
      g.y = clamp(g.y + dy * 0.16 * real, 0.012, TALL + 0.01);
      g.r = clamp(g.r + dr * 0.11 * real, 0.017, 0.15);
      this.byKey = true;
    } else if (pointer.moved !== this.moved) {
      this.moved = pointer.moved;
      this.byKey = false;
    }
    if (this.byKey) return;
    this.ray.setFromCamera({ x: pointer.x, y: -pointer.y }, camera);
    const { origin, direction } = this.ray.ray;
    // facing the lens, but upright
    const n = origin.clone().sub(this.mid).setY(0).normalize();
    const t = this.mid.clone().sub(origin).dot(n) / direction.dot(n);
    const hit = origin.clone().addScaledVector(direction, t).sub(this.mid);
    g.y = clamp(hit.y, 0.012, TALL + 0.01);
    g.r = clamp(Math.hypot(hit.x, hit.z), 0.017, 0.15);
  }

  update(dt, real) {
    if (!this.phase) return;
    const { sound } = this.k;
    this.t += real;
    const { shape, hand, goal } = this;
    if (this.phase === "shape") {
      this.aim(real);
      const at = (y) => {
        const i = clamp((y / shape.h) * (N - 1), 0, N - 1);
        const a = Math.floor(Math.min(i, N - 2));
        return shape.r[a] + (shape.r[a + 1] - shape.r[a]) * (i - a);
      };
      const k = 1 - Math.exp(-real * 9);
      if (this.held) {
        if (!this.touched) {
          this.touched = true;
          this.tell({ phase: "shape", touched: true });
        }
        // at the rim his hands pull it up with them, or push it down
        const rim = clamp((goal.y - (shape.h - 0.045)) / 0.03, 0, 1);
        const h = clamp(
          shape.h + (goal.y - shape.h) * rim * (1 - Math.exp(-real * 2.6)),
          LOW,
          TALL,
        );
        if (goal.y > shape.h - 0.045) shape.h = h;
        press(
          shape,
          clamp(goal.y, 0.004, shape.h),
          goal.r,
          1 - Math.exp(-real * 5.5),
        );
        this.clay.set(shape);
      }
      const y = clamp(goal.y, 0.03, shape.h - 0.005);
      hand.y += (y - hand.y) * k;
      // without pressing they stay just off it
      const r = at(hand.y) + (this.held ? 0.001 : 0.016);
      hand.r += (r - hand.r) * k;
      this.fast =
        (this.fast ?? 0) + (1 - (this.fast ?? 0)) * (1 - Math.exp(-real * 1.5));
    } else this.fast = (this.fast ?? 0) * Math.exp(-real * 1.1);
    if (this.phase === "glaze") {
      this.pour = Math.min(1, this.pour + real * 1.3);
      this.clay.u.fired.value = this.pour ** 0.7;
    }
    // the wheel: quick under his hands, slow while one looks at it
    const slow = this.phase === "shape" ? 0 : 0.5;
    this.spin += real * (9.5 * (this.fast ?? 0) + slow);
    const { mesh } = this.clay;
    mesh.rotation.y = -this.spin;
    // never quite in the middle
    const off = 0.0011 * (this.fast ?? 0) * (this.held ? 2 : 1);
    mesh.position.set(
      this.mid.x + off * Math.cos(this.spin),
      this.mid.y,
      this.mid.z + off * Math.sin(this.spin),
    );
    this.near +=
      ((this.phase === "shape" ? 0 : 1) - this.near) *
      (1 - Math.exp(-real * 2));
    sound.wheel((this.fast ?? 0) * (this.held ? 1 : 0.6));
  }

  look() {
    const { shape, glaze } = VIEW;
    const k = this.near;
    this.eye.p.copy(inShop(this.shop, ...mix(shape.p, glaze.p, k)));
    this.eye.to.copy(inShop(this.shop, ...mix(shape.to, glaze.to, k)));
    this.eye.fov = shape.fov + (glaze.fov - shape.fov) * k;
    return this.eye;
  }

  lay() {}
}
