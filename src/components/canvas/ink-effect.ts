import { BlendFunction, Effect, EffectAttribute } from "postprocessing";
import {
  Color,
  MathUtils,
  Uniform,
  Vector2,
  Vector3,
  type PerspectiveCamera,
} from "three";

import { inkFragment } from "@/shaders/ink";

import { FOG_RANGE } from "./world/environment";

/**
 * While marks are on, a surface partly dissolved writes this alpha on the
 * pixels it keeps, and so does the grass, and the ink draws no lines there:
 * on a dithered surface every kept pixel would read as an edge, and so would
 * every blade. Marks are only on while the ink runs, since without
 * postprocessing the canvas shows the page through its alpha.
 */
export const DISSOLVE_MARK = 0.5;
export const dissolveMarks = { value: 0 };

export function setDissolveMarks(on: boolean) {
  dissolveMarks.value = on ? 1 : 0;
}

/**
 * Ink lines and a colour grade over the whole frame: thin, soft outlines and
 * a clean, bright grade. It reads the depth buffer, so the pass it's in needs
 * the main camera (`pass.mainCamera`), and `setCamera` every frame for the
 * field of view, which the follow camera changes.
 */
export class InkEffect extends Effect {
  constructor() {
    super("InkEffect", inkFragment, {
      attributes: EffectAttribute.DEPTH,
      blendFunction: BlendFunction.SRC,
      uniforms: new Map<string, Uniform>([
        // A soft, warm dark: outlines that shape the world without blackening it.
        ["inkColor", new Uniform(new Color("#33293a"))],
        ["dissolveMark", new Uniform(DISSOLVE_MARK)],
        ["spacing", new Uniform(2)],
        ["tanFov", new Uniform(new Vector2(1, 1))],
        // Relative jump in distance where a silhouette starts and is full.
        ["silhouetteRange", new Uniform(new Vector2(0.03, 0.08))],
        // 1 - cos of the angle between a crease's sides: about 32° to 50°.
        ["creaseRange", new Uniform(new Vector2(0.15, 0.35))],
        ["creaseWeight", new Uniform(0.45)],
        ["lineStrength", new Uniform(0.55)],
        ["fogRange", new Uniform(new Vector2(...FOG_RANGE))],
        ["pixelRatio", new Uniform(1)],
        // No grain: the frame is clean.
        ["grainStrength", new Uniform(0)],
        ["gain", new Uniform(1.06)],
        // Shadows stay coloured, never black.
        ["lift", new Uniform(new Vector3(0.02, 0.02, 0.035))],
        ["saturation", new Uniform(1.14)],
        // Shadows lean a little cool, highlights a little warm.
        ["shadowTint", new Uniform(new Vector3(0.98, 0.99, 1.03))],
        ["highlightTint", new Uniform(new Vector3(1.03, 1.0, 0.97))],
      ]),
    });
  }

  /**
   * Lines scale with the frame, as the world does in a fixed field of view,
   * and stay thin: 3 pixels between samples on a frame 900 pixels tall.
   */
  override setSize(width: number, height: number) {
    this.uniforms.get("spacing")!.value = Math.max(1, Math.round(height / 320));
  }

  /** Paper grain stays the same size in CSS pixels. */
  setPixelRatio(ratio: number) {
    this.uniforms.get("pixelRatio")!.value = ratio;
  }

  setCamera(camera: PerspectiveCamera) {
    const y = Math.tan(MathUtils.degToRad(camera.fov) / 2) / camera.zoom;
    (this.uniforms.get("tanFov")!.value as Vector2).set(y * camera.aspect, y);
  }
}
