import { Vector3, type Object3D } from "three";

/**
 * What the player and the camera share, read and written every frame. Plain
 * module state, so neither re-renders React.
 */
export const rig = {
  /** The camera's heading around the player in radians; 0 looks toward -Z. */
  yaw: 0,
  /** The player's feet, as drawn this frame. */
  player: new Vector3(),
  /** Where a click or tap sent the player, until they get there. */
  moveTarget: null as Vector3 | null,
  /** A landed cut's nudge to the camera, decaying to nothing. */
  kick: new Vector3(),
};

/** The walkable circle over the gate and the plaza, until the island has edges. */
// The south edge stops on the sand, short of the water (z = 9.9).
export const BOUNDS = { x: 0, z: -8, radius: 17.5 };

// Writers, so components never assign to module state themselves.

export function turnCamera(by: number) {
  rig.yaw += by;
}

/** Sends the player to a ground point, kept inside the bounds; null stops. */
export function setMoveTarget(point: Vector3 | null) {
  if (!point) {
    rig.moveTarget = null;
    return;
  }
  const target = (rig.moveTarget ??= new Vector3()).copy(point);
  clampToBounds(target);
}

/** Nudges the camera along a direction; the camera eases it back. */
export function kickCamera(direction: Vector3, strength: number) {
  rig.kick.copy(direction).multiplyScalar(strength);
}

/** Eases the nudge away; returns what's left of it. */
export function settleKick(delta: number) {
  rig.kick.multiplyScalar(Math.exp(-18 * delta));
  return rig.kick;
}

/** Where the player is drawn this frame: the world position of their feet. */
export function placePlayer(feet: Object3D) {
  feet.getWorldPosition(rig.player);
}

/** Pulls a point on the ground back inside the walkable circle. */
export function clampToBounds(point: { x: number; z: number }) {
  const dx = point.x - BOUNDS.x;
  const dz = point.z - BOUNDS.z;
  const reach = Math.hypot(dx, dz);
  if (reach <= BOUNDS.radius) return;
  point.x = BOUNDS.x + (dx * BOUNDS.radius) / reach;
  point.z = BOUNDS.z + (dz * BOUNDS.radius) / reach;
}
