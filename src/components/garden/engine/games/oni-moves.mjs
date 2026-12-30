// How Kuro-Oni holds itself, and its blows. See Puppet and Oni for what the
// numbers mean: metres and degrees, as if it were two and a half metres tall.
import * as THREE from "three";
import { STRIKES } from "./blows.mjs";
import { REST } from "./oni.mjs";

const { Matrix4: M4, Vector3: V } = THREE;
const RAD = Math.PI / 180;
const turn = (lean, yaw, roll) =>
  new M4().makeRotationFromEuler(
    new THREE.Euler(lean * RAD, yaw * RAD, roll * RAD, "YXZ"),
  );
const at = (x, y, z) => new M4().makeTranslation(x, y, z);

// Blows are written once, for the machines from the kit table. Its legs are
// longer and its shoulders lie further back: so its hands go where they lie to
// its shoulders as theirs do to theirs.
const LEGS = 1.321;
const WIDE = 1.24;
const ARMS = 1.04;
const frame = (p, waist = [0, 0.2, -0.065], arm = [0, 0.505, -0.1125]) =>
  at(p.x ?? 0, p.y, p.z ?? 0)
    .multiply(turn(p.lean ?? 0, p.yaw ?? 0, p.roll ?? 0))
    .multiply(at(...waist))
    .multiply(turn(p.bend ?? 0, p.chest ?? 0, p.tip ?? 0))
    .multiply(at(...arm));
const shoulders = (p, waist, arm) =>
  new V(0, 0, 0).applyMatrix4(frame(p, waist, arm));
const fit = (p) => {
  if (typeof p !== "object" || p.y === undefined) return p;
  const o = { ...p, y: p.y * LEGS, hang: 0 };
  if ("z" in p) o.z = p.z * WIDE;
  for (const k of ["lx", "lz", "rx", "rz", "rup"])
    if (k in p) o[k] = p[k] * WIDE;
  const from = shoulders(p, [0, 0.11, 0], [0, 0.425, 0]);
  const to = shoulders(o);
  for (const [x, y, z] of [
    ["px", "py", "pz"],
    ["hx", "hy", "hz"],
  ]) {
    if (!(x in p)) continue;
    const v = new V(p[x], p[y], p[z]).sub(from).multiplyScalar(ARMS).add(to);
    [o[x], o[y], o[z]] = v.toArray();
  }
  return o;
};
const fitted = (S) =>
  Object.fromEntries(Object.entries(S).map(([k, v]) => [k, fit(v)]));

/**
 * The big blade lies on its right shoulder, the edge to the sky, and runs
 * behind its head towards the left. Where its hand is and which way the blade
 * points, as seen from between its shoulders: so it stays there however the
 * rest of it moves.
 */
const SHOULDER = {
  hand: [-0.415, 0.055, 0.46],
  way: [0.392, 0.216, -0.894],
  axis: [0.916, 0, 0.402],
};
export function carry(p) {
  const m = frame(p);
  const way = new M4().extractRotation(m);
  const o = { keen: 1, hang: 1 };
  const put = (names, v, by) => {
    const [x, y, z] = new V(...v).applyMatrix4(by).toArray();
    [o[names + "x"], o[names + "y"], o[names + "z"]] = [x, y, z];
  };
  put("p", SHOULDER.hand, m);
  put("a", SHOULDER.way, way);
  put("n", SHOULDER.axis, way);
  return o;
}
const carried = (p) => ({ ...p, ...carry(p) });

