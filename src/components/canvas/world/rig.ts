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
  /**
   * The houses, roofs and all: the camera never stands inside one. It may
   * look past one at him (the house dissolves round him, as the trees do), so
   * with one at his back it climbs over it rather than closing in.
   */
  roofs: [] as Box3[],
  /**
   * A fixed shot that overrides the follow camera while set: where the
   * camera stands, what it looks at and its vertical field of view. For
   * captures (the title screen) and staged moments.
   */
  shot: null as Shot | null,
};

export interface Shot {
  position: Vector3;
  target: Vector3;
  fov: number;
}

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

/** A walkable area's outline on the ground: [x, z] corners in order. */
export type WalkArea = [number, number][];

/**
 * Where the player can go: the pier and the beach, the meadow up to the
 * square, the town, the road and the terrace, the training yard and the
 * paths off them, as the world file marks them (walk_* markers). Colliders
 * keep him out of what stands in them.
 */
let walkAreas: WalkArea[] = [];

// Writers, so components never assign to module state themselves.

export function setWalkAreas(areas: WalkArea[]) {
  walkAreas = areas;
}

/** Puts the player at the start before the first frame, for the camera. */
export function startAt(place: {
  x: number;
  y: number;
  z: number;
  facing: number;
}) {
  rig.player.set(place.x, place.y, place.z);
  rig.facing = place.facing;
  rig.groundY = place.y;
}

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
export function setCameraBlockers(boxes: Box3[], roofs: Box3[] = []) {
  rig.blockers = boxes;
  rig.roofs = roofs;
}

/** Holds the camera on a fixed shot, or hands it back with null. */
export function setShot(shot: Shot | null) {
  rig.shot = shot;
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
 * point on their edges, if it's outside them all. Before the world loads
 * there are none, and nothing is held back.
 */
export function clampToBounds(point: { x: number; z: number }) {
  if (walkAreas.length === 0) return;
  let bestX = point.x;
  let bestZ = point.z;
  let best = Infinity;
  for (const area of walkAreas) {
    if (contains(area, point.x, point.z)) return;
    for (let i = 0; i < area.length; i++) {
      const [ax, az] = area[i];
      const [bx, bz] = area[(i + 1) % area.length];
      const dx = bx - ax;
      const dz = bz - az;
      const along = (point.x - ax) * dx + (point.z - az) * dz;
      const t = Math.min(1, Math.max(0, along / (dx * dx + dz * dz || 1)));
      const x = ax + dx * t;
      const z = az + dz * t;
      const off = Math.hypot(point.x - x, point.z - z);
      if (off < best) {
        best = off;
        bestX = x;
        bestZ = z;
      }
    }
  }
  point.x = bestX;
  point.z = bestZ;
}

/** Whether a point lies inside an outline (even-odd rule). */
function contains(area: WalkArea, x: number, z: number) {
  let inside = false;
  for (let i = 0, j = area.length - 1; i < area.length; j = i++) {
    const [xi, zi] = area[i];
    const [xj, zj] = area[j];
    if (zi > z !== zj > z && x < xi + ((z - zi) * (xj - xi)) / (zj - zi)) {
      inside = !inside;
    }
  }
  return inside;
}
