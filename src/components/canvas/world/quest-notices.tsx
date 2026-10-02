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

import { useGame, type Notice } from "@/stores/game";

import type { Focus } from "./rig";

// Where the notices are on the quest board, as the board's builder in the
// world's Blender scripts makes them: a 2.3 m panel with three notices, each
// 72% of its third of the width and 0.85 m tall, centred 1.5 m above the
// plaza (itself 0.18 m up), their faces 5.6 cm in front of the board's middle.
const PANEL = 2.3;
const COUNT = 3;
const NOTICE = {
  width: (PANEL / COUNT) * 0.72,
  height: 0.85,
  centre: 0.18 + 1.5,
  // 2 mm proud of the paper, so the two never fight over the same depth.
  front: 0.056 + 0.002,
};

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
 * The quest board's notices, saying what the reading panel lists: each
 * quest's title, role and year, set in the site's typefaces on paper and
 * pinned up. They lie over the board's blank paper and take the same light,
 * so the roof's shadow falls across them.
 */
export function QuestNotices({ board }: { board: Focus }) {
  const notices = useGame((s) => s.notices);
  const anisotropy = useThree((s) => s.gl.capabilities.getMaxAnisotropy());
  const [geometry] = useState(
    () => new PlaneGeometry(NOTICE.width, NOTICE.height),
  );
  const [sheets, setSheets] = useState<Sheet[]>([]);

  const placed = useMemo(() => {
    const right = new Vector3().crossVectors(UP, board.facing);
    return Array.from({ length: COUNT }, (_, i) => ({
      position: new Vector3(board.centre.x, NOTICE.centre, board.centre.z)
        .addScaledVector(right, (i - (COUNT - 1) / 2) * (PANEL / COUNT))
        .addScaledVector(board.facing, NOTICE.front),
      turn: Math.atan2(board.facing.x, board.facing.z),
    }));
  }, [board]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useEffect(() => {
    let cancelled = false;
    let made: Sheet[] = [];
    void drawNotices(notices.slice(0, COUNT)).then((canvases) => {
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
  }, [notices, anisotropy]);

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

const SHEET = {
  width: Math.round(NOTICE.width * RESOLUTION),
  height: Math.round(NOTICE.height * RESOLUTION),
};
const PAD = Math.round(SHEET.width * 0.1);
const MEASURE = SHEET.width - PAD * 2;

/**
 * Draws the notices once the typefaces are in, so the canvas uses them. The
 * titles share one size: the largest at which every one of them fits.
 */
async function drawNotices(notices: Notice[]) {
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
  const ruler = document.createElement("canvas").getContext("2d");
  const size = ruler
    ? Math.min(...notices.map((n) => titleSize(ruler, n.title, fonts.display)))
    : 64;
  return notices.map((notice) => drawNotice(notice, fonts, size));
}

/**
 * The largest title size (px) at which `title` wraps to two lines or fewer,
 * none wider than the measure, in Hubot Sans a little wide (as the panel's
 * quest titles are).
 */
function titleSize(
  context: CanvasRenderingContext2D,
  title: string,
  display: string,
) {
  context.fontStretch = "semi-expanded";
  for (let size = 104; size > 24; size -= 4) {
    context.font = `700 ${size}px ${display}`;
    const lines = wrap(context, title, MEASURE);
    const fits = lines.every((l) => context.measureText(l).width <= MEASURE);
    if (lines.length <= 2 && fits) return size;
  }
  return 24;
}

/** One notice: the title at the top left, the facts at the foot, a pin. */
function drawNotice(
  notice: Notice,
  fonts: { display: string; text: string },
  size: number,
) {
  const { width, height } = SHEET;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return canvas;

  const pad = PAD;
  const measure = MEASURE;
  context.fillStyle = PAPER;
  context.fillRect(0, 0, width, height);

  context.fillStyle = INK;
  context.fontStretch = "semi-expanded";
  context.font = `700 ${size}px ${fonts.display}`;
  const leading = size * 1.02;
  let y = pad * 1.55 + size * 0.8;
  for (const line of wrap(context, notice.title, measure)) {
    context.fillText(line, pad, y);
    y += leading;
  }

  // The facts, from the foot up: the role over the year.
  context.fontStretch = "normal";
  const factSize = Math.round(width * 0.085);
  context.font = `500 ${factSize}px ${fonts.text}`;
  context.fillStyle = FADED_INK;
  let foot = height - pad;
  for (const line of [...notice.lines].reverse()) {
    for (const part of wrap(context, line, measure).reverse()) {
      context.fillText(part, pad, foot);
      foot -= factSize * 1.3;
    }
  }

  // A pin through the top.
  const pinX = width / 2;
  const pinY = pad * 0.62;
  const radius = width * 0.028;
  context.fillStyle = "rgba(30, 32, 64, 0.25)";
  context.beginPath();
  context.arc(
    pinX + radius * 0.35,
    pinY + radius * 0.45,
    radius,
    0,
    Math.PI * 2,
  );
  context.fill();
  context.fillStyle = PIN;
  context.beginPath();
  context.arc(pinX, pinY, radius, 0, Math.PI * 2);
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
