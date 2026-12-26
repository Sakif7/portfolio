// What moves at the stalls by itself: wind chimes, paper windmills, bags with
// a goldfish in them, and the steam over pots, bowls and grill.
import * as THREE from "three";
import * as P from "./street-shaders.mjs";

const { Vector3: V } = THREE;
const TAU = Math.PI * 2;
const fract = (x) => x - Math.floor(x);

/** Shapes put together from rings and flat pieces, each with what it is. */
class Pieces {
  constructor() {
    this.p = [];
    this.n = [];
    this.uv = [];
    this.k = [];
    this.i = [];
  }

  // rings: [radius, height] from the top down
  turn(rings, sides, k) {
    const first = this.p.length / 3;
    rings.forEach(([r, y], j) => {
      const a = rings[Math.max(0, j - 1)];
      const b = rings[Math.min(rings.length - 1, j + 1)];
      const [dr, dy] = [b[0] - a[0], b[1] - a[1]];
      const l = Math.hypot(dr, dy) || 1;
      for (let s = 0; s <= sides; s++) {
        const t = (s / sides) * TAU;
        this.p.push(Math.sin(t) * r, y, Math.cos(t) * r);
        this.n.push((Math.sin(t) * -dy) / l, dr / l, (Math.cos(t) * -dy) / l);
        this.uv.push(s / sides, j / (rings.length - 1));
        this.k.push(k);
      }
    });
    const w = sides + 1;
    for (let j = 0; j < rings.length - 1; j++)
      for (let s = 0; s < sides; s++) {
        const o = first + j * w + s;
        this.i.push(o, o + w, o + 1, o + 1, o + w, o + w + 1);
      }
  }

  // a flat piece: its corners in order, and where each is in its picture
  flat(points, k, uv = points.map(() => [0, 0])) {
    const first = this.p.length / 3;
    const [a, b, c] = points.map((q) => new V(...q));
    const n = b.sub(a).cross(c.sub(a)).normalize();
    points.forEach((q, j) => {
      this.p.push(...q);
      this.n.push(n.x, n.y, n.z);
      this.uv.push(...uv[j]);
      this.k.push(k);
    });
    for (let j = 1; j < points.length - 1; j++)
      this.i.push(first, first + j, first + j + 1);
  }

  // a thread: two strips across each other
  thread(a, b, w, k) {
    for (const [x, z] of [
      [w, 0],
      [0, w],
    ])
      this.flat(
        [
          [a[0] - x, a[1], a[2] - z],
          [a[0] + x, a[1], a[2] + z],
          [b[0] + x, b[1], b[2] + z],
          [b[0] - x, b[1], b[2] - z],
        ],
        k,
      );
  }

  done() {
    const g = new THREE.BufferGeometry();
    const set = (key, list, size) =>
      g.setAttribute(key, new THREE.Float32BufferAttribute(list, size));
    set("position", this.p, 3);
    set("normal", this.n, 3);
    set("uv", this.uv, 2);
    set("aK", this.k, 1);
    g.setIndex(this.i);
    return g;
  }
}

function chime() {
  const g = new Pieces();
  g.thread([0, 0.04, 0], [0, -0.028, 0], 0.0011, 1);
  g.thread([0, -0.034, 0], [0, -0.14, 0], 0.0009, 1);
  g.flat(
    [
      [-0.018, -0.14, 0],
      [0.018, -0.14, 0],
      [0.018, -0.29, 0],
      [-0.018, -0.29, 0],
    ],
    2,
    [
      [0, 1],
      [1, 1],
      [1, 0],
      [0, 0],
    ],
  );
  g.turn(
    [
      [0.003, -0.026],
      [0.016, -0.0285],
      [0.0285, -0.036],
      [0.0365, -0.048],
      [0.0395, -0.062],
      [0.038, -0.075],
      [0.0325, -0.086],
    ],
    18,
    0,
  );
  return g.done();
}

