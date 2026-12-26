// A machine from the kit table, two and a half metres tall and alive. Its
// pieces hang on joints; a pose says where its hips, its chest and its blade
// are, and arms and legs follow. Its feet stay where they stand and take a
// step when the rest of it has moved on.
//
// Its own axes: x to its left, y up, z the way it looks. Poses are in metres
// and degrees, its pieces in the units they were drawn in: forty to a metre.
import * as THREE from "three";
import { ease } from "./keys.mjs";
import { shape } from "./kits.mjs";
import { HELD, JOINTS, SIZE, reach } from "./mech.mjs";

const { Matrix4: M4, Vector3: V } = THREE;
const U = 40;
const RAD = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const THIGH = 21;
const SHIN = 22;
const SOLE = 6.5;
const TOE = 5;
const FLIP = new M4().makeScale(-1, 1, 1);
/** Where its second hand holds on, and how the blade lies in the first. */
const HANDLE = { greatsword: -6.4, longblade: -5.4, glaive: -15 };
const LIE = new M4()
  .makeRotationX(Math.PI / 2)
  .multiply(new M4().makeRotationY(-Math.PI / 2));

const at = (x, y, z) => new M4().makeTranslation(x, y, z);
const turn = (lean = 0, yaw = 0, roll = 0) =>
  new M4().makeRotationFromEuler(
    new THREE.Euler(lean * RAD, yaw * RAD, roll * RAD, "YXZ"),
  );

/** How it stands when nothing else is said. */
export const STAND = {
  x: 0,
  y: 1.13,
  z: 0,
  lean: 6,
  yaw: -10,
  roll: 0,
  bend: 4,
  chest: -8,
  tip: 0,
  nod: 2,
  face: 14,
  // where its feet belong, and which way they point
  lx: 0.27,
  lz: -0.3,
  lyaw: 24,
  rx: -0.25,
  rz: 0.3,
  ryaw: -6,
  // the handle, and which way the blade points
  px: -0.04,
  py: 1.3,
  pz: 0.5,
  ax: 0.02,
  ay: 0.5,
  az: 0.86,
  /** 1: both hands on the handle. */
  two: 1,
  // its left hand otherwise
  hx: 0.55,
  hy: 1.25,
  hz: 0.35,
};

export class Puppet {
  /**
   * @param kit       from Kits.limbs()
   * @param material  what it is drawn with
   * @param size      1 is two and a half metres
   * @param tell      (what, where): a foot came down
   */
  constructor(kit, material, { size = 1, tell = () => {} } = {}) {
    this.kit = kit;
    this.tell = tell;
    this.size = size;
    this.group = new THREE.Group();
    this.group.scale.setScalar(size / U);
    this.parts = {};
    for (const part of kit.parts) {
      const m = new THREE.Mesh(shape(part), material);
      m.matrixAutoUpdate = false;
      m.frustumCulled = false;
      m.layers.set(1);
      this.group.add(m);
      this.parts[part.id] = m;
    }
    const tool = kit.parts.find((p) => p.id === "tool");
    /** From its fist to the tip of its blade, in metres. */
    this.length = (tool.box[4] / U) * size;
    this.handle = HANDLE[kit.pick.tool];
    /** With a shield or claws its left hand has something else to do. */
    this.single = kit.pick.extra !== "none";
    this.yaw = 0;
    this.feet = {
      L: {
        now: new V(),
        yaw: 0,
        t: 1,
        from: new V(),
        to: new V(),
        turn: [0, 0],
      },
      R: {
        now: new V(),
        yaw: 0,
        t: 1,
        from: new V(),
        to: new V(),
        turn: [0, 0],
      },
    };
    /** Seconds for one step. */
    this.pace = 0.28;
    this.now = { ...STAND };
    this.lag = { skirt: 0, back: 0, was: new V(), swing: 0 };
  }

  /** Puts it somewhere at once, its feet under it. */
  place(x, y, z, yaw) {
    this.group.position.set(x, y, z);
    this.yaw = yaw;
    this.group.rotation.set(0, yaw, 0);
    this.group.updateMatrixWorld(true);
    for (const s of ["L", "R"]) {
      const f = this.feet[s];
      this.home(s, f.now);
      f.yaw = yaw + this.now[s === "L" ? "lyaw" : "ryaw"] * RAD;
      f.t = 1;
    }
    this.lag.was.copy(this.group.position);
  }

