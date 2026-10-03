"use client";

import { useFrame } from "@react-three/fiber";
import {
  CapsuleCollider,
  RigidBody,
  useBeforePhysicsStep,
  useRapier,
  type RapierCollider,
  type RapierRigidBody,
} from "@react-three/rapier";
import { use, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AnimationClip,
  AnimationMixer,
  LoopOnce,
  MathUtils,
  Mesh,
  MeshDepthMaterial,
  Plane,
  Raycaster,
  Vector2,
  Vector3,
  type AnimationAction,
  type Camera,
  type Group,
  type Material,
  type MeshStandardMaterial,
  type Object3D,
} from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { input, pollGamepads, takeTap } from "@/lib/game/input";
import { nearestInteraction } from "@/lib/game/interactions";
import * as sfx from "@/lib/sfx";
import { isWorldOpen, PANEL_PLACE, SPEECH_PLACE, useGame } from "@/stores/game";

import { loadGLTF } from "../gltf";
import { findBlade, trackBlade, type Blade } from "./blade";
import {
  AIM_ARC,
  AIM_REACH,
  ARC,
  COMBO_GRACE,
  DRAW,
  DRAWN,
  HIT_STOP,
  REACH,
  SHEATHE_AFTER,
  SHEATHE_SPEED,
  SWING_SPEED,
  SWINGS,
} from "./combat";
import {
  anyTargetNear,
  nearestTarget,
  targetsInReach,
  type CutMaterial,
} from "./cut-targets";
import { SUN_OFFSET } from "./environment";
import { GATE_URL, spawnOf } from "./gate-plaza";
import { surfaceAt } from "./ground";
import { getPlace } from "./places";
import {
  clampToBounds,
  kickCamera,
  MAX_FRAME,
  placePlayer,
  rig,
  setMoveTarget,
  startAt,
} from "./rig";
import { SlashTrail, swordTrail } from "./slash-trail";
import { makeDissolving } from "./world-material";

export const SAKIF_URL = "/models/sakif.glb";

/**
 * How much of him shows (1 all, 0 none), for his materials' dither, and the
 * shadow pass's material that dissolves with them. They last as long as the
 * page, like the model.
 */
const shown = { value: 1 };
const shadowDepth = new MeshDepthMaterial();
makeDissolving(shadowDepth, shown);

// The clips are in place. Their ground speeds, measured from the planted feet,
// set playback speed, so the feet don't slide at any pace.
const GAITS = {
  walk: { clip: "frank_walk_remap", groundSpeed: 1.8, speed: 1.8 },
  run: { clip: "frank_unequip_run_remap", groundSpeed: 4.85, speed: 4.85 },
  sprint: {
    clip: "frank_unequip_run_faster_remap",
    groundSpeed: 8.36,
    speed: 7,
  },
} as const;
type Gait = keyof typeof GAITS;
// The same paces with the sword out.
const DRAWN_GAITS: Record<Gait, { clip: string; groundSpeed: number }> = {
  walk: { clip: DRAWN.walk, groundSpeed: 1.8 },
  run: { clip: DRAWN.run, groundSpeed: DRAWN.runGround },
  sprint: { clip: DRAWN.sprint, groundSpeed: DRAWN.runGround },
};
const IDLE = "frank_unequip_idle_remap";
const SHEATHE = "frank_unequip_remap";
// The sheathe waits paused with the blade a hand's length from home, so the
// cut reveals it seating (the swap is at 1.85 s) a moment after the click.
const SHEATHE_FROM = 1.55;
const SHEATHE_SWAP = 1.85;
// Frank's jump crouches, leaves the ground at 0.133 s, lands at 0.65 s and
// settles by 0.77 s. Starting at the takeoff skips the crouch, and the launch
// speed gives exactly that half second of air.
const JUMP = {
  clip: "frank_jump_zeroheight_remap",
  takeoff: 0.133,
  tuck: 0.42,
  land: 0.65,
  settle: 0.77,
};
// Mixamo's wave, from the arm leaving his side to its return (the clip idles
// 0.4 s before and 1.4 s after). It waves three times, with the right hand.
const WAVE = { clip: "mixamo_waving_remap", from: 0.35, to: 3.35, speed: 1.1 };
// Turning to say hello is unhurried, next to a swing's snap. He ends up to
// this far (radians) off the camera toward the sun, so his face catches it.
const GREET_TURN = 6;
const GREET_TILT = 0.35;
const SUN_HEADING = Math.atan2(SUN_OFFSET.x, SUN_OFFSET.z);
const SWING_TURN = 18;
const GRAVITY = 22;
const JUMP_SPEED = (GRAVITY * (JUMP.land - JUMP.takeoff)) / 2;
/** A step this short (metres) is no step: he's standing still. */
const STILL_STEP = 1e-4;
/** Walking to a spot (a board's, a door's), he's there this close (metres). */
const ARRIVED = 0.15;
const CAPSULE = { halfHeight: 0.55, radius: 0.3 }; // 1.7 m tall
const FEET = -(CAPSULE.halfHeight + CAPSULE.radius);
const FADE = 0.2;

