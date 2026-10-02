"use client";

import { useEffect, useRef } from "react";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { heroFragment, heroVertex } from "@/shaders/hero";

const HERO = "/images/hero";
/** Where the figure sits in the painting and how near (scripts/hero.mjs). */
interface Layout {
  figure: {
    x: number;
    y: number;
    width: number;
    height: number;
    nearness: number;
  };
}
/** How much larger than the screen the painting is drawn, to move in. */
const OVERSCAN = 1.07;
/** The nearness that doesn't move: the middle distance. */
const ZERO_PLANE = 0.25;
/** How far the view drifts on its own and with the pointer (painting widths). */
const DRIFT = 0.011;
const POINTER = 0.02;
const MAX_PIXEL_RATIO = 1.5;

/**
 * The title screen's painting, alive: it drifts in depth on its own and
 * leans with the pointer, the figure on the ledge a layer of his own, his
 * coat stirring in the wind; mist moves through the islands, leaves fall,
 * fireflies blink and the lights flicker (see the hero shader). A canvas, so
 * it never becomes the page's largest paint: the name stays that. It fades
 * in once drawn, pauses off screen, and with reduced motion holds still.
 * Without WebGL the whole painting is drawn still; with data saver, nothing.
 */
export function HeroArt() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const element = canvas.current;
    if (!element || saveData()) return;
    let disposed = false;
    let cleanup = () => {};
    // If anything fails to load, the panel's own colour stays behind the name.
    const ignore = () => {};

    const gl = element.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      // The cut copies the panel, this frame included (see cut-open).
      preserveDrawingBuffer: true,
      powerPreference: "low-power",
    });
    if (gl) {
      void Promise.all([
        bitmap(`${HERO}/plate.webp`),
        bitmap(`${HERO}/depth.png`),
        bitmap(`${HERO}/figure.webp`),
        fetch(`${HERO}/figure.json`).then((r) => r.json() as Promise<Layout>),
      ])
        .then(([plate, depth, figure, layout]) => {
          if (disposed) return;
          cleanup =
            animate(
              element,
              gl,
              { plate, depth, figure, layout },
              reducedMotion,
            ) ?? ignore;
        })
        .catch(ignore);
    } else {
      void bitmap(`${HERO}/painting.webp`)
        .then((painting) => {
          if (!disposed) cleanup = drawStill(element, painting);
        })
        .catch(ignore);
    }

    return () => {
      disposed = true;
      cleanup();
    };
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

async function bitmap(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return createImageBitmap(await response.blob(), {
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
  });
}

/** The part of the painting the screen shows: cover fit, with overscan. */
function crop(width: number, height: number, image: ImageBitmap) {
  const screen = width / height;
  const picture = image.width / image.height;
  const across = (screen > picture ? 1 : screen / picture) / OVERSCAN;
  const down = (screen > picture ? picture / screen : 1) / OVERSCAN;
  // Tall screens keep the figure and the lantern; wide ones the middle,
  // leaning left so the lantern stays in.
  const wide = Math.min(1, Math.max(0, (screen - 0.6) / 0.8));
  const focusX = 0.21 + (0.45 - 0.21) * wide;
  const focusY = 0.6 + (0.5 - 0.6) * wide;
  const x = Math.min(1 - across, Math.max(0, focusX - across / 2));
  const y = Math.min(1 - down, Math.max(0, focusY - down / 2));
  return [x, y, across, down] as const;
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
  return ratio;
}

interface Art {
  plate: ImageBitmap;
  depth: ImageBitmap;
  figure: ImageBitmap;
  layout: Layout;
}

function animate(
  element: HTMLCanvasElement,
  gl: WebGLRenderingContext,
  art: Art,
  reducedMotion: boolean,
) {
  const program = link(gl, heroVertex, heroFragment);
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

  const { plate, depth, figure, layout } = art;
  const textures = [plate, depth, figure].map((image, unit) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  });
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  gl.uniform1i(uniform("uPlate"), 0);
  gl.uniform1i(uniform("uDepth"), 1);
  gl.uniform1i(uniform("uFigure"), 2);
  const box = layout.figure;
  gl.uniform4f(uniform("uFigureBox"), box.x, box.y, box.width, box.height);
  gl.uniform1f(uniform("uFigureNear"), box.nearness);
  gl.uniform1f(uniform("uZeroPlane"), ZERO_PLANE);
  gl.uniform1f(uniform("uPictureAspect"), plate.width / plate.height);
  const uCrop = uniform("uCrop");
  const uOffset = uniform("uOffset");
  const uTime = uniform("uTime");
  const uMotion = uniform("uMotion");
  const uResolution = uniform("uResolution");
  const uPixelRatio = uniform("uPixelRatio");

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let time = 0;
  let last = 0;
  let frame = 0;
  let shown = false;
  let onScreen = true;

  const draw = () => {
    const ratio = fit(element);
    gl.viewport(0, 0, element.width, element.height);
    gl.uniform4f(uCrop, ...crop(element.width, element.height, plate));
    gl.uniform2f(uResolution, element.width, element.height);
    gl.uniform1f(uPixelRatio, ratio);
    const moving = reducedMotion ? 0 : 1;
    const dx =
      (Math.sin(time * 0.13) * 0.6 + Math.sin(time * 0.071 + 1.7) * 0.4) *
        DRIFT +
      pointer.x * POINTER;
    const dy =
      Math.sin(time * 0.097 + 0.6) * DRIFT * 0.45 + pointer.y * POINTER * 0.6;
    gl.uniform2f(uOffset, dx * moving, dy * moving);
    gl.uniform1f(uTime, time);
    gl.uniform1f(uMotion, moving);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!shown) {
      shown = true;
      element.style.opacity = "1";
    }
  };

  const tick = (now: number) => {
    const delta = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    time += delta;
    const ease = 1 - Math.exp(-delta * 2.5);
    pointer.x += (pointer.tx - pointer.x) * ease;
    pointer.y += (pointer.ty - pointer.y) * ease;
    draw();
    frame = requestAnimationFrame(tick);
  };

  const start = () => {
    if (reducedMotion || frame || !onScreen || document.hidden) return;
    last = 0;
    frame = requestAnimationFrame(tick);
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  const onPointer = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    pointer.tx = event.clientX / window.innerWidth - 0.5;
    pointer.ty = event.clientY / window.innerHeight - 0.5;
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
    for (const texture of textures) gl.deleteTexture(texture);
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
  };
}

/** The painting alone, still: where WebGL can't run. */
function drawStill(element: HTMLCanvasElement, painting: ImageBitmap) {
  const context = element.getContext("2d");
  if (!context) return () => {};
  const draw = () => {
    fit(element);
    const [x, y, across, down] = crop(element.width, element.height, painting);
    context.drawImage(
      painting,
      x * painting.width,
      y * painting.height,
      across * painting.width,
      down * painting.height,
      0,
      0,
      element.width,
      element.height,
    );
    element.style.opacity = "1";
  };
  draw();
  const resize = new ResizeObserver(draw);
  resize.observe(element);
  return () => resize.disconnect();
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
