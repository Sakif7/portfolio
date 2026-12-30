// Kuro-Oni, the black demon: the big machine down in the hall. It has what the
// machines from the kit table don't: a mouth in its chest, wings on its
// shoulders, claws, a tail, two cannons that fold out from its back, and a
// greatsword that is the sheath of a katana.
//
// More for its poses, in degrees unless said otherwise:
//   jaw         how far its mouth is open
//   wing, edge  how far its wings and the blades at its elbows stand out
//   curl        its claws
//   rise        0 to 1: its cannons come up; gun: which way they look, 0 is up
//   out         0 to 1: how far their barrels are out
//   tside tdown which way its tail begins
//   tbend tcurl how far it bends to the side and upwards, all of it
//   stiff       0 to 1: it doesn't trail behind any more
//   own         0 to 1: its left hand holds the big blade
//   pull        0 to 1: how far the katana is out of it
//   free        0 to 1: its right hand goes its own way with that
//   bx by bz    which way the big blade points in its left hand
//   ex ey ez    and which way its edge looks
//   hang        0 to 1: its right elbow hangs down, as it does while the big
//               blade rests on its shoulder
import * as THREE from "three";
import { ease } from "./keys.mjs";
import { THUMB } from "./puppet.mjs";
import { Wader } from "./wader.mjs";

const { Matrix4: M4, Quaternion: Q, Vector3: V } = THREE;
const U = 40;
const RAD = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mix = (a, b, k) => a + (b - a) * k;
const FLIP = new M4().makeScale(-1, 1, 1);
const at = (x, y, z) => new M4().makeTranslation(x, y, z);
const turn = (lean = 0, yaw = 0, roll = 0) =>
  new M4().makeRotationFromEuler(
    new THREE.Euler(lean * RAD, yaw * RAD, roll * RAD, "YXZ"),
  );
const SIDES = [
  ["L", 1],
  ["R", -1],
];
/** How far the katana comes out before its tip is free, and how far a barrel. */
const LONG = 67;
const BARREL = 12.5;
/** How a bend spreads over the nine pieces of its tail. */
const BEND = [0, 0.06, 0.1, 0.14, 0.16, 0.16, 0.14, 0.12, 0.12];
const CURL = [0, 0.03, 0.09, 0.16, 0.16, 0.15, 0.14, 0.14, 0.13];

/** How far those plates turn: back, and outwards. */

/** All of that at rest. */
export const REST = {
  jaw: 0,
  wing: 0,
  edge: 0,
  curl: 0,
  rise: 0,
  gun: -8,
  out: 0,
  tside: 0,
  tdown: -34,
  tbend: 0,
  tcurl: 85,
  stiff: 0,
  hang: 0,
  own: 0,
  pull: 0,
  free: 0,
  bx: 0.4,
  by: -0.6,
  bz: -0.7,
  ex: 0,
  ey: -0.7,
  ez: 0.7,
};

/** Between two places: turned the short way. */
function between(a, b, k) {
  if (k <= 0) return a.clone();
  if (k >= 1) return b.clone();
  const [p, q, s] = [new V(), new Q(), new V()];
  const [p2, q2] = [new V(), new Q()];
  a.decompose(p, q, s);
  b.decompose(p2, q2, s);
  return new M4().compose(p.lerp(p2, k), q.slerp(q2, k), new V(1, 1, 1));
}

export class Oni extends Wader {
  constructor(kit, material, o) {
    super(kit, material, o);
    Object.assign(this.now, REST);
    this.wide = 2.9;
    this.high = 0.75;
    /** Where each piece of its tail looks, from its hips, and its own time. */
    this.links = this.m.links.map(() => ({ yaw: 0, lift: 0 }));
    this.clock = 0;
    /** How hard its tail lashes by itself. */
    this.lash = 1;
    const box = (id) => kit.parts.find((p) => p.id === id).box;
    this.muzzle = box("shaftL")[4];
    this.nozzle = box("gunL")[1];
    this.point = box("tail9")[2];
    this.tip = box("katana")[4];
  }

