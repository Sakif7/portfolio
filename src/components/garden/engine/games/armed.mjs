// One of the drawn machines, alive: what a Puppet doesn't know about. Plates
// hang round its hips and give way to its thighs, wings open, a cannon swings
// down over its shoulder, belts hang from its guns, and there may be something
// in each of its hands.
//
// Its poses are told in its own measures, so that they fit all of them: y is
// how high its hips are, 1 with its legs straight; and its hands, px py pz and
// hx hy hz, are seen from their own shoulders, 1 being as far as an arm goes.
//
// More for its poses, otherwise in metres and degrees:
//   bx by bz    which way the thing in its left hand points
//   mx my mz    the axis that one turns round in a blow; keenL: how much
//   wing        how far its wings stand out; fold: how far they lean forward
//   cup cout    where its cannon looks: 0 is up, 90 straight ahead; and aside
//   guard       0 to 1: the shield turns on its arm until it looks this way:
//   sx sy sz    its front, and
//   ux uy uz    its upper end
//   plates      how far the plates round its hips stand off
// With a rifle ax ay az is the way the barrel looks.
import * as THREE from "three";
import { belted, HIP } from "./joined.mjs";
import { Puppet, STAND } from "./puppet.mjs";

const { Matrix4: M4, Quaternion: Q, Vector3: V } = THREE;
const U = 40;
const RAD = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const FLIP = new M4().makeScale(-1, 1, 1);
const DOWN = new V(0, -1, 0);
const at = (x, y, z) => new M4().makeTranslation(x, y, z);
const turn = (lean = 0, yaw = 0, roll = 0) =>
  new M4().makeRotationFromEuler(
    new THREE.Euler(lean * RAD, yaw * RAD, roll * RAD, "YXZ"),
  );
const SIDES = [
  ["L", 1],
  ["R", -1],
];

/** How a drawn machine stands when nothing else is said. */
export const READY = {
  ...STAND,
  y: 0.93,
  px: 0.1,
  py: -0.6,
  pz: 0.5,
  two: 0,
  hx: -0.1,
  hy: -0.6,
  hz: 0.5,
  bx: 0.1,
  by: 0.5,
  bz: 0.86,
  mx: 1,
  my: 0,
  mz: 0,
  keenL: 0,
  wing: 0,
  fold: 0,
  cup: 30,
  cout: 34,
  guard: 0,
  sx: 0.2,
  sy: 0,
  sz: 1,
  ux: 0,
  uy: 1,
  uz: 0,
  plates: 0,
};
/** The shield as it was drawn: which way its front looks, and where it turns. */
const FRONT = new V(0.898, 0.03, 0.439);
const PIVOT = new V(6.4, -6.4, 0);
/** What they cut with: in which piece, from its root to its tip. */
const EDGES = {
  blades: ["tool", "tool2"],
  swords: ["tool", "tool2"],
  daggers: ["tool", "tool2"],
  rifle: ["tool"],
  guns: ["tool", "tool2"],
  shield: ["extra"],
};
/** Where a shot leaves, and which axis it follows. */
const MUZZLES = {
  rifle: { tool: [24.8, 5.4, 0, 0] },
  guns: { tool: [8.3, 41.2, 0, 1], tool2: [8.3, 41.2, 0, 1] },
  shield: { cannon: [0, 35, -0.2, 1] },
};

/** Axes out of two directions: the first counts exactly. */
const axes = (x, y) => {
  const e = x.clone().normalize();
  const f = y.clone().addScaledVector(e, -e.dot(y)).normalize();
  return new M4().makeBasis(e, f, new V().crossVectors(e, f));
};

