// What his arm can hit in the garden, and what happens then: bamboo and men of
// straw burst, the bell rings, water splashes, and petals come down where a
// shot goes through the blossoms.
import * as THREE from "three";
import { CHAFF, Dolls } from "./dolls.mjs";
import { wrap } from "./mover.mjs";
import * as S from "./shaders.mjs";

const { Vector3: V } = THREE;
/**
 * Where the men of straw stand, x and y, and which way they look: on the lawn
 * by the cutting yard, in the sun, and not in the opening picture.
 */
const POSTS = [
  [-2.9, -10.3, 170],
  [1.5, -10.35, -150],
  [2.9, -9, -110],
];
const SPLINTERS = [
  [0.12, 0.19, 0.045],
  [0.42, 0.39, 0.19],
  [0.2, 0.25, 0.08],
  [0.05, 0.04, 0.02],
];
/** How large the squares are in which the blossoms are counted, in metres. */
const CELL = 0.7;
const wild = (x) => (Math.random() * 2 - 1) * x;
/** From here he is at the men of straw, and there he has left them, in metres. */
const [BY, AWAY] = [4.6, 6.4];

/** Petals that a shot shakes out of the crowns: they whirl, sink and lie. */
class Flurry {
  constructor(world, many = 420) {
    Object.assign(this, { world, many, list: [] });
    const shape = world.shape("petal0");
    const g = new THREE.InstancedBufferGeometry();
    g.index = shape.index;
    for (const key in shape.attributes)
      g.setAttribute(key, shape.attributes[key]);
    [this.a, this.b] = ["iA", "iB"].map((name) => {
      const a = new THREE.InstancedBufferAttribute(
        new Float32Array(many * 4),
        4,
      );
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    });
    g.instanceCount = 0;
    this.mesh = world.add(
      g,
      world.material(S.guideV, S.plantF, {
        lo: { value: new V(0.9, 0.52, 0.6) },
        hi: { value: new V(0.98, 0.85, 0.88) },
        gain: { value: 1.05 },
        kind: { value: 1 },
      }),
      { layer: 1 },
    );
  }

  /** at: in the page's axes; way: where the shot goes. */
  burst(at, n, way, k) {
    for (let i = 0; i < n; i++)
      this.list.push({
        p: new V(at.x + wild(0.45), at.y + wild(0.4), at.z + wild(0.45)),
        v: new V(wild(2.2), wild(1.6) + 0.5, wild(2.2))
          .multiplyScalar(k)
          .addScaledVector(way, Math.random() * 3.4 * k),
        s: Math.random(),
        t: -Math.random() * 0.12,
        life: 5 + Math.random() * 4,
      });
    if (this.list.length > this.many)
      this.list.splice(0, this.list.length - this.many);
  }