  /** Its right hand carries both blades in one, or each hand its own. */
  arms(chest, p, dt) {
    const { grip, lock } = this.m;
    const both = (tool) => {
      this.set("tool", tool);
      this.set("lock", tool.clone().multiply(at(...lock)));
    };
    if (!(p.own > 0)) {
      super.arms(chest, p, dt);
      const tool = this.parts.tool.matrix;
      both(tool);
      this.set("katana", tool);
      return;
    }
    // where its left hand has the big blade
    const along = new V(p.bx, p.by, p.bz).normalize();
    const edge = new V(p.ex, p.ey, p.ez);
    edge.addScaledVector(along, -along.dot(edge)).normalize();
    const turned = new M4().makeBasis(
      edge,
      along,
      new V().crossVectors(edge, along),
    );
    const from = new V(p.hx * U, p.hy * U, p.hz * U);
    const mine = turned
      .clone()
      .setPosition(from.clone().sub(new V(...grip).applyMatrix4(turned)));
    // and where its right hand has whatever it holds
    const way = new V(p.ax, p.ay, p.az).normalize();
    const to = new V(p.px * U, p.py * U, p.pz * U);
    const blade = mine.clone().multiply(at(0, -LONG * p.pull, 0));
    const straight = new V().setFromMatrixPosition(blade);
    const goal = straight.clone().lerp(to, p.free);
    const dir = along.clone().lerp(way, p.free).normalize();
    // while it still carries all of it, the big blade follows this hand
    const fist = this.arm(
      chest,
      dt,
      -1,
      p.own < 1 ? to.lerp(goal, p.own) : goal,
      p.own < 1 ? way.lerp(dir, p.own).normalize() : dir,
      [1, -0.45, -0.3],
      {
        over: p.overR,
        edge: this.leading(p, dir),
      },
    );
    const held = this.inHand(fist, p.own < 1 ? way : dir);
    const tool = between(held, mine, p.own);
    both(tool);
    // free of the sheath it turns its edge to where it cuts
    this.set(
      "katana",
      between(
        tool.clone().multiply(at(0, -LONG * p.pull, 0)),
        held.multiply(turn(0, 180)),
        clamp(p.free * 1.6, 0, 1),
      ),
    );
    // its left hand takes it halfway, and lets go of it halfway
    const holds = (this.holds = ease(p.own * 1.9));
    const hold = new V(...grip).applyMatrix4(tool);
    const thumb = new V().setFromMatrixColumn(tool, 1);
    this.arm(
      chest,
      dt,
      1,
      from.lerp(hold, holds),
      holds < 1 ? THUMB.clone().lerp(thumb, holds).normalize() : thumb,
      [1, -0.5, -0.3],
      { over: p.overL * holds, loose: 1 - holds },
    );
  }

