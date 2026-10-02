"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import { Ray, Vector3, type Box3, type PerspectiveCamera } from "three";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { takeCameraInput } from "@/lib/game/input";
import { gsap } from "@/lib/gsap";
import { isWorldOpen, useGame } from "@/stores/game";

import {
  MAX_FRAME,
  rig,
  setFocusBlend,
  settleKick,
  turnCamera,
  type Focus,
} from "./rig";
import { focusOn } from "./world-material";

// From the front left of the character's left hip, where the sheathe shows;
// in his frame (he faces +Z on the pier), wherever he starts.
const CLOSE = {
  position: new Vector3(1.15, 1.6, 2.3),
  target: new Vector3(0, 1.28, 0),
};
const UP = new Vector3(0, 1, 0);

// A high three-quarter view that follows the player, as on Bruno's site.
const FOLLOW = {
  height: 1, // the point looked at, above the feet
  distance: 7.5,
  minDistance: 4.5,
  maxDistance: 12,
  pitch: 0.48, // radians above the horizon
  minPitch: 0.22,
  maxPitch: 1.05,
  damping: 8, // per second; higher follows more tightly
};

/**
 * Holds the close shot behind the loader panel. Once the panel is cut open
 * it blends into the follow camera (1.2 s, in-out-quart), which trails the
 * player and takes orbit and zoom within limits. Reduced motion starts there.
 */
export function FollowCamera() {
  const camera = useThree((s) => s.camera);
  const reducedMotion = useReducedMotion();
  const view = useRef({
    pitch: FOLLOW.pitch,
    distance: FOLLOW.distance,
    target: new Vector3(0, FOLLOW.height, 0),
    desired: new Vector3(),
    look: new Vector3(),
    goal: new Vector3(),
    chest: new Vector3(),
    close: { position: new Vector3(), target: new Vector3() },
    framed: { position: new Vector3(), target: new Vector3() },
    /** How far out the camera may stand, short of a building in the way. */
    room: { distance: FOLLOW.maxDistance },
    /** How steeply it looks down to see over a building in the way. */
    lift: FOLLOW.pitch,
    /** The world view's own field of view, read from the camera. */
    baseFov: 0,
    /** 0 is the close shot, 1 the follow camera. */
    intro: { t: 0 },
    introTween: null as gsap.core.Tween | null,
    /** 0 follows the player, 1 frames the subject being read. */
    focus: {
      t: 0,
      subject: null as Focus | null,
      tween: null as gsap.core.Tween | null,
    },
  });

  useLayoutEffect(() => {
    const intro = view.current.intro;
    if (reducedMotion || isWorldOpen(useGame.getState().phase)) intro.t = 1;
    if (intro.t === 1) return;
    let tween: gsap.core.Tween | null = null;
    const unsubscribe = useGame.subscribe((state) => {
      if (tween || !isWorldOpen(state.phase)) return;
      // Starts as the panel's halves clear, while the sheathe seats.
      tween = gsap.to(intro, {
        t: 1,
        delay: 0.3,
        duration: 1.2,
        ease: "in-out-quart",
      });
      view.current.introTween = tween;
    });
    return () => {
      unsubscribe();
      tween?.kill();
    };
  }, [reducedMotion]);

  // Moving onto a subject or back takes 1.2 s; with reduced motion it cuts.
  useLayoutEffect(() => {
    const focus = view.current.focus;
    return () => {
      focus.tween?.kill();
    };
  }, []);

  useFrame((state, frameDelta) => {
    const delta = Math.min(frameDelta, MAX_FRAME);
    const v = view.current;
    const focus = v.focus;
    if (rig.focus && rig.focus !== focus.subject) focus.subject = rig.focus;
    const goal = rig.focus ? 1 : 0;
    const heading = focus.tween?.vars.t ?? focus.t;
    if (heading !== goal) {
      focus.tween?.kill();
      focus.tween = gsap.to(focus, {
        t: goal,
        duration: reducedMotion ? 0 : 1.2,
        ease: "in-out-quart",
      });
    }

    const pending = takeCameraInput();
    turnCamera(-pending.x * 0.005);
    v.pitch = clamp(
      v.pitch + pending.y * 0.004,
      FOLLOW.minPitch,
      FOLLOW.maxPitch,
    );
    v.distance = clamp(
      v.distance * Math.exp(pending.zoom * 0.0012),
      FOLLOW.minDistance,
      FOLLOW.maxDistance,
    );

    v.goal.set(rig.player.x, rig.player.y + FOLLOW.height, rig.player.z);
    // Behind the loader panel it simply keeps up (the player is put at the
    // start as the world loads). After that, a jump across the map (a link
    // into the world) cuts, rather than pans, and skips the close shot.
    if (!isWorldOpen(useGame.getState().phase)) {
      v.target.copy(v.goal);
    } else if (v.target.distanceTo(v.goal) > 4) {
      v.target.copy(v.goal);
      if (v.intro.t < 1) {
        v.introTween?.kill();
        v.intro.t = 1;
      }
    }
    v.target.lerp(v.goal, 1 - Math.exp(-FOLLOW.damping * delta));
    // With a building at his back the camera climbs to look over it, rather
    // than closing in on him; it settles back once the view is clear.
    const need = clearPitch(v.target, v.pitch, v.distance);
    const rate = need > v.lift ? 6 : 1.5;
    v.lift += (need - v.lift) * (1 - Math.exp(-rate * delta));
    const pitch = Math.max(v.pitch, v.lift);
    const across = Math.cos(pitch) * v.distance;
    v.desired.set(
      v.target.x + Math.sin(rig.yaw) * across,
      v.target.y + Math.sin(pitch) * v.distance,
      v.target.z + Math.cos(rig.yaw) * across,
    );
    keepOut(v.target, v.desired, v.room, delta);

    const t = v.intro.t;
    if (t < 1) closeShot(v.close);
    camera.position.lerpVectors(v.close.position, v.desired, t);
    v.look.lerpVectors(v.close.target, v.target, t);
    // The same camera; set through the frame's state, not the hook's value.
    const lens = state.camera as PerspectiveCamera;
    v.baseFov ||= lens.fov;
    // The close shot keeps the world's own view; playing widens it on a
    // phone held upright, and reading a board may widen it more.
    const play = playFov(v.baseFov, lens.aspect);
    const shot = v.baseFov + (play - v.baseFov) * t;
    const panel = focus.subject?.panel ?? "board";
    const wide = focusFov(play, panel);
    if (focus.t > 0 && focus.subject) {
      frame(focus.subject, lens, wide, v.framed);
      camera.position.lerp(v.framed.position, focus.t);
      v.look.lerp(v.framed.target, focus.t);
    }
    const blend = focus.subject ? focus.t : 0;
    setFocusBlend(blend, focus.subject?.hidesPlayer ?? panel === "board");
    const fov = shot + (wide - shot) * blend;
    if (Math.abs(lens.fov - fov) > 1e-3) {
      lens.fov = fov;
      lens.updateProjectionMatrix();
    }
    // A landed cut jolts the view a few centimetres; the look moves less, so
    // it reads as a jolt rather than a pan.
    const kick = settleKick(delta);
    camera.position.add(kick);
    v.look.addScaledVector(kick, 0.4);
    camera.lookAt(v.look);
    if (rig.shot) {
      camera.position.copy(rig.shot.position);
      camera.lookAt(rig.shot.target);
      if (Math.abs(lens.fov - rig.shot.fov) > 1e-3) {
        lens.fov = rig.shot.fov;
        lens.updateProjectionMatrix();
      }
    }
    // His chest, for the see-through around him in the world's material.
    focusOn(v.chest.set(rig.player.x, rig.player.y + 1, rig.player.z), camera);
  });

  return null;
}

