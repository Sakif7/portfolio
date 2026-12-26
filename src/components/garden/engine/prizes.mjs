// What one can win at the shooting stall: small things on three shelves. A
// cork that hits one tips it over, or only pushes it back a little.
import * as THREE from "three";
import { Shapes } from "./shapes.mjs";
import { live } from "./things.mjs";

const { Vector3: V, Matrix4: M4, Euler } = THREE;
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
    name: "A war machine of tin",
    size: [0.2, 0.12, 0.3],
    heavy: 1.8,
    shine: 0.55,
    make(s) {
      const dark = [0.03, 0.03, 0.035, 0.5];
      const red = [0.44, 0.014, 0.012, 0.4];
      const eye = [0.9, 0.5, 0.12];
      for (const k of [-1, 1]) {
        s.box([k * 0.04, 0.012, 0.012], [0.05, 0.024, 0.09], dark);
        s.box([k * 0.04, 0.062, 0], [0.036, 0.078, 0.042], STEEL);
        s.box([k * 0.04, 0.058, 0.024], [0.042, 0.05, 0.012], red);
        s.box([k * 0.033, 0.122, 0], [0.03, 0.05, 0.034], dark);
        s.box([k * 0.09, 0.216, 0], [0.056, 0.044, 0.066], red);
        s.box([k * 0.096, 0.246, 0], [0.04, 0.018, 0.05], STEEL);
        s.box([k * 0.09, 0.168, 0], [0.026, 0.056, 0.03], dark);
        s.box([k * 0.092, 0.122, 0.006], [0.036, 0.052, 0.044], STEEL);
        s.box([k * 0.05, 0.222, -0.05], [0.026, 0.09, 0.034], dark);
      }
      s.box([0, 0.152, 0], [0.062, 0.03, 0.044], dark);
      s.box([0, 0.196, 0], [0.104, 0.068, 0.062], red);
      s.box([0, 0.2, 0.032], [0.05, 0.04, 0.016], STEEL);
      s.box([0, 0.248, 0.002], [0.04, 0.036, 0.042], STEEL);
      s.box([0, 0.25, 0.0235], [0.03, 0.008, 0.004], eye);
      s.box([0, 0.27, 0.0], [0.03, 0.012, 0.046], red);
      // a crest along the middle, and the key to wind it up
      s.box([0, 0.284, -0.004], [0.007, 0.022, 0.05], STEEL);
      s.box([0, 0.19, -0.056], [0.01, 0.01, 0.05], GOLD);
      s.box([0, 0.19, -0.082], [0.046, 0.024, 0.006], GOLD);
      // and the blade it leans on
      s.box([-0.092, 0.075, 0.05], [0.006, 0.15, 0.014], STEEL);
      s.box([-0.092, 0.152, 0.05], [0.026, 0.006, 0.02], GOLD);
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
      // a machine's head in the half dark: a low helmet with a blade for a
      // crest, plates for a jaw, and a slit with light behind it
      const h = z + 0.0009;
      const mirror = (points, out, color) => {
        flat(s, points, out, color);
        flat(s, points.map(([x, y]) => [-x, y]).reverse(), out, color);
      };
      mirror(
        [
          [0, 0.05],
          [0.052, 0.062],
          [0.07, 0.1],
          [0.05, 0.142],
          [0, 0.152],
        ],
        h,
        [0.11, 0.115, 0.13],
      );
      mirror(
        [
          [0.006, 0.02],
          [0.026, 0.024],
          [0.058, 0.056],
          [0.066, 0.086],
          [0.02, 0.076],
          [0.006, 0.06],
        ],
        h + 0.0004,
        [0.24, 0.25, 0.28],
      );
      mirror(
        [
          [0, 0.086],
          [0.06, 0.096],
          [0.056, 0.106],
          [0, 0.1],
        ],
        h + 0.0008,
        [0.5, 0.86, 0.98],
      );
      flat(
        s,
        [
          [-0.007, 0.112],
          [0.007, 0.112],
          [0.011, 0.166],
          [0, 0.19],
          [-0.011, 0.166],
        ],
        h + 0.0012,
        RED,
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