/** It waits, the big blade on its shoulder. */
export const PLANT = carried({
  ...REST,
  x: 0.03,
  y: 1.62,
  z: 0,
  lean: -4,
  yaw: 10,
  roll: 0,
  bend: 6,
  chest: 4,
  tip: -1,
  nod: 5,
  face: -10,
  lx: 0.4,
  lz: 0.14,
  lyaw: 32,
  rx: -0.32,
  rz: -0.1,
  ryaw: -28,
  lheel: 0,
  rheel: 0,
  two: 0,
  hx: 0.56,
  hy: 1.42,
  hz: 0.18,
  overR: 0,
  overL: 0,
  rup: 0,
  tside: -30,
  tdown: -30,
  tbend: 26,
});
/** On its way, the blade still on its shoulder. */
export const MARCH = {
  y: 1.52,
  lean: 7,
  bend: 6,
  yaw: 0,
  chest: 0,
  nod: -4,
  face: 0,
  lx: 0.27,
  lz: 0,
  lyaw: 6,
  rx: -0.27,
  rz: 0,
  ryaw: -6,
  hx: 0.62,
  hy: 1.5,
  hz: 0.2,
  tside: 0,
  tdown: -26,
  tbend: 0,
  tcurl: 70,
};
/** Over the water, one leg before the other, its tail straight behind it. */
export const SKATE = {
  hang: 0,
  y: 1.34,
  z: -0.1,
  lean: 32,
  bend: 8,
  yaw: -16,
  chest: 12,
  nod: -30,
  face: 6,
  lx: 0.3,
  lz: 0.44,
  lyaw: 4,
  rx: -0.32,
  rz: -0.66,
  ryaw: -16,
  lheel: 4,
  rheel: 38,
  px: -0.8,
  py: 1.62,
  pz: 0.02,
  ax: -0.46,
  ay: 0.02,
  az: -0.88,
  hx: 0.86,
  hy: 1.52,
  hz: 0.1,
  wing: 10,
  edge: 14,
  tside: 0,
  tdown: -26,
  tbend: 0,
  tcurl: 34,
};
/** In the air. */
export const SOAR = {
  hang: 0,
  y: 1.5,
  z: -0.04,
  lean: 20,
  bend: 6,
  yaw: -8,
  chest: 4,
  nod: -18,
  face: 6,
  lx: 0.26,
  lz: 0.16,
  lyaw: 8,
  rx: -0.28,
  rz: -0.44,
  ryaw: -8,
  lheel: 50,
  rheel: 62,
  px: -0.86,
  py: 1.86,
  pz: 0.14,
  ax: -0.6,
  ay: -0.18,
  az: -0.78,
  hx: 0.96,
  hy: 1.84,
  hz: 0.16,
  wing: 20,
  edge: 16,
  tdown: -52,
  tcurl: 46,
};
/** Down again, and low. */
export const CROUCH = {
  hang: 0,
  y: 0.98,
  z: -0.12,
  lean: 26,
  bend: 16,
  yaw: 0,
  chest: -4,
  nod: -20,
  face: 4,
  lx: 0.54,
  lz: 0.44,
  lyaw: 24,
  rx: -0.54,
  rz: -0.52,
  ryaw: -28,
  lheel: 0,
  rheel: 34,
  px: -0.98,
  py: 1.34,
  pz: 0.1,
  ax: -0.62,
  ay: 0.3,
  az: -0.72,
  hx: 0.7,
  hy: 0.86,
  hz: 0.86,
  tdown: -8,
  tcurl: 60,
};
/** Under the water, before it comes up. */
export const SUNK = carried({
  ...PLANT,
  y: 1.2,
  lean: 20,
  bend: 22,
  nod: 30,
  lz: 0.3,
  rz: -0.42,
  rheel: 40,
});
/** Its blows with the big blade. */
export const HEAVY = {
  right: fitted(STRIKES.right),
  left: fitted(STRIKES.left),
  crown: fitted(STRIKES.crown),
  sweep: fitted(STRIKES.sweep),
};

/**
 * With a blade in each hand. Where they are is said as seen from between its
 * shoulders, so that they go along when it turns.
 * @param k  the katana: [where its hand is, which way the blade points]
 * @param s  the big blade: [its hand, which way it points, where its edge looks]
 */
export function apart(p, k, s) {
  const m = frame(p);
  const way = new M4().extractRotation(m);
  const o = { ...p, own: 1, pull: 1, free: 1, two: 0 };
  const put = (names, v, by) => {
    const [x, y, z] = new V(...v).applyMatrix4(by).toArray();
    [o[names + "x"], o[names + "y"], o[names + "z"]] = [x, y, z];
  };
  put("p", k[0], m);
  put("a", k[1], way);
  put("h", s[0], m);
  put("b", s[1], way);
  put("e", s[2], way);
  return o;
}
/**
 * It waits with the katana drawn: that low before it, the big blade at its left
 * hip as a scabbard is held, the thumb at the mouth and the rest behind it.
 */
