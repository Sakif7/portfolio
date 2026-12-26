// Goldfish: in the tub at their stall, in the bags over it, and later in the
// pond at home. One body for all of them, bent by the card as it swims.
// Axes: x towards its nose, y up, z to its right; one long without its tail.
import * as THREE from "three";
import { fishF, fishV, tubF, tubV } from "./street-shaders.mjs";

const { Vector3: V, Vector4: V4 } = THREE;
const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const wrap = (a) => a - TAU * Math.round(a / TAU);

// share of its length from the nose: half its width, its back, its belly
const BODY = [
  [0, 0.012, 0.01, -0.012],
  [0.04, 0.055, 0.055, -0.05],
  [0.12, 0.105, 0.115, -0.105],
  [0.24, 0.142, 0.172, -0.158],
  [0.38, 0.152, 0.198, -0.184],
  [0.52, 0.134, 0.176, -0.17],
  [0.66, 0.095, 0.126, -0.12],
  [0.8, 0.052, 0.078, -0.07],
  [0.92, 0.026, 0.05, -0.045],
  [1, 0.014, 0.044, -0.04],
];
const SIDES = 10;
/** Fins: corners as [share, up, side], spread to both sides unless it's one. */
const FINS = [
  // its tail: two veils that part towards their ends
  {
    pair: true,
    at: [
      [0.94, 0.04, 0],
      [1.24, 0.17, 0.05],
      [1.58, 0.27, 0.13],
      [1.5, 0.12, 0.12],
      [1.36, 0, 0.09],
      [1.5, -0.13, 0.12],
      [1.54, -0.26, 0.12],
      [1.22, -0.16, 0.05],
      [0.94, -0.036, 0],
    ],
    from: [1.02, 0, 0.012],
  },
  // the one on its back
  {
    at: [
      [0.3, 0.182, 0],
      [0.4, 0.36, 0],
      [0.52, 0.37, 0],
      [0.66, 0.26, 0],
      [0.76, 0.092, 0],
    ],
    from: [0.52, 0.17, 0],
  },
  {
    pair: true,
    at: [
      [0.27, -0.05, 0.13],
      [0.4, -0.04, 0.27],
      [0.52, -0.09, 0.25],
      [0.42, -0.1, 0.14],
    ],
    from: [0.33, -0.07, 0.135],
  },
  {
    pair: true,
    at: [
      [0.46, -0.168, 0.03],
      [0.56, -0.32, 0.09],
      [0.68, -0.29, 0.08],
      [0.62, -0.13, 0.03],
    ],
    from: [0.54, -0.16, 0.03],
  },
];