export class Armed extends Puppet {
  constructor(kit, material, o) {
    super(kit, material, o);
    Object.assign(this.now, READY);
    this.style = kit.pick.tool;
    this.high = READY.y;
    this.edges = {};
    for (const id of EDGES[this.style]) {
      const { box } = kit.parts.find((p) => p.id === id);
      this.edges[id] =
        this.style === "rifle"
          ? [new V(6, 5.4, 0), new V(25, 5.4, 0)]
          : id === "extra"
            ? // the shield strikes with its lower end
              [new V(9, -14, 1), new V(9, box[1], 1)]
            : [new V(0, 8, 0), new V(0, box[4], 0)];
    }
    // the belts: many of one piece
    const { belt } = this.m;
    this.rounds = !!belt;
    if (!belt) return;
    const one = this.parts.round;
    one.removeFromParent();
    delete this.parts.round;
    for (const [s] of SIDES)
      for (let i = 0; i < belt.n; i++) {
        const m = one.clone();
        this.group.add(m);
        this.parts[`round${s}${i}`] = m;
      }
  }

  update(dt, pose) {
    const { thigh, shin, sole } = this.m;
    const { y = this.high } = pose;
    this.high = y;
    super.update(dt, { ...pose, y: (y * (thigh + shin + sole)) / U });
  }

  arms(chest, p, dt) {
    const { arm, upper, lower } = this.m;
    const from = (o, ...to) =>
      new V(o * arm[0], arm[1], arm[2])
        .applyMatrix4(chest)
        .addScaledVector(new V(...to), upper + lower);
    const grip = from(-1, p.px, p.py, p.pz);
    const along = new V(p.ax, p.ay, p.az).normalize();
    const left = from(1, p.hx, p.hy, p.hz);
    const other = new V(p.bx, p.by, p.bz).normalize();
    const by = [1, -0.45, -0.3];
    const { style } = this;
    if (style === "shield") {
      // nothing in its right hand; on its left arm the shield
      this.arm(chest, dt, -1, grip, along, by, { loose: 1 });
      this.arm(chest, dt, 1, left, other, [1, -0.6, -0.2], { loose: 1 });
      this.shield(p);
    } else if (style === "rifle")
      this.rifle(chest, p, dt, { grip, along, left, other, by });
    else {
      // a blade cuts with its edge, a gun hangs under its handle
      const hangs = style === "guns" ? DOWN : null;
      const right = this.arm(chest, dt, -1, grip, along, by, {
        over: p.overR,
        edge: hangs ?? this.leading(p, along),
      });
      this.set("tool", this.inHand(right, along, -1, hangs));
      const fist = this.arm(chest, dt, 1, left, other, by, {
        over: p.overL,
        edge:
          hangs ??
          this.leading({ nx: p.mx, ny: p.my, nz: p.mz, keen: p.keenL }, other),
      });
      this.set("tool2", this.inHand(fist, other, 1, hangs));
    }
  }

  /** What a fist holds. hangs: which way its underside looks, whatever the fist does. */
  inHand(fist, along, o = -1, hangs = null) {
    if (!hangs || Math.abs(along.dot(hangs)) > 0.985)
      return super.inHand(fist, along, o);
    const [x, y, z] = this.m.held;
    const m = axes(along, hangs);
    const [a, e] = [new V(), new V()];
    a.setFromMatrixColumn(m, 0);
    e.setFromMatrixColumn(m, 1);
    return new M4()
      .makeBasis(e, a, new V().crossVectors(e, a))
      .setPosition(new V(o * x, y, z).applyMatrix4(fist));
  }

  // Its grip stands upright in its fist, the barrel goes on where the knuckles
  // point; the other hand is under it, further forward.
  rifle(chest, p, dt, { grip, along, left, other, by }) {
    const up = new V(0, 1, 0).addScaledVector(along, -along.y);
    if (up.lengthSq() < 1e-4) up.set(0, 0, 1);
    up.normalize();
    const fist = this.arm(chest, dt, -1, grip, up, by, {
      over: p.overR,
      edge: along,
    });
    const [x, y, z] = this.m.held;
    const tool = axes(along, up).setPosition(
      new V(-x, y, z).applyMatrix4(fist),
    );
    this.set("tool", tool);
    const two = clamp(p.two, 0, 1);
    this.arm(
      chest,
      dt,
      1,
      left.lerp(new V(11, 2.6, 0).applyMatrix4(tool), two),
      other.lerp(along, two).normalize(),
      [1, -0.7, -0.3],
      { loose: 1 - two },
    );
  }