const sight = new Ray();
const crossing = new Vector3();
/** Room left between the camera and a building it comes in front of. */
const CLEARANCE = 0.4;
const NEAREST = 1.2;
/**
 * How far it climbs, radians above the horizon: to see over a house, then
 * at most to see round a building it can't see through.
 */
const OVER_ROOF = 0.95;
const RISE = 1.3;
const spot = new Vector3();

/**
 * How steeply the camera looks down at him, at least `from`: the least pitch
 * that sees over every building, unless that's steeper than OVER_ROOF; then
 * the least from there that sees past the buildings it can't look through
 * (rig.blockers) from outside every house (rig.roofs), which dissolve round
 * him. (From there, not from `from`: walking up to a house, the camera
 * climbs as he nears it and stays up.)
 */
function clearPitch(target: Vector3, from: number, distance: number) {
  for (let pitch = from; pitch < OVER_ROOF; pitch += 0.05) {
    aim(target, pitch);
    if (
      freeOf(rig.blockers, target, distance) >= distance * 0.85 &&
      freeOf(rig.roofs, target, distance) >= distance * 0.85
    ) {
      return pitch;
    }
  }
  for (let pitch = Math.max(from, OVER_ROOF); pitch < RISE; pitch += 0.05) {
    aim(target, pitch);
    spot.copy(target).addScaledVector(sight.direction, distance);
    if (
      freeOf(rig.blockers, target, distance) >= distance * 0.85 &&
      !rig.roofs.some((box) => box.containsPoint(spot))
    ) {
      return pitch;
    }
  }
  return RISE;
}

/** Points the sight line from the player up at `pitch`, on the camera's yaw. */
function aim(target: Vector3, pitch: number) {
  const across = Math.cos(pitch);
  sight.origin.copy(target);
  sight.direction.set(
    Math.sin(rig.yaw) * across,
    Math.sin(pitch),
    Math.cos(rig.yaw) * across,
  );
}

/** How far the sight line runs from the player before one of `boxes`. */
function freeOf(boxes: Box3[], target: Vector3, distance: number) {
  let free = distance;
  for (const box of boxes) {
    if (box.containsPoint(target) || !sight.intersectBox(box, crossing)) {
      continue;
    }
    free = Math.min(free, target.distanceTo(crossing));
  }
  return free;
}

/**
 * Brings the camera in front of any building it can't see through
 * (rig.blockers) between the player and where it would stand, or of a house
 * it would stand in: at once, so it never shows the inside of one, then back
 * out gently as the view clears.
 */