/** Its shape. aS: share along it, and what it is: 0 skin, 1 fin, 2 eye. */
export function goldfish() {
  const p = [];
  const n = [];
  const s = [];
  const index = [];
  BODY.forEach(([x, w, up, low], i) => {
    const a = BODY[Math.max(0, i - 1)];
    const b = BODY[Math.min(BODY.length - 1, i + 1)];
    const slope = -(b[1] - a[1]) / (b[0] - a[0]);
    for (let k = 0; k <= SIDES; k++) {
      const t = (k / SIDES) * TAU;
      const h = Math.cos(t) > 0 ? up : -low;
      p.push(0.5 - x, Math.cos(t) * h, Math.sin(t) * w);
      const v = new V(-slope, Math.cos(t) / h, Math.sin(t) / w);
      v.set(v.x, v.y * 0.1, v.z * 0.1).normalize();
      n.push(v.x, v.y, v.z);
      s.push(x, 0);
    }
  });
  const ring = SIDES + 1;
  for (let i = 0; i < BODY.length - 1; i++)
    for (let k = 0; k < SIDES; k++) {
      const o = i * ring + k;
      index.push(o, o + ring, o + ring + 1, o, o + ring + 1, o + 1);
    }
  for (const { pair, at, from } of FINS)
    for (const side of pair ? [1, -1] : [1]) {
      const first = p.length / 3;
      for (const [x, y, z] of [from, ...at]) {
        p.push(0.5 - x, y, z * side);
        const v = new V(0, -z * 1.2, side * (0.2 + Math.abs(y))).normalize();
        n.push(v.x, v.y, v.z);
        s.push(x, 1);
      }
      for (let k = 1; k < at.length; k++)
        index.push(first, first + k, first + k + 1);
    }
  for (const side of [1, -1]) {
    const first = p.length / 3;
    const [x, y, z] = [0.5 - 0.115, 0.032, 0.1 * side];
    for (const [a, b, c] of [
      [0.03, 0, 0],
      [0, 0.03, 0],
      [-0.03, 0, 0],
      [0, -0.03, 0],
      [0, 0, 0.026 * side],
    ]) {
      p.push(x + a, y + b, z + c);
      n.push(a * 8, b * 8, side);
      s.push(0.115, 2);
    }
    for (let k = 0; k < 4; k++)
      index.push(first + k, first + ((k + 1) % 4), first + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute("aS", new THREE.Float32BufferAttribute(s, 2));
  g.setIndex(index);
  return g;
}

/** What they look like: 0 red, 1 white and red, 2 black, 3 gold. */
const KINDS = [0, 0, 1, 0, 3, 0, 2, 0, 1, 0, 0, 3];

/** Goldfish in some water: each goes its own way, and out of the others'. */
export class Shoal {
  /**
   * @param o      mid: the middle of the water, in the page's axes; half:
   *               { x, z }, how far they go from there; round: it's an oval;
   *               water, floor: its heights; size: how long they are, from
   *               and to; brisk: how fast they are
   * @param kinds  what each of them looks like
   * @param room   for how many more there is room
   */
  constructor(o, kinds, room = 0) {
    this.mid = o.mid;
    this.half = o.half;
    this.round = o.round ?? false;
    this.water = o.water;
    this.floor = o.floor;
    this.size = o.size;
    this.brisk = o.brisk ?? 1;
    let seed = 11;
    this.roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    this.fish = kinds.map((k) => this.one(k));
    this.guests = [];
    const n = kinds.length + room;
    this.iP = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.iK = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.iP.setUsage(THREE.DynamicDrawUsage);
    this.iK.setUsage(THREE.DynamicDrawUsage);
    const g = new THREE.InstancedBufferGeometry();
    const shape = goldfish();
    g.index = shape.index;
    for (const key in shape.attributes)
      g.setAttribute(key, shape.attributes[key]);
    g.setAttribute("iP", this.iP);
    g.setAttribute("iK", this.iK);
    g.instanceCount = kinds.length;
    this.shape = g;
    /** What they flee from: { x, z, r }, in the page's axes. */
    this.fear = null;
  }

  /** One more, somewhere in the water. */
  one(kind) {
    const { roll, half, size } = this;
    const k = this.round ? 0.7 : 1;
    return {
      x: (roll() * 2 - 1) * half.x * k,
      z: (roll() * 2 - 1) * half.z * k,
      y: 0.2 + 0.7 * roll(),
      a: roll() * TAU,
      v: 0.05,
      turn: 0,
      size: size[0] + (size[1] - size[0]) * roll(),
      phase: roll() * TAU,
      kind,
      calm: 0,
      wait: roll() * 3,
      /** Where it is when somebody has it: [x, y, z, yaw, roll], or null. */
      held: null,
      gone: false,
    };
  }

  /** They are drawn with this, in what they swim in. */
  draw(material) {
    this.mesh = new THREE.Mesh(this.shape, material);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    return this.mesh;
  }

  /** Fish that live elsewhere, in a bag or a bowl: somebody else says where. */
  more(list) {
    this.guests.push(...list);
    this.shape.instanceCount = this.fish.length + this.guests.length;
  }

  /** The way back from a place outside the water, or null. */
  back(x, z) {
    const { half } = this;
    if (this.round)
      return Math.hypot(x / half.x, z / half.z) > 1 ? Math.atan2(-x, -z) : null;
    const ox = Math.max(0, Math.abs(x) - half.x);
    const oz = Math.max(0, Math.abs(z) - half.z);
    return ox || oz ? Math.atan2(-Math.sign(x) * ox, -Math.sign(z) * oz) : null;
  }

  swim(f, dt) {
    const { half, roll, brisk } = this;
    f.wait -= dt;
    if (f.wait < 0) {
      // a few strokes, then it stands still for a while
      f.wait = 0.7 + 2.6 * roll();
      f.goal = (roll() < 0.62 ? 0.05 + 0.13 * roll() : 0.012) * brisk;
      f.turn = (roll() * 2 - 1) * 1.5;
      f.deep = 0.12 + 0.8 * roll();
    }
    let turn = f.turn;
    let goal = f.goal ?? 0.05;
    // away from the wall it swims towards
    const ahead = 0.16;
    const home = this.back(
      f.x + Math.sin(f.a) * ahead,
      f.z + Math.cos(f.a) * ahead,
    );
    if (home !== null) turn += clamp(wrap(home - f.a) * 3.4, -5, 5);
    // and from each other
    for (const o of this.fish) {
      if (o === f || o.gone || o.held) continue;
      const dx = f.x - o.x;
      const dz = f.z - o.z;
      const d = dx * dx + dz * dz;
      if (d < 0.012 && Math.abs(o.y - f.y) < 0.3)
        turn += clamp(wrap(Math.atan2(dx, dz) - f.a), -1, 1) * 1.6;
    }
    if (this.fear) {
      const dx = f.x + this.mid.x - this.fear.x;
      const dz = f.z + this.mid.z - this.fear.z;
      const d = Math.hypot(dx, dz);
      if (d < this.fear.r) {
        const k = 1 - d / this.fear.r;
        turn += clamp(wrap(Math.atan2(dx, dz) - f.a) * 5, -7, 7) * k;
        goal = Math.max(goal, (this.fear.v ?? 0.42) * (0.35 + 0.65 * k));
      }
    }
    f.v += (goal - f.v) * (1 - Math.exp(-dt * (goal > f.v ? 5 : 1.4)));
    f.bend = (f.bend ?? 0) + (turn - (f.bend ?? 0)) * (1 - Math.exp(-dt * 7));
    f.a = wrap(f.a + f.bend * dt);
    f.x = clamp(f.x + Math.sin(f.a) * f.v * dt, -half.x, half.x);
    f.z = clamp(f.z + Math.cos(f.a) * f.v * dt, -half.z, half.z);
    f.y += ((f.deep ?? 0.5) - f.y) * (1 - Math.exp(-dt * 0.5));
    f.phase += dt * (3.2 + (62 * f.v) / brisk);
  }

  update(dt) {
    const { iP, iK, mid } = this;
    [...this.fish, ...this.guests].forEach((f, i) => {
      const k = i * 4;
      if (f.gone) {
        iK.array[k] = 0;
        return;
      }
      if (f.held) {
        const [x, y, z, a, roll] = f.held;
        iP.array.set([x, y, z, a], k);
        f.phase += dt * (f.thrash ?? 16);
        iK.array.set(
          [f.size, f.phase, roll, f.kind + (f.still ? 0.2 : 0.45)],
          k,
        );
        return;
      }
      if (dt) this.swim(f, dt);
      const y =
        this.floor +
        0.03 +
        f.y * (this.water - this.floor - 0.03 - f.size * 0.3);
      iP.array.set([mid.x + f.x, y, mid.z + f.z, f.a], k);
      // how far its tail goes out, in its kind's last digits
      iK.array.set(
        [
          f.size,
          f.phase,
          clamp((f.bend ?? 0) * -0.08, -0.3, 0.3),
          f.kind + clamp(0.12 + (f.v * 1.4) / this.brisk, 0, 0.45),
        ],
        k,
      );
    });
    iP.needsUpdate = iK.needsUpdate = true;
  }

  dispose() {
    this.shape.dispose();
    this.mesh?.material.dispose();
    this.mesh?.removeFromParent();
  }
}

/** The tub at their stall: its water, and those who live in it. */
export class Tub extends Shoal {
  /**
   * @param site  the street
   * @param o     where it is and how large: { at, w, d, water, floor }
   * @param many  how many swim in it
   */
  constructor(site, o, many = 26) {
    super(
      {
        mid: site.place(o.at[0], o.at[1], 0),
        // its long side lies along the lane, that is along z
        half: { x: o.d / 2 - 0.07, z: o.w / 2 - 0.07 },
        water: o.water,
        floor: o.floor,
        size: [0.056, 0.082],
      },
      Array.from({ length: many }, (_, i) => KINDS[i % KINDS.length]),
      12,
    );
    this.site = site;
    this.six = site.sixAt("tub", 1, this.mid.x + 0.9, this.mid.z);
    site.live.add(
      this.draw(
        site.material(
          fishV,
          fishF,
          { six: { value: this.six }, top: { value: this.water } },
          { side: THREE.DoubleSide },
        ),
      ),
    );
    /** Rings on the water: where, and how long ago. */
    this.rings = Array.from({ length: 6 }, () => new V4(0, 0, 9, 0));
    this.next = 0;
    // four bulbs hang over it
    const bulbs = [-1.65, -0.55, 0.55, 1.65].map((d) =>
      site.place(-2.65 - 0.3, o.at[1] + d, 2.08),
    );
    const sheet = new THREE.PlaneGeometry(o.d - 0.09, o.w - 0.09)
      .rotateX(-Math.PI / 2)
      .translate(this.mid.x, this.water, this.mid.z);
    this.top = new THREE.Mesh(
      sheet,
      site.material(
        tubV,
        tubF,
        {
          rings: { value: this.rings },
          bulbs: { value: bulbs },
          six: { value: this.six },
          wide: {
            value: new THREE.Vector2(this.half.x + 0.03, this.half.z + 0.03),
          },
          mid: { value: this.mid },
        },
        { transparent: true, depthWrite: false },
      ),
    );
    this.top.layers.set(1);
    this.top.renderOrder = 2;
    this.top.matrixAutoUpdate = false;
    site.live.add(this.top);
    this.update(0);
  }

  /** A ring on the water. k: how strong. */
  ring(x, z, k = 1) {
    this.rings[this.next].set(x, z, 0, k);
    this.next = (this.next + 1) % this.rings.length;
  }

  update(dt) {
    if (this.rings) for (const r of this.rings) r.z += dt;
    super.update(dt);
  }
}
