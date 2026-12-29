// How each of the drawn machines fights: how it waits, and its blows. See
// blows.mjs for how a blow goes, and armed.mjs for what the numbers mean.
//
// What a hand does is told for the right one, seen from its shoulder; L() is
// the same in the mirror, for the left.

import { GUARD, KNEEL, LAST, REEL, STRIKES } from "./blows.mjs";

const RAD = Math.PI / 180;

/** Which way a blade looks that goes round in a plane. up: from which side it comes; at: how far round, 0 straight ahead; lift: out of the plane. */
const arc = ([x, y], at, lift = 0) => {
  const l = Math.hypot(x, y);
  const s = -Math.sin(at * RAD);
  return {
    a: [(x / l) * s, (y / l) * s + lift, Math.cos(at * RAD)],
    n: [y / l, -x / l, 0],
  };
};
/** The right hand: where it is, which way it points, and the axis it cuts round. */
const R = ([px, py, pz], [ax, ay, az], n) => ({
  px,
  py,
  pz,
  ax,
  ay,
  az,
  ...(n ? { nx: n[0], ny: n[1], nz: n[2], keen: 1 } : { keen: 0 }),
});
/** The left one, as if it were the right one. */
const L = ([x, y, z], [ax, ay, az], n) => ({
  hx: -x,
  hy: y,
  hz: z,
  bx: -ax,
  by: ay,
  bz: az,
  ...(n ? { mx: n[0], my: -n[1], mz: -n[2], keenL: 1 } : { keenL: 0 }),
});
const cut = (H, p, up, at, lift) => {
  const { a, n } = arc(up, at, lift);
  return H(p, a, n);
};

const SWAP = {
  lx: ["rx", -1],
  lz: ["rz", 1],
  lyaw: ["ryaw", -1],
  lup: ["rup", 1],
  lheel: ["rheel", 1],
  hx: ["px", -1],
  hy: ["py", 1],
  hz: ["pz", 1],
  bx: ["ax", -1],
  by: ["ay", 1],
  bz: ["az", 1],
  mx: ["nx", 1],
  my: ["ny", -1],
  mz: ["nz", -1],
  keenL: ["keen", 1],
  overL: ["overR", 1],
};
for (const [k, [to, f]] of Object.entries(SWAP)) SWAP[to] = [k, f];
const TURNS = ["x", "yaw", "roll", "chest", "tip", "face", "whirl", "sx"];
/** A pose in the mirror. */
export function mirror(pose) {
  const o = {};
  for (const [k, v] of Object.entries(pose)) {
    const [to, f] = SWAP[k] ?? [k, TURNS.includes(k) ? -1 : 1];
    o[to] = v * f;
  }
  return o;
}
/** A blow in the mirror: what his move against it is changes as well. */
const flipped = (S, more) => ({
  ...Object.fromEntries(
    Object.entries(S).map(([k, v]) => [
      k,
      typeof v === "object" && !Array.isArray(v) ? mirror(v) : v,
    ]),
  ),
  ...more,
});

// ---- what its body does, whatever it holds

