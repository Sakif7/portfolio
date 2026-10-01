// Places the player can use: a board to read, a bell to ring. Each has a
// position on the ground, a reach and a prompt. The world finds the nearest
// one in reach every frame; the HUD shows its prompt.

export interface InteractionPoint {
  id: string;
  /** What happens, as the prompt says it: "Read the quest board". */
  label: string;
  /** On the ground, in world metres (x, z). */
  x: number;
  z: number;
  /** How close the player has to be, in metres. */
  radius: number;
  onInteract: () => void;
}

const points = new Map<string, InteractionPoint>();

export function registerInteraction(point: InteractionPoint) {
  points.set(point.id, point);
  return () => {
    if (points.get(point.id) === point) points.delete(point.id);
  };
}

/** The closest point whose reach covers (x, z), or null. */
export function nearestInteraction(x: number, z: number) {
  let nearest: InteractionPoint | null = null;
  let best = Infinity;
  for (const point of points.values()) {
    const distance = Math.hypot(point.x - x, point.z - z);
    if (distance <= point.radius && distance < best) {
      nearest = point;
      best = distance;
    }
  }
  return nearest;
}