interface Motion {
  velocity: Vector3;
  wish: Vector3;
  vy: number;
  grounded: boolean;
  /** Set by a jump in the physics step, played by the render loop. */
  jumped: boolean;
  /** Set when the feet touch down after a fall, for the landing's sound. */
  landed: boolean;
  /** Seconds off the ground; a blip (a step, the first physics step) isn't a fall. */
  airborne: number;
  jumpsSeen: number;
  interactsSeen: number;
  facing: number;
  /** While a draw or a swing commits him, input doesn't move him. */
  locked: boolean;
  /** The heading a swing (or a greeting) turns him to, and how briskly. */
  aim: number | null;
  aimRate: number;
  /** A swing's root motion, waiting for the next physics step. */
  push: Vector3;
}

/**
 * sheathed: exploring, the sword at his hip.
 * drawing: the draw, which always runs into a swing.
 * attacking: a swing, which a queued cut chains into the next.
 * drawn: standing or moving with the sword out.
 * sheathing: putting it away, after standing still a while (and behind the
 * loader panel, where the intro holds it a moment from home).
 */
type Stance = "sheathed" | "drawing" | "attacking" | "drawn" | "sheathing";

interface Combat {
  stance: Stance;
  intro: boolean;
  swing: number;
  queued: boolean;
  cutsSeen: number;
  struck: boolean;
  whooshed: boolean;
  swapped: boolean;
  /** Seconds standing still with the sword out. */
  still: number;
  /** Seconds of hit-stop left. */
  freeze: number;
  /** Seconds since the last swing ended. */
  sinceSwing: number;
  /** The swing's root offset last frame, in his frame (x right, y forward). */
  root: Vector2;
  /**
   * Talking to the camera (introducing himself at the gate, at the teahouse's
   * door): turning to it, then waving if the sword is away. Once a
   * conversation: `greeted` is set while one goes on.
   */
  greeting: "turning" | "waving" | null;
  greeted: boolean;
}

interface RootCurve {
  times: ArrayLike<number>;
  x: Float32Array;
  z: Float32Array;
}

interface Animation {
  mixer: AnimationMixer;
  actions: Map<string, AnimationAction>;
  current: AnimationAction;
  swordHand: Object3D | undefined;
  swordSheathed: Object3D | undefined;
  blade: Blade | null;
  roots: Map<string, RootCurve>;
  /** The feet, and whether each is planted, for footsteps. */
  feet: [Object3D | undefined, Object3D | undefined];
  planted: [boolean, boolean];
}

type Controller = ReturnType<
  ReturnType<typeof useRapier>["world"]["createCharacterController"]
>;

/**
 * Sakif, as the player: a kinematic capsule moved by Rapier's character
 * controller in the physics step, and his model animated to match in the
 * render loop. Until the loader panel is cut he holds the end of the sheathe.
 */
