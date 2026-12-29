// Machines that were drawn one by one instead of rolled like dice. Each comes
// as a small file: its pieces with their joints at 0, what every face is
// painted with, and how open every corner lies. What is on its right is the
// mirror picture of its left. Written by mech/export.py.
import { read } from "../bytes.mjs";

/**
 * Every ground edge is the lighter sister of its paint, and the darker the
 * paint, the more. k: how much of itself, w: how much white comes on top.
 */
const ground = (c, k = 0.42, w = 0.05) => {
  const dark = (1 - Math.max(...c)) ** 1.5;
  return c.map((v) => Math.min(1, v + dark * (v * k + w)));
};

/**
 * All the paints of a machine out of a few colours: red, green and blue as
 * light has them, and how much of it is metal; 2 means that it glows. a, b, c
 * are its armour, p its trim, g and h (its eyes) light, s steel, d its frame,
 * m what lies between them. An e after the letter is the ground edge of the
 * same, k are gaps.
 */
function shades({
  a,
  b,
  c,
  p,
  g,
  h = g,
  s = [0.42, 0.43, 0.46],
  d = [0.019, 0.02, 0.025],
  m = [0.052, 0.054, 0.065],
}) {
  return {
    a: [...a, 0.05],
    ae: [...ground(a), 0.05],
    b: [...b, 0.05],
    be: [...ground(b), 0.05],
    c: [...c, 0.05],
    ce: [...ground(c), 0.05],
    p: [...p, 0.25],
    pe: [...ground(p), 0.25],
    s: [...s, 0.85],
    se: [0.9, 0.9, 0.94, 0.3],
    d: [...d, 0.25],
    de: [...ground(d, 0.9, 0.05), 0.4],
    m: [...m, 0.25],
    me: [...ground(m, 0.7, 0.08), 0.35],
    k: [0.006, 0.006, 0.008, 0],
    g: [...g, 2],
    h: [...h, 2],
    he: [...h, 2],
    r: [...g.map((v) => v * 0.35), 2],
  };
}

/** What they are called, and the colours they were drawn in. */
export const DRAWN = {
  kite: {
    name: "Kite",
    meaning: "the one that rides the wind",
    colours: {
      a: [0.64, 0.64, 0.69],
      b: [0.46, 0.013, 0.013],
      c: [0.058, 0.06, 0.072],
      p: [0.6, 0.37, 0.09],
      g: [0.02, 0.74, 0.84],
      h: [0.1, 0.95, 0.85],
    },
  },
  bastion: {
    name: "Bastion",
    meaning: "the wall that walks",
    colours: {
      a: [0.52, 0.44, 0.34],
      b: [0.02, 0.066, 0.042],
      c: [0.56, 0.105, 0.008],
      p: [0.58, 0.34, 0.05],
      g: [0.03, 0.66, 0.2],
      h: [0.08, 0.88, 0.36],
    },
  },
  mantis: {
    name: "Mantis",
    meaning: "the one that waits",
    colours: {
      a: [0.58, 0.54, 0.66],
      b: [0.12, 0.028, 0.17],
      c: [0.66, 0.47, 0.2],
      p: [0.6, 0.38, 0.12],
      g: [0.2, 0.78, 0.012],
      h: [0.5, 0.98, 0.16],
    },
    // what is steel on the others is lilac here
    own: { s: [0.4, 0.29, 0.54, 0.05], se: [0.6, 0.5, 0.74, 0.05] },
  },
  ronin: {
    name: "Ronin",
    meaning: "two swords and no master",
    colours: {
      a: [0.6, 0.53, 0.41],
      b: [0.026, 0.03, 0.066],
      c: [0.42, 0.012, 0.012],
      p: [0.62, 0.35, 0.06],
      g: [0.95, 0.46, 0.015],
      h: [1, 0.6, 0.04],
      s: [0.62, 0.63, 0.68],
    },
  },
  barrage: {
    name: "Barrage",
    meaning: "the storm from both hands",
    colours: {
      a: [0.42, 0.4, 0.41],
      b: [0.74, 0.36, 0.006],
      c: [0.03, 0.032, 0.04],
      p: [0.62, 0.34, 0.03],
      g: [0.02, 0.68, 0.66],
      h: [0.1, 0.92, 0.84],
      s: [0.6, 0.6, 0.62],
    },
  },
  wraith: {
    name: "Wraith",
    meaning: "the one you never see",
    colours: {
      a: [0.03, 0.03, 0.036],
      b: [0.018, 0.115, 0.12],
      c: [0.52, 0.51, 0.55],
      p: [0.42, 0.42, 0.46],
      g: [0.05, 0.78, 0.6],
      h: [0.95, 0.02, 0.015],
      d: [0.015, 0.016, 0.02],
      m: [0.038, 0.04, 0.048],
    },
    // its daggers are glass, not steel
    own: { s: [0.05, 0.4, 0.36, 0.05], se: [0.34, 0.9, 0.78, 0] },
  },
  oni: {
    name: "Kuro-Oni",
    meaning: "the black demon",
    paints: {
      a: [0.0125, 0.0132, 0.0165, 0.12],
      ae: [0.075, 0.08, 0.094, 0.5],
      b: [0.42, 0.435, 0.51, 0.04],
      be: [0.62, 0.64, 0.73, 0.06],
      c: [0.3, 0.004, 0.006, 0.1],
      ce: [0.6, 0.03, 0.03, 0.1],
      s: [0.3, 0.29, 0.31, 0.85],
      se: [0.8, 0.81, 0.86, 0.3],
      d: [0.0135, 0.014, 0.017, 0.25],
      de: [0.075, 0.08, 0.095, 0.55],
      k: [0.004, 0.004, 0.005, 0],
      g: [0.8, 0.002, 0.008, 2],
      p: [0.42, 0.003, 0.007, 0.05],
      pe: [0.66, 0.018, 0.022, 0.05],
      h: [1, 0.075, 0.04, 2],
      he: [1, 0.075, 0.04, 2],
      m: [0.075, 0.078, 0.094, 0.25],
      me: [0.27, 0.278, 0.32, 0.4],
      r: [0.3, 0.001, 0.004, 2],
    },
  },
};