export const TWIN = {
  hang: 0,
  overL: 1,
  y: 1.44,
  lean: 0,
  bend: 13,
  yaw: 20,
  chest: 20,
  tip: 2,
  nod: 0,
  face: -30,
  lx: 0.46,
  lz: -0.4,
  lyaw: 50,
  rx: -0.36,
  rz: 0.4,
  ryaw: -10,
  edge: 12,
  tside: 24,
  tdown: -26,
  tbend: 40,
};
/** The big blade at its hip: its hand, which way it points, where its edge looks. */
const HIP = [
  [0.5, -0.7, 0.12],
  [0.32, -0.26, -0.91],
  [0.08, 0.96, -0.25],
];
/** Where both blades are meanwhile, and while it does something else: see apart(). */
export const BLADES = {
  plant: {
    k: [
      [-0.68, -0.6, 0.3],
      [-0.3, -0.3, 0.9],
    ],
    s: HIP,
  },
  march: {
    k: [
      [-0.64, -0.68, 0.12],
      [-0.32, -0.34, 0.88],
    ],
    s: [
      [0.54, -0.72, 0.04],
      [0.24, -0.22, -0.95],
      [0.06, 0.97, -0.22],
    ],
  },
  skate: {
    k: [
      [-0.8, -0.38, -0.14],
      [-0.56, 0.06, -0.83],
    ],
    s: [
      [0.74, -0.46, -0.16],
      [0.4, 0.08, -0.91],
      [0.1, 0.99, 0.13],
    ],
  },
  soar: {
    k: [
      [-0.88, -0.14, 0],
      [-0.78, -0.1, -0.62],
    ],
    s: [
      [0.82, -0.3, 0],
      [0.7, -0.1, -0.7],
      [0.1, 0.99, -0.04],
    ],
  },
  crouch: {
    k: [
      [-0.86, -0.1, 0.12],
      [-0.6, 0.5, -0.62],
    ],
    s: [
      [0.66, -0.5, 0.24],
      [0.6, 0.02, -0.8],
      [0.1, 0.99, 0.1],
    ],
  },
};

// ---- quick blows with the katana, and what the big blade adds to them