  update(t, dt, ground) {
    const g = this.mesh.geometry;
    if (!this.list.length) {
      g.instanceCount = 0;
      return;
    }
    for (const q of this.list) {
      q.t += dt;
      if (q.t < 0 || q.lies) continue;
      const slow = Math.exp(-2.1 * dt);
      q.v.multiplyScalar(slow);
      q.v.y -= 1.5 * dt;
      const a = t * (2 + q.s * 1.6) + q.s * 40;
      q.v.x += Math.sin(a) * 1.5 * dt;
      q.v.z += Math.cos(a * 1.13) * 1.5 * dt;
      q.p.addScaledVector(q.v, dt);
      const floor = Math.max(ground.height(q.p.x, q.p.z), -0.1) + 0.012;
      if (q.p.y < floor) {
        q.p.y = floor;
        q.lies = true;
      }
    }
    this.list = this.list.filter((q) => q.t < q.life);
    this.list.forEach((q, i) => {
      const s = q.s;
      const size =
        1.55 * Math.min(1, Math.max(0, q.t) / 0.15, (q.life - q.t) / 0.8);
      this.a.setXYZW(i, q.p.x, -q.p.z, q.p.y, size);
      if (!q.lies)
        this.b.setXYZW(
          i,
          t * (3 + s * 2) + s * 6,
          t * (3.6 - s) + s * 11,
          t * 2.1 + s * 5,
          s,
        );
      else this.b.setXYZW(i, s * 0.3, 0, s * 6.28, s);
    });
    g.instanceCount = this.list.length;
    this.a.needsUpdate = this.b.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

export class Targets {
  /**
   * @param o  { world, light, ground, cutting, props, sound, chips, bell,
   *           tell }; chips: what flies off, see blast.mjs
   */
  constructor(o) {
    Object.assign(this, o);
    this.dolls = new Dolls(o.world, o.light, o.ground, POSTS, (what, d) =>
      this.heard(what, d),
    );
    this.petals = new Flurry(o.world);
    this.spray = null;
    this.by = false; // he stands among the men of straw
  }

  /** What is only wanted at the first shot, made ready while there is time. */
  async ready() {
    this.blossoms ??= this.count();
    if (this.spray) return;
    const { Spray } = await import("./spray.mjs");
    this.spray ??= new Spray({ live: this.world.scene }, 700);
    this.spray.u.cold.value.set(0.95, 1.02, 1.12);
  }

  // how many blossoms hang where
  count() {
    const cells = new Map();
    for (const { name, shapes } of this.world.lots) {
      if (!/^(tree|far)/.test(name)) continue;
      const a = shapes[0].attributes.iA.array;
      for (let i = 0; i < a.length; i += 4) {
        const key = this.cell(a[i], a[i + 2], -a[i + 1]);
        cells.set(key, (cells.get(key) ?? 0) + 1);
      }
    }
    return cells;
  }

  cell(x, y, z) {
    return [x, y, z].map((v) => Math.floor(v / CELL)).join();
  }

  /** What a cut should go to: near, and roughly where he looks. */
  aim(p, yaw) {
    const { cutting, dolls } = this;
    const pole = cutting.group.visible ? cutting.aim(p, yaw) : null;
    if (pole) return pole;
    let best = null;
    let least = 2.5;
    for (const d of dolls.list) {
      if (d.top < 0.9) continue;
      const [x, z] = [d.at.x - p.x, d.at.z - p.z];
      const off = Math.abs(wrap(Math.atan2(x, z) - yaw));
      const far = Math.hypot(x, z) + off * 0.55;
      if (far < least) [least, best] = [far, d];
    }
    return best;
  }

  // ---- what a shot asks

  near() {
    return [...this.cutting.near(), ...this.dolls.near()];
  }

  all(from, way, far, wide) {
    const { cutting, dolls } = this;
    return [
      ...cutting.poles.map((p) => cutting.meet(p, from, way, far, wide)),
      ...dolls.list.map((d) => dolls.meet(d, from, way, far, wide)),
      this.brass(from, way, far, wide),
    ].filter(Boolean);
  }

  meet(from, way, far, wide) {
    const all = this.all(from, way, far, wide);
    return all.length ? all.reduce((a, b) => (b.far < a.far ? b : a)) : null;
  }

  /** What stands round a place, and which way it would fly from there. */
  round(at, wide) {
    const { cutting, dolls } = this;
    const from = new V();
    const out = [];
    const near = (q, x, z, meet) => {
      const way = new V(x - at.x, 0, z - at.z);
      const far = way.length();
      if (far > wide) return;
      way.normalize();
      from.set(at.x, this.ground.height(x, z) + 0.95, at.z);
      const m = meet(q, from.addScaledVector(way, far - 0.6), way, 1.2, 0.2);
      if (m) out.push({ ...m, far, way });
    };
    for (const p of cutting.poles)
      near(p, p.at.x, p.at.z, (...o) => cutting.meet(...o));
    for (const d of dolls.list)
      near(d, d.at.x, d.at.z, (...o) => dolls.meet(...o));
    return out;
  }

  // the shrine's bell
  brass(from, way, far, wide) {
    const d = this.bell.clone().sub(from);
    const s = d.dot(way);
    if (s < 0 || s > far + 0.2) return null;
    if (d.addScaledVector(way, -s).length() > 0.15 + wide) return null;
    return {
      key: this.bell,
      far: s - 0.1,
      at: this.bell.clone().addScaledVector(way, -0.12),
      n: way.clone().negate(),
      what: "bell",
      hit: () => {
        this.props.ring(1);
        this.sound.bell();
      },
    };
  }

  /**
   * A cut that flies: what stands between two lines across its way comes apart
   * where it passes.
   * @param from  its middle at first
   * @param way   where it goes, level
   * @param side  along its edge, from the lower end to the upper one
   * @param a, b  from how many metres of its way to how many
   * @param wide  how far its edge reaches to each side
   * @returns where it cut something
   */
  cleave(from, way, side, a, b, wide) {
    const l = Math.hypot(side.x, side.z) || 1;
    const met = [];
    const high = (at) => {
      const [x, z] = [at.x - from.x, at.z - from.z];
      const s = x * way.x + z * way.z;
      const off = (x * side.x + z * side.z) / l;
      if (s < a || s >= b || Math.abs(off) > wide) return null;
      return from.y + way.y * s + (off / l) * side.y;
    };
    const n = new V().crossVectors(side, way).normalize();
    if (n.y < 0) n.negate();
    for (const x of [this.cutting, this.dolls])
      met.push(...x.cleave(high, n, way, side));
    if (high(this.bell) !== null && Math.abs(high(this.bell) - this.bell.y) < 1)
      this.brass(this.bell.clone().sub(way), way, 1, 0.3)?.hit();
    return met;
  }

  /**
   * More cuts at once than one can see through all that stands round a place.
   * Nothing of it falls by itself: returns what has to be done for that, the
   * highest first.
   */
  mince(at, wide) {
    const list = [];
    const near = (q) => Math.hypot(q.at.x - at.x, q.at.z - at.z) < wide;
    const some = () => {
      const a = Math.random() * 6.283;
      return new V(Math.sin(a), 0, Math.cos(a));
    };
    const across = () =>
      some()
        .multiplyScalar(0.35 + Math.random() * 0.4)
        .setY(1)
        .normalize();
    for (const x of [this.cutting, this.dolls])
      list.push(...x.mince(near, across, some));
    return list.sort((a, b) => b.y - a.y);
  }

  /** What a shot does on its way: petals come down. */
  through(from, way, far, k, near = 0.5) {
    this.blossoms ??= this.count();
    const p = new V();
    let last = "";
    for (let s = Math.max(0.5, near); s < Math.min(far, 24); s += CELL / 2) {
      p.copy(from).addScaledVector(way, s);
      const key = this.cell(p.x, p.y, p.z);
      if (key === last) continue;
      last = key;
      const n = this.blossoms.get(key) ?? 0;
      if (n > 6) this.petals.burst(p, Math.round((8 + n * 0.12) * k), way, k);
    }
  }

  /** Something solid was hit: a tree shivers, and loses more of them. */
  felt(at, k) {
    this.blossoms ??= this.count();
    const far = 2.4;
    const p = new V();
    const near = [];
    for (let x = -far; x <= far; x += CELL)
      for (let y = -0.7; y <= far; y += CELL)
        for (let z = -far; z <= far; z += CELL) {
          p.set(at.x + x, at.y + y, at.z + z);
          if (p.distanceTo(at) > far) continue;
          if ((this.blossoms.get(this.cell(p.x, p.y, p.z)) ?? 0) > 6)
            near.push(p.clone());
        }
    const down = new V(0, -0.1, 0);
    for (let i = 0; i < Math.min(near.length, 9 * k); i++)
      this.petals.burst(
        near[Math.floor(Math.random() * near.length)],
        4,
        down,
        0.45,
      );
  }

  /** It goes into the pond. */
  splash(at, k) {
    this.world.ripple(at.x, -at.z, 0.8 + 0.9 * k);
    this.sound.splash(0.5 + 0.4 * k);
    this.spray?.splash(at.x, at.z, 0.1 + 0.06 * k, 0.5 + 0.5 * k, 16 + 14 * k);
  }

  // ---- what they tell

  heard(what, d) {
    const { chips, sound } = this;
    if (what === "knock") {
      sound.knock(d.hard * 0.4);
      return;
    }
    if (what === "hit" || what === "burst") {
      const much = what === "burst" ? 70 : 24;
      chips.throw(d.at, much, d.way.clone().multiplyScalar(2.2 * d.k), {
        tones: CHAFF,
        size: [0.05, 0.2],
        thin: 0.1,
        wild: what === "burst" ? 3.4 : 2.1,
        life: 3.4,
        r: what === "burst" ? 0.2 : 0.07,
      });
      sound.rustle();
      if (what === "burst") sound.chop(0, 0.72);
    } else if (what === "cut") {
      chips.throw(d.at, 26, new V(0, 0.6, 0), {
        tones: CHAFF,
        size: [0.03, 0.1],
        thin: 0.09,
        wild: 1.5,
        r: 0.15,
      });
      sound.chop(0, 0.8);
    } else if (what === "fresh") sound.rustle();
    this.tell(what, d);
  }

  /** Bamboo was shot through: splinters. */
  splinters({ x, y, z, way, k }) {
    const push = way.clone().multiplyScalar(2.4 * k);
    this.chips.throw(new V(x, y, z), Math.round(20 * k), push, {
      tones: SPLINTERS,
      size: [0.03, 0.13],
      thin: 0.11,
      wild: 2.4,
      life: 3.2,
    });
    this.sound.chop(0, 0.85);
    this.sound.snap();
  }

  /** @param edges  what cuts just now: see Cutting */
  update(t, dt, edges, him) {
    this.dolls.dusk(this.light.eve);
    this.dolls.update(dt, edges, him);
    const off = Math.min(
      ...this.dolls.list.map((d) => Math.hypot(d.at.x - him.x, d.at.z - him.z)),
    );
    if (this.by ? off > AWAY : off < BY) this.tell("by", (this.by = !this.by));
    this.petals.update(t, dt, this.ground);
    this.spray?.update(dt);
  }

  dispose() {
    this.dolls.dispose();
    this.petals.dispose();
    this.spray?.mesh.removeFromParent();
    this.spray?.dispose();
  }
}
