"use client";

import { useFrame, useThree } from "@react-three/fiber";
import {
  BloomEffect,
  EffectComposer,
  EffectPass,
  Pass,
  ToneMappingEffect,
  ToneMappingMode,
  type Effect,
} from "postprocessing";
import { useEffect, useRef } from "react";
import {
  HalfFloatType,
  UnsignedByteType,
  type PerspectiveCamera,
  type Scene,
  type WebGLRenderTarget,
} from "three";

import { useScene } from "@/stores/scene";

import { getAnchor } from "./anchors";
import { InkEffect, setDissolveMarks } from "./ink-effect";
import type { TierSettings } from "./quality";

export interface ViewJob {
  anchor: string;
  scene: Scene;
  camera: PerspectiveCamera;
}

// Mounted views. One canvas, one renderer, so plain module state is enough.
const jobs = new Set<ViewJob>();

export function addViewJob(job: ViewJob) {
  jobs.add(job);
  return () => {
    jobs.delete(job);
  };
}

const STATS_INTERVAL = 0.5; // seconds

/**
 * Draws nothing, but has the composer copy its input buffer's depth to where
 * effects read it. A RenderPass would ask for that; the views are drawn by
 * hand instead.
 */
class DepthCopyPass extends Pass {
  constructor() {
    super("DepthCopyPass");
    this.needsSwap = false;
    this.needsDepthBlit = true;
  }

  render() {}
}

interface Post {
  composer: EffectComposer;
  pass: EffectPass;
  ink: InkEffect;
  /** The camera the pass last took its near and far planes from. */
  camera: PerspectiveCamera | null;
}

/**
 * Limits drawing into a render target to one rectangle (in its pixels), or
 * restores the full target when called without a rectangle.
 */
function setTargetRect(
  target: WebGLRenderTarget,
  x?: number,
  y?: number,
  width?: number,
  height?: number,
) {
  if (x === undefined || y === undefined || !width || !height) {
    target.viewport.set(0, 0, target.width, target.height);
    target.scissor.copy(target.viewport);
    target.scissorTest = false;
    return;
  }
  target.viewport.set(x, y, width, height);
  target.scissor.copy(target.viewport);
  target.scissorTest = true;
}

/**
 * Draws every visible view into its anchor's rectangle, each with its own
 * scene and camera, then runs postprocessing over the whole canvas.
 *
 * drei's <View> can't do this: it sets the screen viewport and scissor, which
 * three.js ignores while a render target (the composer's input) is bound. Here
 * the target's own viewport and scissor are set per view instead.
 */
export function ViewRenderer({
  settings,
  active,
}: {
  settings: TierSettings;
  active: boolean;
}) {
  const gl = useThree((s) => s.gl);
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const dpr = useThree((s) => s.viewport.dpr);
  const invalidate = useThree((s) => s.invalidate);
  const composer = useRef<Post | null>(null);
  const fps = useRef(60);
  const sinceStats = useRef(0);

  useEffect(() => {
    // Half-float buffers and dithering keep bloom from banding on the grey.
    // Rendering to half floats takes an extension nearly every WebGL 2
    // device has; without it, 8-bit buffers still work.
    const half =
      gl.extensions.has("EXT_color_buffer_half_float") ||
      gl.extensions.has("EXT_color_buffer_float");
    const c = new EffectComposer(gl, {
      frameBufferType: half ? HalfFloatType : UnsignedByteType,
      multisampling: settings.msaa,
    });
    const ink = new InkEffect();
    const effects: Effect[] = [
      // Khronos Neutral, not AgX: AgX desaturates bright colour toward white,
      // which turned the energy red salmon and the lantern amber cream.
      new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
      ink,
    ];
    if (settings.bloom) {
      effects.unshift(
        new BloomEffect({
          mipmapBlur: true,
          intensity: 0.55,
          // Over the brighter world's lit surfaces, under emission at strength
          // 1 (lanterns, energy lines) and the sun's highlights, which glow.
          luminanceThreshold: 0.72,
          luminanceSmoothing: 0.25,
        }),
      );
    }
    const pass = new EffectPass(undefined, ...effects);
    pass.dithering = true;
    c.addPass(new DepthCopyPass());
    c.addPass(pass);
    composer.current = { composer: c, pass, ink, camera: null };
    setDissolveMarks(true);
    return () => {
      setDissolveMarks(false);
      c.dispose();
      composer.current = null;
    };
  }, [gl, settings.bloom, settings.msaa]);

  useEffect(() => {
    composer.current?.composer.setSize(width, height);
  }, [width, height, dpr, settings.bloom, settings.msaa]);

  // When nothing is on screen the loop stops; draw once more so no stale
  // slice of a view is left behind on the fixed canvas.
  useEffect(() => {
    if (!active) invalidate();
  }, [active, invalidate]);

  useFrame((state, delta) => {
    const { gl, size } = state;
    const pixelRatio = gl.getPixelRatio();
    const post = composer.current;
    fps.current += (1 / Math.max(delta, 1 / 240) - fps.current) * 0.1;

    gl.info.autoReset = false;
    gl.info.reset();
    const autoClear = gl.autoClear;
    gl.autoClear = false;

    // Never undefined: three.js reads properties of the bound target.
    const target = post?.composer.inputBuffer ?? null;
    gl.setRenderTarget(target);
    gl.setScissorTest(false);
    gl.setClearColor(0x000000, 0);
    gl.clear(true, true, true);

    // The first view drawn lends postprocessing its camera.
    let main: PerspectiveCamera | null = null;
    for (const job of jobs) {
      const element = getAnchor(job.anchor);
      if (!element) continue;
      const r = element.getBoundingClientRect();
      if (
        r.width === 0 ||
        r.height === 0 ||
        r.bottom <= 0 ||
        r.right <= 0 ||
        r.top >= size.height ||
        r.left >= size.width
      ) {
        continue;
      }
      const aspect = r.width / r.height;
      if (job.camera.aspect !== aspect) {
        job.camera.aspect = aspect;
        job.camera.updateProjectionMatrix();
      }
      // WebGL's origin is the bottom-left corner.
      const x = r.left;
      const y = size.height - r.bottom;
      if (target) {
        setTargetRect(
          target,
          x * pixelRatio,
          y * pixelRatio,
          r.width * pixelRatio,
          r.height * pixelRatio,
        );
        gl.setRenderTarget(target);
      } else {
        gl.setViewport(x, y, r.width, r.height);
        gl.setScissor(x, y, r.width, r.height);
        gl.setScissorTest(true);
      }
      gl.render(job.scene, job.camera);
      main ??= job.camera;
    }

    const triangles = gl.info.render.triangles;
    if (target) setTargetRect(target);
    gl.setScissorTest(false);
    gl.setViewport(0, 0, size.width, size.height);
    gl.setRenderTarget(null);
    gl.autoClear = autoClear;
    if (post) {
      if (main) {
        if (post.camera !== main) {
          post.pass.mainCamera = main;
          post.camera = main;
        }
        post.ink.setCamera(main);
      }
      post.ink.setPixelRatio(pixelRatio);
      post.composer.render(delta);
    }

    sinceStats.current += delta;
    if (sinceStats.current >= STATS_INTERVAL) {
      sinceStats.current = 0;
      useScene.getState().setStats(Math.round(fps.current), triangles);
    }
  }, 1);

  return null;
}