/** One blow: its top, where it lands, and what comes after. The edge goes first. */
const cut = (S, which = "k") => {
  const all = ["top", "hit", "after"].map((n) => {
    const { k, s, ...p } = S[n];
    // when the big blade strikes too, that hand turns round on its handle
    return apart({ ...TWIN, overL: S.heavy ? 0 : 1, ...p }, k, s);
  });
  // the axis they turn round, from the top to where they land
  const [a, b] = all.map((o) => new V(o.ax, o.ay, o.az));
  const n = a.cross(b).normalize();
  const [top, hit, after] = all.map((o) => ({
    ...o,
    nx: n.x,
    ny: n.y,
    nz: n.z,
    keen: which === "s" ? 0 : 1,
  }));
  return { ...S, which, top, hit, after, shape: S };
};
/** From its right shoulder down to its left hip. */
const kesa = cut({
  side: 1,
  top: {
    y: 1.46,
    z: -0.06,
    bend: 4,
    yaw: -16,
    chest: -30,
    face: 42,
    k: [
      [-0.62, 0.36, 0.16],
      [-0.3, 0.78, -0.55],
    ],
    s: [
      [0.48, -0.62, 0.2],
      [0.4, -0.2, -0.89],
      [0.08, 0.97, -0.2],
    ],
  },
  hit: {
    y: 1.38,
    z: 0.14,
    bend: 14,
    yaw: 6,
    chest: 8,
    face: -8,
    lz: -0.52,
    rz: 0.56,
    k: [
      [-0.06, -0.08, 0.74],
      [-0.12, 0.1, 0.99],
    ],
    s: [
      [0.52, -0.66, 0.0],
      [0.5, -0.2, -0.84],
      [0.1, 0.97, -0.18],
    ],
  },
  after: {
    y: 1.34,
    z: 0.18,
    bend: 18,
    yaw: 20,
    chest: 34,
    face: -50,
    lz: -0.54,
    rz: 0.58,
    k: [
      [0.28, -0.38, 0.52],
      [0.74, -0.42, -0.52],
    ],
    s: [
      [0.5, -0.66, -0.1],
      [0.62, -0.2, -0.76],
      [0.12, 0.97, -0.16],
    ],
  },
});
/** And back again, level. */
const back = cut({
  side: -1,
  top: {
    y: 1.36,
    z: 0.14,
    bend: 14,
    yaw: 24,
    chest: 40,
    face: -58,
    lz: -0.52,
    rz: 0.56,
    k: [
      [0.3, -0.22, 0.46],
      [0.86, -0.1, -0.5],
    ],
    s: [
      [0.5, -0.66, -0.1],
      [0.62, -0.2, -0.76],
      [0.12, 0.97, -0.16],
    ],
  },
  hit: {
    y: 1.38,
    z: 0.2,
    bend: 12,
    yaw: 4,
    chest: 4,
    face: -4,
    lz: -0.56,
    rz: 0.6,
    k: [
      [-0.04, -0.18, 0.62],
      [0.1, 0.06, 0.99],
    ],
    s: [
      [0.52, -0.66, 0.0],
      [0.5, -0.2, -0.84],
      [0.1, 0.97, -0.18],
    ],
  },
  after: {
    y: 1.4,
    z: 0.18,
    bend: 9,
    yaw: -16,
    chest: -36,
    face: 50,
    lz: -0.56,
    rz: 0.6,
    k: [
      [-0.8, 0.06, 0.26],
      [-0.9, 0.24, -0.34],
    ],
    s: [
      [0.48, -0.62, 0.16],
      [0.36, -0.22, -0.9],
      [0.08, 0.97, -0.2],
    ],
  },
});
/** The sheath itself comes round: that is the heavy one. */
const sheath = cut(
  {
    side: -1,
    heavy: true,
    top: {
      y: 1.38,
      z: 0.1,
      bend: 10,
      yaw: 22,
      chest: 40,
      face: -56,
      lz: -0.5,
      rz: 0.56,
      k: [
        [-0.72, 0.26, 0.2],
        [-0.36, 0.86, -0.36],
      ],
      s: [
        [0.74, -0.08, 0.06],
        [0.88, 0.12, -0.46],
        [0.46, 0.02, 0.88],
      ],
    },
    hit: {
      y: 1.34,
      z: 0.26,
      bend: 14,
      yaw: 0,
      chest: -4,
      face: 6,
      lz: -0.58,
      rz: 0.62,
      k: [
        [-0.88, 0.2, -0.02],
        [-0.5, 0.78, -0.38],
      ],
      s: [
        [0.18, -0.16, 0.66],
        [0.12, 0.02, 0.99],
        [-0.99, 0.02, 0.12],
      ],
    },
    after: {
      y: 1.34,
      z: 0.28,
      bend: 14,
      yaw: -18,
      chest: -40,
      face: 56,
      lz: -0.58,
      rz: 0.62,
      k: [
        [-0.84, 0.1, -0.1],
        [-0.6, 0.66, -0.45],
      ],
      s: [
        [0.32, -0.04, 0.74],
        [-0.72, -0.1, 0.69],
        [-0.68, 0.02, -0.73],
      ],
    },
  },
  "s",
);
/** Both at once, from above. */
const both = cut({
  side: 0,
  heavy: true,
  top: {
    y: 1.62,
    z: -0.08,
    lean: -6,
    bend: -8,
    yaw: 0,
    chest: 0,
    tip: 0,
    face: 0,
    nod: 12,
    lz: -0.3,
    rz: 0.34,
    k: [
      [-0.42, 0.66, 0.16],
      [-0.1, 0.5, -0.86],
    ],
    s: [
      [0.46, 0.62, 0.14],
      [0.1, 0.5, -0.86],
      [0, 0.86, 0.5],
    ],
  },
  hit: {
    y: 1.3,
    z: 0.3,
    lean: 10,
    bend: 18,
    yaw: 0,
    chest: 0,
    face: 0,
    nod: -16,
    lz: -0.6,
    rz: 0.64,
    k: [
      [-0.36, -0.26, 0.54],
      [0.34, 0.02, 0.94],
    ],
    s: [
      [0.4, -0.34, 0.64],
      [-0.34, 0.02, 0.94],
      [0, -1, 0.02],
    ],
  },
  after: {
    y: 1.32,
    z: 0.34,
    lean: 16,
    bend: 24,
    yaw: 0,
    chest: 0,
    face: 0,
    nod: -26,
    lz: -0.62,
    rz: 0.66,
    k: [
      [-0.32, -0.5, 0.4],
      [0.42, -0.06, 0.9],
    ],
    s: [
      [0.46, -0.56, 0.46],
      [-0.42, -0.02, 0.9],
      [-0.2, -0.86, -0.5],
    ],
  },
});
/** One after the other, as long as somebody asks for more. */
export const QUICK = [kesa, back, sheath, both];

// ---- the draw, and back into the sheath