/** The other colours the six come in. */
export const LOOKS = [
  {
    name: "Night",
    a: [0.026, 0.028, 0.036],
    b: [0.2, 0.005, 0.007],
    c: [0.15, 0.155, 0.175],
    p: [0.5, 0.3, 0.07],
    g: [0.95, 0.025, 0.02],
  },
  {
    name: "Frost",
    a: [0.6, 0.66, 0.72],
    b: [0.055, 0.19, 0.4],
    c: [0.04, 0.052, 0.078],
    p: [0.5, 0.54, 0.6],
    g: [0.12, 0.66, 0.98],
  },
  {
    name: "Dune",
    a: [0.46, 0.31, 0.155],
    b: [0.15, 0.062, 0.022],
    c: [0.05, 0.043, 0.036],
    p: [0.6, 0.2, 0.02],
    g: [0.98, 0.5, 0.06],
  },
  {
    name: "Jade",
    a: [0.5, 0.49, 0.42],
    b: [0.02, 0.16, 0.085],
    c: [0.024, 0.032, 0.028],
    p: [0.6, 0.38, 0.09],
    g: [0.3, 0.95, 0.32],
  },
  {
    name: "Blossom",
    a: [0.64, 0.62, 0.64],
    b: [0.62, 0.2, 0.28],
    c: [0.085, 0.045, 0.075],
    p: [0.6, 0.38, 0.27],
    g: [0.98, 0.24, 0.5],
  },
  {
    name: "Indigo",
    a: [0.034, 0.048, 0.155],
    b: [0.58, 0.56, 0.52],
    c: [0.46, 0.014, 0.014],
    p: [0.6, 0.38, 0.09],
    g: [0.98, 0.68, 0.08],
  },
  {
    name: "Bronze",
    a: [0.27, 0.135, 0.055],
    b: [0.042, 0.04, 0.038],
    c: [0.09, 0.22, 0.19],
    p: [0.62, 0.42, 0.15],
    g: [0.16, 0.9, 0.74],
  },
];

/** What a machine is painted with. look: 0 as it was drawn, else one of LOOKS. */
export function painted(which, look = 0) {
  const { colours, own, paints } = DRAWN[which];
  if (paints) return paints;
  if (!look) return { ...shades(colours), ...own };
  return shades({
    ...colours,
    d: undefined,
    m: undefined,
    h: undefined,
    ...LOOKS[look - 1],
  });
}

const files = new Map();
/** The file of a machine: fetched once, sooner or later. */
export function fetched(which, base) {
  if (!files.has(which)) {
    const file = read(`${base}machines/${which}.bin`);
    file.catch(() => files.delete(which));
    files.set(which, file);
  }
  return files.get(which);
}