/** One foot forward, low, ready to go. */
const WIDE = {
  y: 0.86,
  lean: 7,
  bend: 5,
  yaw: -16,
  chest: -12,
  face: 22,
  nod: 2,
  lx: 0.34,
  lz: -0.5,
  lyaw: 40,
  rx: -0.3,
  rz: 0.48,
  ryaw: -6,
};
/** A cut from its upper right: a long step into it. */
const RIGHT = {
  top: {
    y: 0.92,
    z: -0.2,
    lean: -2,
    bend: -5,
    yaw: -30,
    chest: -42,
    tip: -6,
    nod: 4,
    face: 60,
    rz: 0.34,
    rup: 0.16,
  },
  lead: {
    y: 0.9,
    z: 0.06,
    lean: 4,
    bend: -2,
    yaw: -14,
    chest: -30,
    tip: -3,
    nod: 2,
    face: 36,
    rz: 0.55,
    rup: 0.14,
  },
  mid: {
    y: 0.83,
    z: 0.36,
    lean: 10,
    bend: 5,
    yaw: 4,
    chest: -2,
    tip: 0,
    nod: 0,
    face: 0,
    rz: 0.82,
    rup: 0.05,
  },
  hit: {
    y: 0.77,
    z: 0.54,
    lean: 15,
    bend: 11,
    yaw: 14,
    chest: 20,
    tip: 2,
    nod: -5,
    face: -26,
    rz: 0.95,
    rup: 0,
  },
  after: {
    y: 0.74,
    z: 0.6,
    lean: 18,
    bend: 14,
    yaw: 24,
    chest: 42,
    tip: 4,
    nod: -6,
    face: -50,
    rz: 0.95,
    rup: 0,
  },
  rest: {
    y: 0.76,
    z: 0.58,
    lean: 16,
    bend: 12,
    yaw: 26,
    chest: 46,
    tip: 3,
    nod: -4,
    face: -54,
    rz: 0.95,
    rup: 0,
  },
  back: {
    y: 0.9,
    z: -0.05,
    lean: -6,
    bend: -5,
    yaw: -12,
    chest: -22,
    tip: -3,
    nod: 4,
    face: 30,
    rz: 0.5,
    rup: 0,
  },
};
/** Out of the air, straight down: both feet leave the ground. */
const LEAP = {
  top: {
    y: 1.2,
    z: -0.1,
    lean: -10,
    bend: -14,
    yaw: 0,
    chest: 0,
    tip: 0,
    nod: 14,
    face: 0,
    lz: -0.45,
    rz: 0.25,
    lup: 0.34,
    rup: 0.52,
    lheel: 48,
    rheel: 18,
  },
  lead: {
    y: 1.22,
    z: 0.15,
    lean: 0,
    bend: -10,
    yaw: 0,
    chest: 0,
    nod: 6,
    face: 0,
    lz: -0.5,
    rz: 0.4,
    lup: 0.38,
    rup: 0.44,
    lheel: 52,
    rheel: 8,
  },
  mid: {
    y: 1.02,
    z: 0.42,
    lean: 14,
    bend: 6,
    yaw: 0,
    chest: 0,
    nod: -4,
    face: 0,
    lz: -0.5,
    rz: 0.7,
    lup: 0.24,
    rup: 0.16,
    lheel: 50,
    rheel: 0,
  },
  hit: {
    y: 0.72,
    z: 0.55,
    lean: 22,
    bend: 18,
    yaw: 0,
    chest: 0,
    nod: -16,
    face: 0,
    lz: -0.4,
    rz: 0.85,
    lup: 0,
    rup: 0,
    lheel: 36,
    rheel: 0,
  },
  after: {
    y: 0.6,
    z: 0.55,
    lean: 28,
    bend: 26,
    yaw: 0,
    chest: 0,
    nod: -24,
    face: 0,
    lz: -0.4,
    rz: 0.85,
    lup: 0,
    rup: 0,
    lheel: 48,
    rheel: 0,
  },
  back: {
    y: 0.92,
    z: -0.1,
    lean: -10,
    bend: -8,
    yaw: 0,
    chest: 0,
    nod: 10,
    face: 0,
    lz: -0.5,
    rz: 0.45,
    lup: 0,
    rup: 0,
    lheel: 0,
    rheel: 0,
  },
};
/** Once round in the air, flat over the ground. */
const SPIN = {
  top: {
    y: 0.7,
    z: -0.2,
    lean: 12,
    bend: 10,
    yaw: -30,
    chest: -46,
    nod: -6,
    face: 66,
    rz: 0.36,
    whirl: 0,
  },
  lead: {
    y: 0.98,
    z: 0,
    lean: 8,
    bend: 4,
    yaw: -10,
    chest: -20,
    nod: -4,
    face: 10,
    lz: -0.3,
    rz: 0.3,
    lup: 0.24,
    rup: 0.24,
    lheel: 30,
    rheel: 20,
    whirl: 60,
  },
  mid: {
    y: 1.02,
    z: 0.25,
    lean: 6,
    bend: 2,
    yaw: 0,
    chest: 0,
    nod: 0,
    face: 0,
    lz: -0.25,
    rz: 0.3,
    lup: 0.3,
    rup: 0.3,
    lheel: 34,
    rheel: 20,
    whirl: 200,
  },
  hit: {
    y: 0.94,
    z: 0.45,
    lean: 10,
    bend: 6,
    yaw: 4,
    chest: 10,
    nod: -4,
    face: -10,
    lz: -0.35,
    rz: 0.45,
    lup: 0.16,
    rup: 0.12,
    lheel: 30,
    rheel: 10,
    whirl: 330,
  },
  after: {
    y: 0.72,
    z: 0.5,
    lean: 16,
    bend: 12,
    yaw: 10,
    chest: 30,
    nod: -8,
    face: -34,
    lz: -0.5,
    rz: 0.6,
    lup: 0,
    rup: 0,
    lheel: 0,
    rheel: 0,
    whirl: 360,
  },
};
/** Everything forward, one arm long. */
const LUNGE = {
  top: {
    y: 0.78,
    z: -0.36,
    lean: 6,
    bend: 4,
    yaw: -38,
    chest: -38,
    nod: -2,
    face: 70,
    rz: 0.26,
    rup: 0.12,
  },
  lead: {
    y: 0.78,
    z: 0.04,
    lean: 10,
    bend: 6,
    yaw: -24,
    chest: -26,
    nod: -2,
    face: 48,
    rz: 0.55,
    rup: 0.16,
  },
  mid: {
    y: 0.75,
    z: 0.48,
    lean: 15,
    bend: 9,
    yaw: 0,
    chest: 0,
    nod: -4,
    face: 4,
    rz: 1.0,
    rup: 0.08,
  },
  hit: {
    y: 0.68,
    z: 0.82,
    lean: 20,
    bend: 10,
    yaw: 24,
    chest: 32,
    nod: -8,
    face: -50,
    rz: 1.2,
    rup: 0,
    lheel: 24,
  },
  after: {
    y: 0.66,
    z: 0.88,
    lean: 21,
    bend: 10,
    yaw: 26,
    chest: 34,
    nod: -8,
    face: -54,
    rz: 1.2,
    rup: 0,
    lheel: 28,
  },
};
/** Down on one knee. */
const DOWN = {
  y: 0.52,
  z: -0.1,
  lean: 10,
  bend: 16,
  yaw: 0,
  chest: 0,
  tip: 0,
  nod: 24,
  face: 0,
  lx: 0.26,
  lz: -0.62,
  lyaw: 6,
  lheel: 64,
  rx: -0.3,
  rz: 0.46,
  ryaw: -8,
};
/** Thrown off its balance. */
const OFF = {
  y: 0.76,
  z: -0.25,
  lean: 14,
  bend: 18,
  yaw: -18,
  chest: -26,
  tip: -10,
  nod: 22,
  face: 24,
  lz: -0.62,
  rz: 0.5,
};
/** Hands on a body: each moment gets its own. */
const with_ = (body, hands, more) => {
  const S = { ...more };
  for (const k of new Set([...Object.keys(body), "back"]))
    S[k] = { ...(body[k] ?? RIGHT.back), ...hands[k] };
  return S;
};

const HIGH = [-0.72, 0.62];
const FLAT = [-1, 0.03];
const STEEP = [-0.2, 1];

