"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import { Vector3 } from "three";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { takeCameraInput } from "@/lib/game/input";
import { gsap } from "@/lib/gsap";
import { isWorldOpen, useGame } from "@/stores/game";

import { rig, settleKick, turnCamera } from "./rig";
import { focusOn } from "./world-material";

// From the front left of the character's left hip, where the sheathe shows.
const CLOSE = {
  position: new Vector3(1.15, 1.6, 2.3),
  target: new Vector3(0, 1.28, 0),
};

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
    /** 0 is the close shot, 1 the follow camera. */
    intro: { t: 0 },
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
    });
    return () => {
      unsubscribe();
      tween?.kill();
    };
  }, [reducedMotion]);

  useFrame((_, delta) => {
    const v = view.current;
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
    v.target.lerp(v.goal, 1 - Math.exp(-FOLLOW.damping * delta));
    const across = Math.cos(v.pitch) * v.distance;
    v.desired.set(
      v.target.x + Math.sin(rig.yaw) * across,
      v.target.y + Math.sin(v.pitch) * v.distance,
      v.target.z + Math.cos(rig.yaw) * across,
    );

    const t = v.intro.t;
    camera.position.lerpVectors(CLOSE.position, v.desired, t);
    v.look.lerpVectors(CLOSE.target, v.target, t);
    // A landed cut jolts the view a few centimetres; the look moves less, so
    // it reads as a jolt rather than a pan.
    const kick = settleKick(delta);
    camera.position.add(kick);
    v.look.addScaledVector(kick, 0.4);
    camera.lookAt(v.look);
    // His chest, for the see-through around him in the world's material.
    focusOn(v.chest.set(rig.player.x, rig.player.y + 1, rig.player.z), camera);
  });

  return null;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
