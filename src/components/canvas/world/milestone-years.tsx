"use client";

import { useEffect, useState } from "react";
import {
  CanvasTexture,
  MeshLambertMaterial,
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
/** The carving: the groove filled with dark ink, the light catching its lower edge. */
const GROOVE = "rgba(38, 33, 42, 0.92)";
const EDGE = "rgba(236, 230, 218, 0.7)";
// Clear of the stone's face, so the two never fight over the same depth.
const LIFT = 0.006;

interface Cut {
  texture: CanvasTexture;
  material: MeshLambertMaterial;
}

/**
 * The year carved into each milestone's face, as stones along a shrine's
 * approach are: classical figures, the cut filled with ink, lit as the stone
 * is. The years come from the content through the store, so the 3D bundle
 * holds no copy of them. With more milestones than stones, the oldest go
 * uncut.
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
        const material = new MeshLambertMaterial({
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
            scale={[face.width * 0.8, face.height * 0.64, 1]}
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
 * Each year in the display face (Shippori Mincho, whose figures are classical
 * and whose zero isn't barred), as large as the face allows, once the
 * typeface is in: the groove dark, a thin highlight below and to the right,
 * where the light catches the cut's far wall.
 */
async function drawYears(years: (string | null)[], faces: StoneFace[]) {
  const display = getComputedStyle(document.documentElement)
    .getPropertyValue("--font-shippori-mincho")
    .trim();
  await document.fonts.load(`600 200px ${display}`).catch(() => undefined);
  const family = display || "serif";
  return years.map((year, k) => {
    if (!year) return null;
    const face = faces[k];
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(face.width * 0.8 * RESOLUTION);
    canvas.height = Math.round(face.height * 0.64 * RESOLUTION);
    const context = canvas.getContext("2d");
    if (!context) return null;
    let size = Math.round(canvas.height * 0.78);
    context.font = `600 ${size}px ${family}`;
    const fit = (canvas.width * 0.9) / context.measureText(year).width;
    if (fit < 1) {
      size = Math.floor(size * fit);
      context.font = `600 ${size}px ${family}`;
    }
    context.textAlign = "center";
    context.textBaseline = "middle";
    const x = canvas.width / 2;
    const y = canvas.height / 2 + size * 0.04;
    const edge = Math.max(1.5, size * 0.035);
    context.fillStyle = EDGE;
    context.fillText(year, x + edge * 0.6, y + edge);
    context.fillStyle = GROOVE;
    context.fillText(year, x, y);
    return canvas;
  });
}