// ---- two swords
const swords = (() => {
  const guard = {
    ...WIDE,
    // one up by its side, the other one looks at him
    ...R([-0.35, -0.2, 0.55], [-0.12, 0.95, 0.12]),
    ...L([0.15, -0.62, 0.55], [0.18, 0.02, 0.98]),
  };
  const right = with_(
    RIGHT,
    {
      top: {
        ...cut(R, [-0.45, 0.5, 0.1], HIGH, -140),
        ...L([-0.15, -0.45, 0.65], [0.1, 0.05, 1]),
      },
      lead: {
        ...cut(R, [-0.5, 0.4, 0.45], HIGH, -118),
        ...L([-0.2, -0.5, 0.5], [0, 0, 1]),
      },
      mid: {
        ...cut(R, [-0.2, 0.05, 0.85], HIGH, -70),
        ...L([-0.4, -0.6, 0.2], [-0.2, -0.1, 0.97]),
      },
      hit: {
        ...cut(R, [0.3, -0.3, 0.85], HIGH, -12),
        ...L([-0.5, -0.65, -0.05], [-0.4, -0.2, 0.88]),
      },
      after: {
        ...cut(R, [0.75, -0.5, 0.25], HIGH, 48),
        ...L([-0.55, -0.6, -0.3], [-0.5, -0.2, 0.7]),
      },
      rest: {
        ...cut(R, [0.75, -0.55, -0.05], HIGH, 84, 0.3),
        ...L([-0.5, -0.5, -0.3], [-0.4, 0.2, 0.7]),
      },
      back: {
        ...cut(R, [-0.25, 0.15, 0.85], HIGH, -60),
        ...L([-0.3, -0.5, 0.4], [-0.1, 0.1, 1]),
      },
    },
    { stop: "parry_left", far: 2.75, cuts: ["tool"] },
  );
  const both = (p, up, at, lift) => ({
    ...cut(R, p, up, at, lift),
    ...cut(L, p, up, at, lift),
  });
  return {
    guard,
    // the blow it comes with at the very end
    finale: "right",
    rest: 3.5,
    kneel: {
      ...DOWN,
      ...R([0.1, -0.45, 0.75], [0.1, -0.96, 0.2]),
      ...L([-0.2, -0.75, 0.3], [-0.2, -0.3, 0.9]),
      overR: 1,
    },
    reel: {
      ...OFF,
      ...R([-0.45, -0.75, 0.2], [-0.6, -0.4, 0.7]),
      ...L([-0.5, -0.5, -0.2], [-0.8, -0.3, 0.2]),
    },
    strikes: {
      right,
      left: flipped(right, { stop: "parry_right", cuts: ["tool2"] }),
      crown: with_(
        LEAP,
        {
          top: both([-0.05, 0.92, -0.15], STEEP, -138),
          lead: both([-0.05, 0.95, 0.15], STEEP, -116),
          mid: both([0, 0.5, 0.8], STEEP, -66),
          hit: both([0.05, -0.25, 0.92], STEEP, -14),
          after: both([-0.1, -0.75, 0.45], STEEP, 22),
          back: both([-0.2, 0.3, 0.85], STEEP, -64),
        },
        { stop: "parry_high", far: 2.75, cuts: ["tool", "tool2"], heavy: 2 },
      ),
      sweep: with_(
        SPIN,
        {
          top: {
            ...cut(R, [-0.6, -0.25, 0.1], FLAT, -120),
            ...cut(L, [0.35, -0.25, 0.7], FLAT, 60),
          },
          lead: {
            ...cut(R, [-0.75, -0.05, 0.4], FLAT, -90),
            ...cut(L, [-0.4, -0.1, -0.6], FLAT, -170),
          },
          mid: {
            ...cut(R, [-0.9, 0, 0.3], FLAT, -80),
            ...cut(L, [-0.8, 0, -0.4], FLAT, -120),
          },
          hit: {
            ...cut(R, [-0.6, -0.05, 0.75], FLAT, -50),
            ...cut(L, [-0.8, -0.05, -0.4], FLAT, -120),
          },
          after: {
            ...cut(R, [0.55, -0.35, 0.6], FLAT, 40),
            ...cut(L, [-0.7, -0.3, -0.5], FLAT, -130),
          },
        },
        { dodge: "duck", far: 2.5, cuts: ["tool", "tool2"] },
      ),
      thrust: with_(
        LUNGE,
        {
          top: {
            ...R([-0.35, 0.15, -0.1], [0.1, 0, 1]),
            ...L([0.1, -0.1, 0.85], [0.1, 0.1, 1]),
          },
          lead: {
            ...R([-0.3, 0.1, 0.1], [0.08, 0, 1]),
            ...L([-0.1, -0.2, 0.7], [0, 0.1, 1]),
          },
          mid: {
            ...R([0, 0, 0.65], [0.04, -0.03, 1]),
            ...L([-0.5, -0.4, 0.1], [-0.6, 0.1, 0.6]),
          },
          hit: {
            ...R([0.12, 0, 0.98], [0.02, -0.04, 1]),
            ...L([-0.7, -0.2, -0.5], [-0.8, 0.3, -0.4]),
          },
          after: {
            ...R([0.12, 0, 1], [0.02, -0.04, 1]),
            ...L([-0.7, -0.15, -0.6], [-0.8, 0.35, -0.5]),
          },
        },
        { dodge: "slip", far: 3.1, cuts: ["tool"] },
      ),
    },
  };
})();

/** The same blow with less behind it. */
const lighter = (body, k = 0.7) =>
  Object.fromEntries(
    Object.entries(body).map(([n, pose]) => [
      n,
      {
        ...pose,
        yaw: pose.yaw * k,
        chest: pose.chest * k,
        face: pose.face * k,
      },
    ]),
  );
const pair = (p, up, at, lift) => ({
  ...cut(R, p, up, at, lift),
  ...cut(L, p, up, at, lift),
});