const DRAW = {
  set: {
    y: 1.3,
    z: -0.04,
    lean: 6,
    bend: 16,
    yaw: 26,
    chest: 34,
    tip: 0,
    nod: 4,
    face: -58,
    lx: 0.46,
    lz: -0.46,
    lyaw: 48,
    rx: -0.34,
    rz: 0.5,
    ryaw: -4,
  },
  // the mouth of the sheath before its belly, and its right hand on the hilt
  s: [
    [0.16, -0.5, 0.42],
    [0.62, -0.26, -0.74],
    [0.17, 0.97, -0.2],
  ],
  k: [
    [0.1, -0.56, 0.5],
    [0.62, -0.26, -0.74],
  ],
  // both arms wide, the point just free of the sheath
  far: [
    [0.62, -0.42, -0.35],
    [0.765, -0.09, -0.634],
    [0.1, 0.99, -0.02],
  ],
  free: [
    [-0.72, -0.36, 0.77],
    [0.765, -0.09, -0.634],
  ],
};
/** Its hand on the hilt, everything wound up. */
export const SET = {
  ...apart({ ...TWIN, ...DRAW.set }, DRAW.k, DRAW.s),
  pull: 0,
  free: 0,
};
/** The point just out of the sheath: from here it cuts. */
export const OUT = {
  ...apart(
    { ...TWIN, ...DRAW.set, y: 1.34, yaw: 12, chest: 6, face: -20, bend: 12 },
    DRAW.free,
    DRAW.far,
  ),
  pull: 1,
  free: 0,
};
const drawn = cut({
  side: -1,
  top: {
    ...DRAW.set,
    y: 1.36,
    yaw: 8,
    chest: 0,
    face: -10,
    bend: 12,
    k: [
      [-0.3, -0.12, 0.72],
      [0.9, 0.02, 0.3],
    ],
    s: DRAW.far,
  },
  hit: {
    ...back.hit,
    k: [
      [-0.24, -0.24, 0.56],
      [0.06, 0.08, 0.99],
    ],
    s: [
      [0.58, -0.56, -0.2],
      [0.6, -0.16, -0.78],
      [0.1, 0.98, -0.12],
    ],
  },
  after: {
    ...back.after,
    k: [
      [-0.8, 0.1, 0.24],
      [-0.88, 0.3, -0.36],
    ],
    s: HIP,
  },
});
export const FLASH = drawn;
/** The point at the mouth of the sheath again. */
export const HOME = {
  ...apart(
    { ...TWIN, ...DRAW.set, y: 1.4, yaw: 14, chest: 12, face: -26, bend: 12 },
    DRAW.free,
    DRAW.far,
  ),
  pull: 1,
  free: 0,
};
/** All the way in. */
export const SHUT = {
  ...apart({ ...TWIN, ...DRAW.set, y: 1.38 }, DRAW.k, DRAW.s),
  pull: 0,
  free: 0,
};

// ---- its cannons, and its tail

/** It braces itself; where it aims is added to this. */
export const FIRE = {
  hang: 0,
  y: 1.42,
  z: -0.06,
  lean: 5,
  bend: 12,
  yaw: 0,
  chest: 0,
  tip: 0,
  nod: -10,
  face: 0,
  lx: 0.48,
  lz: 0.36,
  lyaw: 18,
  rx: -0.46,
  rz: -0.32,
  ryaw: -34,
  px: -0.86,
  py: 1.32,
  pz: 0.02,
  ax: -0.52,
  ay: -0.34,
  az: -0.78,
  hx: 0.86,
  hy: 1.36,
  hz: 0.3,
  rise: 1,
  out: 1,
  jaw: 16,
  wing: -12,
  tside: 0,
  tdown: -18,
  tbend: 0,
  tcurl: 74,
};
/** Off the ground, and round once with its tail straight. */
export const LASH = {
  hang: 0,
  y: 1.4,
  z: 0,
  lean: 14,
  bend: 8,
  yaw: 0,
  chest: 0,
  tip: 0,
  nod: -12,
  face: 0,
  lx: 0.3,
  lz: 0.16,
  lyaw: 10,
  lheel: 40,
  lup: 0.24,
  rx: -0.32,
  rz: -0.3,
  ryaw: -10,
  rheel: 56,
  rup: 0.34,
  px: -0.98,
  py: 1.9,
  pz: 0.24,
  ax: -0.86,
  ay: 0.1,
  az: -0.5,
  hx: 1.02,
  hy: 1.86,
  hz: 0.22,
  wing: 24,
  edge: 26,
  tside: 0,
  tdown: -40,
  tbend: -44,
  tcurl: 10,
  stiff: 0.9,
};
/** Fast through the air: all of it one line. */
export const DART = {
  hang: 0,
  y: 1.5,
  z: 0,
  lean: 58,
  bend: 4,
  yaw: -6,
  chest: 2,
  nod: -48,
  face: 4,
  lx: 0.22,
  lz: -0.98,
  lyaw: 4,
  lheel: 66,
  lup: 0.42,
  rx: -0.24,
  rz: -1.24,
  ryaw: -6,
  rheel: 72,
  rup: 0.62,
  px: -0.7,
  py: 1.52,
  pz: 0.0,
  ax: -0.24,
  ay: 0.04,
  az: -0.97,
  hx: 0.74,
  hy: 1.52,
  hz: 0.0,
  wing: 4,
  edge: 8,
  tdown: -62,
  tbend: 0,
  tcurl: 14,
};
