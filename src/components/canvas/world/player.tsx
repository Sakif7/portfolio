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
import { use, useEffect, useLayoutEffect, useRef } from "react";
import {
  AnimationClip,
  AnimationMixer,
  LoopOnce,
  Mesh,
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

import { input, pollGamepads, takeTap } from "@/lib/game/input";
import { nearestInteraction } from "@/lib/game/interactions";
import { isWorldOpen, useGame } from "@/stores/game";

import { loadGLTF } from "../gltf";
import { clampToBounds, placePlayer, rig, setMoveTarget } from "./rig";

export const SAKIF_URL = "/models/sakif.glb";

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
const GRAVITY = 22;
const JUMP_SPEED = (GRAVITY * (JUMP.land - JUMP.takeoff)) / 2;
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
  jumpsSeen: number;
  interactsSeen: number;
  facing: number;
}

interface Animation {
  mixer: AnimationMixer;
  actions: Map<string, AnimationAction>;
  current: AnimationAction;
  introDone: boolean;
  swordHand: Object3D | undefined;
  swordSheathed: Object3D | undefined;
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
  const body = useRef<RapierRigidBody>(null);
  const collider = useRef<RapierCollider>(null);
  const model = useRef<Group>(null);
  const motion = useRef<Motion>({
    velocity: new Vector3(),
    wish: new Vector3(),
    vy: 0,
    grounded: true,
    jumped: false,
    jumpsSeen: 0,
    interactsSeen: 0,
    facing: 0,
  });
  const anim = useRef<Animation | null>(null);
  const tapper = useRef({
    raycaster: new Raycaster(),
    ground: new Plane(new Vector3(0, 1, 0), 0),
    point: new Vector3(),
    ndc: new Vector2(),
  });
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

  useLayoutEffect(() => {
    const animation = setUpAnimation(gltf);
    anim.current = animation;
    const sheathe = animation.actions.get(SHEATHE)!;
    const release = () => {
      if (isWorldOpen(useGame.getState().phase)) sheathe.paused = false;
    };
    release();
    const unsubscribe = useGame.subscribe(release);
    return () => {
      unsubscribe();
      animation.mixer.stopAllAction();
      anim.current = null;
    };
  }, [gltf]);

  useFrame((state, delta) => {
    pollGamepads(delta);
    resolveTap(tapper.current, state.camera);
    if (anim.current) animate(anim.current, motion.current, delta);
    const feet = model.current;
    if (feet) {
      feet.rotation.set(0, motion.current.facing, 0);
      placePlayer(feet);
    }
    checkInteractions(motion.current);
  });

  return (
    <RigidBody
      ref={body}
      type="kinematicPosition"
      colliders={false}
      position={[0, -FEET, 0]}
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
  if (playing) {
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
  motion.velocity.lerp(motion.wish, 1 - Math.exp(-12 * dt));

  if (playing && input.jumps !== motion.jumpsSeen) {
    motion.jumpsSeen = input.jumps;
    if (motion.grounded) {
      motion.vy = JUMP_SPEED;
      motion.grounded = false;
      motion.jumped = true;
    }
  }
  motion.vy = motion.grounded && motion.vy <= 0 ? -1 : motion.vy - GRAVITY * dt;

  controller.computeColliderMovement(collider, {
    x: motion.velocity.x * dt,
    y: motion.vy * dt,
    z: motion.velocity.z * dt,
  });
  const moved = controller.computedMovement();
  const next = {
    x: position.x + moved.x,
    y: position.y + moved.y,
    z: position.z + moved.z,
  };
  clampToBounds(next);
  body.setNextKinematicTranslation(next);
  motion.grounded = controller.computedGrounded();
  if (motion.grounded && motion.vy < 0) motion.vy = 0;

  const flat = Math.hypot(motion.velocity.x, motion.velocity.z);
  if (flat > 0.3) {
    const goal = Math.atan2(motion.velocity.x, motion.velocity.z);
    const turn = Math.atan2(
      Math.sin(goal - motion.facing),
      Math.cos(goal - motion.facing),
    );
    motion.facing += turn * (1 - Math.exp(-12 * dt));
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
  for (const name of [
    IDLE,
    SHEATHE,
    JUMP.clip,
    ...Object.values(GAITS).map((g) => g.clip),
  ]) {
    const clip = AnimationClip.findByName(gltf.animations, name);
    if (!clip) throw new Error(`${SAKIF_URL} has no clip ${name}`);
    actions.set(name, mixer.clipAction(clip));
  }
  for (const name of [SHEATHE, JUMP.clip]) {
    actions.get(name)!.setLoop(LoopOnce, 1).clampWhenFinished = true;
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
    introDone: false,
    swordHand: gltf.scene.getObjectByName("cc_sword"),
    swordSheathed: gltf.scene.getObjectByName("cc_sword_sheathed"),
  };
}

/** Crossfades to a clip. Gaits keep their stride phase, so the feet don't skip. */
function fadeTo(
  anim: Animation,
  name: string,
  options: { from?: number; sync?: boolean } = {},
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
  previous.crossFadeTo(next, FADE, false);
  anim.current = next;
}

/** Picks the clip for the player's state and advances the mixer. */
function animate(anim: Animation, motion: Motion, delta: number) {
  const sheathe = anim.actions.get(SHEATHE)!;
  const jump = anim.actions.get(JUMP.clip)!;
  const speed = Math.hypot(motion.velocity.x, motion.velocity.z);

  if (motion.jumped) {
    motion.jumped = false;
    anim.introDone = true;
    fadeTo(anim, JUMP.clip, { from: JUMP.takeoff });
  }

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
        fadeTo(anim, clipFor(speed));
      }
    }
  } else if (!anim.introDone) {
    // The intro sheathe plays out unless the player moves first.
    if (speed > 0.15) {
      anim.introDone = true;
      fadeTo(anim, clipFor(speed));
    } else if (sheathe.time >= sheathe.getClip().duration) {
      anim.introDone = true;
      fadeTo(anim, IDLE);
    }
  } else {
    const gait = gaitFor(speed);
    fadeTo(anim, gait ? GAITS[gait].clip : IDLE, { sync: gait !== null });
    if (gait)
      anim.current.setEffectiveTimeScale(speed / GAITS[gait].groundSpeed);
  }

  anim.mixer.update(delta);

  // Sheathed while exploring: Frank's walks hold the drawn sword, so the
  // sockets are set after the mixer, except while the sheathe swaps them.
  const swapping = anim.current === sheathe && sheathe.time < SHEATHE_SWAP;
  if (!swapping) {
    anim.swordHand?.scale.setScalar(0);
    anim.swordSheathed?.scale.setScalar(1);
  }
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

/** The nearest interaction point in reach, for the HUD; E uses it. */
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
}

/** The gait for a speed on the ground, or null when standing. */
function gaitFor(speed: number): Gait | null {
  if (speed < 0.15) return null;
  if (speed < 2.6) return "walk";
  if (speed < 6) return "run";
  return "sprint";
}

function clipFor(speed: number) {
  const gait = gaitFor(speed);
  return gait ? GAITS[gait].clip : IDLE;
}