// ---- two blades of light: low, quick, never only one blow
const blades = (() => {
  const wait = {
    ...R([-0.05, 0.02, 0.62], [0.1, -0.62, 0.78]),
    ...L([-0.05, 0.1, 0.68], [0.1, -0.66, 0.74]),
  };
  const guard = { ...WIDE, y: 0.78, lean: 13, bend: 7, nod: -6, ...wait };
  const right = with_(
    lighter(RIGHT),
    {
      top: {
        ...cut(R, [-0.6, 0.35, 0.15], HIGH, -128),
        ...L([0.05, -0.05, 0.75], [0.15, -0.5, 0.85]),
      },
      lead: {
        ...cut(R, [-0.6, 0.3, 0.5], HIGH, -106),
        ...L([0, -0.1, 0.65], [0.1, -0.4, 0.9]),
      },
      mid: {
        ...cut(R, [-0.2, 0.05, 0.88], HIGH, -62),
        ...L([-0.3, -0.1, 0.35], [-0.2, -0.3, 0.9]),
      },
      hit: {
        ...cut(R, [0.32, -0.25, 0.85], HIGH, -6),
        ...L([-0.6, 0.05, 0], [-0.5, 0.2, 0.6]),
      },
      after: {
        ...cut(R, [0.75, -0.45, 0.3], HIGH, 56),
        ...L([-0.7, 0.15, -0.2], [-0.6, 0.4, 0.3]),
      },
      back: {
        ...cut(R, [-0.35, 0.15, 0.8], HIGH, -70),
        ...L([-0.3, 0, 0.5], [0, -0.2, 1]),
      },
    },
    { stop: "parry_left", far: 2.6, cuts: ["tool"], quick: 0.72 },
  );
  return {
    guard,
    // the blow it comes with at the very end
    finale: "right",
    rest: 3.3,
    kneel: {
      ...DOWN,
      ...R([-0.1, -0.7, 0.4], [-0.2, -0.75, 0.6]),
      ...L([-0.1, -0.7, 0.4], [-0.2, -0.75, 0.6]),
    },
    reel: {
      ...OFF,
      ...R([-0.55, -0.7, 0.1], [-0.6, -0.6, 0.5]),
      ...L([-0.65, -0.4, -0.2], [-0.85, -0.3, 0.1]),
    },
    strikes: {
      right,
      left: flipped(right, { stop: "parry_right", cuts: ["tool2"] }),
      cross: with_(
        {
          top: { ...LEAP.back, y: 0.86, z: -0.25, lean: -6, rup: 0.14 },
          lead: { ...LEAP.back, y: 0.88, z: 0.05, lean: 2, rz: 0.6, rup: 0.16 },
          mid: { ...LEAP.back, y: 0.82, z: 0.4, lean: 12, bend: 4, rz: 0.9 },
          hit: { ...LEAP.back, y: 0.74, z: 0.6, lean: 20, bend: 12, rz: 1.05 },
          after: {
            ...LEAP.back,
            y: 0.7,
            z: 0.66,
            lean: 24,
            bend: 16,
            rz: 1.05,
          },
          back: LEAP.back,
        },
        {
          top: pair([-0.6, 0.55, 0.05], HIGH, -132),
          lead: pair([-0.65, 0.45, 0.4], HIGH, -110),
          mid: pair([-0.35, 0.15, 0.85], HIGH, -66),
          hit: pair([0.12, -0.2, 0.92], HIGH, -10),
          after: pair([0.5, -0.5, 0.6], HIGH, 40),
          back: pair([-0.4, 0.2, 0.75], HIGH, -72),
        },
        { stop: "parry_high", far: 2.7, cuts: ["tool", "tool2"], heavy: 2 },
      ),
      crown: with_(
        LEAP,
        {
          top: pair([-0.1, 0.85, -0.1], STEEP, -128),
          lead: pair([-0.1, 0.9, 0.2], STEEP, -104),
          mid: pair([-0.05, 0.5, 0.8], STEEP, -58),
          hit: pair([0, -0.2, 0.95], STEEP, -8),
          after: pair([-0.1, -0.7, 0.55], STEEP, 30),
          back: pair([-0.3, 0.25, 0.8], STEEP, -66),
        },
        { stop: "parry_high", far: 2.7, cuts: ["tool", "tool2"], heavy: 2 },
      ),
      sweep: {
        ...swords.strikes.sweep,
        far: 2.4,
      },
    },
  };
})();