  // where a foot belongs just now, in the world
  home(s, out) {
    const p = this.now;
    const [x, z] = s === "L" ? [p.lx, p.lz] : [p.rx, p.rz];
    const k = this.size;
    const c = Math.cos(this.yaw);
    const n = Math.sin(this.yaw);
    const g = this.group.position;
    return out.set(g.x + (x * c + z * n) * k, g.y, g.z + (z * c - x * n) * k);
  }

  // one foot at a time, and only when it's worth it
  walk(dt) {
    const goal = new V();
    for (const s of ["L", "R"]) {
      const f = this.feet[s];
      if (f.t >= 1) continue;
      f.t = Math.min(1, f.t + dt / this.pace);
      // while it's in the air it still follows where the body goes
      this.home(s, goal);
      f.to.lerp(goal, 0.35);
      const k = ease(f.t);
      f.now.lerpVectors(f.from, f.to, k);
      f.up = Math.sin(Math.PI * f.t) * clamp(0.05 + f.far * 0.16, 0, 0.16);
      f.yaw = f.turn[0] + (f.turn[1] - f.turn[0]) * k;
      if (f.t >= 1) {
        f.up = 0;
        this.tell("step", { at: f.now, hard: clamp(f.far * 1.6, 0.25, 1) });
      }
    }
    const { L, R } = this.feet;
    if (L.t < 1 || R.t < 1) return;
    let best = null;
    let most = 0.085;
    for (const s of ["L", "R"]) {
      const f = this.feet[s];
      const far = this.home(s, goal).distanceTo(f.now) / this.size;
      if (far > most) [best, most] = [s, far];
    }
    if (!best) return;
    const f = this.feet[best];
    f.t = 0;
    f.far = most;
    f.from.copy(f.now);
    this.home(best, f.to);
    const to = this.yaw + this.now[best === "L" ? "lyaw" : "ryaw"] * RAD;
    f.turn = [
      f.yaw,
      f.yaw + Math.atan2(Math.sin(to - f.yaw), Math.cos(to - f.yaw)),
    ];
  }

  /**
   * One step further. pose: what differs from how it stands.
   * @param dt  seconds
   */
  update(dt, pose) {
    Object.assign(this.now, pose);
    const p = this.now;
    this.group.rotation.y = this.yaw;
    this.group.updateMatrixWorld(true);
    this.walk(dt);
    const root = at(p.x * U, p.y * U, p.z * U).multiply(
      turn(p.lean, p.yaw, p.roll),
    );
    const chest = root
      .clone()
      .multiply(at(0, JOINTS.waist, 0))
      .multiply(turn(p.bend, p.chest, p.tip));
    // what hangs on it comes after
    const { lag, group } = this;
    const c = Math.cos(this.yaw);
    const s = Math.sin(this.yaw);
    const d = group.position.clone().sub(lag.was);
    lag.was.copy(group.position);
    const speed = dt > 0 ? (d.x * s + d.z * c) / dt : 0;
    lag.swing +=
      (clamp(speed * 7, -22, 22) - lag.swing) * (1 - Math.exp(-dt * 7));
    this.set("hips", root);
    this.set(
      "skirt",
      root.clone().multiply(turn(lag.swing * 0.35 - p.lean * 0.4)),
    );
    this.set("body", chest);
    this.set(
      "back",
      chest
        .clone()
        .multiply(at(...JOINTS.back))
        .multiply(turn(-lag.swing * 0.3)),
    );
    this.set(
      "head",
      chest
        .clone()
        .multiply(at(...JOINTS.head))
        .multiply(turn(p.nod, p.face)),
    );
    this.legs(root, p);
    this.arms(chest, p);
  }

  set(id, m) {
    const o = this.parts[id];
    if (!o || o.userData.off) return;
    o.matrix.copy(m);
    o.matrixWorldNeedsUpdate = true;
  }

