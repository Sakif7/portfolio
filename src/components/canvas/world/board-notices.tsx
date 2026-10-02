"use client";

import { useThree } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import {
  CanvasTexture,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  Vector3,
} from "three";

import { useGame, type Board, type Notice } from "@/stores/game";

import type { Focus } from "./rig";

/**
 * A board's notices as its builder in the world's Blender scripts lays them
 * out: `count` notices across a panel `width` metres wide, each 72% of its
 * share of the width and 0.85 m tall, centred 1.5 m above the plaza (itself
 * 0.18 m up), their faces 5.6 cm out from the board's middle.
 */
export interface NoticeLayout {
  width: number;
  count: number;
}

const HEIGHT = 0.85;
const CENTRE = 0.18 + 1.5;
// 2 mm proud of the paper, so the two never fight over the same depth.
const FRONT = 0.056 + 0.002;

/** Texels per metre of notice: sharp from the reading camera, up close too. */
const RESOLUTION = 900;
const PAPER = "#ebe4d4";
const INK = "#1e2040";
const FADED_INK = "#4d4e6c";
const PIN = "#b3262c";

interface Sheet {
  texture: CanvasTexture;
  material: MeshStandardMaterial;
}

/**
 * A board's notices, saying what its reading panel lists, set in the site's
 * typefaces on paper and pinned up, on the side of the board that faces its
 * reading spot (`focus.facing`). They take the board's light, so the roof's
 * shadow falls across them.
 */
