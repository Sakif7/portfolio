// What one can win at the shooting stall: small things on three shelves. A
// cork that hits one tips it over, or only pushes it back a little.
import * as THREE from "three";
import { Shapes } from "./shapes.mjs";
import { live } from "./things.mjs";

const { Vector3: V, Matrix4: M4, Quaternion, Euler } = THREE;
const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const RED = [0.5, 0.016, 0.012];
const DEEP = [0.2, 0.008, 0.008];
const BLACK = [0.014, 0.013, 0.015];
const PALE = [0.74, 0.66, 0.54];
const WHITE = [0.8, 0.77, 0.72];
const GOLD = [0.72, 0.42, 0.09, 1];
const STEEL = [0.42, 0.44, 0.48, 1];
const WOOD = [0.36, 0.2, 0.085];
const BLUE = [0.025, 0.1, 0.33];
const GREEN = [0.03, 0.2, 0.11];
const YELLOW = [0.72, 0.4, 0.04];
const ORANGE = [0.62, 0.19, 0.025];
const PINK = [0.6, 0.12, 0.16];

/** A round thing: middle, half its sizes, and what colour it has where. */
function ball(s, [cx, cy, cz], [a, b, c], paint, rows = 14, cols = 22) {
  const at = (i, k) => {
    const t = (i / rows) * Math.PI;
    const u = (k / cols) * TAU;
    return new V(
      Math.sin(t) * Math.sin(u),
      Math.cos(t),
      Math.sin(t) * Math.cos(u),
    );
  };
  for (let i = 0; i < rows; i++)
    for (let k = 0; k < cols; k++) {
      const q = [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)];
      const mid = at(i + 0.5, k + 0.5);
      s.put(
        q.map((v) => [cx + v.x * a, cy + v.y * b, cz + v.z * c]),
        q.map((v) => [v.x / a, v.y / b, v.z / c]),
        typeof paint === "function" ? paint(mid.x, mid.y, mid.z) : paint,
        [
          [0, 1, 2],
          [0, 2, 3],
        ],
      );
    }
}
/** A flat piece on a front: corners as [x, y] and how far out it lies. */
function flat(s, points, z, color) {
  s.put(
    points.map(([x, y]) => [x, y, z]),
    [0, 0, 1],
    color,
    points.slice(2).map((_, i) => [0, i + 1, i + 2]),
  );
}
/** A piece of pressed tin: from one rectangle, wide and deep, to another one higher up. */
function wedge(s, [x, y, z], [w, d], [x2, y2, z2], [w2, d2], color) {
  const round = [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0.5, 0.5],
    [-0.5, 0.5],
  ];
  const low = round.map(([a, b]) => new V(x + a * w, y, z + b * d));
  const high = round.map(([a, b]) => new V(x2 + a * w2, y2, z2 + b * d2));
  const mid = new V((x + x2) / 2, (y + y2) / 2, (z + z2) / 2);
  const sides = round.map((_, i) => {
    const j = (i + 1) % 4;
    return [low[i], low[j], high[j], high[i]];
  });
  for (const q of [low, high, ...sides]) {
    const [a, b, c, e] = q;
    const n = c.clone().sub(a).cross(e.clone().sub(b));
    if (n.lengthSq() < 1e-16) continue;
    // whichever way round it was told, it looks away from the middle
    if (n.dot(a.clone().add(c).add(b).add(e).divideScalar(4).sub(mid)) < 0) {
      q.reverse();
      n.negate();
    }
    s.put(
      q.map((v) => v.toArray()),
      n.normalize().toArray(),
      color,
      [
        [0, 1, 2],
        [0, 2, 3],
      ],
    );
  }
}
/** The same along any line, square, from so wide to so wide. */
function rod(s, from, to, w, w2, color) {
  const [a, b] = [new V(...from), new V(...to)];
  const way = b.clone().sub(a);
  s.at(
    new M4().compose(
      a,
      new Quaternion().setFromUnitVectors(
        new V(0, 1, 0),
        way.clone().normalize(),
      ),
      new V(1, 1, 1),
    ),
  );
  wedge(s, [0, 0, 0], [w, w], [0, way.length(), 0], [w2, w2], color);
  s.at(new M4());
}
const disc = (x, y, r, n = 14) =>
  Array.from({ length: n }, (_, k) => [
    x + Math.cos((k / n) * TAU) * r,
    y + Math.sin((k / n) * TAU) * r,
  ]);
const cone = (s, [x, y, z], r, h, color, n = 6, lean = 0) => {
  for (let k = 0; k < n; k++) {
    const [a, b] = [(k / n) * TAU, ((k + 1) / n) * TAU];
    const p = [
      [x + Math.cos(a) * r, y, z + Math.sin(a) * r],
      [x + Math.cos(b) * r, y, z + Math.sin(b) * r],
      [x + lean, y + h, z],
    ];
    const m = (a + b) / 2;
    s.put(p, [Math.cos(m), 0.5, Math.sin(m)], color, [[0, 2, 1]]);
  }
};