function mill() {
  const g = new Pieces();
  const at = (deg, r, z) => {
    const a = (deg / 180) * Math.PI;
    return [Math.sin(a) * r, Math.cos(a) * r, z];
  };
  for (let k = 0; k < 8; k++) {
    const d = k * 45;
    // half of each sail lies flat, the other half is bent to the middle
    g.flat([at(0, 0, 0.05), at(d + 36, 0.93, 0.02), at(d, 1, 0.0)], 0, [
      [0, 0],
      [0.4, 0.9],
      [0, 1],
    ]);
    g.flat([at(d, 1, 0.0), at(d + 36, 0.93, 0.02), at(d + 34, 0.5, 0.3)], 1);
    g.flat([at(d, 1, 0.0), at(d + 34, 0.5, 0.3), at(d + 12, 0.13, 0.17)], 1);
  }
  const hub = [at(0, 0, 0.27)];
  for (let k = 0; k <= 8; k++) hub.push(at(-k * 45, 0.11, 0.2));
  g.flat(hub, 2);
  return g.done();
}

/** How far down in a bag its water begins. */
const FULL = -0.118;
function bag() {
  const g = new Pieces();
  g.thread([0, 0.02, 0], [0, -0.05, 0], 0.0016, 1);
  g.turn(
    [
      [0.02, -0.036],
      [0.012, -0.044],
      [0.0055, -0.052],
      [0.017, -0.064],
      [0.036, -0.082],
      [0.0545, -0.106],
      [0.0655, -0.134],
      [0.0705, -0.164],
      [0.0685, -0.194],
      [0.058, -0.221],
      [0.04, -0.241],
      [0.018, -0.252],
      [0.001, -0.2545],
    ],
    20,
    0,
  );
  return g.done();
}

export class Stands {
  /**
   * @param site   the street
   * @param sound  what is heard of it, or null
   */
  constructor(site, sound) {
    this.site = site;
    this.sound = sound;
    const { places } = site;
    /** How strong the wind is that goes through the lane, 0 to 1. */
    this.gust = { value: 0.4 };
    this.t = 0;
    const at = ([x, y, z], w = 0) => [x, z, -y, w];
    const six = (x, y, name, i) => ({ value: site.sixAt(name, i, x, -y) });
    // how much brighter or darker it is at each of them than at the first
    const own_ = (name, n) => {
      const sum = (s) => s.reduce((v, w) => v.add(w), new V());
      const all = Array.from({ length: n }, (_, i) =>
        sum(site.sixAt(name, i, 0, 0)),
      );
      return all.flatMap((v) =>
        site.meta.at?.[name]
          ? v.divide(all[0].clone().addScalar(1e-4)).toArray()
          : [1, 1, 1],
      );
    };
    const own = { gust: this.gust };

    this.chimes = places.chimes;
    const [cx, cy] = [-2.75, 42.4];
    const glass = this.make(
      chime(),
      P.chimeV,
      P.chimeF,
      { ...own, six: six(cx, cy, "chimes", 0) },
      { side: THREE.DoubleSide, transparent: true },
      {
        iP: [this.chimes.flatMap((c) => at(c, c[3])), 4],
        iK: [this.chimes.flatMap((c) => [c[3], c[4]]), 2],
        iL: [own_("chimes", this.chimes.length), 3],
      },
      this.chimes.length,
    );
    glass.renderOrder = 3;
    glass.layers.set(1);

    this.make(
      mill(),
      P.millV,
      P.millF,
      { ...own, six: six(2.9, 31.4, "wheels", 0) },
      { side: THREE.DoubleSide },
      {
        iP: [places.wheels.flatMap((c) => at(c, c[4])), 4],
        iK: [places.wheels.flatMap((c, i) => [c[3], fract(i * 0.618)]), 2],
        iL: [own_("wheels", places.wheels.length), 3],
      },
      places.wheels.length,
    );

    this.bags = places.bags;
    const water = this.make(
      bag(),
      P.bagV,
      P.bagF,
      { ...own, six: six(-2.4, 27, "bags", 3), full: { value: FULL } },
      { side: THREE.FrontSide, transparent: true, depthWrite: false },
      {
        iP: [this.bags.flatMap((c, i) => at(c, fract(i * 0.618))), 4],
      },
      this.bags.length,
    );
    water.renderOrder = 4;
    water.layers.set(1);
    // the fish in them swim with those in the tub
    this.kept = this.bags.map((c, i) => {
      const f = {
        ...site.tub.fish[i],
        kind: [0, 1, 0, 2, 0, 3, 0, 1][i % 8],
        size: 0.05 + 0.007 * fract(i * 0.38),
        thrash: 5,
        phase: i,
        held: [c[0], c[2] - 0.178, -c[1], i, 0],
        still: true,
      };
      return f;
    });
    site.tub.more(this.kept);

    // where something steams: x, y, z, how high, how large, how thick, how fast
    const { pots, ramen, kettle, grill } = places;
    const over = [
      ...pots.map((p) => [...p, 1.15, 0.17, 0.5, 0.21, 11]),
      ...[2, 3].map((i) => [...ramen.bowl[i], 0.4, 0.05, 0.3, 0.33, 5]),
    ].map((s) => (s[2] < 0.9 ? [s[0], s[1], s[2] + 0.07, ...s.slice(3)] : s));
    this.steam(over, six(3.1, 37, "steam", 0));
    this.steam(
      [
        [
          kettle[0] + 0.1,
          kettle[1],
          kettle[2] + 0.02,
          0.55,
          0.055,
          0.42,
          0.3,
          7,
        ],
      ],
      six(-2.9, 33, "steam", 2),
    );
    this.steam(
      [-0.75, 0, 0.75].map((d) => [
        grill[0] + 0.05,
        grill[1] + d,
        grill[2],
        1.35,
        0.19,
        0.3,
        0.17,
        8,
      ]),
      six(2.9, 42.3, "steam", 3),
    );
    /** The next one that rings. */
    this.next = 1;
  }

