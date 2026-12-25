// The koi one can catch: one body, painted nine ways, and one thing that is
// no fish at all. Low poly like him, with a colour on every facet.
// Axes: x towards its nose, y up, z to its right; one long from nose to tail.
import * as THREE from "three";

const { Vector3: V } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// share of its length from the nose: half its width, its back, its belly
const BODY = [
  [0, 0.01, 0.002, -0.014],
  [0.022, 0.03, 0.022, -0.03],
  [0.06, 0.049, 0.045, -0.048],
  [0.105, 0.064, 0.066, -0.064],
  [0.16, 0.076, 0.085, -0.079],
  [0.23, 0.084, 0.1, -0.091],
  [0.31, 0.087, 0.107, -0.097],
  [0.39, 0.085, 0.106, -0.095],
  [0.47, 0.079, 0.099, -0.088],
  [0.55, 0.069, 0.087, -0.077],
  [0.63, 0.056, 0.073, -0.063],
  [0.7, 0.043, 0.06, -0.051],
  [0.76, 0.03, 0.049, -0.042],
  [0.81, 0.019, 0.043, -0.038],
];
const SIDES = 14;

const WHITE = [0.78, 0.75, 0.69];
const RED = [0.68, 0.045, 0.014];
const BLACK = [0.014, 0.014, 0.019];
const GOLD = [0.85, 0.47, 0.075, 0.55];

const dice = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
// a patch on its skin: where along the body, how far round (0 is the back)
const patch = (s, a, long, wide) => (x, w) =>
  ((x - s) / long) ** 2 + ((w - a) / wide) ** 2;
const patches = (list) => {
  const all = list.map((p) => patch(...p));
  return (x, w) => Math.min(...all.map((f) => f(x, w))) < 1;
};
const belly = (color, w) =>
  Math.abs(w) > 2.2 ? color.map((c, i) => (i < 3 ? c * 0.9 + 0.05 : c)) : color;

const REDS = patches([
  [0.12, 0.1, 0.075, 1.2],
  [0.35, -0.35, 0.1, 1.35],
  [0.62, 0.4, 0.085, 1.5],
]);
const REDS2 = patches([
  [0.13, -0.2, 0.08, 1.15],
  [0.42, 0.45, 0.13, 1.3],
  [0.7, -0.2, 0.06, 1.7],
]);
const SPOTS = patches([
  [0.25, 0.7, 0.035, 0.5],
  [0.34, -0.9, 0.03, 0.42],
  [0.5, 0.15, 0.04, 0.45],
  [0.58, -0.8, 0.028, 0.4],
  [0.71, 0.6, 0.03, 0.7],
]);
const INK = patches([
  [0.1, 0.9, 0.05, 1],
  [0.24, -0.6, 0.07, 0.9],
  [0.47, 0.3, 0.075, 1.6],
  [0.6, -1.2, 0.05, 1],
  [0.75, 0, 0.05, 2],
]);
const FLAMES = patches([
  [0.09, 0, 0.055, 1.6],
  [0.3, 0.7, 0.08, 1.2],
  [0.44, -0.9, 0.08, 1.2],
  [0.65, 0.3, 0.07, 1.7],
]);

/**
 * paint(x, w, k): a facet's colour. x: share of its length, w: how far round
 * from the back, -PI to PI, k: the facet's number round the body.
 * fin: the colour of its fins. often: how likely it is to come.
 */
