// A model kit as numbers: what the card needs to draw each of its parts. This
// is the slow half, so a worker does it.
import { DRAWN, fetched, unfold } from "./drawn.mjs";
import { limbs, mech } from "./mech.mjs";

const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));

/**
 * The machine of a number: its name and its parts, each with where its corners
 * are (p), which way they look (n) and their colour (c: the eye's scale, and
 * how much of it is metal in the lower half of the last one; 255 glows).
 * moving: in the pieces it moves with, each with its joint at 0.
 */
export function lay(seed, moving = false) {
  const { name, meaning, code, coat, pick, parts } = (moving ? limbs : mech)(
    seed,
  );
  return {
    seed,
    name,
    meaning,
    code,
    pick,
    glows: coat.g.slice(0, 3),
    parts: parts.map(({ id, twin, at, quat, list }) => {
      const p = new Float32Array(list.length * 9);
      const n = new Int8Array(list.length * 12);
      const c = new Uint8Array(list.length * 12);
      const box = [
        Infinity,
        Infinity,
        Infinity,
        -Infinity,
        -Infinity,
        -Infinity,
      ];
      list.forEach((t, i) => {
        for (let k = 0; k < 3; k++) {
          const { x, y, z } = t.p[k];
          const at = [x, y, z];
          p.set(at, i * 9 + k * 3);
          at.forEach((v, j) => {
            box[j] = Math.min(box[j], v);
            box[j + 3] = Math.max(box[j + 3], v);
          });
          n.set([t.n.x * 127, t.n.y * 127, t.n.z * 127, 0], i * 12 + k * 4);
          const open = t.o ? t.o[k] : 1;
          const metal = t.c[3] ?? 0;
          c.set(
            [
              ...t.c
                .slice(0, 3)
                .map((v) => byte((v * (metal > 1.5 ? 1 : open)) ** (1 / 2.6))),
              metal > 1.5 ? 255 : Math.round(metal * 127),
            ],
            i * 12 + k * 4,
          );
        }
      });
      return { id, twin, at, quat, box, p, n, c };
    }),
  };
}

/** The same for any of them: those that were drawn have to be fetched first. */
export async function make(seed, moving, base) {
  const drawn = DRAWN[seed];
  if (!drawn) return lay(seed, moving);
  const { name, meaning, paints } = drawn;
  return {
    seed,
    name,
    meaning,
    pick: { tool: "greatsword", extra: "none" },
    glows: paints.g.slice(0, 3),
    ...unfold(await fetched(seed, base), seed),
  };
}
