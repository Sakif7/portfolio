import { Vector3, type Box3, type Object3D } from "three";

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
  /**
   * Solid things the follow camera stays out of (the shrine, the boards): it
   * comes in front of them rather than through. Trees and the torii dissolve
   * instead (see world-material).
   */
  blockers: [] as Box3[],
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
  /**
   * How far up the camera stands for each metre back: a little by default,
   * more for a face that leans back (a milestone's), to meet it square on.
   */
  rise?: number;
  /**
   * Whether the player dissolves as the camera settles, being something he'd
   * stand in front of: yes for a board or a milestone, no when he's the one
   * talking. By default, when the subject has a board's panel.
   */
  hidesPlayer?: boolean;
}

/**
 * The longest a frame may count for. The first frame after a pause (a case
 * study over the world, a hidden tab) would otherwise carry the whole pause,
 * and the world would jump instead of picking up where it stopped.
 */
export const MAX_FRAME = 0.1;

/**
 * Where the player can go, until the island has edges of its own: a circle
 * over the gate and the plaza, whose south edge stops on the sand short of the
 * water (z = 9.9); the road up the hill, its steps and banks; and the shrine's
 * terrace. Circles and ellipses as centre and radii, the road as a box.
 */
const AREAS = [
  { kind: "round", x: 0, z: -8, rx: 17.5, rz: 17.5 },
  { kind: "box", x0: -4.4, x1: 4.4, z0: -37.4, z1: -20 },
  { kind: "round", x: 0, z: -41.6, rx: 5.8, rz: 4.4 },
] as const;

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

/** The solid volumes the follow camera keeps out of, as the world loads. */
export function setCameraBlockers(boxes: Box3[]) {
  rig.blockers = boxes;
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

/**
 * Pulls a point on the ground back inside the walkable areas: to the nearest
 * point on their edges, if it's outside them all. (On a round area, the edge
 * point straight toward its centre: close enough, and it slides smoothly.)
 */
export function clampToBounds(point: { x: number; z: number }) {
  let bestX = point.x;
  let bestZ = point.z;
  let best = Infinity;
  for (const area of AREAS) {
    let x: number;
    let z: number;
    if (area.kind === "box") {
      x = Math.min(area.x1, Math.max(area.x0, point.x));
      z = Math.min(area.z1, Math.max(area.z0, point.z));
    } else {
      const dx = point.x - area.x;
      const dz = point.z - area.z;
      const reach = Math.hypot(dx / area.rx, dz / area.rz);
      if (reach <= 1) return;
      x = area.x + dx / reach;
      z = area.z + dz / reach;
    }
    const off = Math.hypot(point.x - x, point.z - z);
    if (off === 0) return;
    if (off < best) {
      best = off;
      bestX = x;
      bestZ = z;
    }
  }
  point.x = bestX;
  point.z = bestZ;
}