function keepOut(
  target: Vector3,
  desired: Vector3,
  room: { distance: number },
  delta: number,
) {
  const length = target.distanceTo(desired);
  if (length === 0) return;
  sight.origin.copy(target);
  sight.direction.subVectors(desired, target).divideScalar(length);
  let free = length;
  for (const box of rig.blockers) {
    if (box.containsPoint(target) || !sight.intersectBox(box, crossing)) {
      continue;
    }
    const reach = target.distanceTo(crossing) - CLEARANCE;
    free = Math.min(free, Math.max(NEAREST, reach));
  }
  for (const box of rig.roofs) {
    if (
      box.containsPoint(target) ||
      !box.containsPoint(desired) ||
      !sight.intersectBox(box, crossing)
    ) {
      continue;
    }
    const reach = target.distanceTo(crossing) - CLEARANCE;
    free = Math.min(free, Math.max(NEAREST, reach));
  }
  room.distance =
    free < room.distance
      ? free
      : room.distance + (free - room.distance) * (1 - Math.exp(-3 * delta));
  if (room.distance < length) {
    desired.copy(target).addScaledVector(sight.direction, room.distance);
  }
}

/** The close shot, turned and moved with wherever the player stands. */
function closeShot(out: { position: Vector3; target: Vector3 }) {
  out.position
    .copy(CLOSE.position)
    .applyAxisAngle(UP, rig.facing)
    .add(rig.player);
  out.target.copy(CLOSE.target).applyAxisAngle(UP, rig.facing).add(rig.player);
}

/**
 * The field of view for reading a subject. On a tall screen the panel is a
 * sheet across the bottom, and at the world's narrow view the camera would
 * stand some twenty metres back (by the gate) to fit a board across the
 * screen; a wider view brings it in over the plaza.
 */
function focusFov(base: number, panel: Focus["panel"]) {
  return panel === "board" && freeRegion(panel).y > 0
    ? Math.max(base, FOCUS_FOV_TALL)
    : base;
}
const FOCUS_FOV_TALL = 50;

/**
 * The play camera's vertical field of view: the world's own, unless that
 * leaves less than MIN_ACROSS degrees across, as on a phone held upright,
 * where he'd fill the width and the ground either side would be out of view.
 * (Much wider, and at the spawn the torii's beams cut across the top.)
 */
function playFov(base: number, aspect: number) {
  const half = (degrees: number) => Math.tan((degrees * Math.PI) / 360);
  const across = (2 * Math.atan(half(base) * aspect) * 180) / Math.PI;
  if (across >= MIN_ACROSS) return base;
  return (2 * Math.atan(half(MIN_ACROSS) / aspect) * 180) / Math.PI;
}
const MIN_ACROSS = 24;

/**
 * Where to stand to frame a subject: square on to its face, far enough back
 * that it fits the part of the screen its panel leaves free with room around
 * it, shifted so it sits in the middle of that part. A little raised, looking
 * down, or as raised as the subject asks. (In front of a board, the player
 * dissolves.)
 */
function frame(
  subject: Focus,
  camera: PerspectiveCamera,
  fov: number,
  out: { position: Vector3; target: Vector3 },
) {
  const tanV = Math.tan((fov * Math.PI) / 360);
  const tanH = tanV * camera.aspect;
  const free = freeRegion(subject.panel);
  const halfWidth = subject.width / 2 + subject.margin.across;
  const halfHeight = subject.height / 2 + subject.margin.up;
  const distance = Math.max(
    3,
    halfWidth / (tanH * free.halfWidth),
    halfHeight / (tanV * free.halfHeight),
  );
  // Looking along -facing, the camera's right is up × facing.
  const right = new Vector3().crossVectors(UP, subject.facing);
  out.target
    .copy(subject.centre)
    .addScaledVector(right, -free.x * distance * tanH)
    .addScaledVector(UP, -free.y * distance * tanV);
  out.position
    .copy(out.target)
    .addScaledVector(subject.facing, distance)
    .addScaledVector(UP, (subject.rise ?? 0.12) * distance);
}

/**
 * The screen a panel leaves free, in clip space: its centre and half-size.
 * Matches the panels' CSS. The quest board's: on wide landscape screens down
 * the right side, min(34rem, 44vw) plus a 1rem margin; otherwise a sheet over
 * the bottom 58%. The dialogue box: across the bottom, about 200 px with its
 * margin, nearer 270 px on phones, where its lines wrap more.
 */
function freeRegion(panel: Focus["panel"]) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  if (panel === "dialogue") {
    const covered = Math.min(0.45, (width < 640 ? 270 : 200) / height);
    return { x: 0, y: covered, halfWidth: 1, halfHeight: 1 - covered };
  }
  if (width >= 768 && width > height) {
    const share = (Math.min(544, width * 0.44) + 16) / width;
    return { x: -share, y: 0, halfWidth: 1 - share, halfHeight: 1 };
  }
  const share = 0.58;
  return { x: 0, y: share, halfWidth: 1, halfHeight: 1 - share };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
