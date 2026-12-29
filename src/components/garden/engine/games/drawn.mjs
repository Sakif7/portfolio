// Machines that were drawn one by one instead of rolled like dice. Each comes
// as a small file: its pieces with their joints at 0, what every face is
// painted with, and how open every corner lies. What is on its right is the
// mirror picture of its left. Written by mech/export.py.
import { read } from "../bytes.mjs";

/**
 * Its paints: red, green and blue as light has them, and how much of it is
 * metal; 2 means that it glows. a, b, c are its armour; an e after the letter
 * is the ground edge of the same; s steel, d its frame, m what lies between
 * them, k gaps, p and r red, g and h light.
 */
export const DRAWN = {
  oni: {
    name: "Kuro-Oni",
    meaning: "The black demon",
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
function open(buffer) {
  const long = new DataView(buffer).getUint32(0, true);
  const head = JSON.parse(
    new TextDecoder().decode(new Uint8Array(buffer, 4, long)),
  );
  return { head, bytes: new Uint8Array(buffer, 4 + long) };
}

/** Numbers up to 65535 that were kept as the steps between them, low bytes first. */
function steps(bytes, from, n) {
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
 * A machine out of its file, as lay() gives them: its pieces, and its measures.
 * @param paints  how it is painted instead
 */
export function unfold(buffer, which, paints = DRAWN[which].paints) {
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
  return { parts, measures: head.measures };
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
