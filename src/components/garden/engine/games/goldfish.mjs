// Goldfish: down at the tub with a hoop that has thin paper in it. Under the
// water it goes slowly, or it tears; what lies on it when it comes up has to
// be over the bowl before the paper gives way. Three papers.
import * as THREE from "three";
import { Hands, THIN, turned } from "../../hero/hands.mjs";
import { heading } from "../places.mjs";
import { Shapes } from "../shapes.mjs";
import { poiF, poiV } from "../street-shaders.mjs";
import { live } from "../things.mjs";

const { Vector3: V, Matrix4: M4, Quaternion: Q } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};

export const moves = "street";
export { once } from "./masks.mjs";

/** Where he kneels. */
const STAND = [-2.04, 27.05, 270];
/** How far he reaches over the water: to both sides, and away from him. */
const REACH = { left: 0.42, right: 0.5, z0: 0.6, z1: 0.97 };
/** The hoop: how wide, how long its handle is, how deep it goes. */
const HOOP = 0.045;
const HANDLE = 0.125;
const DEEP = 0.075;
const ABOVE = 0.05;
/** How fast his hand is at most, in metres a second. */
const FAST = 0.95;
const PAPERS = 3;
/** The bowl in his left hand, seen from himself. */
const BOWL = new V(0.31, 0.535, 0.62);
const UP = new V(0, 1, 0);