/** Its own words first, then the numbers they point into. */
export function open(buffer) {
  const long = new DataView(buffer).getUint32(0, true);
  const head = JSON.parse(
    new TextDecoder().decode(new Uint8Array(buffer, 4, long)),
  );
  return { head, bytes: new Uint8Array(buffer, 4 + long) };
}

/** Numbers up to 65535 that were kept as the steps between them, low bytes first. */
export function steps(bytes, from, n) {
  const out = new Int32Array(n);
  let v = 0;
  for (let i = 0; i < n; i++) {
    const z = bytes[from + i] | (bytes[from + n + i] << 8);
    v = (v + ((z >> 1) ^ -(z & 1))) & 65535;
    out[i] = v;
  }
  return out;
}

const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));

/**
 * A machine out of its file, as lay() gives them: its pieces, its measures,
 * and how each piece hangs on another one when it stands on a table: whose,
 * where, and how it is turned.
 * @param paints  what it is painted with
 * @param wants   which of its pieces, by their names
 */
export function unfold(buffer, paints, wants = () => true) {
  const { head, bytes } = open(buffer);
  // every paint in 32 shades, from the darkest corner to an open one
  const shades = head.mats.map((m) => {
    const [r, g, b, metal] = paints[m] ?? paints.a;
    const glows = metal > 1.5;
    return Array.from({ length: 32 }, (_, i) => [
      ...[r, g, b].map((v) => byte((v * (glows ? 1 : i / 31)) ** (1 / 2.6))),
      glows ? 255 : Math.round(metal * 127),
    ]);
  });
  const parts = [];
  for (const { id, nv, nt, lo, sp, v, i, m, o, twin } of head.pieces) {
    if (!wants(id)) continue;
    const at = [0, 1, 2].map((k) => steps(bytes, v + k * nv * 2, nv));
    const of = [0, 1, 2].map((k) => steps(bytes, i + k * nt * 2, nt));
    const p = new Float32Array(nt * 9);
    const n = new Int8Array(nt * 12);
    const c = new Uint8Array(nt * 12);
    for (let t = 0; t < nt; t++) {
      for (let k = 0; k < 3; k++) {
        const j = of[k][t];
        for (let a = 0; a < 3; a++)
          p[t * 9 + k * 3 + a] = lo[a] + (at[a][j] / 65535) * sp[a];
        c.set(shades[bytes[m + t]][bytes[o + k * nt + t]], t * 12 + k * 4);
      }
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = p.subarray(t * 9, t * 9 + 9);
      const [ux, uy, uz] = [bx - ax, by - ay, bz - az];
      const [wx, wy, wz] = [cx - ax, cy - ay, cz - az];
      const [x, y, z] = [
        uy * wz - uz * wy,
        uz * wx - ux * wz,
        ux * wy - uy * wx,
      ];
      const l = 127 / (Math.hypot(x, y, z) || 1);
      for (let k = 0; k < 3; k++) n.set([x * l, y * l, z * l], t * 12 + k * 4);
    }
    const box = [...lo, ...lo.map((a, k) => a + sp[k])];
    parts.push({
      id,
      twin: null,
      at: [0, 0, 0],
      quat: [0, 0, 0, 1],
      box,
      p,
      n,
      c,
    });
    if (twin) parts.push(mirrored(parts.at(-1)));
  }
  return { parts, measures: head.measures, rest: head.rest };
}

/** The same piece for its other side. */
function mirrored({ id, box, p, n, c, ...rest }) {
  const q = p.slice();
  const m = n.slice();
  const d = c.slice();
  for (let t = 0; t < p.length / 9; t++)
    for (let k = 0; k < 3; k++) {
      // the other way round, or one would look at its back
      const j = [0, 2, 1][k];
      const [a, b] = [t * 9 + k * 3, t * 9 + j * 3];
      q.set([-p[b], p[b + 1], p[b + 2]], a);
      const [e, f] = [t * 12 + k * 4, t * 12 + j * 4];
      m.set([-n[f], n[f + 1], n[f + 2], 0], e);
      d.set(c.subarray(f, f + 4), e);
    }
  const [x0, y0, z0, x1, y1, z1] = box;
  return {
    ...rest,
    id: id.slice(0, -1) + "R",
    box: [-x1, y0, z0, -x0, y1, z1],
    p: q,
    n: m,
    c: d,
  };
}