  /** Everything that hangs on the rest of it. */
  more(p, dt, { root, chest }) {
    const { m, parts } = this;
    this.clock += dt;
    this.set(
      "jaw",
      chest
        .clone()
        .multiply(at(...m.jaw))
        .multiply(turn(p.jaw)),
    );
    const back = chest.clone().multiply(at(...m.back));
    this.set("back", back);
    const [low, high] = m.gun;
    // the plates over that shoulder lean out a little, for the big blade
    if (p.hang > 0)
      this.set(
        "shoulderR",
        parts.shoulderR.matrix
          .clone()
          .multiply(turn(-10 * p.hang, 0, 26 * p.hang)),
      );
    for (const [s, o] of SIDES) {
      const own = (k) => (o > 0 ? k : FLIP.clone().multiply(k).multiply(FLIP));
      const on = (id, k) => parts[id + s].matrix.clone().multiply(own(k));
      const { heel = 0 } = this.feet[s];
      this.set(
        "toes" + s,
        on("foot", at(...m.toes).multiply(turn(p.curl - heel))),
      );
      this.set(
        "wing" + s,
        on("shoulder", at(...m.wing).multiply(turn(0, 0, p.wing))),
      );
      this.set(
        "edge" + s,
        on("lower", at(...m.edge).multiply(turn(0, 0, p.edge))),
      );
      const lift = back
        .clone()
        .multiply(own(at(...low.map((v, i) => mix(v, high[i], p.rise)))));
      const gun = lift.clone().multiply(own(turn(p.gun)));
      this.set("lift" + s, lift);
      this.set("gun" + s, gun);
      const [bx, by, bz] = m.barrel;
      this.set(
        "shaft" + s,
        gun.clone().multiply(at(bx, by + p.out * BARREL, bz)),
      );
    }
    // its left hand is a claw as long as it holds nothing
    const claw =
      (p.own > 0 ? this.holds < 0.9 : p.two < 0.35) ||
      (p.overL > 0.04 && p.overL < 0.96);
    parts.palmL.visible = claw;
    parts.fistL.visible = !claw;
    this.trail(p, dt, root);
  }

  // Its tail: every piece goes where the one before it went a moment ago.
  trail(p, dt, root) {
    const { m, links, clock, lash } = this;
    const spin = dt > 0 ? turnBy(this.was ?? this.yaw, this.yaw) / RAD : 0;
    this.was = this.yaw;
    const wave = (i, slow, off) => Math.sin(clock * slow - i * 0.62 + off);
    let [yaw, lift] = [0, 0];
    let [before, above] = [0, 0];
    let k = root
      .clone()
      .multiply(at(...m.tail))
      .multiply(turn(p.tdown, p.tside));
    links.forEach((l, i) => {
      const loose = (1 - p.stiff) * lash;
      yaw += p.tbend * BEND[i] + loose * (1.1 + i * 0.5) * wave(i, 1.25, 0);
      lift += p.tcurl * CURL[i] + loose * (0.5 + i * 0.28) * wave(i, 0.9, 1.7);
      // the body turns away under it
      l.yaw -= spin * (1 - p.stiff);
      const quick = mix(9 - i * 0.55, 30, p.stiff);
      const f = dt > 0 ? 1 - Math.exp(-dt * quick) : 1;
      l.yaw += (yaw - l.yaw) * f;
      l.lift += (lift - l.lift) * f;
      // no joint gives more than this
      l.yaw = before + clamp(l.yaw - before, -34, 34);
      l.lift = above + clamp(l.lift - above, -24, 34);
      k = k.clone().multiply(turn(l.lift - above, l.yaw - before));
      this.set(`tail${i + 1}`, k);
      k = k.clone().multiply(at(0, 0, -m.links[i]));
      [before, above] = [l.yaw, l.lift];
    });
  }

  /** The katana in the world, from above its guard to its tip. */
  quick(from, to) {
    const m = this.parts.katana;
    m.updateWorldMatrix(true, false);
    from.set(0, 9, 0).applyMatrix4(m.matrixWorld);
    to.set(0, this.tip, 0).applyMatrix4(m.matrixWorld);
  }

  /** The blade at the end of its tail, in the world. */
  sting(from, to) {
    const m = this.parts.tail9;
    m.updateWorldMatrix(true, false);
    from.set(0, 0, 0).applyMatrix4(m.matrixWorld);
    to.set(0, 0, this.point).applyMatrix4(m.matrixWorld);
  }

  /** Where a barrel ends, and which way it looks. */
  aim(s, from, way) {
    const m = this.parts["shaft" + s];
    m.updateWorldMatrix(true, false);
    from.set(0, this.muzzle, 0).applyMatrix4(m.matrixWorld);
    way.set(0, 1, 0).transformDirection(m.matrixWorld);
  }
}

const turnBy = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