export function BoardNotices({
  board,
  focus,
  layout,
}: {
  board: Board;
  focus: Focus;
  layout: NoticeLayout;
}) {
  const notices = useGame((s) => s.notices[board]);
  const anisotropy = useThree((s) => s.gl.capabilities.getMaxAnisotropy());
  const size = useMemo(
    () => ({ width: (layout.width / layout.count) * 0.72, height: HEIGHT }),
    [layout],
  );
  const [geometry] = useState(() => new PlaneGeometry(size.width, size.height));
  const [sheets, setSheets] = useState<Sheet[]>([]);

  const placed = useMemo(() => {
    const right = new Vector3().crossVectors(UP, focus.facing);
    const step = layout.width / layout.count;
    return Array.from({ length: layout.count }, (_, i) => ({
      position: new Vector3(focus.centre.x, CENTRE, focus.centre.z)
        .addScaledVector(right, (i - (layout.count - 1) / 2) * step)
        .addScaledVector(focus.facing, FRONT),
      turn: Math.atan2(focus.facing.x, focus.facing.z),
    }));
  }, [focus, layout]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useEffect(() => {
    let cancelled = false;
    let made: Sheet[] = [];
    void drawNotices(notices.slice(0, layout.count), size).then((canvases) => {
      if (cancelled) return;
      made = canvases.map((canvas) => {
        const texture = new CanvasTexture(canvas);
        texture.colorSpace = SRGBColorSpace;
        // Read from the side as the camera swings in, so filter at an angle.
        texture.anisotropy = Math.min(8, anisotropy);
        // The lanterns either side of the board would light it; a little
        // of the paper's own colour stands in, so it reads at dusk.
        const material = new MeshStandardMaterial({
          map: texture,
          roughness: 0.95,
          emissive: 0xffffff,
          emissiveMap: texture,
          emissiveIntensity: 0.3,
        });
        return { texture, material };
      });
      setSheets(made);
    });
    return () => {
      cancelled = true;
      for (const sheet of made) {
        sheet.texture.dispose();
        sheet.material.dispose();
      }
    };
  }, [notices, layout.count, size, anisotropy]);

  return (
    <>
      {sheets.map((sheet, i) => (
        <mesh
          key={i}
          geometry={geometry}
          material={sheet.material}
          position={placed[i].position}
          rotation-y={placed[i].turn}
          receiveShadow
        />
      ))}
    </>
  );
}

const UP = new Vector3(0, 1, 0);

interface SheetSize {
  width: number;
  height: number;
}

/**
 * Draws the notices once the typefaces are in, so the canvas uses them. The
 * titles share one size: the largest at which every one of them fits. A
 * tall, narrow notice (the side-quest board's) sets its words along its
 * length, like a book's spine, or they'd be too small to read.
 */
async function drawNotices(notices: Notice[], size: SheetSize) {
  const root = getComputedStyle(document.documentElement);
  const display = root.getPropertyValue("--font-hubot-sans").trim();
  const text = root.getPropertyValue("--font-mona-sans").trim();
  await Promise.all([
    document.fonts.load(`700 96px ${display}`),
    document.fonts.load(`500 40px ${text}`),
  ]).catch(() => undefined);
  const fonts = {
    display: display || "sans-serif",
    text: text || "sans-serif",
  };
  const width = Math.round(size.width * RESOLUTION);
  const height = Math.round(size.height * RESOLUTION);
  const pad = Math.round(width * 0.1);
  const pin = Math.max(width * 0.028, 10);
  const spine = size.width / size.height < 0.45;
  // The text runs across the notice, or down it on a spine; `measure` is
  // the room along a line, `across` the room for the lines.
  const measure = spine ? height - pad * 3 - pin * 4 : width - pad * 2;
  const across = spine ? width - pad * 2 : height - pad * 2;
  const facts = Math.round(spine ? across * 0.22 : Math.max(width * 0.085, 30));
  const largest = spine ? Math.round(across * 0.58) : 104;
  const ruler = document.createElement("canvas").getContext("2d");
  const title = ruler
    ? Math.min(
        ...notices.map((n) =>
          fitTitle(ruler, n.title, fonts.display, measure, largest, spine),
        ),
      )
    : 64;
  const layout = { width, height, pad, pin, spine, measure, title, facts };
  return notices.map((notice) => drawNotice(notice, fonts, layout));
}

/**
 * The largest title size (px), up to `largest`, at which `title` fits the
 * measure: in two lines across a notice, in one down a spine. In Hubot Sans
 * a little wide, as the panels' titles are.
 */
function fitTitle(
  context: CanvasRenderingContext2D,
  title: string,
  display: string,
  measure: number,
  largest: number,
  spine: boolean,
) {
  context.fontStretch = "semi-expanded";
  for (let size = largest; size > 24; size -= 2) {
    context.font = `700 ${size}px ${display}`;
    const lines = spine ? [title] : wrap(context, title, measure);
    const fits = lines.every((l) => context.measureText(l).width <= measure);
    if (lines.length <= 2 && fits) return size;
  }
  return 24;
}

interface Layout {
  width: number;
  height: number;
  pad: number;
  pin: number;
  spine: boolean;
  measure: number;
  title: number;
  facts: number;
}

/**
 * One notice, pinned at the top. Across: the title at the top left and the
 * facts at the foot. On a spine: the title running down from under the pin,
 * read with the head tilted right, and the facts beside it.
 */
function drawNotice(
  notice: Notice,
  fonts: { display: string; text: string },
  layout: Layout,
) {
  const { width, height, pad, pin, spine, measure, title, facts } = layout;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return canvas;

  context.fillStyle = PAPER;
  context.fillRect(0, 0, width, height);

  if (spine) {
    context.save();
    // Turned a quarter clockwise: x runs down the paper, lines stack from
    // its right edge to its left.
    context.translate(width, 0);
    context.rotate(Math.PI / 2);
    const start = pad * 2 + pin * 4;
    context.fillStyle = INK;
    context.fontStretch = "semi-expanded";
    context.font = `700 ${title}px ${fonts.display}`;
    let y = pad + title * 0.78;
    context.fillText(notice.title, start, y);
    context.fontStretch = "normal";
    context.font = `500 ${facts}px ${fonts.text}`;
    context.fillStyle = FADED_INK;
    for (const line of notice.lines) {
      y += facts * 1.35;
      context.fillText(line, start, y);
    }
    context.restore();
  } else {
    context.fillStyle = INK;
    context.fontStretch = "semi-expanded";
    context.font = `700 ${title}px ${fonts.display}`;
    let y = pad * 1.55 + title * 0.8;
    for (const line of wrap(context, notice.title, measure)) {
      context.fillText(line, pad, y);
      y += title * 1.02;
    }
    // The facts, from the foot up.
    context.fontStretch = "normal";
    context.font = `500 ${facts}px ${fonts.text}`;
    context.fillStyle = FADED_INK;
    let foot = height - pad;
    for (const line of [...notice.lines].reverse()) {
      for (const part of wrap(context, line, measure).reverse()) {
        context.fillText(part, pad, foot);
        foot -= facts * 1.3;
      }
    }
  }

  // A pin through the top, with its shadow.
  const pinX = width / 2;
  const pinY = pad * 0.62 + pin * 0.4;
  context.fillStyle = "rgba(30, 32, 64, 0.25)";
  context.beginPath();
  context.arc(pinX + pin * 0.35, pinY + pin * 0.45, pin, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = PIN;
  context.beginPath();
  context.arc(pinX, pinY, pin, 0, Math.PI * 2);
  context.fill();
  return canvas;
}

/** Splits text into lines no wider than `measure` at the context's font. */
function wrap(
  context: CanvasRenderingContext2D,
  value: string,
  measure: number,
) {
  const lines: string[] = [];
  let line = "";
  for (const word of value.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && context.measureText(next).width > measure) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}
