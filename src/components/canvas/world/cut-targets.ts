import type { Vector3 } from "three";

export type CutMaterial = "bamboo" | "straw";

/** Something a swing can cut: bamboo, a straw post. */
export interface CutTarget {
  /** Its foot on the ground. */
  position: Vector3;
  material: CutMaterial;
  /**
   * Cuts it with a swing: the cut plane's normal and the blade's sweep, in
   * world space, at about `height` (world y). False when nothing is left to
   * cut there, as on a stump too short to take another slice.
   */
  cut: (normal: Vector3, height: number, sweep: Vector3) => boolean;
}

const targets = new Set<CutTarget>();

export function registerCutTarget(target: CutTarget) {
  targets.add(target);
  return () => {
    targets.delete(target);
  };
}

/**
 * Whether a target is within `reach` of origin, inside the cone around
 * `forward` (a flat unit vector; `arc` is the cosine of the half-angle).
 */
function inCone(
  target: CutTarget,
  origin: Vector3,
  forward: Vector3,
  reach: number,
  arc: number,
) {
  const dx = target.position.x - origin.x;
  const dz = target.position.z - origin.z;
  const distance = Math.hypot(dx, dz);
  if (distance > reach) return null;
  if (distance > 0.05 && (dx * forward.x + dz * forward.z) / distance < arc) {
    return null;
  }
  return distance;
}

/** Every target a swing reaches. */
export function targetsInReach(
  origin: Vector3,
  forward: Vector3,
  reach: number,
  arc: number,
) {
  const found: CutTarget[] = [];
  for (const target of targets) {
    if (inCone(target, origin, forward, reach, arc) !== null)
      found.push(target);
  }
  return found;
}

/** The nearest target in the cone, for a swing to turn toward. */
export function nearestTarget(
  origin: Vector3,
  forward: Vector3,
  reach: number,
  arc: number,
) {
  let best: CutTarget | null = null;
  let bestDistance = Infinity;
  for (const target of targets) {
    const distance = inCone(target, origin, forward, reach, arc);
    if (distance !== null && distance < bestDistance) {
      best = target;
      bestDistance = distance;
    }
  }
  return best;
}

/** Whether anything cuttable stands within `radius` of a point. */
export function anyTargetNear(origin: Vector3, radius: number) {
  for (const target of targets) {
    const dx = target.position.x - origin.x;
    const dz = target.position.z - origin.z;
    if (dx * dx + dz * dz <= radius * radius) return true;
  }
  return false;
}
