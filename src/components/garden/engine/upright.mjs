// Where a shot meets something that stands upright: a pole, a man of straw, a
// machine.

/**
 * @param at    its foot, r: how thick it is
 * @param from  where the line begins, way: where it goes, far: how far
 * @param wide  how thick the line itself is
 * @returns how far along the line that is, and how high; null: it goes past
 */
export function upright(at, r, from, way, far, wide = 0) {
  // seen from above it is a circle
  const [x, z] = [at.x - from.x, at.z - from.z];
  const flat = way.x * way.x + way.z * way.z;
  if (flat < 1e-6) return null;
  const s = (x * way.x + z * way.z) / flat;
  if (s < 0 || s > far + 0.2) return null;
  const off = Math.hypot(way.x * s - x, way.z * s - z);
  if (off > r + wide) return null;
  const deep = Math.sqrt(Math.max(0, r * r - off * off) / flat);
  return { far: s - deep, y: from.y + way.y * s };
}