export function Player() {
  const gltf = use(loadGLTF(SAKIF_URL));
  // He starts on the pier, as the world file marks it.
  const gate = use(loadGLTF(GATE_URL));
  const [spawn] = useState(() => spawnOf(gate.scene));
  const body = useRef<RapierRigidBody>(null);
  const collider = useRef<RapierCollider>(null);
  const model = useRef<Group>(null);
  const motion = useRef<Motion>({
    velocity: new Vector3(),
    wish: new Vector3(),
    vy: 0,
    grounded: true,
    jumped: false,
    landed: false,
    airborne: 0,
    jumpsSeen: 0,
    interactsSeen: 0,
    facing: spawn.facing,
    locked: false,
    aim: null,
    aimRate: SWING_TURN,
    push: new Vector3(),
  });
  const combat = useRef<Combat>({
    stance: "sheathing",
    intro: true,
    swing: 0,
    queued: false,
    cutsSeen: 0,
    struck: false,
    whooshed: false,
    swapped: false,
    still: 0,
    freeze: 0,
    sinceSwing: Infinity,
    root: new Vector2(),
    greeting: null,
    greeted: false,
  });
  const anim = useRef<Animation | null>(null);
  const tapper = useRef({
    raycaster: new Raycaster(),
    ground: new Plane(new Vector3(0, 1, 0), 0),
    point: new Vector3(),
    ndc: new Vector2(),
  });
  const reducedMotion = useReducedMotion();
  const { world } = useRapier();
  const controller = useRef<Controller | null>(null);

  // Created per mount: removing a controller frees it, so a remount (as in
  // Strict Mode) must not reuse the old one.
  useEffect(() => {
    const c = world.createCharacterController(0.02);
    c.enableAutostep(0.3, 0.2, true);
    c.enableSnapToGround(0.3);
    c.setMaxSlopeClimbAngle((45 * Math.PI) / 180);
    c.setApplyImpulsesToDynamicBodies(true);
    controller.current = c;
    return () => {
      controller.current = null;
      world.removeCharacterController(c);
    };
  }, [world]);

  useBeforePhysicsStep((physics) => {
    if (body.current && collider.current && controller.current) {
      step(
        motion.current,
        body.current,
        collider.current,
        controller.current,
        physics.timestep,
      );
    }
  });

  // The camera reads where he is from his first frame on.
  useLayoutEffect(() => startAt(spawn), [spawn]);

  useLayoutEffect(() => {
    const animation = setUpAnimation(gltf);
    anim.current = animation;
    // Presses made before this mount aren't for him.
    combat.current.cutsSeen = input.cuts;
    const sheathe = animation.actions.get(SHEATHE)!;
    const release = () => {
      const game = useGame.getState();
      if (!isWorldOpen(game.phase)) return;
      sheathe.paused = false;
      // A link into the world (a case study's "Enter the world") starts him
      // at its place instead of the pier.
      const place = game.spawnAt ? getPlace(game.spawnAt) : undefined;
      if (game.spawnAt) game.setSpawnAt(null);
      if (place && body.current) {
        body.current.setTranslation(
          { x: place.x, y: place.y + 1.2, z: place.z },
          true,
        );
        motion.current.facing = place.facing;
      }
    };
    release();
    const unsubscribe = useGame.subscribe(release);
    return () => {
      unsubscribe();
      animation.mixer.stopAllAction();
      anim.current = null;
    };
  }, [gltf]);

  useFrame((state, frameDelta) => {
    const delta = Math.min(frameDelta, MAX_FRAME);
    pollGamepads(delta);
    resolveTap(tapper.current, state.camera);
    const feet = model.current;
    // Turned before posing, so the blade's world points are this frame's.
    feet?.rotation.set(0, motion.current.facing, 0);
    const game = useGame.getState();
    if (anim.current) {
      const playing = input.enabled && game.phase === "playing";
      animate(anim.current, motion.current, combat.current, delta, {
        playing,
        reducedMotion,
      });
    }
    if (feet) {
      placePlayer(feet, motion.current.grounded);
      // Reading a board, he'd stand in front of it, so he dissolves as the
      // camera settles there, and comes back as it leaves.
      shown.value = rig.focusHidesPlayer
        ? 1 - MathUtils.smoothstep(rig.focusBlend, 0.5, 0.95)
        : 1;
      feet.visible = shown.value > 0;
    }
    checkInteractions(motion.current);
  });

  return (
    <>
      <RigidBody
        ref={body}
        type="kinematicPosition"
        colliders={false}
        position={[spawn.x, spawn.y - FEET, spawn.z]}
        enabledRotations={[false, false, false]}
      >
        <CapsuleCollider
          ref={collider}
          args={[CAPSULE.halfHeight, CAPSULE.radius]}
        />
        <group ref={model} position-y={FEET}>
          <primitive object={gltf.scene} />
        </group>
      </RigidBody>
      <SlashTrail />
    </>
  );
}

/** One physics step of movement: input, gravity, the controller, facing. */
function step(
  motion: Motion,
  body: RapierRigidBody,
  collider: RapierCollider,
  controller: Controller,
  dt: number,
) {
  const position = body.translation();
  const playing = input.enabled && useGame.getState().phase === "playing";

  motion.wish.set(0, 0, 0);
  let gait: Gait = "run";
  // Reading a board (or ringing the bell), he steps up to its spot and
  // turns to face it. Talking at a door, he steps up to it, and the greeting
  // turns him to the camera.
  const panel = useGame.getState().panel;
  const reading = panel ? getPlace(PANEL_PLACE[panel]) : undefined;
  const spot = reading ?? speechSpot();
  if (spot && !motion.locked) {
    const dx = spot.x - position.x;
    const dz = spot.z - position.z;
    const distance = Math.hypot(dx, dz);
    if (distance > ARRIVED) {
      motion.wish.set(dx, 0, dz);
      gait = "walk";
    }
    if (reading && distance < 0.5) motion.aim = reading.facing;
  } else if (playing && !motion.locked) {
    const { x, y } = input.move;
    if (x !== 0 || y !== 0) {
      setMoveTarget(null);
      const sin = Math.sin(rig.yaw);
      const cos = Math.cos(rig.yaw);
      // Right is (cos, -sin); away from the camera is (-sin, -cos).
      motion.wish.set(x * cos - y * sin, 0, -x * sin - y * cos);
      if (motion.wish.length() < 0.5) gait = "walk";
    } else if (rig.moveTarget) {
      motion.wish.set(
        rig.moveTarget.x - position.x,
        0,
        rig.moveTarget.z - position.z,
      );
      const distance = motion.wish.length();
      if (distance < 0.2) {
        setMoveTarget(null);
        motion.wish.set(0, 0, 0);
      } else if (distance < 1.5) {
        gait = "walk";
      }
    }
    if (input.sprint && gait === "run") gait = "sprint";
  }
  const length = motion.wish.length();
  if (length > 0) motion.wish.multiplyScalar(GAITS[gait].speed / length);
  // A swing plants him quickly, so he doesn't skate through it.
  const grip = motion.locked ? 20 : 12;
  motion.velocity.lerp(motion.wish, 1 - Math.exp(-grip * dt));

  if (playing && input.jumps !== motion.jumpsSeen) {
    motion.jumpsSeen = input.jumps;
    if (motion.grounded && !motion.locked) {
      motion.vy = JUMP_SPEED;
      motion.grounded = false;
      motion.jumped = true;
    }
  }
  motion.vy = motion.grounded && motion.vy <= 0 ? -1 : motion.vy - GRAVITY * dt;

  const desired = {
    x: motion.velocity.x * dt + motion.push.x,
    y: motion.vy * dt,
    z: motion.velocity.z * dt + motion.push.z,
  };
  controller.computeColliderMovement(collider, desired);
  motion.push.set(0, 0, 0);
  const moved = controller.computedMovement();
  // On a slope (the road's steps) the push that keeps him on the ground is
  // turned along it, and he'd creep downhill; standing still, he stays put,
  // unless something lifts him.
  const still =
    motion.grounded && Math.hypot(desired.x, desired.z) < STILL_STEP;
  const next = still
    ? { x: position.x, y: position.y + Math.max(0, moved.y), z: position.z }
    : {
        x: position.x + moved.x,
        y: position.y + moved.y,
        z: position.z + moved.z,
      };
  clampToBounds(next);
  body.setNextKinematicTranslation(next);
  motion.grounded = controller.computedGrounded();
  if (!motion.grounded) {
    motion.airborne += dt;
  } else {
    if (motion.airborne > 0.2) motion.landed = true;
    motion.airborne = 0;
  }
  if (motion.grounded && motion.vy < 0) motion.vy = 0;

  const flat = Math.hypot(motion.velocity.x, motion.velocity.z);
  const goal =
    motion.aim ??
    (flat > 0.3 ? Math.atan2(motion.velocity.x, motion.velocity.z) : null);
  if (goal !== null) {
    const turn = Math.atan2(
      Math.sin(goal - motion.facing),
      Math.cos(goal - motion.facing),
    );
    // A swing snaps round to its target faster than a walk turns.
    const rate = motion.aim === null ? 12 : motion.aimRate;
    motion.facing += turn * (1 - Math.exp(-rate * dt));
  }
}

