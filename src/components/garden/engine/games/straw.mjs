// The man of straw: bundles tied round a post, a hat, a red cloth. Every
// bundle is a closed shape of its own, so a cut can go through all of them
// and close each again.
import * as THREE from "three";

const { Vector3: V } = THREE;
const STRAW = [0.46, 0.35, 0.17];
const PALE = [0.62, 0.5, 0.29];
const ROPE = [0.17, 0.1, 0.045];
const HAT = [0.4, 0.29, 0.13];
const CLOTH = [0.33, 0.012, 0.014];
const WOOD = [0.085, 0.052, 0.03];

// the same numbers every time, so that he looks the same every time
const dice = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

/**
 * Straw between two points. line: [share of the way, radius, colour?] from one
 * end to the other. rough: how uneven its sides are.
 */
function bundle(
  from,
  to,
  line,
  sides,
  seed,
  { rough = 0.07, color = STRAW } = {},
) {
  const r = dice(seed);
  const axis = new V().subVectors(to, from);
  const u = new V(0, 0, 1).cross(axis);
  if (u.lengthSq() < 1e-6) u.set(1, 0, 0);
  u.normalize();
  const w = new V().crossVectors(axis, u).normalize();
  // some stalks lie proud of the others, and no two have the same colour
  const side = Array.from({ length: sides }, (_, k) => ({
    far: 1 + (r() * 2 - 1) * rough + (k % 2 ? -rough : rough) * 0.35,
    tone: 0.68 + r() * 0.5,
  }));
  const at = (j, k) => {
    const [s, radius] = line[j];
    const a = (k / sides) * Math.PI * 2;
    const l = radius * side[k % sides].far;
    return from
      .clone()
      .addScaledVector(axis, s)
      .addScaledVector(u, Math.cos(a) * l)
      .addScaledVector(w, Math.sin(a) * l);
  };
  const out = [];
  const add = (a, b, c, tone, own) => {
    const n = new V().subVectors(b, a).cross(new V().subVectors(c, a));
    if (n.lengthSq() < 1e-14) return;
    n.normalize();
    const k = (own ?? color).map((x) => x * tone);
    for (const p of [a, b, c]) out.push({ p, n, c: k });
  };
  for (let j = 0; j < line.length - 1; j++)
    for (let k = 0; k < sides; k++) {
      const [a, b, c, d] = [
        at(j, k),
        at(j, k + 1),
        at(j + 1, k + 1),
        at(j + 1, k),
      ];
      const tone = side[k].tone * (0.88 + r() * 0.24);
      add(a, b, c, tone, line[j][2]);
      add(a, c, d, tone * 0.97, line[j][2]);
    }
  for (const j of [0, line.length - 1]) {
    if (line[j][1] < 1e-4) continue;
    const mid = from.clone().addScaledVector(axis, line[j][0]);
    for (let k = 0; k < sides; k++) {
      const [a, b] = j ? [at(j, k), at(j, k + 1)] : [at(j, k + 1), at(j, k)];
      add(a, b, mid, 0.8 + r() * 0.4, PALE);
    }
  }
  return out;
}

const band = (y, radius) =>
  bundle(
    new V(0, y - 0.017, 0),
    new V(0, y + 0.017, 0),
    [
      [0, radius],
      [0.25, radius * 1.09],
      [0.5, radius * 1.02],
      [0.75, radius * 1.09],
      [1, radius],
    ],
    16,
    Math.round(y * 1000) + 7,
    { rough: 0.02, color: ROPE },
  );

/** Loose ends round a bundle's rim. open: how far they spread. */
function ends(at, axis, radius, many, long, seed, open = 0.4) {
  const r = dice(seed);
  const u = new V(0, 0, 1).cross(axis);
  if (u.lengthSq() < 1e-6) u.set(1, 0, 0);
  u.normalize();
  const w = new V().crossVectors(axis, u).normalize();
  const out = [];
  for (let i = 0; i < many; i++) {
    const a = ((i + r() * 0.8) / many) * Math.PI * 2;
    const far = radius * (0.55 + 0.45 * Math.sqrt(r()));
    const away = u
      .clone()
      .multiplyScalar(Math.cos(a))
      .addScaledVector(w, Math.sin(a));
    const from = at.clone().addScaledVector(away, far);
    const to = from
      .clone()
      .addScaledVector(axis, long * (0.5 + r() * 0.7))
      .addScaledVector(away, long * open * (0.3 + r()));
    out.push(
      ...bundle(
        from,
        to,
        [
          [0, 0.0075],
          [1, 0.0025],
        ],
        3,
        seed + i * 13,
        {
          rough: 0.2,
          color: STRAW.map((c) => c * (0.7 + r() * 0.8)),
        },
      ),
    );
  }
  return out;
}