  legs(root, p) {
    const inside = this.group.matrixWorld.clone().invert();
    for (const [s, o] of [
      ["L", 1],
      ["R", -1],
    ]) {
      const [x, y, z] = JOINTS.leg;
      const hip = new V(o * x, y, z).applyMatrix4(root);
      const f = this.feet[s];
      const foot = f.now.clone().applyMatrix4(inside);
      foot.y += ((f.up ?? 0) * U) / this.size;
      const yaw = f.yaw - this.yaw;
      const ahead = new V(Math.sin(yaw), 0, Math.cos(yaw));
      // where its leg is too short the heel comes up
      const ankle = new V();
      let heel = p[s === "L" ? "lheel" : "rheel"] ?? 0;
      for (let i = 0; i < 9; i++) {
        const a = heel * RAD;
        ankle
          .copy(foot)
          .addScaledVector(ahead, TOE - TOE * Math.cos(a) + SOLE * Math.sin(a));
        ankle.y += SOLE * Math.cos(a) + TOE * Math.sin(a);
        if (ankle.distanceTo(hip) < THIGH + SHIN - 0.3) break;
        heel += 9;
      }
      const [thigh, shin] = bones(hip, ankle, THIGH, SHIN, ahead);
      this.set("thigh" + s, thigh);
      this.set("shin" + s, shin);
      this.set(
        "foot" + s,
        at(ankle.x, ankle.y, ankle.z).multiply(turn(heel, yaw / RAD)),
      );
    }
  }

  arms(chest, p) {
    const inside = chest.clone().invert();
    const way = new M4().extractRotation(inside);
    const [x, y, z] = JOINTS.arm;
    const one = (o, to, along, by) => {
      const goal = to.clone().applyMatrix4(inside);
      const dir = along.clone().applyMatrix4(way).normalize();
      const m = reach({
        to: [o * goal.x - x, goal.y - y, goal.z - z],
        along: [o * dir.x, dir.y, dir.z],
        by,
      });
      const from = chest.clone().multiply(at(o * x, y, z));
      const [upper, lower, fist] = m.map((k) =>
        from
          .clone()
          .multiply(o > 0 ? k : FLIP.clone().multiply(k).multiply(FLIP)),
      );
      // the plates over the shoulder go along with the arm, but less
      const lift = Math.acos(clamp(m[0].elements[5], -1, 1)) / RAD;
      const front = Math.atan2(-m[0].elements[6], m[0].elements[5]) / RAD;
      const side = o > 0 ? "L" : "R";
      this.set(
        "shoulder" + side,
        from
          .clone()
          .multiply(
            turn(
              -clamp(front, -40, 150) * 0.42,
              0,
              o * clamp(lift * 0.22, 0, 30),
            ),
          ),
      );
      this.set("upper" + side, upper);
      this.set("lower" + side, lower);
      this.set("fist" + side, fist);
      if (o > 0) this.set("extra", lower);
      return fist;
    };
    const grip = new V(p.px * U, p.py * U, p.pz * U);
    const along = new V(p.ax, p.ay, p.az).normalize();
    const fist = one(-1, grip, along, [1, -0.45, -0.3]);
    const tool = fist
      .clone()
      .multiply(at(-HELD[0] * SIZE[0], HELD[1] * SIZE[1], 0))
      .multiply(LIE);
    this.set("tool", tool);
    // its other hand goes to where the handle really is
    const free = new V(p.hx * U, p.hy * U, p.hz * U);
    const two = this.single ? 0 : p.two;
    const hold = new V(0, this.handle, 0).applyMatrix4(tool);
    const dir = new V(0, 1, 0).transformDirection(tool);
    const side = new V(0.1, 0.35, 0.9);
    one(
      1,
      free.lerp(hold, two),
      side.lerp(dir, two).normalize(),
      [1, -0.5, -0.3],
    );
  }

  /** The blade in the world, from above the guard to the tip. */
  edge(from, to) {
    const m = this.parts.tool.matrixWorld;
    from.set(0, 10, 0).applyMatrix4(m);
    to.set(0, (this.length / this.size) * U, 0).applyMatrix4(m);
  }

  dispose() {
    this.group.removeFromParent();
    for (const m of Object.values(this.parts)) m.geometry.dispose();
  }
}

/** Two bones from one point to another, the joint between them towards `pole`. */
function bones(from, to, a, b, pole) {
  const dir = to.clone().sub(from);
  const l = Math.min(dir.length(), a + b - 0.05);
  dir.normalize();
  const side = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  const u = (l * l + a * a - b * b) / (2 * l);
  const h = Math.sqrt(Math.max(0, a * a - u * u));
  const mid = from.clone().addScaledVector(dir, u).addScaledVector(side, h);
  const x = new V().crossVectors(side, dir).normalize();
  const bone = (p, q) => {
    const y = p.clone().sub(q).normalize();
    return new M4()
      .makeBasis(x, y, new V().crossVectors(x, y))
      .setPosition(p.x, p.y, p.z);
  };
  const end = from.clone().addScaledVector(dir, l);
  return [bone(from, mid), bone(mid, end)];
}
