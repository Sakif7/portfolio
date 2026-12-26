// Armour, the way it is cut for a model kit: bodies with flat sides and their
// edges taken off, sharp plates, vents, nozzles, cables, fine lines between
// the panels and the soot that gathers where two pieces meet.
import * as THREE from "three";
import { Facets } from "./facets.mjs";

const { Vector3: V, Matrix4: M4, Quaternion: Q, Euler, ShapeUtils } = THREE;

/** A place and a turn, in degrees; turned first round z, then y, then x. */
export const put = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) =>
  new M4().compose(
    new V(x, y, z),
    new Q().setFromEuler(
      new Euler(...[rx, ry, rz].map((a) => (a * Math.PI) / 180)),
    ),
    new V(1, 1, 1),
  );
const MIRROR = new M4().makeScale(-1, 1, 1);
const SEAM = [0.006, 0.006, 0.007, 0];
const bright = (c, k, more = 0) => [
  ...c.slice(0, 3).map((v) => v * k + more),
  c[3] ?? 0,
];

// The flat sides of the smallest body round some points, each as its corners
// in order, seen from outside against the clock.
function sides(P) {
  const mid = P.reduce((a, p) => a.add(p), new V()).divideScalar(P.length);
  const size = Math.max(...P.map((p) => p.distanceTo(mid)));
  const eps = size * 1e-4;
  const list = [];
  for (let i = 0; i < P.length; i++)
    for (let j = i + 1; j < P.length; j++)
      for (let k = j + 1; k < P.length; k++) {
        const n = new V()
          .subVectors(P[j], P[i])
          .cross(new V().subVectors(P[k], P[i]));
        if (n.length() < size * size * 1e-5) continue;
        n.normalize();
        let d = n.dot(P[i]);
        if (n.dot(mid) > d) {
          n.negate();
          d = -d;
        }
        if (list.some((s) => s.n.dot(n) > 0.99999 && Math.abs(s.d - d) < eps))
          continue;
        if (P.some((p) => n.dot(p) > d + eps)) continue;
        // its corners: the points on it, without those on a straight line
        const u = new V().subVectors(P[j], P[i]).normalize();
        const v = new V().crossVectors(n, u);
        const on = P.map((p, q) => [p.dot(u), p.dot(v), q])
          .filter(([, , q]) => Math.abs(n.dot(P[q]) - d) < eps)
          .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        const half = (row) => {
          const out = [];
          for (const p of row) {
            while (out.length > 1) {
              const [a, b] = out.slice(-2);
              const cross =
                (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
              if (cross > size * size * 1e-6) break;
              out.pop();
            }
            out.push(p);
          }
          return out.slice(0, -1);
        };
        const ring = [...half(on), ...half([...on].reverse())].map((p) => p[2]);
        if (ring.length > 2) list.push({ n, d, ring });
      }
  return level(list, P);
}

// Neighbours that are almost level become one side: a slightly twisted plate
// has no crease from corner to corner.
function level(list, P) {
  const size = (s) => {
    const a = P[s.ring[0]];
    const sum = new V();
    for (let i = 1; i < s.ring.length - 1; i++)
      sum.add(
        new V()
          .subVectors(P[s.ring[i]], a)
          .cross(new V().subVectors(P[s.ring[i + 1]], a)),
      );
    return sum;
  };
  for (;;) {
    let best = 0.972;
    let pair = null;
    for (const s of list)
      for (const t of list) {
        if (s === t) continue;
        const k = s.n.dot(t.n);
        if (k <= best) continue;
        const i = s.ring.findIndex((a, q) => {
          const j = t.ring.indexOf(a);
          const b = s.ring[(q + 1) % s.ring.length];
          return (
            j >= 0 && t.ring[(j + t.ring.length - 1) % t.ring.length] === b
          );
        });
        if (i >= 0) [best, pair] = [k, [s, t, i]];
      }
    if (!pair) return list;
    const [s, t, i] = pair;
    // round s from the end of the shared edge, then round t
    const from = (r, at) => [...r.slice(at), ...r.slice(0, at)];
    const a = from(s.ring, (i + 1) % s.ring.length);
    const b = from(t.ring, t.ring.indexOf(a.at(-1)));
    const ring = [...a, ...b.slice(1, -1)];
    const one = { ring, n: null, d: 0 };
    one.n = size(one).normalize();
    list = list.filter((q) => q !== s && q !== t);
    list.push(one);
  }
}

// Every corner of a flat outline moved inwards.
function inset(points, n, by) {
  const N = points.length;
  return points.map((p, i) => {
    const a = new V().subVectors(p, points[(i + N - 1) % N]).normalize();
    const b = new V().subVectors(points[(i + 1) % N], p).normalize();
    const m = new V().crossVectors(n, a);
    const o = new V().crossVectors(n, b);
    const k = by / Math.max(0.35, 1 + m.dot(o));
    return p.clone().addScaledVector(m.add(o), k);
  });
}
// How far the middle of an outline is from its nearest side.
function depth(points, n) {
  const mid = points
    .reduce((a, p) => a.add(p), new V())
    .divideScalar(points.length);
  let least = Infinity;
  points.forEach((p, i) => {
    const e = new V()
      .subVectors(points[(i + 1) % points.length], p)
      .normalize();
    least = Math.min(
      least,
      new V().crossVectors(n, e).dot(new V().subVectors(mid, p)),
    );
  });
  return { mid, least };
}

export class Armour extends Facets {
  constructor() {
    super();
    this.count = 0;
    /** How many of the larger sides get a line: 0 to 1. */
    this.fine = 0.62;
  }

  /** Draws something at a place inside the present one. */
  in(m, draw) {
    const keep = this.m.clone();
    const { flip } = this;
    this.at(keep.clone().multiply(m));
    draw(this);
    this.m.copy(keep);
    this.flip = flip;
    return this;
  }

  /** The same on both sides, line for line. */
  both(draw) {
    const { count } = this;
    draw(this, 1);
    const after = this.count;
    this.count = count;
    this.in(MIRROR, () => draw(this, -1));
    this.count = after;
    return this;
  }

  // a number that only depends on how many were drawn before
  chance() {
    const x = Math.sin((this.count++ + 1) * 127.1) * 43758.5453;
    return x - Math.floor(x);
  }

  face(points, color) {
    for (let i = 1; i < points.length - 1; i++)
      this.tri(points[0], points[i], points[i + 1], color);
  }

  /**
   * The body round some points [x, y, z], its edges taken off.
   * edge: the colour of its edges; lines: false for none on its sides.
   */
  block(points, color, { bevel = 0.32, edge, lines = true } = {}) {
    const P = points.map((p) => (p.isVector3 ? p : new V(...p)));
    const rim = edge ?? bright(color, 1.28, 0.012);
    const list = sides(P);
    const by = new Map();
    const at = new Map();
    for (const s of list) {
      const full = s.ring.map((i) => P[i]);
      const { least } = depth(full, s.n);
      s.in = inset(full, s.n, Math.min(bevel, Math.max(0.02, least * 0.4)));
      s.ring.forEach((a, i) => {
        const b = s.ring[(i + 1) % s.ring.length];
        by.set(`${a},${b}`, [s, i]);
        if (!at.has(a)) at.set(a, []);
        at.get(a).push([s, i]);
      });
      const tone = bright(color, 0.94 + 0.12 * this.chance());
      this.face(s.in, tone);
      if (lines) this.engrave(s.in, s.n);
    }
    for (const [key, [s, i]] of by) {
      const [a, b] = key.split(",").map(Number);
      if (a > b) continue;
      const other = by.get(`${b},${a}`);
      if (!other) continue;
      const [t, j] = other;
      const m = s.in.length;
      const k = t.in.length;
      this.face([s.in[i], t.in[(j + 1) % k], t.in[j], s.in[(i + 1) % m]], rim);
    }
    for (const list of at.values()) {
      const n = list.reduce((a, [s]) => a.add(s.n), new V()).normalize();
      const ring = list.map(([s, i]) => s.in[i]);
      const mid = ring
        .reduce((a, p) => a.add(p), new V())
        .divideScalar(ring.length);
      const u = new V().subVectors(ring[0], mid);
      u.addScaledVector(n, -u.dot(n)).normalize();
      const v = new V().crossVectors(n, u);
      const turn = (p) => {
        const q = new V().subVectors(p, mid);
        return Math.atan2(q.dot(v), q.dot(u));
      };
      ring.sort((a, b) => turn(a) - turn(b));
      this.face(ring, rim);
    }
    return this;
  }

  /** A thin line on a side, from a to b. */
  line(a, b, n, { wide = 0.17, color = SEAM, up = 0.035 } = {}) {
    const way = new V().subVectors(b, a);
    if (way.length() < wide) return this;
    const across = new V()
      .crossVectors(n, way)
      .normalize()
      .multiplyScalar(wide / 2);
    const lift = n.clone().multiplyScalar(up);
    const p = (q, k) => q.clone().addScaledVector(across, k).add(lift);
    this.quad(p(a, -1), p(b, -1), p(b, 1), p(a, 1), color);
    return this;
  }

  // Lines between the panels of a larger side: along its edges, across it, or
  // a small lid with its two screws. Which, only depends on the count.
  engrave(ring, n) {
    const k = this.chance();
    const { mid, least } = depth(ring, n);
    if (least < 1.05 || k > this.fine) return;
    const N = ring.length;
    if (k < this.fine * 0.55) {
      const inner = inset(ring, n, Math.min(least * 0.42, 0.95));
      const from = Math.floor(this.chance() * N);
      const many = Math.max(2, Math.round(N * (0.45 + 0.3 * this.chance())));
      for (let i = 0; i < many; i++) {
        const [a, b] = [inner[(from + i) % N], inner[(from + i + 1) % N]];
        const cut = (t) => a.clone().lerp(b, t);
        this.line(i ? a : cut(0.3), i < many - 1 ? b : cut(0.62), n);
      }
    } else if (k < this.fine * 0.82) {
      // across, from one long side to the one opposite, with a step in it
      let far = 0;
      let at = 0;
      ring.forEach((p, i) => {
        const l = p.distanceTo(ring[(i + 1) % N]);
        if (l > far) [far, at] = [l, i];
      });
      const a = ring[at]
        .clone()
        .lerp(ring[(at + 1) % N], 0.36 + 0.28 * this.chance());
      const o = (at + (N >> 1)) % N;
      const b = ring[o].clone().lerp(ring[(o + 1) % N], 0.5);
      const c = a.clone().lerp(mid, 0.55);
      const d = b.clone().lerp(mid, 0.55);
      this.line(a, c, n).line(c, d, n).line(d, b, n);
    } else {
      const u = new V().subVectors(ring[1], ring[0]).normalize();
      const v = new V().crossVectors(n, u);
      const w = Math.min(least * 0.42, 1.2);
      const h = w * 0.62;
      const at = (x, y) =>
        mid
          .clone()
          .addScaledVector(u, x * w)
          .addScaledVector(v, y * h);
      const c = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)];
      c.forEach((p, i) => this.line(p, c[(i + 1) % 4], n, { wide: 0.13 }));
    }
  }

  /**
   * Bodies on top of each other. floors: [y, [[x, z], ...], colour?].
   * gap: how far they stand apart; something dark shows between them.
   */
  stack(
    floors,
    color,
    { gap = 0.3, core = [0.02, 0.02, 0.023, 0.3], ...o } = {},
  ) {
    for (let i = 0; i < floors.length - 1; i++) {
      const [y0, a, own] = floors[i];
      const [y1, b] = floors[i + 1];
      const s = Math.sign(y1 - y0);
      const lo = y0 + (i ? (gap / 2) * s : 0);
      const hi = y1 - (i < floors.length - 2 ? (gap / 2) * s : 0);
      this.block(
        [...a.map(([x, z]) => [x, lo, z]), ...b.map(([x, z]) => [x, hi, z])],
        own ?? color,
        o,
      );
    }
    if (gap && floors.length > 2) {
      const mid = floors.slice(1, -1);
      for (const [y, ring] of mid) {
        const k = 0.9;
        const m = ring.reduce(
          ([p, q], [x, z]) => [p + x / ring.length, q + z / ring.length],
          [0, 0],
        );
        const small = ring.map(([x, z]) => [
          m[0] + (x - m[0]) * k,
          m[1] + (z - m[1]) * k,
        ]);
        this.block(
          [-1, 1].flatMap((t) =>
            small.map(([x, z]) => [x, y + t * gap * 0.7, z]),
          ),
          core,
          { bevel: 0.05, lines: false },
        );
      }
    }
    return this;
  }

  /**
   * A flat piece cut along an outline [[x, y], ...] and as thick as `thick`,
   * lying in x and y. sharp: ground to an edge all round, this wide.
   */
  cut(
    outline,
    thick,
    color,
    { bevel = 0.22, sharp = 0, edge, lines = false } = {},
  ) {
    const flat =
      ShapeUtils.area(outline.map(([x, y]) => ({ x, y }))) < 0
        ? [...outline].reverse()
        : outline;
    const rim = edge ?? bright(color, 1.28, 0.012);
    const up = new V(0, 0, 1);
    const ring = flat.map(([x, y]) => new V(x, y, 0));
    const inner = inset(ring, up, sharp || bevel);
    const N = ring.length;
    const h = thick / 2;
    const faces = ShapeUtils.triangulateShape(
      inner.map((p) => new THREE.Vector2(p.x, p.y)),
      [],
    );
    const lift = (p, z) => new V(p.x, p.y, z);
    for (const [a, b, c] of faces) {
      this.tri(...[a, b, c].map((i) => lift(inner[i], h)), color);
      this.tri(...[a, c, b].map((i) => lift(inner[i], -h)), color);
    }
    const low = sharp ? 0 : h - bevel;
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      this.quad(
        lift(ring[i], low),
        lift(ring[j], low),
        lift(inner[j], h),
        lift(inner[i], h),
        rim,
      );
      this.quad(
        lift(ring[j], -low),
        lift(ring[i], -low),
        lift(inner[i], -h),
        lift(inner[j], -h),
        rim,
      );
      if (!sharp)
        this.quad(
          lift(ring[i], -low),
          lift(ring[j], -low),
          lift(ring[j], low),
          lift(ring[i], low),
          color,
        );
    }
    if (lines) {
      const list = inset(ring, up, Math.max(sharp, bevel) + 0.7);
      for (let i = 0; i < N; i++)
        if (this.chance() < 0.7)
          for (const s of [1, -1])
            this.line(
              lift(list[i], h * s),
              lift(list[(i + 1) % N], h * s),
              new V(0, 0, s),
            );
    }
    return this;
  }

  /** An engine's bell from a, opening along the way to b. */
  nozzle(a, b, r, color, light) {
    const dark = [0.012, 0.012, 0.014, 0.4];
    return this.bar(
      a,
      b,
      [
        [r * 0.62, 0],
        [r * 0.72, 0.18],
        [r * 0.6, 0.24],
        [r * 0.78, 0.62],
        [r, 1],
        [r * 0.88, 1, bright(color, 1.4, 0.02)],
        [r * 0.62, 0.5, dark],
        [r * 0.4, 0.3, dark],
        [0.01, 0.28, light ?? dark],
      ],
      12,
      color,
      { closed: false },
    );
  }

  /** A cable with ribs, through some points. */
  hose(points, r, color, { ribs = 1.1, sides = 7 } = {}) {
    const way = new THREE.CatmullRomCurve3(points.map((p) => new V(...p)));
    const n = Math.max(4, Math.round(way.getLength() / (ribs * 0.5)));
    const { normals, binormals } = way.computeFrenetFrames(n, false);
    let last = null;
    for (let i = 0; i <= n; i++) {
      const p = way.getPointAt(i / n);
      const k = r * (i % 2 ? 1 : 0.82);
      const ring = Array.from({ length: sides }, (_, s) => {
        const a = (s / sides) * Math.PI * 2;
        return p
          .clone()
          .addScaledVector(normals[i], Math.cos(a) * k)
          .addScaledVector(binormals[i], Math.sin(a) * k);
      });
      if (last)
        for (let s = 0; s < sides; s++) {
          const t = (s + 1) % sides;
          this.quad(last[s], last[t], ring[t], ring[s], color);
        }
      last = ring;
    }
    return this;
  }

  /** A vent: a dark opening with thin plates across. In x and y, looking along z. */
  vent([w, h], many, color, { deep = 0.8, lean = 0.35 } = {}) {
    const x = w / 2;
    const y = h / 2;
    const v = (a, b, c) => new V(a, b, c);
    this.quad(
      v(-x, -y, 0.02),
      v(x, -y, 0.02),
      v(x, y, 0.02),
      v(-x, y, 0.02),
      SEAM,
    );
    for (let i = 0; i < many; i++) {
      const at = -y + ((i + 0.5) / many) * h;
      const t = (h / many) * 0.52;
      this.block(
        [-1, 1].flatMap((s) => [
          [s * x * 0.97, at - t / 2, 0],
          [s * x * 0.97, at + t / 2, 0],
          [s * x * 0.97, at - t / 2 - t * lean, deep],
          [s * x * 0.97, at + t * 0.1 - t * lean, deep],
        ]),
        color,
        { bevel: 0.06, lines: false },
      );
    }
    return this;
  }

  /** A row of figures, in x and y, h high; each is a few straight strokes. */
  figures(text, h, color) {
    const w = h * 0.52;
    const S = {
      a: [0, 2, 1, 2],
      b: [1, 2, 1, 1],
      c: [1, 1, 1, 0],
      d: [0, 0, 1, 0],
      e: [0, 1, 0, 0],
      f: [0, 2, 0, 1],
      g: [0, 1, 1, 1],
    };
    const ON = [
      "abcdef",
      "bc",
      "abged",
      "abgcd",
      "fgbc",
      "afgcd",
      "afgedc",
      "abc",
      "abcdefg",
      "abcdfg",
    ];
    const n = new V(0, 0, 1);
    const all = [...text];
    const wide = all.length * w * 1.5 - w * 0.5;
    all.forEach((t, i) => {
      const x = -wide / 2 + i * w * 1.5;
      const p = (u, v) => new V(x + u * w, (v / 2 - 0.5) * h, 0);
      if (t === "-")
        return void this.line(p(0.1, 1), p(0.9, 1), n, {
          wide: h * 0.17,
          color,
        });
      for (const s of ON[+t] ?? "") {
        const [a, b, c, d] = S[s];
        this.line(p(a, b), p(c, d), n, { wide: h * 0.17, color });
      }
    });
    return this;
  }
}

