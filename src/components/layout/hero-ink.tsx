"use client";

import { useEffect, useRef } from "react";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { heroInkFragment, heroInkVertex } from "@/shaders/hero-ink";

const MAX_PIXEL_RATIO = 1.5;
/**
 * Seconds for the fire's motion to fall to a third. Embers rise as the page
 * opens and settle within about five seconds, so nothing moves on its own
 * for long; fanning it with the mouse moves it again.
 */
const SETTLE = 1;
/** The brightening round the pointer fades faster. */
const STIR_SETTLE = 0.6;
/** How fast the fire's clock runs at full motion. */
const FLOW_SPEED = 0.8;
/** How strongly the pointer fans the fire at most. */
const MAX_STIR = 0.9;
/** Motion a stroke across the whole width adds, near the pointer and overall. */
const STIR_GAIN = 1.6;
const FLOW_GAIN = 0.7;
/** Below this the fire counts as still, and stops drawing. */
const STILL = 0.004;

/**
 * Fire and ink behind the title (see the shader): embers rise from a glow
 * below the frame through ink smoke as the page opens, and settle; the mouse
 * fans them. A canvas, so it never becomes the page's largest paint: the
 * name stays that. Draws only while the fire moves, pauses off screen, holds
 * still with reduced motion; without WebGL or with data saver the panel's own
 * charcoal stays.
 */
export function HeroInk() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const element = canvas.current;
    if (!element || saveData()) return;
    const gl = element.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      // The cut copies the panel, this frame included (see cut-open).
      preserveDrawingBuffer: true,
      powerPreference: "low-power",
    });
    if (!gl) return;
    return animate(element, gl, reducedMotion) ?? undefined;
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvas}
      aria-hidden
      className="pointer-events-none absolute inset-0 size-full opacity-0 transition-opacity duration-1000 ease-out"
    />
  );
}

function saveData() {
  return Boolean(
    (navigator as Navigator & { connection?: { saveData?: boolean } })
      .connection?.saveData,
  );
}

/** Sizes the canvas to its box at the device's pixel ratio, capped. */
function fit(element: HTMLCanvasElement) {
  const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
  const width = Math.max(1, Math.round(element.clientWidth * ratio));
  const height = Math.max(1, Math.round(element.clientHeight * ratio));
  if (element.width !== width || element.height !== height) {
    element.width = width;
    element.height = height;
  }
}

function animate(
  element: HTMLCanvasElement,
  gl: WebGLRenderingContext,
  reducedMotion: boolean,
) {
  const program = link(gl, heroInkVertex, heroInkFragment);
  if (!program) return null;

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  const position = gl.getAttribLocation(program, "aPosition");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  gl.useProgram(program);
  const uResolution = gl.getUniformLocation(program, "uResolution");
  const uFlow = gl.getUniformLocation(program, "uFlow");
  const uStir = gl.getUniformLocation(program, "uStir");

  // The fire's motion and the pointer's fanning, each 0 to 1; the fire's clock.
  let energy = reducedMotion ? 0 : 1;
  let stir = 0;
  let flow = 0;
  const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
  let lastPointer: { x: number; y: number } | null = null;
  let frame = 0;
  let last = 0;
  let shown = false;
  let onScreen = true;

  const draw = () => {
    fit(element);
    gl.viewport(0, 0, element.width, element.height);
    gl.uniform2f(uResolution, element.width, element.height);
    gl.uniform1f(uFlow, flow);
    gl.uniform3f(uStir, pointer.x, pointer.y, stir * MAX_STIR);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!shown) {
      shown = true;
      element.style.opacity = "1";
    }
  };

  const tick = (now: number) => {
    const delta = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    flow += delta * FLOW_SPEED * energy;
    energy *= Math.exp(-delta / SETTLE);
    stir *= Math.exp(-delta / STIR_SETTLE);
    const ease = 1 - Math.exp(-delta * 8);
    pointer.x += (pointer.tx - pointer.x) * ease;
    pointer.y += (pointer.ty - pointer.y) * ease;
    if (energy < STILL && stir < STILL) {
      energy = 0;
      stir = 0;
      frame = 0;
      draw();
      return;
    }
    draw();
    frame = requestAnimationFrame(tick);
  };

  const start = () => {
    if (frame || !onScreen || document.hidden) return;
    if (energy === 0 && stir === 0) return;
    last = 0;
    frame = requestAnimationFrame(tick);
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  // A stroke over the panel fans the fire, by how far it went.
  const onPointer = (event: PointerEvent) => {
    if (reducedMotion || event.pointerType !== "mouse") return;
    const rect = element.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) {
      lastPointer = null;
      return;
    }
    if (lastPointer) {
      const moved = Math.hypot(
        x - lastPointer.x,
        ((y - lastPointer.y) * rect.height) / rect.width,
      );
      stir = Math.min(1, stir + moved * STIR_GAIN);
      energy = Math.min(1, energy + moved * FLOW_GAIN);
    }
    lastPointer = { x, y };
    pointer.tx = x;
    pointer.ty = y;
    start();
  };
  const onVisibility = () => (document.hidden ? stop() : start());
  const visibility = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    if (onScreen) start();
    else stop();
  });
  const resize = new ResizeObserver(() => {
    if (!frame) draw();
  });

  draw();
  start();
  visibility.observe(element);
  resize.observe(element);
  window.addEventListener("pointermove", onPointer, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);

  return () => {
    stop();
    visibility.disconnect();
    resize.disconnect();
    window.removeEventListener("pointermove", onPointer);
    document.removeEventListener("visibilitychange", onVisibility);
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
  };
}

function link(gl: WebGLRenderingContext, vertex: string, fragment: string) {
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn(gl.getShaderInfoLog(shader));
      return null;
    }
    return shader;
  };
  const program = gl.createProgram();
  const v = compile(gl.VERTEX_SHADER, vertex);
  const f = compile(gl.FRAGMENT_SHADER, fragment);
  if (!program || !v || !f) return null;
  gl.attachShader(program, v);
  gl.attachShader(program, f);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(program));
    return null;
  }
  return program;
}