/** All his bundles. x: to the left of who stands before him, y: up. */
export function straw() {
  const p = (x, y, z = 0) => new V(x, y, z);
  const down = p(0, -1);
  const parts = [
    // post
    bundle(
      p(0, 0),
      p(0, 1.5),
      [
        [0, 0.034],
        [1, 0.032],
      ],
      9,
      3,
      {
        color: WOOD,
        rough: 0.04,
      },
    ),
    // body
    bundle(
      p(0, 0.62),
      p(0, 1.4),
      [
        [0, 0.182],
        [0.08, 0.166],
        [0.3, 0.158],
        [0.445, 0.134],
        [0.6, 0.166],
        [0.8, 0.174],
        [0.92, 0.146],
        [1, 0.082],
      ],
      46,
      11,
      { rough: 0.045 },
    ),
    ends(p(0, 0.66), down, 0.186, 84, 0.13, 131, 0.3),
    band(0.967, 0.139),
    band(1.005, 0.142),
    // a second layer over his shoulders
    bundle(
      p(0, 1.11),
      p(0, 1.405),
      [
        [0, 0.206],
        [0.3, 0.2],
        [0.62, 0.174],
        [0.86, 0.122],
        [1, 0.076],
      ],
      44,
      17,
      { rough: 0.05 },
    ),
    ends(p(0, 1.13), down, 0.212, 88, 0.1, 151, 0.35),
    // head and neck
    bundle(
      p(0, 1.4),
      p(0, 1.66),
      [
        [0, 0.062],
        [0.16, 0.066],
        [0.34, 0.1],
        [0.62, 0.112],
        [0.88, 0.092],
        [1, 0.05],
      ],
      32,
      23,
      { rough: 0.045 },
    ),
    ends(p(0, 1.44), down, 0.07, 14, 0.05, 171, 0.9),
    bundle(
      p(0, 1.388),
      p(0, 1.452),
      [
        [0, 0.108],
        [0.4, 0.096],
        [1, 0.082],
      ],
      13,
      41,
      { color: CLOTH, rough: 0.1 },
    ),
    bundle(
      p(0.06, 1.41, 0.08),
      p(0.125, 1.16, 0.235),
      [
        [0, 0.018],
        [0.7, 0.034],
        [1, 0.02],
      ],
      5,
      43,
      { color: CLOTH, rough: 0.35 },
    ),
    bundle(
      p(0.03, 1.41, 0.09),
      p(-0.03, 1.22, 0.23),
      [
        [0, 0.016],
        [0.7, 0.028],
        [1, 0.012],
      ],
      5,
      47,
      { color: CLOTH, rough: 0.35 },
    ),
  ];
  for (const s of [1, -1]) {
    // arms, tied at the wrist, their ends open like brooms
    parts.push(
      bundle(
        p(0.1 * s, 1.27),
        p(0.47 * s, 1.24),
        [
          [0, 0.08],
          [0.55, 0.062],
          [0.86, 0.042],
          [1, 0.056],
        ],
        24,
        71 + s,
        { rough: 0.07 },
      ),
      ends(
        p(0.455 * s, 1.241),
        p(s, -0.08).normalize(),
        0.05,
        34,
        0.12,
        191 + s,
      ),
      bundle(
        p(0.405 * s, 1.2445),
        p(0.436 * s, 1.242),
        [
          [0, 0.049],
          [0.5, 0.053],
          [1, 0.049],
        ],
        11,
        77 + s,
        { color: ROPE, rough: 0.02 },
      ),
    );
  }
  // the hat goes as a whole
  const rings = [];
  for (let k = 0; k <= 9; k++)
    rings.push([
      0.06 + (0.94 * k) / 9,
      0.292 * (1 - k / 9) ** 1.12 + 0.006,
      HAT.map((c) => c * (k % 2 ? 0.72 : 1.12)),
    ]);
  const hat = bundle(
    p(0, 1.605),
    p(0, 1.79),
    [[0, 0.28, HAT], ...rings],
    28,
    57,
    { color: HAT, rough: 0.02 },
  );
  return { parts, hat };
}