/** Every kind: how wide, how deep, how high, how heavy, and its shape. */
const KINDS = {
  daruma: {
    name: "A daruma",
    size: [0.17, 0.16, 0.185],
    heavy: 1.15,
    make(s) {
      ball(
        s,
        [0, 0.092, 0],
        [0.086, 0.095, 0.082],
        (x, y, z) => {
          const f = z > 0.35;
          const e = Math.hypot(Math.abs(x) - 0.27, (y - 0.36) * 1.15);
          if (f && e < 0.19) return e < 0.085 ? BLACK : WHITE;
          if (f && Math.hypot(x * 0.95, (y - 0.3) * 1.2) < 0.6)
            return y < 0 && Math.abs(x) < 0.17 && y > -0.12
              ? RED
              : Math.abs(y - 0.62) < 0.07 && Math.abs(x) > 0.12
                ? BLACK
                : PALE;
          if (f && Math.abs(x) < 0.3 && y < -0.32 && y > -0.75)
            return Math.abs(Math.abs(x) - 0.16) < 0.055 ? GOLD : RED;
          return y < -0.86 ? BLACK : RED;
        },
        22,
        36,
      );
    },
  },
  cat: {
    name: "A lucky cat",
    size: [0.17, 0.14, 0.26],
    heavy: 1.7,
    make(s) {
      ball(s, [0, 0.082, 0], [0.076, 0.09, 0.066], (x, y, z) =>
        z > 0.75 && Math.abs(x) < 0.4 && y > -0.35 && y < 0.35 ? GOLD : WHITE,
      );
      ball(
        s,
        [0, 0.193, 0.006],
        [0.066, 0.055, 0.056],
        (x, y, z) => {
          if (z > 0.6) {
            if (
              Math.abs(Math.abs(x) - 0.36) < 0.13 &&
              Math.abs(y - 0.12) < 0.07
            )
              return BLACK;
            if (Math.abs(x) < 0.09 && Math.abs(y + 0.13) < 0.08) return PINK;
          }
          return x > 0.35 && y > 0.3 ? ORANGE : WHITE;
        },
        18,
        30,
      );
      for (const k of [-1, 1]) {
        cone(s, [k * 0.039, 0.228, 0], 0.021, 0.036, k > 0 ? ORANGE : WHITE);
        ball(s, [k * 0.036, 0.012, 0.045], [0.022, 0.014, 0.024], WHITE, 6, 10);
      }
      // the paw that calls one in
      ball(
        s,
        [-0.07, 0.2, 0.02],
        [0.018, 0.043, 0.02],
        (x, y) => (y > 0.72 ? PINK : WHITE),
        8,
        12,
      );
      s.turn(
        [
          [0.05, 0.143, RED],
          [0.054, 0.15, RED],
          [0.05, 0.157, RED],
        ],
        18,
        RED,
      );
      ball(s, [0, 0.141, 0.056], [0.012, 0.012, 0.012], GOLD, 8, 12);
    },
  },
  kokeshi: {
    name: "A wooden doll",
    size: [0.09, 0.09, 0.23],
    heavy: 0.75,
    make(s) {
      s.turn(
        [
          [0.036, 0, WOOD],
          [0.037, 0.02, RED],
          [0.0365, 0.024, RED],
          [0.0365, 0.024, PALE],
          [0.034, 0.075, PALE],
          [0.034, 0.075, RED],
          [0.033, 0.085, RED],
          [0.033, 0.085, PALE],
          [0.029, 0.125, PALE],
          [0.029, 0.125, BLACK],
          [0.026, 0.135, BLACK],
          [0.018, 0.143, PALE],
        ],
        20,
        PALE,
        { closed: true },
      );
      for (const [x, y] of [
        [0, 0.05],
        [-0.012, 0.062],
        [0.012, 0.062],
        [0, 0.104],
      ])
        flat(s, disc(x, y, 0.007, 8), 0.0372, RED);
      ball(
        s,
        [0, 0.182, 0],
        [0.044, 0.046, 0.043],
        (x, y, z) => {
          if (y > 0.5 || z < -0.05 || (Math.abs(x) > 0.75 && y > -0.2))
            return BLACK;
          if (z > 0.4) {
            if (
              Math.abs(Math.abs(x) - 0.33) < 0.13 &&
              Math.abs(y - 0.02) < 0.05
            )
              return BLACK;
            if (Math.abs(x) < 0.07 && Math.abs(y + 0.33) < 0.06) return RED;
          }
          return PALE;
        },
        20,
        32,
      );
    },
  },
  bottle: {
    name: "A bottle of lemonade",
    size: [0.07, 0.07, 0.22],
    heavy: 0.8,
    shine: 0.9,
    make(s) {
      const glass = [0.03, 0.2, 0.24];
      s.turn(
        [
          [0.028, 0, glass],
          [0.031, 0.006, glass],
          [0.031, 0.11, glass],
          [0.029, 0.125, glass],
          [0.018, 0.137, glass],
          [0.018, 0.147, glass],
          [0.024, 0.158, glass],
          [0.023, 0.18, glass],
          [0.0155, 0.196, glass],
          [0.0155, 0.202, glass],
          [0.0185, 0.203, BLUE],
          [0.0185, 0.218, BLUE],
          [0.001, 0.219, BLUE],
        ],
        20,
        glass,
      );
      s.turn(
        [
          [0.0316, 0.03, WHITE],
          [0.0316, 0.092, WHITE],
        ],
        20,
        WHITE,
      );
      flat(s, disc(0, 0.061, 0.018, 16), 0.0325, RED);
    },
  },
  balloon: {
    name: "A paper balloon",
    size: [0.16, 0.16, 0.16],
    heavy: 0.35,
    make(s) {
      const c = [RED, WHITE, YELLOW, WHITE, BLUE, WHITE, GREEN, WHITE];
      ball(
        s,
        [0, 0.079, 0],
        [0.081, 0.079, 0.081],
        (x, y, z) => {
          if (Math.abs(y) > 0.93) return WHITE;
          const a = Math.atan2(x, z) / TAU + 1;
          return c[Math.floor(a * 8) % 8];
        },
        16,
        32,
      );
    },
  },
  tin: {
    name: "A tin of sweets",
    size: [0.11, 0.11, 0.13],
    heavy: 0.9,
    shine: 0.5,
    make(s) {
      s.turn(
        [
          [0.052, 0, GOLD],
          [0.053, 0.004, GOLD],
          [0.053, 0.012, GOLD],
          [0.053, 0.012, GREEN],
          [0.053, 0.098, GREEN],
          [0.053, 0.098, GOLD],
          [0.0545, 0.1, GOLD],
          [0.0545, 0.122, GOLD],
          [0.05, 0.127, GOLD],
          [0.001, 0.1275, GOLD],
        ],
        26,
        GREEN,
      );
      flat(s, disc(0, 0.055, 0.03, 18), 0.0535, PALE);
      for (const k of [0, 1, 2]) {
        const a = (k / 3) * TAU + Math.PI / 2;
        flat(
          s,
          disc(Math.cos(a) * 0.012, 0.055 + Math.sin(a) * 0.012, 0.01, 10),
          0.0542,
          RED,
        );
      }
    },
  },
  caramel: {
    name: "A box of caramels",
    size: [0.085, 0.034, 0.115],
    heavy: 0.4,
    make(s, k = 0) {
      const c = k ? RED : YELLOW;
      s.box([0, 0.0575, 0], [0.083, 0.115, 0.032], c);
      flat(
        s,
        [
          [-0.0415, 0.018],
          [0.0415, 0.044],
          [0.0415, 0.066],
          [-0.0415, 0.04],
        ],
        0.0165,
        WHITE,
      );
      flat(s, disc(0.004, 0.084, 0.019, 14), 0.0166, k ? GOLD : RED);
      flat(s, disc(0.004, 0.084, 0.011, 12), 0.0169, WHITE);
    },
  },
  top: {
    name: "A spinning top",
    size: [0.13, 0.13, 0.12],
    heavy: 0.7,
    shine: 0.4,
    make(s) {
      s.turn(
        [
          [0.002, 0, STEEL],
          [0.008, 0.014, STEEL],
          [0.014, 0.016, WOOD],
          [0.057, 0.046, RED],
          [0.062, 0.056, RED],
          [0.061, 0.064, BLACK],
          [0.047, 0.07, BLACK],
          [0.047, 0.07, GOLD],
          [0.036, 0.074, GOLD],
          [0.036, 0.074, RED],
          [0.014, 0.08, RED],
          [0.009, 0.084, WOOD],
          [0.009, 0.112, WOOD],
          [0.001, 0.115, WOOD],
        ],
        28,
        RED,
      );
    },
  },
  rattle: {
    name: "A rattle drum",
    size: [0.15, 0.06, 0.25],
    heavy: 0.6,
    make(s) {
      s.box([0, 0.012, 0], [0.07, 0.024, 0.05], BLACK);
      s.box([0, 0.075, 0], [0.012, 0.12, 0.012], WOOD);
      s.at(new M4().makeRotationX(Math.PI / 2).setPosition(0, 0.18, 0));
      s.turn(
        [
          [0.052, -0.021, PALE],
          [0.056, -0.019, RED],
          [0.058, 0, RED],
          [0.056, 0.019, RED],
          [0.052, 0.021, PALE],
        ],
        24,
        RED,
        { closed: true },
      );
      s.at(new M4());
      for (const [r, c] of [
        [0.034, RED],
        [0.025, PALE],
        [0.015, BLACK],
      ])
        flat(s, disc(0, 0.18, r, 18), 0.0216 + (0.04 - r) * 0.02, c);
      for (const k of [-1, 1]) {
        s.box([k * 0.064, 0.166, 0], [0.002, 0.03, 0.002], WOOD);
        ball(s, [k * 0.064, 0.148, 0], [0.008, 0.008, 0.008], RED, 6, 10);
      }
    },
  },
  fox: {
    name: "A fox to hug",
    size: [0.2, 0.17, 0.22],
    heavy: 0.9,
    make(s) {
      ball(s, [0, 0.075, 0], [0.072, 0.078, 0.066], (x, y, z) =>
        z > 0.45 && Math.abs(x) < 0.52 ? WHITE : ORANGE,
      );
      ball(
        s,
        [0, 0.158, 0.014],
        [0.064, 0.05, 0.056],
        (x, y, z) => {
          if (
            z > 0.45 &&
            y > -0.05 &&
            y < 0.2 &&
            Math.abs(Math.abs(x) - 0.4) < 0.1
          )
            return BLACK;
          return y < -0.05 && z > 0.1 ? WHITE : ORANGE;
        },
        16,
        26,
      );
      ball(
        s,
        [0, 0.146, 0.066],
        [0.02, 0.016, 0.03],
        (x, y, z) => (z > 0.8 ? BLACK : WHITE),
        8,
        12,
      );
      for (const k of [-1, 1]) {
        cone(s, [k * 0.04, 0.19, 0.006], 0.023, 0.05, ORANGE, 6, k * 0.008);
        ball(s, [k * 0.042, 0.02, 0.05], [0.022, 0.02, 0.03], ORANGE, 8, 12);
        ball(
          s,
          [k * 0.055, 0.085, 0.036],
          [0.015, 0.032, 0.016],
          ORANGE,
          8,
          10,
        );
      }
      ball(s, [0.075, 0.075, -0.04], [0.032, 0.062, 0.034], (x, y) =>
        y > 0.35 ? WHITE : ORANGE,
      );
    },
  },
  robot: {
    name: "A Kuro-Oni of tin",
    size: [0.2, 0.12, 0.3],
    heavy: 1.8,
    shine: 0.55,
    // the big machine from the hall, stamped out of tin, with a key to wind it up
    make(s) {
      const dark = [0.022, 0.023, 0.028, 0.45];
      const ice = [0.4, 0.415, 0.49, 0.35];
      const red = [0.42, 0.006, 0.01, 0.35];
      const eye = [1, 0.09, 0.05];
      const none = [0, 0];
      for (const k of [-1, 1]) {
        // a foot with claws, a shin with a blade for a knee, a thigh
        wedge(
          s,
          [k * 0.047, 0, 0.006],
          [0.036, 0.078],
          [k * 0.045, 0.026, -0.004],
          [0.022, 0.034],
          dark,
        );
        for (const o of [-1, 1])
          wedge(
            s,
            [k * 0.047 + o * 0.01, 0, 0.046],
            [0.012, 0.012],
            [k * 0.047 + o * 0.013, 0.003, 0.066],
            none,
            red,
          );
        wedge(
          s,
          [k * 0.047, 0.006, -0.03],
          [0.012, 0.014],
          [k * 0.047, 0.026, -0.05],
          none,
          red,
        );
        wedge(
          s,
          [k * 0.045, 0.022, -0.002],
          [0.02, 0.024],
          [k * 0.041, 0.1, 0.002],
          [0.034, 0.038],
          ice,
        );
        wedge(
          s,
          [k * 0.045, 0.026, 0.012],
          [0.013, 0.008],
          [k * 0.042, 0.106, 0.023],
          [0.022, 0.01],
          dark,
        );
        wedge(
          s,
          [k * 0.045, 0.036, 0.0185],
          [0.004, 0.003],
          [k * 0.0425, 0.088, 0.0265],
          [0.004, 0.003],
          red,
        );
        wedge(
          s,
          [k * 0.041, 0.095, 0.018],
          [0.026, 0.02],
          [k * 0.041, 0.13, 0.028],
          [0.002, 0.004],
          red,
        );
        wedge(
          s,
          [k * 0.039, 0.096, -0.002],
          [0.024, 0.028],
          [k * 0.03, 0.152, 0],
          [0.028, 0.032],
          dark,
        );
        wedge(
          s,
          [k * 0.048, 0.106, 0],
          [0.01, 0.026],
          [k * 0.043, 0.15, 0],
          [0.016, 0.034],
          ice,
        );
        // plates round its hips
        wedge(
          s,
          [k * 0.019, 0.116, 0.024],
          [0.004, 0.003],
          [k * 0.016, 0.162, 0.019],
          [0.022, 0.007],
          red,
        );
        wedge(
          s,
          [k * 0.066, 0.108, -0.004],
          [0.003, 0.012],
          [k * 0.043, 0.164, -0.002],
          [0.012, 0.034],
          ice,
        );
        // its chest, its shoulders with their blades, its arms
        wedge(
          s,
          [k * 0.027, 0.209, 0.026],
          [0.028, 0.009],
          [k * 0.033, 0.236, 0.012],
          [0.032, 0.018],
          ice,
        );
        wedge(
          s,
          [k * 0.07, 0.204, 0],
          [0.022, 0.034],
          [k * 0.068, 0.24, -0.002],
          [0.04, 0.05],
          ice,
        );
        wedge(
          s,
          [k * 0.079, 0.214, -0.006],
          [0.018, 0.044],
          [k * 0.099, 0.272, -0.016],
          none,
          red,
        );
        wedge(
          s,
          [k * 0.08, 0.166, 0],
          [0.015, 0.017],
          [k * 0.074, 0.206, 0],
          [0.019, 0.021],
          dark,
        );
        wedge(
          s,
          [k * 0.086, 0.158, -0.01],
          [0.012, 0.014],
          [k * 0.094, 0.192, -0.034],
          none,
          red,
        );
        // two barrels over its back
        rod(
          s,
          [k * 0.024, 0.2, -0.032],
          [k * 0.032, 0.262, -0.03],
          0.013,
          0.01,
          dark,
        );
        rod(
          s,
          [k * 0.032, 0.262, -0.03],
          [k * 0.033, 0.272, -0.0297],
          0.013,
          0.013,
          ice,
        );
        // its head: cheeks, eyes, a brow like wings, and horns
        wedge(
          s,
          [k * 0.0115, 0.243, 0.0145],
          [0.006, 0.006],
          [k * 0.0165, 0.2555, 0.012],
          [0.008, 0.013],
          ice,
        );
        wedge(
          s,
          [k * 0.0075, 0.2545, 0.0213],
          [0.01, 0.002],
          [k * 0.0095, 0.2588, 0.0208],
          [0.013, 0.002],
          eye,
        );
        wedge(
          s,
          [k * 0.009, 0.2585, 0.0205],
          [0.016, 0.006],
          [k * 0.021, 0.27, 0.011],
          [0.01, 0.014],
          dark,
        );
        wedge(
          s,
          [k * 0.018, 0.264, 0.001],
          [0.009, 0.011],
          [k * 0.037, 0.303, -0.01],
          none,
          red,
        );
      }
      wedge(
        s,
        [0, 0.14, 0],
        [0.024, 0.03],
        [0, 0.166, 0],
        [0.056, 0.034],
        dark,
      );
      wedge(
        s,
        [0, 0.162, 0],
        [0.024, 0.024],
        [0, 0.188, 0],
        [0.03, 0.028],
        dark,
      );
      wedge(
        s,
        [0, 0.182, 0.002],
        [0.044, 0.036],
        [0, 0.226, 0],
        [0.084, 0.052],
        dark,
      );
      wedge(
        s,
        [0, 0.226, 0],
        [0.084, 0.052],
        [0, 0.238, -0.004],
        [0.046, 0.034],
        dark,
      );
      // the mouth in its chest
      wedge(
        s,
        [0, 0.185, 0.0205],
        [0.034, 0.004],
        [0, 0.209, 0.0265],
        [0.056, 0.004],
        red,
      );
      for (let i = -2; i <= 2; i++) {
        wedge(
          s,
          [i * 0.0108, 0.1965, 0.0265],
          none,
          [i * 0.0112, 0.209, 0.0285],
          [0.0095, 0.003],
          ice,
        );
        if (i < 2)
          wedge(
            s,
            [i * 0.0095 + 0.0048, 0.1845, 0.0225],
            [0.0085, 0.003],
            [i * 0.0095 + 0.0048, 0.1955, 0.0262],
            none,
            ice,
          );
      }
      wedge(
        s,
        [0, 0.232, 0],
        [0.016, 0.016],
        [0, 0.248, 0],
        [0.016, 0.016],
        dark,
      );
      wedge(
        s,
        [0, 0.238, 0.0125],
        [0.004, 0.008],
        [0, 0.263, 0.002],
        [0.034, 0.036],
        dark,
      );
      wedge(
        s,
        [0, 0.262, 0.001],
        [0.034, 0.038],
        [0, 0.2765, -0.005],
        [0.014, 0.02],
        ice,
      );
      wedge(
        s,
        [0, 0.27, 0.004],
        [0.004, 0.014],
        [0, 0.297, -0.006],
        none,
        dark,
      );
      // its left hand is a claw, the right one holds its sword
      wedge(
        s,
        [0.088, 0.114, 0.008],
        [0.015, 0.018],
        [0.083, 0.17, 0],
        [0.024, 0.026],
        ice,
      );
      wedge(
        s,
        [0.088, 0.1, 0.01],
        [0.012, 0.016],
        [0.088, 0.116, 0.008],
        [0.016, 0.02],
        dark,
      );
      for (const o of [-1, 0, 1])
        wedge(
          s,
          [0.087 + o * 0.007, 0.08, 0.018],
          none,
          [0.088 + o * 0.005, 0.102, 0.012],
          [0.005, 0.006],
          red,
        );
      rod(s, [-0.084, 0.17, -0.006], [-0.089, 0.158, 0.034], 0.024, 0.015, ice);
      s.box([-0.09, 0.157, 0.042], [0.016, 0.018, 0.016], dark);
      // a blade as wide as its leg, the point on the ground
      wedge(
        s,
        [-0.09, 0, 0.05],
        [0.004, 0.003],
        [-0.09, 0.026, 0.049],
        [0.034, 0.006],
        dark,
      );
      wedge(
        s,
        [-0.09, 0.026, 0.049],
        [0.034, 0.006],
        [-0.09, 0.126, 0.044],
        [0.03, 0.008],
        dark,
      );
      wedge(
        s,
        [-0.09, 0.02, 0.0525],
        [0.004, 0.002],
        [-0.09, 0.12, 0.0483],
        [0.006, 0.002],
        red,
      );
      wedge(
        s,
        [-0.09, 0.126, 0.044],
        [0.044, 0.012],
        [-0.09, 0.135, 0.0435],
        [0.036, 0.012],
        ice,
      );
      wedge(
        s,
        [-0.09, 0.135, 0.0435],
        [0.008, 0.008],
        [-0.09, 0.186, 0.041],
        [0.008, 0.008],
        dark,
      );
      s.box([-0.09, 0.189, 0.041], [0.012, 0.007, 0.012], red);
      // its tail comes round to the side
      const tail = [
        [0, 0.15, -0.014],
        [0.004, 0.128, -0.04],
        [0.012, 0.094, -0.055],
        [0.026, 0.058, -0.056],
        [0.046, 0.034, -0.05],
        [0.066, 0.03, -0.044],
      ];
      tail.slice(1).forEach((to, i) => {
        const w = 0.017 - 0.0022 * i;
        rod(s, tail[i], to, w, w - 0.003, i % 2 ? ice : dark);
      });
      rod(s, tail.at(-1), [0.096, 0.044, -0.034], 0.013, 0, red);
      // and the key
      rod(s, [0, 0.206, -0.024], [0, 0.206, -0.05], 0.007, 0.007, GOLD);
      for (const k of [-1, 1])
        s.box([k * 0.0115, 0.206, -0.053], [0.017, 0.024, 0.005], GOLD);
    },
  },
  kit: {
    name: "A model kit",
    size: [0.31, 0.09, 0.2],
    heavy: 1.5,
    make(s) {
      s.box([0, 0.1, 0], [0.31, 0.2, 0.085], BLACK);
      const z = 0.0432;
      flat(
        s,
        [
          [-0.155, 0],
          [0.02, 0],
          [0.155, 0.2],
          [-0.02, 0.2],
        ],
        z,
        DEEP,
      );
      flat(
        s,
        [
          [-0.06, 0],
          [-0.02, 0],
          [0.115, 0.2],
          [0.075, 0.2],
        ],
        z + 0.0004,
        RED,
      );
      // the head of Kuro-Oni in the half dark: told from the point of its chin
      // up, in a third of what it measures
      const h = z + 0.0009;
      const show = (points, color, layer = 0, k = 0.5e-3) => {
        const own = points.map(([x, y]) => [x * k, 0.014 + y * k]);
        const out = h + 0.0002 * layer;
        flat(s, own, out, color);
        flat(s, own.map(([x, y]) => [-x, y]).reverse(), out, color);
      };
      const [night, edge] = [
        [0.02, 0.021, 0.026],
        [0.085, 0.09, 0.105],
      ];
      const [ice, shade] = [
        [0.5, 0.52, 0.6],
        [0.2, 0.21, 0.25],
      ];
      const [blood, light] = [
        [0.42, 0.006, 0.01],
        [1, 0.12, 0.06],
      ];
      // what lies behind everything
      show(
        [
          [0, 2],
          [20, 42],
          [66, 80],
          [96, 150],
          [92, 200],
          [66, 255],
          [30, 284],
          [0, 288],
        ],
        night,
      );
      show(
        [
          [86, 226],
          [118, 188],
          [132, 248],
          [158, 343],
          [98, 248],
        ],
        blood,
        1,
      );
      show(
        [
          [0, 236],
          [6, 236],
          [9, 285],
          [0, 347],
        ],
        edge,
        1,
      );
      // the plates over its brow
      show(
        [
          [5, 270],
          [36, 276],
          [30, 240],
          [8, 262],
        ],
        shade,
        1,
      );
      show(
        [
          [40, 274],
          [68, 250],
          [72, 222],
          [44, 206],
          [34, 238],
        ],
        shade,
        1,
      );
      show(
        [
          [0, 264],
          [28, 236],
          [31, 202],
          [0, 150],
        ],
        ice,
        2,
      );
      // the brow itself, like two wings
      show(
        [
          [124, 238],
          [104, 188],
          [12, 142],
          [0, 138],
          [0, 150],
          [17, 172],
          [36, 201],
        ],
        edge,
        2,
      );
      show(
        [
          [116, 228],
          [102, 194],
          [14, 149],
          [4, 146],
          [18, 166],
          [38, 194],
        ],
        night,
        3,
      );
      // eyes, cheeks, and the lights in them
      show(
        [
          [13, 134],
          [54, 153],
          [50, 138],
          [24, 128],
        ],
        light,
        3,
      );
      show(
        [
          [82, 146],
          [52, 136],
          [37, 126],
          [45, 96],
          [68, 92],
          [79, 112],
        ],
        ice,
        3,
      );
      show(
        [
          [74, 130],
          [46, 121],
          [48, 112],
          [75, 120],
        ],
        blood,
        4,
      );
      show(
        [
          [58, 88],
          [51, 91],
          [41, 70],
          [47, 67],
        ],
        blood,
        3,
      );
      // the middle of its face, down to the chin
      show(
        [
          [0, 140],
          [20, 126],
          [17, 62],
          [0, 48],
        ],
        edge,
        3,
      );
      show(
        [
          [0, 134],
          [13, 124],
          [11, 68],
          [0, 60],
        ],
        night,
        4,
      );
      show(
        [
          [0, 62],
          [15, 70],
          [14, 60],
          [0, 48],
        ],
        ice,
        5,
      );
      show(
        [
          [0, 46],
          [15, 55],
          [13, 34],
          [0, 3],
        ],
        edge,
        4,
      );
      // its name along the edge, and how hard it is
      flat(
        s,
        [
          [-0.148, 0.008],
          [-0.085, 0.008],
          [-0.085, 0.02],
          [-0.148, 0.02],
        ],
        h,
        WHITE,
      );
      flat(
        s,
        [
          [0.098, 0.008],
          [0.146, 0.008],
          [0.146, 0.034],
          [0.098, 0.034],
        ],
        h,
        ORANGE,
      );
    },
  },
  sword: {
    name: "A wooden sword",
    size: [0.46, 0.1, 0.17],
    heavy: 1.3,
    shine: 0.35,
    make(s) {
      for (const k of [-1, 1]) {
        s.box([k * 0.12, 0.05, 0], [0.018, 0.1, 0.06], BLACK);
        s.box([k * 0.12, 0.108, 0.02], [0.018, 0.026, 0.014], BLACK);
        s.box([k * 0.12, 0.108, -0.02], [0.018, 0.026, 0.014], BLACK);
      }
      s.box([0, 0.006, 0], [0.32, 0.012, 0.09], BLACK);
      const n = 14;
      for (let i = 0; i < n; i++) {
        const [a, b] = [i / n, (i + 1) / n];
        const at = (t) => [-0.22 + 0.44 * t, 0.118 + 0.026 * (2 * t - 1) ** 2];
        const [p, q] = [at(a), at(b)];
        const grip = a >= 0.72;
        const c = grip ? (i % 2 ? BLACK : [0.1, 0.012, 0.012]) : RED;
        s.at(
          new M4()
            .makeRotationZ(Math.atan2(q[1] - p[1], q[0] - p[0]))
            .setPosition((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0),
        );
        s.box([0, 0, 0], [0.034, grip ? 0.02 : 0.024, 0.016], c);
      }
      s.at(new M4());
      s.box([0.1, 0.1235, 0], [0.007, 0.046, 0.04], GOLD);
    },
  },
};

/** What stands on which shelf, from the left as he sees them. */
const SHELVES = [
  ["caramel", "tin", "bottle", "balloon", "caramel1", "top", "bottle"],
  ["kokeshi", "daruma", "rattle", "fox", "tin", "daruma"],
  ["cat", "sword", "robot", "kit", "daruma", "fox"],
];

export class Prizes {
  /**
   * @param site     the street
   * @param shelves  [{ a, b, z, deep }], the lowest first
   */
  constructor(site, shelves) {
    this.site = site;
    this.list = [];
    /** Where things stand on each shelf: how far back, how high; lowest first. */
    this.rows = shelves.map(({ a, z, deep }) => ({
      x: a[0] - deep * 0.12,
      y: z,
    }));
    const shapes = {};
    shelves.forEach(({ a, b, z, deep }, row) => {
      const names = SHELVES[row];
      names.forEach((name, i) => {
        const id = name.replace(/\d$/, "");
        const kind = KINDS[id];
        const g = (shapes[name] ??= (() => {
          const s = new Shapes();
          kind.make(s, +(name.at(-1) === "1"));
          return s.done();
        })());
        // the first one stands furthest north: that's on his left
        const u = (i + 0.5) / names.length;
        const y = a[1] + (b[1] - a[1]) * (0.03 + 0.94 * u);
        const home = site.place(a[0] - deep * 0.12, y, z + 0.001);
        const turn = -Math.PI / 2 + 0.16 * Math.sin(i * 2.3 + row * 1.7);
        const mesh = new THREE.Mesh(
          g,
          live(site, site.light, home, {
            shine: kind.shine ?? 0.12,
            gain: 1.3,
          }),
        );
        mesh.material.uniforms.amb.value = site.sixAt(
          "prizes",
          this.list.length,
          home.x - 0.3,
          home.z,
        );
        mesh.matrixAutoUpdate = false;
        site.live.add(mesh);
        this.list.push({
          id,
          kind,
          mesh,
          home,
          turn,
          row,
          deep,
          /** How far it has been pushed back, how far it leans, how fast. */
          back: 0,
          lean: 0,
          fall: 0,
          spin: 0,
          /** stands, falls, gone */
          state: "stands",
          v: new V(),
          at: home.clone(),
          roll: new V(),
        });
      });
    });
    for (const p of this.list) this.lay(p);
  }

  /** Everything stands where it stood. */
  again() {
    for (const p of this.list)
      if (p.state !== "won") {
        Object.assign(p, {
          back: 0,
          lean: 0,
          fall: 0,
          spin: 0,
          state: "stands",
        });
        p.at.copy(p.home);
        p.roll.set(0, 0, 0);
        this.lay(p);
      }
  }

  // where it is drawn: it leans back over its hind edge
  lay(p) {
    const { mesh, kind } = p;
    mesh.visible = p.state !== "gone" && p.state !== "won";
    if (!mesh.visible) return;
    if (p.state === "falls") {
      mesh.matrix
        .makeTranslation(p.at)
        .multiply(
          new M4().makeRotationFromEuler(
            new Euler(p.roll.x, p.turn, p.roll.z, "YXZ"),
          ),
        )
        .multiply(new M4().makeTranslation(0, -kind.size[2] / 2, 0));
    } else {
      const d = kind.size[1] / 2;
      mesh.matrix
        .makeTranslation(p.home.x + p.back, p.home.y, p.home.z)
        .multiply(new M4().makeRotationY(p.turn + p.spin))
        .multiply(new M4().makeTranslation(0, 0, p.lean > 0 ? -d : d))
        .multiply(new M4().makeRotationX(-p.lean))
        .multiply(new M4().makeTranslation(0, 0, p.lean > 0 ? d : -d));
    }
    mesh.matrixWorldNeedsUpdate = true;
  }

  /**
   * The first one a cork would hit: from here, this way.
   * @returns { p, far, high, side } high: 0 at its foot, 1 at its top
   */
  hit(from, way) {
    let best = null;
    for (const p of this.list) {
      if (p.state !== "stands") continue;
      const [w, d, h] = p.kind.size;
      const far = (p.home.x + p.back - d / 2 - from.x) / way.x;
      if (far < 0 || (best && best.far < far)) continue;
      const y = from.y + way.y * far - p.home.y;
      const z = from.z + way.z * far - p.home.z;
      if (y < 0 || y > h || Math.abs(z) > w / 2) continue;
      best = { p, far, high: y / h, side: (z / w) * 2 };
    }
    return best;
  }

  /** A cork strikes it. @returns whether it goes down */
  strike({ p, high, side }) {
    // the higher it's hit, the more it tips; low down it only slides
    const [, d, h] = p.kind.size;
    const push = 1 / p.kind.heavy;
    p.fall += push * (1 + 6.2 * high ** 1.4) * clamp(0.13 / h + 0.35, 0.5, 1.3);
    p.back += push * (0.04 + 0.03 * (1 - high));
    p.spin += -side * 0.22 * push * (0.6 + Math.random());
    // what no longer stands on its shelf goes over the edge
    return p.back > p.deep * 0.62 + d * 0.1;
  }

  /** @param tell  called with (prize, how) when one goes over: "falls", "down" */
  update(dt, tell = () => {}) {
    for (const p of this.list) {
      const [, d, h] = p.kind.size;
      if (p.state === "stands") {
        const edge = p.back > p.deep * 0.62 + d * 0.1;
        if (!p.fall && !p.lean && !edge) continue;
        // it wants back onto its foot, until its weight is past the edge
        const g = 9.8 / (h * 0.72);
        const past = Math.atan2(d / 2, h * 0.45);
        const s = Math.sign(p.lean) || 1;
        p.fall -= s * g * Math.sin(past - Math.abs(p.lean)) * 0.55 * dt;
        const was = p.lean;
        p.lean += p.fall * dt;
        if (edge) p.lean += dt * 2;
        if (was * p.lean < 0) {
          // back on its foot: it rocks a little less each time
          p.fall *= 0.42;
          tell(p, "rocks");
          if (Math.abs(p.fall) < 0.35) p.fall = p.lean = 0;
        }
        if (p.lean > past * 1.08) {
          p.state = "falls";
          p.at.set(
            p.home.x + p.back + Math.sin(p.lean) * h * 0.5,
            p.home.y + Math.cos(p.lean) * h * 0.5,
            p.home.z,
          );
          p.roll.set(-p.lean, 0, 0);
          p.v.set(0.75 + p.fall * 0.12, 0.35, (Math.random() - 0.5) * 0.4);
          tell(p, "falls");
        }
        this.lay(p);
      } else if (p.state === "falls") {
        p.v.y -= 9.8 * dt;
        p.at.addScaledVector(p.v, dt);
        p.roll.x -= dt * (5 + p.fall);
        p.roll.z += dt * 1.3;
        if (p.at.y < 0.12) {
          p.state = "gone";
          tell(p, "down");
        }
        this.lay(p);
      }
    }
  }
}
export { KINDS as PRIZES };