  make(shape, vertex, fragment, uniforms, options, attributes, n) {
    return this.site.many(
      shape,
      this.site.material(vertex, fragment, uniforms, options),
      attributes,
      n,
    );
  }

  steam(sources, six) {
    const iP = [];
    const iK = [];
    for (const [x, y, z, high, large, thick, fast, n] of sources)
      for (let i = 0; i < n; i++) {
        const u = i / n;
        iP.push(
          x + 0.02 * Math.sin(i * 7),
          z,
          -y + 0.03 * Math.cos(i * 5),
          high,
        );
        iK.push(u, large * (0.8 + 0.4 * fract(i * 0.618)), thick, fast);
      }
    const o = this.make(
      new THREE.PlaneGeometry(2, 2),
      P.steamV,
      P.steamF,
      { six },
      { transparent: true, depthWrite: false },
      { iP: [iP, 4], iK: [iK, 4] },
      iK.length / 4,
    );
    o.renderOrder = 5;
    o.layers.set(1);
  }

  /** @param him  where he is, or null */
  update(dt, him) {
    this.t += dt;
    const { t } = this;
    const wind =
      0.42 +
      0.34 * Math.sin(t * 0.31) * Math.sin(t * 0.17 + 1) +
      0.24 * Math.sin(t * 0.83 + 2);
    this.gust.value +=
      (Math.max(0.06, wind) - this.gust.value) * Math.min(1, dt);
    this.kept.forEach((f, i) => {
      const [x, y, z] = this.bags[i];
      const a = t * (0.22 + 0.05 * (i % 3)) * (i % 2 ? 1 : -1) + i * 2;
      f.held[0] = x + 0.018 * Math.sin(a);
      f.held[1] = z - 0.182 + 0.016 * Math.sin(t * 0.5 + i);
      f.held[2] = -y + 0.018 * Math.cos(a);
      f.held[3] = a + (i % 2 ? 1 : -1) * 1.35;
    });
    // now and then a chime rings, more of them when the wind is up
    if (!this.sound || !him || (this.next -= dt) > 0) return;
    this.next = (0.25 + 1.7 * Math.random()) / (0.25 + this.gust.value);
    const c = this.chimes[Math.floor(Math.random() * this.chimes.length)];
    const far = Math.hypot(c[0] - him.x, -c[1] - him.z);
    if (far < 13) this.sound(c, far);
  }
}