/** Flat shading, the clips, and the sheathe held where the cut will reveal it. */
function setUpAnimation(gltf: GLTF): Animation {
  gltf.scene.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    // Skinned bounds don't follow the animation, so culling would misfire.
    object.frustumCulled = false;
    object.castShadow = true;
    object.receiveShadow = true;
    // He and his shadow can dissolve together (see `shown`).
    for (const material of [object.material as Material | Material[]].flat()) {
      makeDissolving(material, shown);
    }
    object.customDepthMaterial = shadowDepth;
    // His normals are dropped at export; flat shading derives them per face.
    if (
      object.name.startsWith("sakif") ||
      object.parent?.name.startsWith("sakif")
    ) {
      for (const material of [
        object.material as Material | Material[],
      ].flat()) {
        (material as MeshStandardMaterial).flatShading = true;
        // Smooth normals for the shadow map's normal offset only (see gate-plaza).
        if (!object.geometry.getAttribute("normal"))
          object.geometry.computeVertexNormals();
        material.needsUpdate = true;
      }
    }
  });

  const mixer = new AnimationMixer(gltf.scene);
  const actions = new Map<string, AnimationAction>();
  const roots = new Map<string, RootCurve>();
  const once = [
    SHEATHE,
    JUMP.clip,
    DRAW.clip,
    WAVE.clip,
    ...SWINGS.map((s) => s.clip),
  ];
  for (const name of [
    IDLE,
    ...once,
    ...Object.values(GAITS).map((g) => g.clip),
    ...Object.values(DRAWN_GAITS).map((g) => g.clip),
    DRAWN.idle,
  ]) {
    if (actions.has(name)) continue;
    const clip = AnimationClip.findByName(gltf.animations, name);
    if (!clip) throw new Error(`${SAKIF_URL} has no clip ${name}`);
    actions.set(name, mixer.clipAction(clip));
  }
  for (const name of once) {
    actions.get(name)!.setLoop(LoopOnce, 1).clampWhenFinished = true;
  }
  for (const swing of SWINGS) {
    const curve = takeRootMotion(actions.get(swing.clip)!.getClip());
    if (curve) roots.set(swing.clip, curve);
  }
  const sheathe = actions.get(SHEATHE)!;
  sheathe.play();
  sheathe.paused = true;
  sheathe.time = SHEATHE_FROM;
  mixer.update(0);

  return {
    mixer,
    actions,
    current: sheathe,
    swordHand: gltf.scene.getObjectByName("cc_sword"),
    swordSheathed: gltf.scene.getObjectByName("cc_sword_sheathed"),
    blade: findBlade(gltf.scene),
    // GLTFLoader drops the dots from bone names: foot.l is footl.
    feet: [
      gltf.scene.getObjectByName("footl"),
      gltf.scene.getObjectByName("footr"),
    ],
    planted: [true, true],
    roots,
  };
}

const rootCurves = new WeakMap<AnimationClip, RootCurve | null>();

/**
 * A swing steps him forward on the armature's root node. The step is taken
 * out of the clip, so the model stays over the capsule, and handed to the
 * physics step, so the capsule (and the camera) go with him. The clips are
 * shared, so each is changed once.
 */
