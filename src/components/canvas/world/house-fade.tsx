"use client";

import { useFrame } from "@react-three/fiber";
import { Box3, Ray, Vector3 } from "three";

import { useReducedMotion } from "@/hooks/use-reduced-motion";

import { MAX_FRAME, rig } from "./rig";

/** A house's visibility (1 whole, 0 gone) and the box it fills, roof and all. */
interface HouseFade {
  shown: { value: number };
  box: Box3 | null;
}

/** Seconds a house takes to fade out of the way, and to come back. */
const OUT = 0.25;
const BACK = 0.6;
/** Heights on the player the camera keeps in sight: his feet, chest and head. */
const SIGHTS = [0.2, 1.0, 1.7];

const fades = new Map<string, HouseFade>();
const ray = new Ray();
const hit = new Vector3();
const eye = new Vector3();

/** The fade for a house mesh (house_<name>), made the first time it's asked for. */
export function houseFade(name: string): HouseFade {
  let fade = fades.get(name);
  if (!fade) fades.set(name, (fade = { shown: { value: 1 }, box: null }));
  return fade;
}

/** Each house's box, by its mesh's name, as the world loads; null clears them. */
export function setHouseBoxes(boxes: Map<string, Box3> | null) {
  for (const [name, fade] of fades) {
    fade.box = boxes?.get(name) ?? null;
    fade.shown.value = 1;
  }
  for (const [name, box] of boxes ?? []) houseFade(name).box = box;
}

/** Whether the house in `box` stands between the camera and the player. */
function inTheWay(box: Box3, camera: Vector3) {
  if (box.containsPoint(camera)) return true;
  for (const height of SIGHTS) {
    eye.set(rig.player.x, rig.player.y + height, rig.player.z);
    if (box.containsPoint(eye)) return false;
    const length = camera.distanceTo(eye);
    ray.origin.copy(camera);
    ray.direction.subVectors(eye, camera).divideScalar(length);
    if (ray.intersectBox(box, hit) && camera.distanceTo(hit) < length) {
      return true;
    }
  }
  return false;
}

/**
 * Fades out a house standing between the camera and the player, the whole
 * of it, so the camera never has to come in close; it comes back once the
 * view is clear. Its shadow stays. With reduced motion it cuts.
 */
export function HouseFades() {
  const reducedMotion = useReducedMotion();
  useFrame((state, frameDelta) => {
    const delta = Math.min(frameDelta, MAX_FRAME);
    const camera = state.camera.position;
    for (const fade of fades.values()) {
      if (!fade.box) continue;
      const goal = inTheWay(fade.box, camera) ? 0 : 1;
      const shown = fade.shown.value;
      if (reducedMotion) {
        fade.shown.value = goal;
      } else if (goal < shown) {
        fade.shown.value = Math.max(goal, shown - delta / OUT);
      } else if (goal > shown) {
        fade.shown.value = Math.min(goal, shown + delta / BACK);
      }
    }
  });
  return null;
}
