import { Vector2 } from "three";

/**
 * The wind's uniforms (see `windGlsl`), shared by every material that sways.
 * Off the sea from the south-west, toward the hills.
 */
export const windUniforms = {
  uWindTime: { value: 0 },
  uWindDir: { value: new Vector2(0.8, -0.6) },
  uWindStrength: { value: 1 },
};

/**
 * Moves the wind on by a frame. With reduced motion it holds still: what it
 * bends keeps its lean, nothing sways.
 */
export function advanceWind(delta: number, reducedMotion: boolean) {
  if (!reducedMotion) windUniforms.uWindTime.value += delta;
}