export const KOI = [
  {
    id: "kohaku",
    name: "Kohaku",
    says: "White with red. Most people start with this one.",
    cm: [36, 66],
    often: 20,
    fin: WHITE,
    paint: (x, w) => (REDS(x, w) ? RED : belly(WHITE, w)),
  },
  {
    id: "sanke",
    name: "Sanke",
    says: "White, red, and a few drops of ink.",
    cm: [36, 68],
    often: 15,
    fin: WHITE,
    paint: (x, w) =>
      SPOTS(x, w) ? BLACK : REDS2(x, w) ? RED : belly(WHITE, w),
  },
  {
    id: "showa",
    name: "Showa",
    says: "The same three colours, but black came first.",
    cm: [40, 72],
    often: 12,
    fin: [0.42, 0.4, 0.38],
    paint: (x, w) =>
      INK(x, w) ? BLACK : REDS2(x, w) ? RED : x > 0.2 ? WHITE : BLACK,
  },
  {
    id: "asagi",
    name: "Asagi",
    says: "A blue net over its back, and fire under it.",
    cm: [34, 64],
    often: 12,
    fin: [0.6, 0.2, 0.09],
    paint: (x, w, k, j) =>
      Math.abs(w) > 1.55
        ? [0.68, 0.13, 0.03]
        : x < 0.13
          ? [0.42, 0.47, 0.5]
          : (k + j) % 2
            ? [0.1, 0.17, 0.26]
            : [0.23, 0.32, 0.42],
  },
  {
    id: "chagoi",
    name: "Chagoi",
    says: "The colour of tea. Said to be the friendliest of them all.",
    cm: [44, 78],
    often: 12,
    fin: [0.3, 0.17, 0.07],
    paint: (x, w, k, j) =>
      belly((k + j) % 2 ? [0.25, 0.135, 0.045] : [0.33, 0.19, 0.075], w),
  },
  {
    id: "utsuri",
    name: "Hi Utsuri",
    says: "Black and racing red. It knew what it was doing.",
    cm: [38, 70],
    often: 9,
    fin: [0.4, 0.045, 0.015],
    paint: (x, w) => (FLAMES(x, w) ? [0.74, 0.07, 0.012] : BLACK),
  },
  {
    id: "ogon",
    name: "Ogon",
    says: "One colour from nose to tail: gold.",
    cm: [36, 66],
    often: 8,
    fin: [0.8, 0.5, 0.14, 0.3],
    paint: (x, w) => (Math.abs(w) > 2.3 ? [0.85, 0.6, 0.24, 0.4] : GOLD),
  },
  {
    id: "tancho",
    name: "Tancho",
    says: "A single red sun on its head, like the crane it is named after.",
    cm: [36, 62],
    often: 6,
    fin: WHITE,
    paint: (x, w) =>
      ((x - 0.115) / 0.058) ** 2 + (w / 0.95) ** 2 < 1 ? RED : belly(WHITE, w),
  },
  {
    id: "karasu",
    name: "Karasu",
    says: "Named after the crow. Nobody saw it coming.",
    cm: [48, 82],
    often: 5,
    fin: [0.02, 0.02, 0.028],
    paint: (x, w) =>
      Math.abs(w) > 2.4 ? [0.1, 0.075, 0.06] : [0.017, 0.017, 0.026],
  },
  {
    id: "disk",
    name: "An old floppy disk",
    says: "The label says “final_final_2”. Better put it back.",
    cm: [9, 9],
    often: 3,
  },
];

/** Its shape and colours as triangles: { p: [three corners], n, c }. */
export function fish({ paint, fin }) {
  const r = dice(71);
  const list = [];
  const add = (a, b, c, color, n) => {
    n ??= new V().subVectors(b, a).cross(new V().subVectors(c, a)).normalize();
    const tone = 0.92 + r() * 0.16;
    list.push({
      p: [a, b, c],
      n,
      c: [...color.slice(0, 3).map((x) => x * tone), color[3] ?? 0.12],
    });
  };
  const at = (j, k) => {
    const [s, w, top, low] = BODY[j];
    const a = (k / SIDES) * Math.PI * 2;
    // a little fuller than an ellipse
    const x = Math.sin(a);
    const y = Math.cos(a);
    const full = 1 / (Math.abs(x) ** 2.35 + Math.abs(y) ** 2.35) ** (1 / 2.35);
    const mid = (top + low) / 2;
    return new V(0.5 - s, mid + y * full * ((top - low) / 2), x * full * w);
  };
  for (let j = 0; j < BODY.length - 1; j++)
    for (let k = 0; k < SIDES; k++) {
      const [a, b, c, d] = [
        at(j, k),
        at(j, k + 1),
        at(j + 1, k + 1),
        at(j + 1, k),
      ];
      const x = (BODY[j][0] + BODY[j + 1][0]) / 2;
      let w = ((k + 0.5) / SIDES) * Math.PI * 2;
      if (w > Math.PI) w -= Math.PI * 2;
      const color = paint(x, w, k, j);
      add(a, c, b, color);
      add(a, d, c, paint(x + 0.012, w, k, j));
    }
  // its nose
  const nose = new V(0.508, -0.007, 0);
  for (let k = 0; k < SIDES; k++)
    add(nose, at(0, k), at(0, k + 1), paint(0.02, 0, k, 0));

  // fins: ribs from a root to an edge, lighter outside
  const web = (roots, tips, color, n) => {
    for (let i = 0; i < roots.length - 1; i++) {
      const inner = color.map((x, q) => (q < 3 ? x * 0.82 : x));
      const outer = color.map((x, q) => (q < 3 ? x * 0.7 + 0.16 : x));
      add(roots[i], tips[i], roots[i + 1], inner, n);
      add(tips[i], tips[i + 1], roots[i + 1], outer, n);
    }
  };
  const v = (s, y, z = 0) => new V(0.5 - s, y, z);
  const side = new V(0, 0, 1);
  // tail
  web(
    [
      v(0.8, 0.043),
      v(0.812, 0.022),
      v(0.816, 0.003),
      v(0.812, -0.018),
      v(0.8, -0.038),
    ],
    [
      v(1.0, 0.142),
      v(0.985, 0.075),
      v(0.925, 0.006),
      v(0.97, -0.066),
      v(0.98, -0.128),
    ],
    fin,
    side,
  );
  // back
  web(
    [
      v(0.3, 0.106),
      v(0.38, 0.106),
      v(0.46, 0.1),
      v(0.54, 0.088),
      v(0.61, 0.076),
    ],
    [
      v(0.345, 0.172),
      v(0.42, 0.162),
      v(0.5, 0.144),
      v(0.575, 0.124),
      v(0.635, 0.1),
    ],
    fin,
    side,
  );
  // under the tail
  web(
    [v(0.62, -0.064), v(0.66, -0.057), v(0.7, -0.051)],
    [v(0.675, -0.122), v(0.7, -0.112), v(0.722, -0.09)],
    fin,
    side,
  );
  for (const s of [1, -1]) {
    // the pair behind its head, and the smaller pair under its belly
    const n = new V(0.2, 0.92, -0.35 * s).normalize();
    web(
      [
        v(0.165, -0.04, 0.07 * s),
        v(0.185, -0.047, 0.073 * s),
        v(0.205, -0.054, 0.074 * s),
      ],
      [
        v(0.225, -0.078, 0.168 * s),
        v(0.262, -0.09, 0.158 * s),
        v(0.282, -0.092, 0.122 * s),
      ],
      fin,
      n,
    );
    web(
      [
        v(0.43, -0.075, 0.046 * s),
        v(0.455, -0.077, 0.044 * s),
        v(0.475, -0.075, 0.04 * s),
      ],
      [
        v(0.475, -0.118, 0.088 * s),
        v(0.503, -0.121, 0.08 * s),
        v(0.516, -0.112, 0.056 * s),
      ],
      fin,
      n,
    );
    // two threads at its mouth
    add(
      v(0.018, -0.022, 0.024 * s),
      v(0.03, -0.024, 0.03 * s),
      v(0.028, -0.056, 0.043 * s),
      paint(0.03, 2.8, 5, 0),
    );
    // eyes: a pale ring, and dark in it
    const e = v(0.077, 0.014, 0.0565 * s);
    const out = new V(0.32, 0.1, s).normalize();
    const up = new V(0, 1, 0).addScaledVector(out, -out.y).normalize();
    const to = new V().crossVectors(up, out);
    const ring = (radius, far, color) => {
      const rim = Array.from({ length: 7 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2;
        return e
          .clone()
          .addScaledVector(up, Math.cos(a) * radius)
          .addScaledVector(to, Math.sin(a) * radius)
          .addScaledVector(out, far * 0.4);
      });
      const top = e.clone().addScaledVector(out, far);
      for (let i = 0; i < 6; i++) add(top, rim[i], rim[i + 1], color, out);
    };
    ring(0.0145, 0.005, [0.62, 0.52, 0.36]);
    ring(0.0095, 0.0085, [0.006, 0.006, 0.008, 0.5]);
  }
  return list;
}