function takeRootMotion(clip: AnimationClip) {
  if (rootCurves.has(clip)) return rootCurves.get(clip) ?? null;
  const track = clip.tracks.find((t) => t.name === "root.position");
  let curve: RootCurve | null = null;
  if (track) {
    const { times, values } = track;
    const x0 = values[0];
    const z0 = values[2];
    const x = new Float32Array(times.length);
    const z = new Float32Array(times.length);
    for (let i = 0; i < times.length; i++) {
      x[i] = values[i * 3] - x0;
      z[i] = values[i * 3 + 2] - z0;
      values[i * 3] = x0;
      values[i * 3 + 2] = z0;
    }
    curve = { times, x, z };
  }
  rootCurves.set(clip, curve);
  return curve;
}

function sampleRoot(curve: RootCurve, time: number, out: Vector2) {
  const { times, x, z } = curve;
  const last = times.length - 1;
  if (time <= times[0]) return out.set(x[0], z[0]);
  if (time >= times[last]) return out.set(x[last], z[last]);
  let i = 0;
  while (times[i + 1] < time) i++;
  const t = (time - times[i]) / (times[i + 1] - times[i]);
  return out.set(x[i] + (x[i + 1] - x[i]) * t, z[i] + (z[i + 1] - z[i]) * t);
}

/** Crossfades to a clip. Gaits keep their stride phase, so the feet don't skip. */
function fadeTo(
  anim: Animation,
  name: string,
  options: { from?: number; sync?: boolean; fade?: number } = {},
) {
  const next = anim.actions.get(name)!;
  const previous = anim.current;
  if (next === previous) return;
  next.enabled = true;
  next.paused = false;
  next.setEffectiveTimeScale(1);
  next.setEffectiveWeight(1);
  next.time = options.sync
    ? (previous.time / previous.getClip().duration) * next.getClip().duration
    : (options.from ?? 0);
  next.play();
  previous.crossFadeTo(next, options.fade ?? FADE, false);
  anim.current = next;
}

interface Frame {
  playing: boolean;
  reducedMotion: boolean;
}

/**
 * The render loop's half of the player: the stance and its clip, the swing's
 * timed events (sounds, the cut), the sword sockets and the root motion.
 */
function animate(
  anim: Animation,
  motion: Motion,
  combat: Combat,
  delta: number,
  frame: Frame,
) {
  // A landed cut holds the pose, and the trail with it.
  if (combat.freeze > 0) {
    combat.freeze = Math.max(0, combat.freeze - delta);
    return;
  }
  // With reduced motion the trail ages twice as fast: half as long.
  swordTrail.advance(frame.reducedMotion ? delta * 2 : delta);

  const speed = Math.hypot(motion.velocity.x, motion.velocity.z);
  const steering =
    frame.playing &&
    (input.move.x !== 0 || input.move.y !== 0 || rig.moveTarget !== null);

  if (input.cuts !== combat.cutsSeen) {
    combat.cutsSeen = input.cuts;
    if (frame.playing && motion.grounded) pressCut(anim, motion, combat);
  }
  if (motion.jumped) {
    motion.jumped = false;
    sfx.cloth(0.7);
    leaveForJump(anim, combat);
    fadeTo(anim, JUMP.clip, { from: JUMP.takeoff });
  }
  greet(anim, motion, combat, speed, steering);

  switch (combat.stance) {
    case "drawing":
      // The draw always runs into the swing that asked for it.
      if (anim.current.time >= DRAW.ready) startSwing(anim, motion, combat, 0);
      break;
    case "attacking": {
      const swing = SWINGS[combat.swing];
      const time = anim.current.time;
      if (time >= swing.chain && combat.queued) {
        startSwing(anim, motion, combat, (combat.swing + 1) % SWINGS.length);
      } else if ((time >= swing.chain && steering) || time >= swing.done) {
        endSwing(combat);
      }
      break;
    }
    case "sheathing": {
      const sheathe = anim.actions.get(SHEATHE)!;
      if (speed > 0.15) {
        // Moving off puts the sword wherever it is now.
        combat.stance =
          sheathe.time >= SHEATHE_SWAP || combat.intro ? "sheathed" : "drawn";
        combat.intro = false;
      } else if (sheathe.time >= sheathe.getClip().duration) {
        combat.stance = "sheathed";
        combat.intro = false;
      }
      break;
    }
    default:
      break;
  }
  if (combat.stance !== "attacking") combat.sinceSwing += delta;
  if (
    (combat.stance === "sheathed" || combat.stance === "drawn") &&
    combat.greeting !== "waving"
  ) {
    locomote(anim, motion, combat, speed, delta);
  }

  anim.mixer.update(delta);
  setSockets(anim, combat);
  if (anim.blade) trackBlade(anim.blade);
  listenToFeet(anim, motion, speed);
  swingEvents(anim, motion, combat, frame);
  takeRootStep(anim, motion, combat);

  const swing = SWINGS[combat.swing];
  motion.locked =
    combat.stance === "drawing" ||
    (combat.stance === "attacking" && anim.current.time < swing.chain);
  if (!motion.locked) motion.aim = null;
  if (combat.greeting) motion.aim = greetingAim();
  motion.aimRate = combat.greeting ? GREET_TURN : SWING_TURN;
}