// ---- two daggers, the blades down along its arms
const daggers = (() => {
  const guard = {
    ...WIDE,
    y: 0.72,
    lean: 17,
    bend: 9,
    yaw: -10,
    chest: -4,
    face: 12,
    nod: -12,
    lx: 0.44,
    lz: -0.56,
    rx: -0.34,
    rz: 0.5,
    ...R([0.22, -0.35, 0.6], [-0.95, -0.2, 0.25], [0, 1, 0]),
    ...L([0.12, -0.52, 0.5], [-0.93, -0.25, 0.25], [0, 1, 0]),
    overR: 1,
    overL: 1,
  };
  const Y = [0, 1, 0];
  const right = with_(
    lighter(RIGHT, 0.9),
    {
      top: {
        ...R([-0.62, 0.05, 0.05], [-0.62, -0.05, -0.78], Y),
        ...L([0.2, -0.2, 0.65], [-0.9, 0, 0.45], Y),
      },
      lead: {
        ...R([-0.75, 0.05, 0.42], [-0.9, 0, -0.4], Y),
        ...L([0.1, -0.25, 0.6], [-0.95, 0, 0.3], Y),
      },
      mid: {
        ...R([-0.35, 0, 0.88], [-0.98, 0, 0.18], Y),
        ...L([-0.2, -0.35, 0.4], [-0.95, -0.1, 0.1], Y),
      },
      hit: {
        ...R([0.28, -0.08, 0.92], [-0.72, 0, 0.7], Y),
        ...L([-0.4, -0.4, 0.15], [-0.9, -0.1, -0.2], Y),
      },
      after: {
        ...R([0.75, -0.2, 0.45], [0.05, -0.05, 1], Y),
        ...L([-0.5, -0.4, 0], [-0.8, -0.1, -0.5], Y),
      },
      back: {
        ...R([-0.3, 0.1, 0.8], [-0.95, 0.1, 0.1], Y),
        ...L([0.1, -0.2, 0.6], [-0.95, 0, 0.3], Y),
      },
    },
    { stop: "parry_left", far: 1.85, cuts: ["tool"], quick: 0.6, ghost: true },
  );
  const both = (...a) => ({ ...R(...a), ...L(...a) });
  return {
    guard,
    // the blow it comes with at the very end
    finale: "right",
    rest: 3.4,
    kneel: {
      ...DOWN,
      ...both([-0.1, -0.65, 0.45], [-0.6, -0.7, 0.2]),
      overR: 1,
      overL: 1,
    },
    reel: {
      ...OFF,
      ...R([-0.5, -0.7, 0.1], [-0.7, -0.5, -0.3]),
      ...L([-0.6, -0.4, -0.1], [-0.9, -0.3, -0.2]),
    },
    strikes: {
      right,
      left: flipped(right, { stop: "parry_right", cuts: ["tool2"] }),
      crown: with_(
        LEAP,
        {
          top: both([-0.12, 0.92, 0.1], [-0.05, 0.1, 1], [1, 0, 0]),
          lead: both([-0.1, 0.9, 0.35], [-0.03, -0.2, 0.98], [1, 0, 0]),
          mid: both([-0.05, 0.5, 0.82], [0, -0.6, 0.8], [1, 0, 0]),
          hit: both([0, -0.1, 0.96], [0, -0.92, 0.4], [1, 0, 0]),
          after: both([-0.05, -0.6, 0.7], [0, -0.99, -0.1], [1, 0, 0]),
          back: both([-0.3, 0.3, 0.75], [-0.3, -0.1, 0.95], [1, 0, 0]),
        },
        { stop: "parry_high", far: 2.2, cuts: ["tool", "tool2"], heavy: 2 },
      ),
      cross: with_(
        LUNGE,
        {
          top: both([-0.85, 0.05, -0.1], [-0.35, 0, -0.93], Y),
          lead: both([-0.92, 0.02, 0.3], [-0.75, 0, -0.65], Y),
          mid: both([-0.5, 0, 0.82], [-0.99, 0, 0.05], Y),
          hit: both([0.1, -0.06, 0.96], [-0.85, 0, 0.5], Y),
          after: both([0.62, -0.12, 0.62], [-0.3, 0, 0.95], Y),
        },
        {
          dodge: "slip",
          far: 2.15,
          cuts: ["tool", "tool2"],
          ghost: true,
        },
      ),
    },
  };
})();

// ---- a rifle, from far away, and now and then all of it at once
const rifle = (() => {
  const guard = {
    ...WIDE,
    y: 0.92,
    lean: 3,
    bend: 3,
    yaw: -28,
    chest: -16,
    face: 40,
    lz: -0.4,
    rz: 0.36,
    ...R([0.1, -0.4, 0.52], [0.22, -0.3, 0.93]),
    ...L([0.2, -0.5, 0.5], [0.2, 0.2, 0.95]),
    two: 1,
    wing: 6,
  };
  const aims = {
    y: 0.86,
    z: -0.06,
    lean: 6,
    bend: 4,
    yaw: -34,
    chest: -20,
    face: 50,
    nod: 2,
    tip: 0,
    lz: -0.55,
    rz: 0.5,
    ...R([0.12, 0.04, 0.6], [0.02, -0.02, 1]),
    wing: 12,
  };
  const kicks = {
    ...aims,
    z: -0.2,
    lean: -3,
    bend: 0,
    ...R([0.1, 0.12, 0.42], [0.02, 0.2, 0.98]),
    wing: 20,
  };
  const at = R([0, -0.35, 0.6], [0.1, -0.1, 1]);
  return {
    guard,
    // the blow it comes with at the very end
    finale: "crown",
    shoots: true,
    rest: 5,
    kneel: {
      ...DOWN,
      ...R([-0.1, -0.75, 0.35], [0.1, -0.85, 0.5]),
      two: 0,
      ...L([-0.05, -0.6, 0.6], [0, 0.2, 1]),
      wing: -4,
    },
    reel: {
      ...OFF,
      ...R([-0.5, -0.75, 0.1], [-0.3, -0.7, 0.65]),
      two: 0,
      ...L([-0.65, -0.3, 0.1], [-0.6, 0.4, 0.6]),
      wing: 16,
    },
    strikes: {
      shot: {
        stop: "parry_high",
        far: 5,
        shot: { from: "tool", fast: 34 },
        top: aims,
        lead: kicks,
        mid: { ...kicks, z: -0.17 },
        hit: { ...aims, z: -0.12 },
        after: aims,
        back: { ...kicks, y: 0.84, z: -0.35, lean: -8 },
      },
      // out of the air, feet first
      sweep: {
        dodge: "slip",
        far: 2.05,
        cuts: [],
        with: "footR",
        top: {
          ...LEAP.top,
          y: 1.32,
          z: -0.5,
          lup: 0.6,
          rup: 0.75,
          lz: -0.5,
          rz: 0.1,
          ...at,
          wing: 34,
        },
        lead: {
          y: 1.34,
          z: -0.1,
          lean: -14,
          bend: 10,
          yaw: 0,
          chest: -10,
          nod: -4,
          face: 8,
          lx: 0.2,
          rx: -0.12,
          lz: -0.3,
          rz: 0.6,
          lup: 0.7,
          rup: 0.9,
          lheel: 40,
          rheel: -30,
          ...at,
          wing: 30,
        },
        mid: {
          y: 1.12,
          z: 0,
          lean: -38,
          bend: 24,
          yaw: 8,
          chest: -14,
          nod: 6,
          face: 4,
          lx: 0.2,
          rx: -0.08,
          lz: -0.05,
          rz: 1.35,
          lup: 0.7,
          rup: 1.0,
          lheel: 50,
          rheel: -58,
          ...at,
          wing: 12,
        },
        hit: {
          y: 1.0,
          z: 0.05,
          lean: -48,
          bend: 32,
          yaw: 10,
          chest: -16,
          nod: 12,
          face: 4,
          lx: 0.2,
          rx: -0.06,
          lz: 0.1,
          rz: 1.62,
          lup: 0.62,
          rup: 0.92,
          lheel: 60,
          rheel: -66,
          ...at,
          wing: 4,
        },
        after: {
          y: 0.66,
          z: 0.35,
          lean: 10,
          bend: 14,
          yaw: 0,
          chest: -6,
          nod: -8,
          face: 6,
          lx: 0.3,
          rx: -0.24,
          lz: -0.35,
          rz: 0.75,
          lup: 0,
          rup: 0,
          lheel: 40,
          rheel: 0,
          ...at,
          wing: 20,
        },
      },
      // when it has to come close: the barrel first
      crown: with_(
        LUNGE,
        {
          top: { ...R([-0.15, -0.3, 0.05], [0.12, 0.1, 1]), wing: 26 },
          lead: { ...R([-0.12, -0.3, 0.2], [0.08, 0.05, 1]), wing: 22 },
          mid: { ...R([0, -0.2, 0.6], [0.04, 0, 1]), wing: 10 },
          hit: { ...R([0.1, -0.1, 0.9], [0.02, 0, 1]), wing: 2 },
          after: { ...R([0.1, -0.1, 0.92], [0.02, 0, 1]), wing: 2 },
          back: { ...R([0.05, 0.1, 0.5], [0.1, 0.4, 0.9]), wing: 24 },
        },
        { stop: "parry_left", far: 2.6, cuts: [], with: "tool" },
      ),
    },
  };
})();