/** The thing that is no fish: three and a half inches. */
export function disk() {
  const list = [];
  const box = ([x, y, z], [w, h, d], color) => {
    for (const axis of [0, 1, 2])
      for (const s of [1, -1]) {
        const n = new V().setComponent(axis, s);
        const u = new V().setComponent((axis + 1) % 3, 1);
        const t = new V().crossVectors(n, u);
        const half = new V(w / 2, h / 2, d / 2);
        const q = (a, b) =>
          new V(x, y, z).add(
            n
              .clone()
              .addScaledVector(u, a)
              .addScaledVector(t, b)
              .multiply(half),
          );
        const c = [...color, color[3] ?? 0.1].slice(0, 4);
        list.push(
          { p: [q(-1, -1), q(1, -1), q(1, 1)], n, c },
          { p: [q(-1, -1), q(1, 1), q(-1, 1)], n, c },
        );
      }
  };
  box([0, 0, 0], [0.9, 0.94, 0.045], [0.02, 0.022, 0.03]);
  box([0.05, 0.3, 0], [0.44, 0.3, 0.056], [0.55, 0.56, 0.58, 0.9]);
  box([0.13, 0.3, 0], [0.1, 0.22, 0.06], [0.015, 0.015, 0.02]);
  box([0, -0.2, 0], [0.7, 0.46, 0.05], [0.72, 0.68, 0.58]);
  for (const y of [-0.08, -0.17, -0.26, -0.35])
    box([0, y, 0], [0.58, 0.012, 0.053], [0.35, 0.05, 0.03]);
  return list;
}

/** Triangles as a geometry. */
export function solid(list, scale = 1) {
  const g = new THREE.BufferGeometry();
  const put = (name, size, f) =>
    g.setAttribute(
      name,
      new THREE.Float32BufferAttribute(list.flatMap(f), size),
    );
  put("position", 3, ({ p }) =>
    p.flatMap((q) => [q.x * scale, q.y * scale, q.z * scale]),
  );
  put("normal", 3, ({ n }) => [0, 1, 2].flatMap(() => [n.x, n.y, n.z]));
  put("color", 4, ({ c }) => [0, 1, 2].flatMap(() => c));
  return g;
}

/** Which one comes: rare ones rather further out. far: 0 to 1. */
export function pick(far, r = Math.random) {
  const w = KOI.map((k) => k.often + clamp(far, 0, 1) * (10 - k.often) * 0.55);
  let x = r() * w.reduce((a, b) => a + b, 0);
  const i = w.findIndex((v) => (x -= v) < 0);
  const kind = KOI[Math.max(0, i)];
  const [a, b] = kind.cm;
  return { kind, cm: Math.round(a + (b - a) * r() ** (1.5 - 0.5 * far)) };
}