/**
 * Soot: every corner grows darker the more stands close before it.
 * lists: triangles with the matrix that puts them where they belong.
 */
export function soot(lists, { cell = 1.25, strong = 0.92, far = 9 } = {}) {
  const box = new THREE.Box3();
  const world = lists.map(({ list, m }) => {
    const turn = new THREE.Matrix3().getNormalMatrix(m);
    return list.map((t) => {
      const p = t.p.map((q) => q.clone().applyMatrix4(m));
      for (const q of p) box.expandByPoint(q);
      return { t, p, n: t.n.clone().applyMatrix3(turn).normalize() };
    });
  });
  const lo = box.min.clone().addScalar(-far - cell);
  const N = box.max
    .clone()
    .addScalar(far + cell)
    .sub(lo)
    .divideScalar(cell)
    .ceil();
  const [nx, ny, nz] = N.toArray();
  const full = new Uint8Array(nx * ny * nz);
  const at = (x, y, z) =>
    (Math.floor((z - lo.z) / cell) * ny + Math.floor((y - lo.y) / cell)) * nx +
    Math.floor((x - lo.x) / cell);
  const e1 = new V();
  const e2 = new V();
  for (const { p } of world.flat()) {
    e1.subVectors(p[1], p[0]);
    e2.subVectors(p[2], p[0]);
    const a = Math.ceil(e1.length() / (cell * 0.6)) + 1;
    const b = Math.ceil(e2.length() / (cell * 0.6)) + 1;
    for (let i = 0; i <= a; i++)
      for (let j = 0; j <= b * (1 - i / a); j++) {
        const u = i / a;
        const v = j / b;
        full[
          at(
            p[0].x + e1.x * u + e2.x * v,
            p[0].y + e1.y * u + e2.y * v,
            p[0].z + e1.z * u + e2.z * v,
          )
        ] = 1;
      }
  }
  const rays = Array.from({ length: 34 }, (_, i) => {
    const y = 1 - ((i + 0.5) / 34) * 2;
    const r = Math.sqrt(1 - y * y);
    return new V(Math.cos(i * 2.39996) * r, y, Math.sin(i * 2.39996) * r);
  });
  const known = new Map();
  for (const { t, p, n } of world.flat()) {
    t.o = p.map((q) => {
      const key = `${Math.round(q.x * 8)},${Math.round(q.y * 8)},${Math.round(q.z * 8)},${Math.round(n.x * 5)},${Math.round(n.y * 5)},${Math.round(n.z * 5)}`;
      if (known.has(key)) return known.get(key);
      let hid = 0;
      let sum = 0;
      for (const d of rays) {
        const k = d.dot(n);
        if (k < 0.18) continue;
        sum += k;
        for (let s = 1.55 * cell; s < far; s += cell * (0.7 + s * 0.11)) {
          const x = q.x + n.x * cell * 0.75 + d.x * s;
          const y = q.y + n.y * cell * 0.75 + d.y * s;
          const z = q.z + n.z * cell * 0.75 + d.z * s;
          if (full[at(x, y, z)]) {
            hid += k * (1 - s / far);
            break;
          }
        }
      }
      const open = 1 - Math.min(1, (hid / sum) * strong * 1.7);
      known.set(key, open);
      return open;
    });
  }
}
