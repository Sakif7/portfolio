"use client";

import { useEffect, useState } from "react";
import {
  CanvasTexture,
  Color,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  Vector3,
} from "three";

import { useGame } from "@/stores/game";

/** A milestone's dressed face, as its marker in the world file gives it. */
export interface StoneFace {
  centre: Vector3;
  /** The marker's turn: its +Z is the way the face looks, before it leans. */
  turn: Quaternion;
  /** How far the face leans back from upright, in radians. */
  tilt: number;
  width: number;
  height: number;
}

/** Texels per metre: crisp when the camera comes in to read a stone. */
const RESOLUTION = 1000;
// The energy red of the torii's veins. They're lit and glow on top, so the
// unlit cut is pushed past 1 to match them.
const CUT = new Color("#bf0000").multiplyScalar(1.6);
// Clear of the stone's face, so the two never fight over the same depth.
const LIFT = 0.006;

interface Cut {
  texture: CanvasTexture;
  material: MeshBasicMaterial;
}

/**
 * The year cut into each milestone's face, glowing like the torii's veins.
 * The years come from the content through the store, so the 3D bundle holds
 * no copy of them. With more milestones than stones, the oldest go uncut.
 */
export function MilestoneYears({ faces }: { faces: StoneFace[] }) {
  const marks = useGame((s) => s.milestones);
  const [geometry] = useState(() => new PlaneGeometry(1, 1));
  const [cuts, setCuts] = useState<(Cut | null)[]>([]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useEffect(() => {
    let cancelled = false;
    let made: (Cut | null)[] = [];
    const offset = Math.max(0, marks.length - faces.length);
    const years = faces.map((_, k) => marks[k + offset]?.year ?? null);
    void drawYears(years, faces).then((canvases) => {
      if (cancelled) return;
      made = canvases.map((canvas) => {
        if (!canvas) return null;
        const texture = new CanvasTexture(canvas);
        texture.colorSpace = SRGBColorSpace;
        texture.anisotropy = 4;
        const material = new MeshBasicMaterial({
          color: CUT,
          map: texture,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        });
        return { texture, material };
      });
      setCuts(made);
    });
    return () => {
      cancelled = true;
      for (const cut of made) {
        cut?.texture.dispose();
        cut?.material.dispose();
      }
    };
  }, [marks, faces]);

  return (
    <>
      {faces.map((face, k) => {
        const cut = cuts[k];
        if (!cut) return null;
        const { position, quaternion } = placeOn(face);
        return (
          <mesh
            key={k}
            geometry={geometry}
            material={cut.material}
            position={position}
            quaternion={quaternion}
            scale={[face.width * 0.86, face.height * 0.72, 1]}
          />
        );
      })}
    </>
  );
}

/** The face's plane: turned with its marker, then leaned back. */
function placeOn(face: StoneFace) {
  const quaternion = face.turn
    .clone()
    .multiply(
      new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -face.tilt),
    );
  const position = new Vector3(0, 0, 1)
    .applyQuaternion(quaternion)
    .multiplyScalar(LIFT)
    .add(face.centre);
  return { position, quaternion };
}

/**
 * Each year in Mona Sans (Hubot's zero is barred, and would read as a theta),
 * as large as the face allows, once the typeface is in. White on clear: the
 * material tints it red.
 */
async function drawYears(years: (string | null)[], faces: StoneFace[]) {
  const text = getComputedStyle(document.documentElement)
    .getPropertyValue("--font-mona-sans")
    .trim();
  await document.fonts.load(`700 200px ${text}`).catch(() => undefined);
  const family = text || "sans-serif";
  return years.map((year, k) => {
    if (!year) return null;
    const face = faces[k];
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(face.width * 0.86 * RESOLUTION);
    canvas.height = Math.round(face.height * 0.72 * RESOLUTION);
    const context = canvas.getContext("2d");
    if (!context) return null;
    let size = Math.round(canvas.height * 0.82);
    context.font = `700 ${size}px ${family}`;
    const fit = (canvas.width * 0.92) / context.measureText(year).width;
    if (fit < 1) {
      size = Math.floor(size * fit);
      context.font = `700 ${size}px ${family}`;
    }
    context.fillStyle = "#ffffff";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(year, canvas.width / 2, canvas.height / 2 + size * 0.04);
    return canvas;
  });
}