// ---- a machine gun in each hand
const guns = (() => {
  const both = (...a) => ({ ...R(...a), ...L(...a) });
  const guard = {
    ...WIDE,
    y: 0.88,
    lean: 4,
    bend: 4,
    yaw: -8,
    chest: -4,
    face: 10,
    lx: 0.46,
    lz: -0.3,
    lyaw: 34,
    rx: -0.44,
    rz: 0.34,
    ryaw: -26,
    ...both([-0.18, -0.82, 0.32], [0.04, -0.04, 1]),
  };
  const braced = {
    y: 0.82,
    lean: 9,
    bend: 6,
    yaw: 0,
    chest: 0,
    face: 0,
    nod: -4,
    lz: -0.44,
    rz: 0.44,
  };
  const up = {
    ...braced,
    ...both([-0.12, -0.66, 0.5], [0.05, 0.01, 1]),
  };
  const one = {
    stop: "parry_left",
    far: 4.5,
    shot: { from: "tool", fast: 30 },
    top: {
      ...up,
      yaw: 6,
      chest: 8,
      ...R([-0.05, -0.55, 0.62], [0.06, 0.02, 1]),
    },
    lead: {
      ...up,
      z: -0.08,
      lean: 4,
      yaw: -8,
      chest: -12,
      ...R([-0.15, -0.6, 0.3], [0.06, 0.16, 1]),
    },
    mid: {
      ...up,
      z: -0.07,
      lean: 5,
      yaw: -7,
      chest: -10,
      ...R([-0.15, -0.6, 0.34], [0.06, 0.12, 1]),
    },
    hit: { ...up, z: -0.04 },
    after: up,
    back: {
      ...up,
      z: -0.24,
      lean: -6,
      bend: -4,
      ...both([-0.3, -0.5, 0.4], [-0.1, 0.4, 0.9]),
    },
  };
  return {
    guard,
    // the blow it comes with at the very end
    finale: "sweep",
    shoots: true,
    rest: 4.5,
    kneel: {
      ...DOWN,
      ...both([-0.25, -0.85, 0.25], [0.05, -0.6, 0.8]),
    },
    reel: {
      ...OFF,
      ...R([-0.4, -0.85, 0.1], [-0.3, -0.5, 0.8]),
      ...L([-0.5, -0.7, 0.1], [-0.5, -0.3, 0.8]),
    },
    strikes: {
      shot: one,
      other: flipped(one, {
        stop: "parry_right",
        shot: { from: "tool2", fast: 30 },
      }),
      salvo: { ...one, salvo: true, top: up, after: up },
      // empty: then it uses them as clubs
      sweep: with_(
        RIGHT,
        {
          top: {
            ...cut(R, [-0.7, -0.35, 0], FLAT, -118),
            ...L([-0.1, -0.8, 0.4], [0.1, 0, 1]),
          },
          lead: {
            ...cut(R, [-0.8, -0.25, 0.35], FLAT, -92),
            ...L([-0.15, -0.8, 0.35], [0, 0, 1]),
          },
          mid: {
            ...cut(R, [-0.5, -0.2, 0.75], FLAT, -56),
            ...L([-0.25, -0.8, 0.2], [-0.2, 0, 0.97]),
          },
          hit: {
            ...cut(R, [0.1, -0.2, 0.92], FLAT, -8),
            ...L([-0.35, -0.8, 0.1], [-0.4, 0, 0.9]),
          },
          after: {
            ...cut(R, [0.6, -0.35, 0.6], FLAT, 46),
            ...L([-0.4, -0.8, 0], [-0.5, 0, 0.85]),
          },
        },
        { dodge: "duck", far: 2.7, cuts: ["tool"] },
      ),
      crown: with_(
        LEAP,
        {
          top: both([-0.2, 0.3, 0.72], [-0.02, 0.62, 0.78]),
          lead: both([-0.2, 0.35, 0.75], [-0.02, 0.6, 0.8]),
          mid: both([-0.15, 0.05, 0.9], [0, 0.35, 0.94]),
          hit: both([-0.1, -0.45, 0.8], [0.02, -0.3, 0.95]),
          after: both([-0.1, -0.7, 0.55], [0.03, -0.45, 0.9]),
          back: both([-0.3, 0, 0.7], [-0.1, 0.5, 0.86]),
        },
        { stop: "parry_high", far: 2.8, cuts: ["tool", "tool2"], heavy: 2 },
      ),
    },
  };
})();

