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
};

/** Walkable radius around the gate, until the island has edges of its own. */
export const BOUNDS = 24;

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
  const reach = Math.hypot(target.x, target.z);
  if (reach > BOUNDS) target.multiplyScalar(BOUNDS / reach);
}

/** Where the player is drawn this frame: the world position of their feet. */
export function placePlayer(feet: Object3D) {
  feet.getWorldPosition(rig.player);
}