/**
 * A cut through some bundles. at, normal: the plane.
 * @returns the part before it (where the normal points) and the part behind
 */
export function slice(parts, at, normal) {
  const front = [];
  const behind = [];
  const u = new V(0, 0, 1).cross(normal);
  if (u.lengthSq() < 1e-6) u.set(1, 0, 0);
  u.normalize();
  const w = new V().crossVectors(normal, u);
  for (const part of parts) {
    const over = [];
    const under = [];
    const edge = [];
    for (let i = 0; i < part.length; i += 3) {
      const t = part.slice(i, i + 3);
      const d = t.map((v) => v.p.clone().sub(at).dot(normal));
      if (d.every((x) => x >= 0)) over.push(...t);
      else if (d.every((x) => x <= 0)) under.push(...t);
      else {
        // the corner that is alone on its side goes first
        const k = [0, 1, 2].find(
          (j) =>
            Math.sign(d[j]) !== Math.sign(d[(j + 1) % 3]) &&
            Math.sign(d[j]) !== Math.sign(d[(j + 2) % 3]),
        );
        if (k === undefined) {
          (d[0] + d[1] + d[2] > 0 ? over : under).push(...t);
          continue;
        }
        const [a, b, c] = [t[k], t[(k + 1) % 3], t[(k + 2) % 3]];
        const [da, db, dc] = [d[k], d[(k + 1) % 3], d[(k + 2) % 3]];
        const on = (q, dq) => ({
          p: a.p.clone().lerp(q.p, da / (da - dq)),
          n: a.n,
          c: a.c,
        });
        const ab = on(b, db);
        const ac = on(c, dc);
        const [alone, both] = da > 0 ? [over, under] : [under, over];
        alone.push(a, ab, ac);
        both.push(ab, b, c, ab, c, ac);
        edge.push(ab.p, ac.p);
      }
    }
    if (edge.length > 5) {
      // close both ends: round their middle, in order
      const mid = new V();
      for (const q of edge) mid.addScaledVector(q, 1 / edge.length);
      const round = edge
        .map((q) => {
          const x = q.clone().sub(mid);
          return { q, a: Math.atan2(x.dot(w), x.dot(u)) };
        })
        .sort((x, y) => x.a - y.a);
      const back = normal.clone().negate();
      round.forEach(({ q }, i) => {
        const next = round[(i + 1) % round.length].q;
        const c = PALE.map((x) => x * (0.82 + 0.36 * ((i * 0.618) % 1)));
        under.push(
          { p: mid, n: normal, c },
          { p: q, n: normal, c },
          { p: next, n: normal, c },
        );
        over.push(
          { p: mid, n: back, c },
          { p: next, n: back, c },
          { p: q, n: back, c },
        );
      });
    }
    if (over.length) front.push(over);
    if (under.length) behind.push(under);
  }
  return [front, behind];
}

/** Bundles as one mesh, its middle at zero. Returns that middle and its size. */
export function solid(parts) {
  const all = parts.flat();
  const box = new THREE.Box3().setFromPoints(all.map((v) => v.p));
  const mid = box.getCenter(new V());
  const half = box.getSize(new V()).multiplyScalar(0.5);
  const g = new THREE.BufferGeometry();
  const put = (name, size, f) =>
    g.setAttribute(
      name,
      new THREE.Float32BufferAttribute(all.flatMap(f), size),
    );
  put("position", 3, ({ p }) => [p.x - mid.x, p.y - mid.y, p.z - mid.z]);
  put("normal", 3, ({ n }) => [n.x, n.y, n.z]);
  put("color", 4, ({ c }) => [...c, 0]);
  return { g, mid, half };
}