export default class Goldfish {
  constructor(tools) {
    this.k = tools;
    this.at = "street";
    this.site = tools.here();
    this.tub = this.site.tub;
    this.hands = new Hands(tools.walker);
    this.edge = this.hands.pinch("r", THIN);
    this.fit = { body: () => this.lean(), hands: (dt) => this.lead(dt) };
    this.eye = { p: new V(), to: new V(), fov: 44 };
    this.focus = new V();
    this.soft = 1.5;
    this.ray = new THREE.Raycaster();
    const { site } = this;
    const here = site.place(STAND[0] - 0.7, STAND[1], 0.5);
    const g = new Shapes();
    const white = [0.72, 0.69, 0.62];
    const blue = [0.03, 0.07, 0.24];
    g.turn(
      [
        [0.028, -0.026, white],
        [0.03, -0.024, white],
        [0.052, -0.01, white],
        [0.067, 0.012, blue],
        [0.073, 0.028, white],
        [0.075, 0.03, blue],
        [0.071, 0.029, blue],
        [0.064, 0.012, white],
        [0.048, -0.008, white],
        [0.001, -0.02, white],
      ],
      26,
      white,
    );
    this.bowl = new THREE.Mesh(
      g.done(),
      live(site, site.light, here, { shine: 0.4, gain: 0.72 }),
    );
    // the hoop and its paper: aK 0 plastic, 1 paper
    const p = [];
    const n = [];
    const k = [];
    const index = [];
    const [a, b] = [36, 6];
    for (let i = 0; i <= a; i++)
      for (let j = 0; j <= b; j++) {
        const [u, v] = [(i / a) * Math.PI * 2, (j / b) * Math.PI * 2];
        const [c, s] = [Math.cos(v), Math.sin(v)];
        const r = HOOP + 0.0032 * c;
        p.push(Math.sin(u) * r, 0.0032 * s, Math.cos(u) * r);
        n.push(Math.sin(u) * c, s, Math.cos(u) * c);
        k.push(0);
        if (i < a && j < b) {
          const o = i * (b + 1) + j;
          index.push(o, o + 1, o + b + 1, o + 1, o + b + 2, o + b + 1);
        }
      }
    const stick = new THREE.CylinderGeometry(0.0034, 0.0044, HANDLE, 7)
      .rotateX(Math.PI / 2)
      .translate(0, 0.004, -HOOP - HANDLE / 2 + 0.002);
    let first = p.length / 3;
    const { position, normal } = stick.attributes;
    for (let i = 0; i < position.count; i++) {
      p.push(position.getX(i), position.getY(i), position.getZ(i));
      n.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      k.push(0);
    }
    for (const i of stick.index.array) index.push(first + i);
    first = p.length / 3;
    const rings = 7;
    for (let i = 0; i <= rings; i++)
      for (let j = 0; j <= a; j++) {
        const u = (j / a) * Math.PI * 2;
        const r = (i / rings) * HOOP;
        p.push(Math.sin(u) * r, 0.0012, Math.cos(u) * r);
        n.push(0, 1, 0);
        k.push(1);
        if (i < rings && j < a) {
          const o = first + i * (a + 1) + j;
          index.push(o, o + a + 1, o + 1, o + 1, o + a + 1, o + a + 2);
        }
      }
    const hoop = new THREE.BufferGeometry();
    hoop.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    hoop.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3));
    hoop.setAttribute("aK", new THREE.Float32BufferAttribute(k, 1));
    hoop.setIndex(index);
    this.u = {
      six: { value: this.tub.six },
      wet: { value: 0 },
      hole: { value: 0 },
      sag: { value: 0 },
      seed: { value: 0 },
      top: { value: this.tub.water },
      hoop: { value: HOOP },
    };
    this.poi = new THREE.Mesh(
      hoop,
      site.material(poiV, poiF, this.u, {
        side: THREE.DoubleSide,
        transparent: true,
      }),
    );
    this.poi.renderOrder = 3;
    for (const o of [this.bowl, this.poi]) {
      o.matrixAutoUpdate = false;
      o.visible = false;
      o.layers.set(1);
      o.frustumCulled = false;
      site.live.add(o);
    }
  }

  /** With his own eyes: only his arms are to be seen. */
  get inside() {
    return true;
  }

  dispose() {
    for (const o of [this.bowl, this.poi]) {
      o.removeFromParent();
      o.geometry.dispose();
      o.material.dispose();
    }
  }

  tell(news) {
    this.k.tell({ id: "goldfish", ...news });
  }

  start() {
    const { walker, mover, follow, light, face } = this.k;
    walker.show(false);
    const [x, y, deg] = STAND;
    mover.place(x, -y, heading(deg));
    follow.snap(mover);
    walker.first = light.first = true;
    face.base = "focused";
    walker.begin("scoop", 0);
    walker.act.fit = this.fit;
    this.hands.swing = { l: null, r: null };
    this.easy = {};
    this.turnBack = new Q().setFromAxisAngle(UP, mover.yaw);
    this.bowl.visible = this.poi.visible = true;
    this.begin();
  }

  stop() {
    const { walker, face } = this.k;
    this.bowl.visible = this.poi.visible = false;
    this.tub.fear = null;
    this.phase = null;
    this.drop(true);
    this.empty();
    face.base = "serious";
    if (walker.act) walker.begin(null, 0);
  }

  // those in the bowl go back into the tub, for the next one who comes
  empty() {
    for (const f of this.caught ?? []) {
      f.held = null;
      f.still = false;
      f.x = 0.2 * Math.sin(f.phase);
      f.z = 0.6 * Math.cos(f.phase);
    }
    this.caught = [];
  }

  begin() {
    this.empty();
    this.left = PAPERS;
    this.t = 0;
    this.paper();
    this.phase = "play";
    this.done = false;
    this.tell({
      phase: "play",
      left: PAPERS,
      count: 0,
      carries: false,
      tried: false,
    });
  }

  /** A new paper in the hoop. */
  paper() {
    this.held = false;
    this.on = [];
    this.strong = 1;
    this.torn = 0;
    this.p = new V(-0.08, this.tub.water + ABOVE + 0.05, 0.68);
    this.goal = this.p.clone();
    this.v = new V();
    this.wasUnder = false;
    this.wet = 0;
    this.u.seed.value = Math.random() * 40;
    this.u.hole.value = 0;
  }

  key(name) {
    if (this.phase === "done") {
      if (["enter", "e", " "].includes(name) && this.t > 0.9) {
        this.phase = "wait";
        this.k.veil(() => this.begin());
      }
      return true;
    }
    if (name === " " || name === "e") this.held = true;
    else if (name === "up") this.held = false;
    return true;
  }

  /** From his axes to the page's. */
  page(v) {
    return v.clone().applyQuaternion(this.turnBack).add(this.k.mover.p);
  }

  // where the pointer is on the water, or the keys push it
  aim(real) {
    const { pointer, camera, down } = this.k;
    const g = this.goal;
    const dx =
      (down("KeyA") || down("ArrowLeft") ? 1 : 0) -
      (down("KeyD") || down("ArrowRight") ? 1 : 0);
    const dz =
      (down("KeyW") || down("ArrowUp") ? 1 : 0) -
      (down("KeyS") || down("ArrowDown") ? 1 : 0);
    if (dx || dz) {
      g.x += dx * 0.34 * real;
      g.z += dz * 0.34 * real;
      this.byKey = true;
    } else if (pointer.moved !== this.moved) {
      this.moved = pointer.moved;
      this.byKey = false;
    }
    if (!this.byKey) {
      this.ray.setFromCamera({ x: pointer.x, y: -pointer.y }, camera);
      const { origin, direction } = this.ray.ray;
      const t = (this.tub.water - origin.y) / direction.y;
      if (t > 0) {
        const hit = origin.clone().addScaledVector(direction, t);
        const own = Hands.own(this.k.mover, hit);
        g.x = own.x;
        g.z = own.z;
      }
    }
    g.x = clamp(g.x, -REACH.right, REACH.left);
    // to the sides he doesn't get as far
    const side = Math.max(0, Math.abs(g.x) - 0.18);
    g.z = clamp(g.z, REACH.z0, REACH.z1 - 0.9 * side ** 2);
  }

  update(dt, real) {
    if (!this.phase || this.phase === "wait") return;
    this.t += real;
    const { sound } = this.k;
    const { tub, p, v } = this;
    if (this.phase === "play") this.aim(real);
    // his hand follows, never faster than a hand is; under water slower still
    const water = tub.water;
    const under = p.y < water;
    const way = this.goal.clone().sub(p).setY(0);
    const top = FAST * (under ? 0.62 : 1);
    const want = way.clone().multiplyScalar(9).clampLength(0, top);
    v.lerp(want.setY(0), 1 - Math.exp(-real * 14));
    p.x += v.x * real;
    p.z += v.z * real;
    const deep =
      this.phase === "play" && this.held && !this.torn
        ? water - DEEP
        : water + ABOVE + (this.on.length ? 0.035 : 0);
    const rise = clamp((deep - p.y) * 9, -0.55, this.on.length ? 0.34 : 0.42);
    p.y += rise * real;
    const speed = Math.hypot(v.x, v.z);
    const at = this.page(p);

    // through the surface: rings, and what lies on the paper comes along
    const now = p.y < water;
    if (now !== this.wasUnder) {
      this.wasUnder = now;
      tub.ring(at.x, at.z, now ? 0.8 : 1);
      sound.plop(now ? 0.32 : 0.42);
      if (now && !this.tried) {
        this.tried = true;
        this.tell({ phase: "play", tried: true });
      }
      if (!now && !this.torn) this.lift(at);
    }
    if (now && speed > 0.12 && (this.trail = (this.trail ?? 0) - real) < 0) {
      this.trail = 0.16;
      tub.ring(at.x, at.z, clamp(speed, 0.1, 0.7));
    }
    // they feel a quick hoop, not a slow one
    const quick = clamp((speed - 0.13) / 0.5, 0, 1);
    const drop = now && rise < -0.1 ? 0.35 : 0;
    const k = Math.max(quick, drop);
    tub.fear =
      p.y < water + 0.012 && k > 0.03
        ? { x: at.x, z: at.z, r: 0.03 + 0.22 * k, v: 0.1 + 0.46 * k }
        : null;

    // the paper: every moment under water counts, and haste counts for more
    if (!this.torn) {
      if (now) this.wet = Math.min(1, this.wet + real * 1.6);
      let loss = now ? 0.02 + 0.48 * speed ** 2 : this.wet * 0.005;
      loss += this.on.reduce((s, f) => s + 0.11 + 1.5 * (f.size - 0.05), 0);
      this.strong -= loss * real;
      if (this.strong <= 0) this.tear();
    } else {
      this.torn += real;
      this.u.hole.value = Math.min(1, this.torn * 5);
      if (this.torn > 1.15 && this.phase === "play") this.next();
    }
    this.carry(real);
    this.u.wet.value += (this.wet - this.u.wet.value) * Math.min(1, real * 6);
    this.u.sag.value +=
      ((this.on.length ? 0.011 : 0) +
        (now ? clamp(rise, -0.4, 0.4) * 0.012 : 0) -
        this.u.sag.value) *
      Math.min(1, real * 10);
    this.swirl(real);
  }

  // what lies over the hoop as it comes up
  lift(at) {
    const { tub } = this;
    const near = tub.fish
      .filter((f) => !f.held && !f.gone)
      .map((f) => [
        Math.hypot(f.x + tub.mid.x - at.x, f.z + tub.mid.z - at.z),
        f,
      ])
      .filter(([d]) => d < HOOP * 1.12)
      .sort((a, b) => a[0] - b[0])
      .slice(0, 2);
    if (!near.length) return;
    for (const [, f] of near) {
      f.off = [
        f.x + tub.mid.x - at.x,
        f.z + tub.mid.z - at.z,
        f.a,
        Math.random() * 6,
      ];
      f.held = [at.x, at.y, at.z, f.a, 0];
      this.on.push(f);
      // the bigger it is, the more it takes out of the paper
      this.strong -= 0.07 + 2.4 * (f.size - 0.05);
    }
    this.k.sound.splash(0.35);
    this.tell({ phase: "play", carries: true });
    if (this.strong <= 0) this.tear();
  }

  // on the paper it lies on its side and beats; over the bowl it slides in
  carry(real) {
    if (!this.on.length) return;
    const { p } = this;
    const at = this.page(p);
    const bowl = this.k.mover ? BOWL : null;
    for (const f of this.on) {
      f.off[0] *= Math.exp(-real * 5);
      f.off[1] *= Math.exp(-real * 5);
      f.off[3] += real * 13;
      const beat = Math.max(0, Math.sin(f.off[3]) * Math.sin(f.off[3] * 0.31));
      f.thrash = 10 + 26 * beat;
      f.held = [
        at.x + f.off[0],
        at.y + 0.012 + 0.012 * beat,
        at.z + f.off[1],
        f.off[2] + 0.3 * Math.sin(f.off[3] * 0.7),
        1.25,
      ];
    }
    const d = Math.hypot(p.x - bowl.x, p.z - bowl.z);
    if (d > 0.085 || this.torn) return;
    const { sound } = this.k;
    for (const f of this.on) {
      this.caught.push(f);
      f.still = true;
      f.thrash = 6;
      f.round = Math.random() * 6;
      sound.plop(0.5);
    }
    this.on = [];
    this.k.face.show("smile", 1.4);
    this.tell({
      phase: "play",
      count: this.caught.length,
      carries: false,
    });
  }

  // they go round in the bowl
  swirl(real) {
    if (!this.caught.length) return;
    const c = this.page(BOWL);
    this.caught.forEach((f, i) => {
      f.round += real * (0.9 + 0.25 * (i % 3)) * (i % 2 ? 1 : -1);
      const r = 0.026 + 0.008 * (i % 3);
      const s = i % 2 ? 1 : -1;
      f.held = [
        c.x + r * Math.sin(f.round),
        c.y - 0.006 + 0.006 * (i % 4),
        c.z + r * Math.cos(f.round),
        f.round + s * (Math.PI / 2 + 0.2),
        0,
      ];
    });
  }

  tear() {
    const { sound, face } = this.k;
    this.torn = 0.001;
    this.left--;
    this.held = false;
    sound.play("tear", { loud: -24, air: 0.3 });
    face.show("surprised", 0.9);
    this.drop();
    this.tell({ phase: "play", left: this.left, carries: false, torn: true });
  }

  // what was on it falls back into the water
  drop(quiet = false) {
    const { tub } = this;
    for (const f of this.on ?? []) {
      const [x, , z] = f.held;
      f.x = clamp(x - tub.mid.x, -tub.half.x, tub.half.x);
      f.z = clamp(z - tub.mid.z, -tub.half.z, tub.half.z);
      f.y = 0.95;
      f.deep = 0.2;
      f.v = 0.4;
      f.held = null;
      if (quiet) continue;
      tub.ring(x, z, 1);
      this.k.sound.plop(0.6);
    }
    this.on = [];
  }

  next() {
    if (this.left > 0) {
      this.paper();
      this.k.sound.play("rustle", { loud: -33 });
      this.tell({ phase: "play", torn: false });
      return;
    }
    const { face, sound } = this.k;
    this.phase = "done";
    this.t = 0;
    const kinds = this.caught.map((f) => f.kind);
    face.base = kinds.length ? "smile" : "tired";
    if (kinds.length) sound.play("bell.win", { loud: -25, air: 0.8 });
    this.k.bring({ goldfish: kinds });
    this.tell({ phase: "done", count: kinds.length, kinds });
  }

  // he leans over the water as far as his arm needs it
  lean() {
    const { p } = this;
    if (!p) return;
    const far = soft((p.z - 0.72) / 0.34);
    const over = clamp((p.x + 0.02) / 0.42, -1, 1);
    this.hands.bend(
      19 * far + 7 * soft((Math.abs(over) - 0.4) / 0.6),
      (over > 0 ? 24 : 9) * over * soft((p.z - 0.72) / 0.2),
      over < 0 ? 9 * over : 0,
    );
  }

  // ---- his hands: the hoop between the fingers of the right, the bowl on the left

  lead(dt) {
    const { hands, p } = this;
    // edge first into the water, level when it comes up
    const going = clamp((this.tub.water + 0.03 - p.y) * 9, 0, 1);
    const tilt = 0.26 + 0.2 * going * (this.held ? 1 : 0.2);
    // the handle points at his shoulder
    const from = hands.P.pos("arm_stretchr");
    const back = new V(from.x - p.x, 0, from.z - p.z).normalize();
    const yaw = Math.atan2(-back.x, -back.z);
    const q = new Q()
      .setFromAxisAngle(UP, yaw)
      .multiply(new Q().setFromAxisAngle(new V(1, 0, 0), tilt));
    const spot = new V(0, 0.006, -HOOP - HANDLE * 0.9)
      .applyQuaternion(q)
      .add(p);
    const { at, shape } = this.edge;
    const wish = turned(
      [Math.sin(yaw) * 0.9 + 0.2, -0.42, Math.cos(yaw) * 0.9],
      [0.55, -0.8, 0.1],
    );
    this.easy.r ??= hands.eased("r", from, spot, at, wish, 30);
    this.easy.r.slerp(
      hands.eased("r", from, spot, at, wish, 30),
      1 - Math.exp(-dt * 6),
    );
    hands.reach(
      "r",
      spot.sub(at.clone().applyQuaternion(this.easy.r)),
      this.easy.r,
      dt,
    );
    hands.fingers("r", shape);
    this.put(this.poi, p, q);

    const c = BOWL;
    const palm = turned([-0.42, 0.02, 0.9], [-0.12, 0.98, 0.12]);
    const wrist = c.clone().add(new V(0.036, -0.061, -0.08));
    hands.reach("l", wrist, palm, dt);
    hands.wrap(
      "l",
      (v) =>
        Math.hypot(v.x - c.x, v.z - c.z) -
        clamp(0.037 + (v.y - c.y + 0.026) * 0.88, 0.037, 0.081),
      { least: [4, 6, 4], most: [52, 60, 34] },
    );
    hands.thumb("l", [8, 14, 10, 0, 30]);
    this.put(this.bowl, c, ID);
  }

  put(mesh, p, q) {
    mesh.matrix
      .compose(this.k.mover.p, this.turnBack, ONE)
      .multiply(new M4().compose(p, q, ONE));
    mesh.matrixWorldNeedsUpdate = true;
  }

  look() {
    const { eye } = this;
    const sway = this.p ? this.p.x : 0;
    // his head comes along when he leans over the water
    this.near ??= 0;
    const near = this.p ? soft((this.p.z - 0.7) / 0.3) : 0;
    this.near += (near - this.near) * 0.12;
    const k = this.near;
    eye.p.copy(this.page(new V(0.03 + 0.1 * sway, 1.27, 0.16 + 0.15 * k)));
    eye.to.copy(this.page(new V(0.05 + 0.2 * sway, 0.4, 0.83 + 0.07 * k)));
    eye.fov = 46;
    this.focus.copy(this.page(this.p ?? BOWL));
    return eye;
  }

  lay() {}
}
const ID = new Q();
const ONE = new V(1, 1, 1);
