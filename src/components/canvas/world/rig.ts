import { Vector3, type Object3D } from "three";

/**
 * What the player and the camera share, read and written every frame. Plain
 * module state, so neither re-renders React.
 */
export const rig = {
  /** The camera's heading around the player in radians; 0 looks toward -Z. */
  yaw: 0,
  /** The player's feet, as drawn this frame, and his heading. */
  player: new Vector3(),
  facing: 0,
  /** Where a click or tap sent the player, until they get there. */
  moveTarget: null as Vector3 | null,
  /** A landed cut's nudge to the camera, decaying to nothing. */
  kick: new Vector3(),
  /**
   * Something the camera frames instead of following: a board being read,
   * or Sakif himself while he introduces himself.
   */
  focus: null as Focus | null,
  /** How far the camera has moved onto `focus`: 0 on the player, 1 there. */
  focusBlend: 0,
  /** Whether that subject is something he'd stand in front of (a board). */
  focusHidesPlayer: false,
  /** The height of the ground he last stood on, for the blob shadow. */
  groundY: 0,
};

/**
 * A subject to frame: its centre, the way its face points (flat, unit) and
 * its width and height in metres, plus the room to leave round it. The
 * camera fits it into the part of the screen its panel leaves free: the
 * reading panel beside a board, the dialogue box under a speaker.
 */
export interface Focus {
  centre: Vector3;
  facing: Vector3;
  width: number;
  height: number;
  margin: { across: number; up: number };
  panel: "board" | "dialogue";
}

/**
 * The longest a frame may count for. The first frame after a pause (a case
 * study over the world, a hidden tab) would otherwise carry the whole pause,
 * and the world would jump instead of picking up where it stopped.
 */
export const MAX_FRAME = 0.1;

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

/** Points the camera at a subject, or back at the player with null. */
export function focusCamera(focus: Focus | null) {
  rig.focus = focus;
}

/** The camera's progress onto its subject, for what fades with it. */
export function setFocusBlend(t: number, hidesPlayer: boolean) {
  rig.focusBlend = t;
  rig.focusHidesPlayer = hidesPlayer;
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

/**
 * Where the player is drawn this frame: the world position of their feet.
 * Standing on something, that's also the ground's height there.
 */
export function placePlayer(feet: Object3D, grounded: boolean) {
  feet.getWorldPosition(rig.player);
  rig.facing = feet.rotation.y;
  if (grounded) rig.groundY = rig.player.y;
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