// ---- behind a shield as tall as its legs, a cannon on its back
const shield = (() => {
  const front = {
    guard: 1,
    sx: 0.12,
    sy: 0,
    sz: 1,
    ux: 0.04,
    uy: 1,
    uz: -0.06,
  };
  const guard = {
    ...WIDE,
    y: 0.88,
    lean: 6,
    yaw: 24,
    chest: 12,
    face: -30,
    lx: 0.32,
    lz: 0.42,
    lyaw: 10,
    rx: -0.34,
    rz: -0.44,
    ryaw: -42,
    ...L([0.05, -0.42, 0.55], [0.4, 0.8, 0.4]),
    ...R([-0.15, -0.72, -0.05], [0.3, 0.5, 0.8]),
    ...front,
  };
  const M = flipped(LUNGE);
  const edge = (y, z) => ({ sx: 1, sy: 0, sz: 0.05, ux: 0, uy: -y, uz: -z });
  const slams = flipped(RIGHT);
  return {
    guard,
    // the blow it comes with at the very end
    finale: "crown",
    rest: 3.7,
    kneel: {
      ...DOWN,
      ...L([-0.1, -0.5, 0.6], [0.3, 0.8, 0.4]),
      ...R([-0.1, -0.8, 0.3], [0.1, 0.3, 0.9]),
      ...front,
    },
    reel: {
      ...OFF,
      ...R([-0.5, -0.6, 0.3], [-0.2, 0.4, 0.8]),
      ...L([-0.75, -0.5, -0.1], [0.1, 0.4, 0.8]),
      guard: 0,
    },
    strikes: {
      // the other fist
      right: with_(
        RIGHT,
        {
          top: {
            ...R([-0.4, -0.2, -0.3], [0.2, 0.9, 0.2]),
            ...L([0.05, -0.35, 0.65], [0.4, 0.8, 0.4]),
          },
          lead: {
            lz: 0.36,
            ...R([-0.45, -0.1, 0.05], [0.2, 0.95, 0]),
            ...L([-0.05, -0.4, 0.55], [0.4, 0.8, 0.4]),
          },
          mid: {
            lz: 0,
            ...R([-0.15, 0, 0.75], [0.4, 0.9, 0]),
            ...L([-0.25, -0.5, 0.35], [0.3, 0.8, 0.4]),
            sx: 0.5,
            sz: 0.8,
          },
          hit: {
            lz: -0.36,
            ...R([0.18, 0, 0.99], [0.7, 0.7, 0]),
            ...L([-0.4, -0.55, 0.15], [0.2, 0.7, 0.6]),
            sx: 0.8,
            sz: 0.5,
          },
          after: {
            lz: -0.42,
            ...R([0.35, -0.1, 0.92], [0.8, 0.6, 0.1]),
            ...L([-0.45, -0.55, 0.1], [0.2, 0.7, 0.6]),
            sx: 0.9,
            sz: 0.3,
          },
          back: {
            ...R([-0.35, 0, 0.5], [0.2, 0.95, 0]),
            ...L([0, -0.4, 0.6], [0.4, 0.8, 0.4]),
          },
        },
        { stop: "parry_left", far: 2.15, cuts: [], with: "fistR" },
      ),
      // the lower edge of the shield, from above
      crown: with_(
        { ...slams, back: flipped(RIGHT).back },
        {
          top: {
            ...L([-0.3, 0.8, -0.1], [0.2, 0.3, 0.9]),
            ...edge(0.75, -0.65),
            ...R([0, -0.5, 0.5], [0.2, 0.6, 0.7]),
          },
          lead: {
            ...L([-0.3, 0.8, 0.25], [0.2, 0.2, 0.95]),
            ...edge(0.95, -0.3),
            ...R([-0.1, -0.55, 0.4], [0.2, 0.6, 0.7]),
          },
          mid: {
            ...L([-0.15, 0.35, 0.85], [0.1, 0.5, 0.85]),
            ...edge(0.85, 0.5),
            ...R([-0.25, -0.6, 0.15], [0.2, 0.6, 0.7]),
          },
          hit: {
            ...L([0.05, -0.15, 0.95], [0.1, 0.9, 0.4]),
            ...edge(0.1, 0.99),
            ...R([-0.35, -0.6, -0.1], [0.2, 0.6, 0.7]),
          },
          after: {
            ...L([0.1, -0.5, 0.8], [0.1, 0.95, 0.2]),
            ...edge(-0.4, 0.9),
            ...R([-0.4, -0.55, -0.2], [0.2, 0.6, 0.7]),
          },
          back: {
            ...L([-0.2, 0.3, 0.8], [0.1, 0.5, 0.85]),
            ...edge(0.9, 0.4),
            ...R([-0.2, -0.5, 0.3], [0.2, 0.6, 0.7]),
          },
        },
        { stop: "parry_high", far: 2.45, cuts: ["extra"], heavy: 2 },
      ),
      // all of its weight behind the shield
      sweep: with_(
        M,
        {
          top: {
            ...L([-0.05, -0.35, 0.3], [0.4, 0.8, 0.4]),
            ...R([-0.2, -0.6, 0.2], [0.2, 0.6, 0.7]),
          },
          lead: {
            ...L([0, -0.3, 0.45], [0.4, 0.8, 0.4]),
            ...R([-0.25, -0.6, 0.1], [0.2, 0.6, 0.7]),
          },
          mid: {
            ...L([0.05, -0.2, 0.75], [0.4, 0.8, 0.4]),
            ...R([-0.35, -0.6, -0.2], [0.2, 0.6, 0.7]),
          },
          hit: {
            ...L([0.12, -0.12, 0.92], [0.4, 0.8, 0.4]),
            ...R([-0.4, -0.55, -0.4], [0.2, 0.6, 0.7]),
          },
          after: {
            ...L([0.12, -0.12, 0.94], [0.4, 0.8, 0.4]),
            ...R([-0.4, -0.55, -0.45], [0.2, 0.6, 0.7]),
          },
        },
        { dodge: "slip", far: 2.35, cuts: [], with: "extra" },
      ),
      // the cannon comes down over its shoulder
      shot: {
        stop: "parry_high",
        far: 5,
        heavy: 2,
        shot: { from: "cannon", fast: 17, big: true },
        top: {
          y: 0.74,
          z: -0.05,
          lean: 10,
          bend: 4,
          yaw: 10,
          chest: 4,
          face: -14,
          lz: 0.5,
          rz: -0.56,
          cup: 76,
          cout: 2,
        },
        lead: {
          y: 0.7,
          z: -0.4,
          lean: -4,
          bend: -4,
          yaw: 10,
          chest: 4,
          face: -14,
          lz: 0.5,
          rz: -0.56,
          cup: 62,
          cout: 2,
        },
        mid: {
          y: 0.7,
          z: -0.36,
          lean: -2,
          bend: -2,
          yaw: 10,
          chest: 4,
          face: -14,
          lz: 0.5,
          rz: -0.56,
          cup: 66,
          cout: 2,
        },
        hit: {
          y: 0.73,
          z: -0.2,
          lean: 5,
          bend: 2,
          yaw: 10,
          chest: 4,
          face: -14,
          lz: 0.5,
          rz: -0.56,
          cup: 74,
          cout: 2,
        },
        after: {
          y: 0.76,
          z: -0.1,
          lean: 8,
          bend: 3,
          yaw: 12,
          chest: 6,
          face: -18,
          lz: 0.5,
          rz: -0.56,
          cup: 70,
          cout: 6,
        },
        back: { ...flipped(RIGHT).back, z: -0.3, guard: 1 },
      },
    },
  };
})();

