"use client";

import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useState } from "react";
import { Vector3 } from "three";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { gsap } from "@/lib/gsap";
import { isWorldOpen, useGame } from "@/stores/game";

// From the front left of the character's left hip, where the sheathe shows.
const CLOSE = {
  position: new Vector3(1.15, 1.6, 2.3),
  target: new Vector3(0, 1.28, 0),
};
// The play camera: high three-quarter, as on Bruno's site. Tuned in the game
// core once there's a world to frame.
const PLAY = {
  position: new Vector3(0, 3.8, 6.4),
  target: new Vector3(0, 1, 0),
};

/**
 * Holds the close shot behind the loader panel; once the panel is cut open,
 * eases to the play camera (1.2 s, in-out-quart). Reduced motion starts there.
 */
export function CameraRig() {
  const camera = useThree((s) => s.camera);
  const reducedMotion = useReducedMotion();
  const [target] = useState(() => new Vector3());

  useLayoutEffect(() => {
    const place = (t: number) => {
      camera.position.lerpVectors(CLOSE.position, PLAY.position, t);
      target.lerpVectors(CLOSE.target, PLAY.target, t);
      camera.lookAt(target);
    };
    const open = isWorldOpen(useGame.getState().phase);
    place(reducedMotion || open ? 1 : 0);
    if (reducedMotion || open) return;

    const mix = { t: 0 };
    let tween: gsap.core.Tween | null = null;
    const unsubscribe = useGame.subscribe((state) => {
      if (tween || !isWorldOpen(state.phase)) return;
      // Starts as the halves clear, while the sheathe seats.
      tween = gsap.to(mix, {
        t: 1,
        delay: 0.3,
        duration: 1.2,
        ease: "in-out-quart",
        onUpdate: () => place(mix.t),
      });
    });
    return () => {
      unsubscribe();
      tween?.kill();
    };
  }, [camera, target, reducedMotion]);

  return null;
}