/**
 * Saying hello, he faces the camera (its heading is where it looks from),
 * turned a little toward the sun.
 */
function greetingAim() {
  // Toward the camera: the talk shot's, when one is framing him.
  const toward = rig.focus
    ? Math.atan2(rig.focus.facing.x, rig.focus.facing.z)
    : rig.yaw;
  const toSun = Math.atan2(
    Math.sin(SUN_HEADING - toward),
    Math.cos(SUN_HEADING - toward),
  );
  return toward + Math.max(-GREET_TILT, Math.min(GREET_TILT, toSun));
}

/** The dialogues in which he talks to the camera. */
const TALKS = new Set(["intro", "teahouse"]);

/** Where he steps to before talking, when the dialogue up has a spot. */
function speechSpot() {
  const dialogue = useGame.getState().dialogue;
  const name = dialogue ? SPEECH_PLACE[dialogue] : undefined;
  return name ? getPlace(name) : undefined;
}

/** Whether he's still on his way to the spot he talks from. */
function onTheWay() {
  const spot = speechSpot();
  return (
    spot !== undefined &&
    Math.hypot(spot.x - rig.player.x, spot.z - rig.player.z) > ARRIVED + 0.1
  );
}

/**
 * Talking to the camera: when Sakif starts (the gate's introduction, the
 * teahouse), he stops, turns to the camera and, with the sword away, waves.
 * Moving off, a cut or a jump ends it; with the sword out he only turns, for
 * as long as he talks.
 */
function greet(
  anim: Animation,
  motion: Motion,
  combat: Combat,
  speed: number,
  steering: boolean,
) {
  const dialogue = useGame.getState().dialogue;
  const talking = dialogue !== null && TALKS.has(dialogue);
  const free = combat.stance === "sheathed" || combat.stance === "drawn";
  // Ready to greet again once a conversation is over.
  if (dialogue === null) combat.greeted = false;
  if (combat.greeting === null) {
    // At a door, once he's stepped up to it.
    if (talking && !combat.greeted && free && motion.grounded && !onTheWay()) {
      combat.greeted = true;
      combat.greeting = "turning";
    }
    return;
  }
  if (steering || !free || !motion.grounded) {
    combat.greeting = null;
    return;
  }
  if (combat.greeting === "turning") {
    const aim = greetingAim();
    const off = Math.atan2(
      Math.sin(aim - motion.facing),
      Math.cos(aim - motion.facing),
    );
    if (combat.stance === "sheathed" && speed < 0.15 && Math.abs(off) < 0.4) {
      fadeTo(anim, WAVE.clip, { from: WAVE.from, fade: 0.3 });
      anim.current.setEffectiveTimeScale(WAVE.speed);
      combat.greeting = "waving";
    } else if (!talking) {
      combat.greeting = null;
    }
  } else if (anim.current.time >= WAVE.to) {
    combat.greeting = null;
  }
}

/** A cut press: draw first if the sword is away, else swing or queue one. */
function pressCut(anim: Animation, motion: Motion, combat: Combat) {
  switch (combat.stance) {
    case "sheathed":
      startDraw(anim, motion, combat);
      break;
    case "sheathing":
      if (anim.actions.get(SHEATHE)!.time >= SHEATHE_SWAP) {
        startDraw(anim, motion, combat);
      } else {
        startSwing(anim, motion, combat, 0);
      }
      break;
    case "drawn": {
      const next =
        combat.sinceSwing < COMBO_GRACE
          ? (combat.swing + 1) % SWINGS.length
          : 0;
      startSwing(anim, motion, combat, next);
      break;
    }
    default:
      combat.queued = true;
  }
}

function startDraw(anim: Animation, motion: Motion, combat: Combat) {
  combat.stance = "drawing";
  combat.intro = false;
  combat.swapped = false;
  fadeTo(anim, DRAW.clip, { from: 0, fade: 0.12 });
  anim.current.setEffectiveTimeScale(DRAW.speed);
  aimSwing(motion);
}

function startSwing(
  anim: Animation,
  motion: Motion,
  combat: Combat,
  index: number,
) {
  combat.stance = "attacking";
  combat.intro = false;
  combat.swing = index;
  combat.queued = false;
  combat.struck = false;
  combat.whooshed = false;
  combat.root.set(0, 0);
  fadeTo(anim, SWINGS[index].clip, { from: 0, fade: 0.1 });
  sfx.cloth(0.45);
  anim.current.setEffectiveTimeScale(SWING_SPEED);
  aimSwing(motion);
}

function endSwing(combat: Combat) {
  combat.stance = "drawn";
  combat.sinceSwing = 0;
  combat.still = 0;
}

function startSheathe(anim: Animation, combat: Combat) {
  combat.stance = "sheathing";
  combat.swapped = false;
  combat.still = 0;
  fadeTo(anim, SHEATHE, { from: 0 });
  anim.current.setEffectiveTimeScale(SHEATHE_SPEED);
}