  /** The shield can turn on the arm that carries it. */
  shield(p) {
    const { extra } = this.parts;
    if (p.guard < 0.001) return;
    const own = extra.matrix.clone();
    const to = axes(new V(p.sx, p.sy, p.sz), new V(p.ux, p.uy, p.uz)).multiply(
      axes(FRONT, new V(0, 1, 0)).invert(),
    );
    const off = PIVOT.clone()
      .applyMatrix4(own)
      .sub(PIVOT.clone().applyMatrix4(to));
    this.set("extra", mixed(own, to.setPosition(off), clamp(p.guard, 0, 1)));
  }

  /** What hangs on the rest of it. */
  more(p, dt, { root, chest }) {
    const { m, parts } = this;
    const { swing } = this.lag;
    const inside = root.clone().invert();
    const back = chest.clone().multiply(at(...m.back));
    this.set("back", back);
    for (const [s, o] of SIDES) {
      const on = (base, place, angles) => {
        const k = at(...place).multiply(turn(...angles));
        if (o < 0) k.premultiply(FLIP).multiply(FLIP);
        return base.clone().multiply(k);
      };
      // where its thigh is, seen from its hips
      const d = new V()
        .setFromMatrixColumn(parts["thigh" + s].matrix, 1)
        .negate()
        .transformDirection(inside);
      const front = Math.atan2(d.z, -d.y) / RAD;
      const out = Math.atan2(o * d.x, -d.y) / RAD;
      this.set(
        "flap" + s,
        on(root, m.flap, [-Math.max(0, front * 0.9 - 4) - p.plates * 0.5]),
      );
      this.set(
        "side" + s,
        on(root, m.side, [
          clamp(-swing * 0.5, -14, 14),
          0,
          Math.max(0, out * (m.sidek ?? 0.9) - 8) + p.plates,
        ]),
      );
      if (m.wing) this.set("wing" + s, on(back, m.wing, [p.fold, 0, p.wing]));
    }
    this.set(
      "rear",
      root
        .clone()
        .multiply(at(...m.rear))
        .multiply(turn(clamp(swing * 0.9, -4, 26) + p.plates * 0.5)),
    );
    if (m.cannon)
      this.set(
        "cannon",
        back
          .clone()
          .multiply(at(...m.cannon))
          .multiply(turn(p.cup, 0, p.cout)),
      );
    if (this.rounds) this.belts(root);
  }

  belts(root) {
    const { belt } = this.m;
    for (const [s, o] of SIDES) {
      const [x, y, z] = belt.hip ?? HIP;
      const gun = this.parts[o < 0 ? "tool" : "tool2"];
      if (gun.userData.off) continue;
      const a = new V(o * x, y, z).applyMatrix4(root);
      const b = new V(...belt.feed[o < 0 ? 0 : 1]).applyMatrix4(gun.matrix);
      belted(belt, a, b, o).forEach((k, i) => this.set(`round${s}${i}`, k));
    }
  }

  /** What it cuts with, in the world: from its root to its tip. */
  edge(from, to, which = Object.keys(this.edges)[0]) {
    const piece = this.parts[which];
    piece.updateWorldMatrix(true, false);
    const [a, b] = this.edges[which];
    from.copy(a).applyMatrix4(piece.matrixWorld);
    to.copy(b).applyMatrix4(piece.matrixWorld);
  }

  /** Where a shot leaves one of its guns, in the world, and which way. */
  muzzle(which, out, way) {
    const piece = this.parts[which];
    piece.updateWorldMatrix(true, false);
    const [x, y, z, axis] = MUZZLES[this.style][which];
    way?.setFromMatrixColumn(piece.matrixWorld, axis).normalize();
    return out.set(x, y, z).applyMatrix4(piece.matrixWorld);
  }
}

/** Between two places: turned the short way. */
function mixed(a, b, k) {
  if (k >= 1) return b;
  const [p, q, s] = [new V(), new Q(), new V()];
  const [p2, q2] = [new V(), new Q()];
  a.decompose(p, q, s);
  b.decompose(p2, q2, s);
  return new M4().compose(p.lerp(p2, k), q.slerp(q2, k), new V(1, 1, 1));
}