/**
 * What comes after what. Every row: from which fight on, how often, and the
 * blows. A blow that shines red can only be dodged.
 */
const ROWS = {
  swords: [
    [0, 3, "right"],
    [0, 3, "left"],
    [0, 3, "right", "left"],
    [0, 2, "crown"],
    [0, 2, "thrust"],
    [1, 2, "left", "right", "left"],
    [1, 2, "sweep"],
    [2, 2, "right", "left", "crown"],
    [3, 2, "left", "right", "sweep"],
  ],
  blades: [
    [0, 3, "right", "left"],
    [0, 3, "left", "right"],
    [0, 2, "cross"],
    [0, 2, "crown"],
    [0, 2, "sweep"],
    [1, 3, "left", "right", "left"],
    [1, 2, "right", "left", "cross"],
    [2, 2, "left", "right", "sweep"],
    [3, 2, "right", "left", "right", "left"],
  ],
  daggers: [
    [0, 3, "right"],
    [0, 3, "left"],
    [0, 3, "right", "left"],
    [0, 2, "cross"],
    [0, 2, "crown"],
    [2, 2, "left", "right", "left"],
    [2, 2, "left", "right", "cross"],
  ],
  rifle: [
    [0, 3, "shot"],
    [0, 3, "shot", "shot"],
    [0, 2, "sweep"],
    [1, 3, "shot", "shot", "shot"],
    [2, 2, "shot", "sweep"],
    [2, 2, "shot", "shot", "sweep"],
  ],
  guns: [
    [0, 3, "shot", "other"],
    [0, 3, "salvo"],
    [0, 2, "crown"],
    [0, 2, "sweep"],
    [1, 2, "other", "shot", "other"],
    [2, 2, "shot", "other", "salvo"],
    [3, 2, "sweep", "salvo"],
  ],
  shield: [
    [0, 3, "right"],
    [0, 3, "crown"],
    [0, 3, "shot"],
    [0, 2, "sweep"],
    [1, 2, "right", "crown"],
    [2, 2, "shot", "sweep"],
    [2, 2, "crown", "right"],
  ],
};
/** The next few blows of a drawn one: never the same row twice. */
const row = (rows, roll = Math.random) => {
  let last = null;
  return (level, seen) => {
    const may = rows.filter(
      (r) => r[0] <= level && r !== last && (seen || r[2] !== "sweep"),
    );
    let k = roll() * may.reduce((s, r) => s + r[1], 0);
    last = may.find((r) => (k -= r[1]) < 0) ?? may[0];
    return last.slice(2);
  };
};
/** The old ones strike as it comes. */
const any =
  (roll = Math.random) =>
  (level, seen) => {
    const many = 1 + Math.floor(roll() * (2.2 + Math.min(1.8, level * 0.4)));
    const out = [];
    for (let i = 0; i < many; i++) {
      const red = seen + i > 0 && roll() < Math.min(0.4, 0.24 + 0.03 * level);
      const from = red ? ["thrust", "sweep"] : ["crown", "right", "left"];
      const left = from.filter((k) => k !== out.at(-1));
      out.push(left[Math.floor(roll() * left.length)]);
    }
    return out;
  };

const STYLES = { swords, blades, daggers, rifle, guns, shield };

/** How a machine fights: its poses, its blows, and in which order they come. */
export function styleOf({ pick, measures }) {
  const own = measures && STYLES[pick.tool];
  if (!own)
    return {
      drawn: false,
      guard: GUARD[pick.tool],
      kneel: KNEEL,
      reel: REEL,
      last: LAST,
      rest: 3.1,
      finale: "crown",
      strikes: STRIKES,
      plan: any(),
    };
  const { hit } = own.strikes[own.finale];
  return {
    ...own,
    drawn: true,
    // how it stands in its last blow when his sword goes through it
    last: {
      ...hit,
      y: 0.88,
      z: 0.3,
      lean: 9,
      bend: 7,
      yaw: 4,
      chest: 6,
      nod: -6,
      lz: -0.42,
      rz: 0.6,
      lup: 0,
      rup: 0,
      lheel: 0,
      rheel: 0,
    },
    plan: row(ROWS[pick.tool]),
  };
}