/** A jump ends a draw, swing or sheathe; the sword stays where it is. */
function leaveForJump(anim: Animation, combat: Combat) {
  if (combat.stance === "sheathing") {
    const seated =
      combat.intro || anim.actions.get(SHEATHE)!.time >= SHEATHE_SWAP;
    combat.stance = seated ? "sheathed" : "drawn";
  } else if (combat.stance !== "sheathed") {
    combat.stance = "drawn";
  }
  combat.intro = false;
}

const forward = new Vector3();

/**
 * Where a swing faces: the way the player steers, else the nearest target
 * in a wide cone ahead, else the nearest anywhere in reach (the "F Cut"
 * prompt shows for those too, so the press has to land), else straight on.
 */
function aimSwing(motion: Motion) {
  setMoveTarget(null);
  const { x, y } = input.move;
  if (x !== 0 || y !== 0) {
    const sin = Math.sin(rig.yaw);
    const cos = Math.cos(rig.yaw);
    motion.aim = Math.atan2(x * cos - y * sin, -x * sin - y * cos);
    return;
  }
  forward.set(Math.sin(motion.facing), 0, Math.cos(motion.facing));
  const target =
    nearestTarget(rig.player, forward, AIM_REACH, AIM_ARC) ??
    nearestTarget(rig.player, forward, AIM_REACH, -1);
  motion.aim = target
    ? Math.atan2(
        target.position.x - rig.player.x,
        target.position.z - rig.player.z,
      )
    : motion.facing;
}

/** Standing, walking, running or in the air, sheathed or drawn. */
function locomote(
  anim: Animation,
  motion: Motion,
  combat: Combat,
  speed: number,
  delta: number,
) {
  const jump = anim.actions.get(JUMP.clip)!;
  if (anim.current === jump) {
    // A longer fall than the clip's holds the tuck until the feet touch.
    if (!motion.grounded && jump.time >= JUMP.tuck && jump.time < JUMP.land) {
      jump.paused = true;
    } else if (motion.grounded) {
      if (jump.paused) {
        jump.paused = false;
        jump.time = JUMP.land;
      }
      if (jump.time >= JUMP.settle || (speed > 0.5 && jump.time >= JUMP.land)) {
        fadeTo(anim, clipFor(speed, combat.stance));
      }
    }
    return;
  }

  const gait = gaitFor(speed);
  const gaits = combat.stance === "drawn" ? DRAWN_GAITS : GAITS;
  fadeTo(anim, clipFor(speed, combat.stance), { sync: gait !== null });
  if (gait) anim.current.setEffectiveTimeScale(speed / gaits[gait].groundSpeed);

  if (combat.stance === "drawn") {
    combat.still = gait === null ? combat.still + delta : 0;
    if (combat.still >= SHEATHE_AFTER) startSheathe(anim, combat);
  }
}

/**
 * Which socket shows the sword. Crossfades blend the clips' own socket
 * scales into a half-size sword, so the stance decides, after the mixer.
 */
function setSockets(anim: Animation, combat: Combat) {
  let drawn = true;
  if (combat.stance === "sheathed") drawn = false;
  else if (combat.stance === "drawing") drawn = anim.current.time >= DRAW.swap;
  else if (combat.stance === "sheathing") {
    drawn = anim.actions.get(SHEATHE)!.time < SHEATHE_SWAP;
  }
  anim.swordHand?.scale.setScalar(drawn ? 1 : 0);
  anim.swordSheathed?.scale.setScalar(drawn ? 0 : 1);
}

/** The draw's and sheathe's sounds, and the swing's whoosh, trail and cut. */
function swingEvents(
  anim: Animation,
  motion: Motion,
  combat: Combat,
  frame: Frame,
) {
  const time = anim.current.time;
  if (combat.stance === "drawing" && !combat.swapped && time >= DRAW.swap) {
    combat.swapped = true;
    sfx.draw();
  }
  if (combat.stance === "sheathing" && !combat.swapped) {
    if (anim.actions.get(SHEATHE)!.time >= SHEATHE_SWAP) {
      combat.swapped = true;
      sfx.sheathe();
    }
  }
  if (combat.stance !== "attacking") return;

  const swing = SWINGS[combat.swing];
  if (!combat.whooshed && time >= swing.hit[0] - 0.1) {
    combat.whooshed = true;
    sfx.whoosh();
  }
  const blade = anim.blade;
  if (blade && time >= swing.hit[0] - 0.01 && time <= swing.hit[1] + 0.025) {
    swordTrail.push(blade.worldBase, blade.worldTip);
  }
  if (!combat.struck && time >= (swing.hit[0] + swing.hit[1]) / 2) {
    combat.struck = true;
    strike(motion, combat, blade, frame.reducedMotion);
  }
}

const axis = new Vector3();
const sweep = new Vector3();
const normal = new Vector3();

/**
 * Cuts everything in reach along the plane the blade is sweeping through:
 * it holds the blade and the blade's motion this frame.
 */
function strike(
  motion: Motion,
  combat: Combat,
  blade: Blade | null,
  reducedMotion: boolean,
) {
  forward.set(Math.sin(motion.facing), 0, Math.cos(motion.facing));
  const targets = targetsInReach(rig.player, forward, REACH, ARC);
  if (targets.length === 0) return;

  if (blade) {
    axis.subVectors(blade.worldTip, blade.worldBase);
    sweep.subVectors(blade.worldTip, blade.lastTip);
    normal.crossVectors(axis, sweep);
  }
  if (!blade || normal.lengthSq() < 1e-10) {
    // No blade to read: a level cut, sweeping to his left.
    sweep.set(forward.z, 0, -forward.x);
    normal.set(0, 1, 0);
  }
  normal.normalize();
  sweep.normalize();

  const height = rig.player.y + SWINGS[combat.swing].height;
  let material: CutMaterial | null = null;
  for (const target of targets) {
    if (target.cut(normal, height, sweep)) material ??= target.material;
  }
  if (!material) return;
  sfx.chop(material);
  // Reduced motion: no freeze and no jolt.
  if (!reducedMotion) {
    combat.freeze = HIT_STOP;
    kickCamera(sweep, 0.05);
  }
  useGame.getState().landCut();
}

const footPoint = new Vector3();
// The ankle stands 0.18 m above his feet when planted and swings to about
// 0.75 m in a run (measured in the browser). It counts as planted below
// LIFT_DOWN and lifted above LIFT_UP; the gap keeps one footfall to one sound.
const LIFT_DOWN = 0.225;
const LIFT_UP = 0.32;

/** Footsteps as the feet come down, by surface; a landing, and the coat. */
function listenToFeet(anim: Animation, motion: Motion, speed: number) {
  if (motion.landed) {
    motion.landed = false;
    const surface = surfaceAt(rig.player.x, rig.player.y, rig.player.z);
    sfx.footstep(surface, 1);
    sfx.footstep(surface, 0.6);
    sfx.cloth(0.8);
    anim.planted = [true, true];
    return;
  }
  if (!motion.grounded) return;
  for (const k of [0, 1] as const) {
    const foot = anim.feet[k];
    if (!foot) continue;
    foot.getWorldPosition(footPoint);
    const lift = footPoint.y - rig.player.y;
    if (anim.planted[k]) {
      if (lift > LIFT_UP) anim.planted[k] = false;
    } else if (lift < LIFT_DOWN) {
      anim.planted[k] = true;
      if (speed > 0.3) {
        sfx.footstep(
          surfaceAt(footPoint.x, footPoint.y, footPoint.z),
          (speed - 1.2) / 5.5,
        );
      }
    }
  }
}

const offset = new Vector2();

/** Hands the swing's step since last frame to the physics step. */
function takeRootStep(anim: Animation, motion: Motion, combat: Combat) {
  if (combat.stance !== "attacking") return;
  const swing = SWINGS[combat.swing];
  const curve = anim.roots.get(swing.clip);
  if (!curve) return;
  sampleRoot(curve, anim.actions.get(swing.clip)!.time, offset);
  const dx = offset.x - combat.root.x;
  const dz = offset.y - combat.root.y;
  combat.root.copy(offset);
  // From his frame to the world's: forward is (sin, cos) of his facing.
  const sin = Math.sin(motion.facing);
  const cos = Math.cos(motion.facing);
  motion.push.x += dx * cos + dz * sin;
  motion.push.z += -dx * sin + dz * cos;
}

/** A click or tap on the ground becomes somewhere to walk. */
function resolveTap(
  tapper: { raycaster: Raycaster; ground: Plane; point: Vector3; ndc: Vector2 },
  camera: Camera,
) {
  const tap = takeTap();
  if (!tap) return;
  tapper.ndc.set(tap.x, tap.y);
  tapper.raycaster.setFromCamera(tapper.ndc, camera);
  if (tapper.raycaster.ray.intersectPlane(tapper.ground, tapper.point)) {
    setMoveTarget(tapper.point);
  }
}

/**
 * The nearest interaction point in reach, for the HUD; E uses it. Also tells
 * the HUD when something cuttable is close enough to swing at.
 */
function checkInteractions(motion: Motion) {
  const point = nearestInteraction(rig.player.x, rig.player.z);
  const game = useGame.getState();
  if ((game.prompt?.id ?? null) !== (point?.id ?? null)) {
    game.setPrompt(point ? { id: point.id, label: point.label } : null);
  }
  if (input.interacts !== motion.interactsSeen) {
    motion.interactsSeen = input.interacts;
    if (point && input.enabled) point.onInteract();
  }
  // Only as near as a swing reaches, so a press on the prompt always cuts.
  const near = anyTargetNear(rig.player, REACH);
  if (game.nearCut !== near) game.setNearCut(near);
}

/** The gait for a speed on the ground, or null when standing. */
function gaitFor(speed: number): Gait | null {
  if (speed < 0.15) return null;
  if (speed < 2.6) return "walk";
  if (speed < 6) return "run";
  return "sprint";
}

function clipFor(speed: number, stance: Stance) {
  const gait = gaitFor(speed);
  if (stance === "drawn") return gait ? DRAWN_GAITS[gait].clip : DRAWN.idle;
  return gait ? GAITS[gait].clip : IDLE;
}
