import type { Object3D } from "three";

import { assetBuffer } from "../assets";

export const GROUND_MAP_URL = "/textures/ground-map.png";

/**
 * The ground map from the world build: for each texel of ground, how dense
 * and how tall the grass grows there (0 for none), the colour of the ground
 * it grows from, and the terrain's height. Texel (0, 0) is the north-west
 * corner (lowest x and z); rows run south, toward +z.
 */
export interface GroundMap {
  width: number;
  height: number;
  /** The map's west and north edges (three.js x and z) and texel size, in metres. */
  x0: number;
  z0: number;
  step: number;
  /** RGBA, four bytes a texel (see `texel`). */
  data: Uint8ClampedArray;
  /** The heights the terrain's 12 bits span, in metres. */
  low: number;
  high: number;
}

export interface Texel {
  /** 0 (no grass) to 1. */
  density: number;
  /** 0 (shortest) to 1. */
  tall: number;
  /** The ground's colour: 1 grass, 2 dark grass, 3 moss, 0 anything else. */
  swatch: number;
}

const decoded = new Map<string, Promise<ImageData>>();

/**
 * The ground map's pixels, decoded once from the file the loader panel
 * downloaded. Exact bytes matter: no colour conversion, no premultiplying.
 * Pass the promise to React's use() inside Suspense.
 */
export function loadGroundMap(url = GROUND_MAP_URL): Promise<ImageData> {
  let pixels = decoded.get(url);
  if (!pixels) {
    pixels = assetBuffer(url).then(decode);
    decoded.set(url, pixels);
  }
  return pixels;
}

async function decode(buffer: ArrayBuffer) {
  const bitmap = await createImageBitmap(
    new Blob([buffer], { type: "image/png" }),
    { premultiplyAlpha: "none", colorSpaceConversion: "none" },
  );
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("No 2D canvas to read the ground map");
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

/**
 * The map with its extent, which the world file holds on its ground_map
 * marker (Blender's x and y: three.js x and -z).
 */
export function groundMapOf(scene: Object3D, pixels: ImageData): GroundMap {
  const extent = scene.getObjectByName("ground_map")?.userData ?? {};
  const number = (key: string, fallback: number) =>
    typeof extent[key] === "number" ? (extent[key] as number) : fallback;
  return {
    width: pixels.width,
    height: pixels.height,
    x0: number("x0", -36),
    z0: -number("y1", 62),
    step: number("step", 0.25),
    data: pixels.data,
    low: number("low", -4),
    high: number("high", 12),
  };
}

/** What grows in texel (i, j). */
export function texel(map: GroundMap, i: number, j: number): Texel {
  const k = (j * map.width + i) * 4;
  const r = map.data[k];
  return {
    density: (r >> 4) / 15,
    tall: (r & 15) / 15,
    swatch: map.data[k + 2] & 15,
  };
}

/** The terrain's height at texel (i, j)'s centre, clamped to the map. */
export function levelAt(map: GroundMap, i: number, j: number) {
  const ci = Math.min(map.width - 1, Math.max(0, i));
  const cj = Math.min(map.height - 1, Math.max(0, j));
  const k = (cj * map.width + ci) * 4;
  const level = (map.data[k + 1] << 4) | (map.data[k + 2] >> 4);
  return map.low + (level / 4095) * (map.high - map.low);
}

/** The terrain's height at a point, between the texels' centres. */
export function heightAt(map: GroundMap, x: number, z: number) {
  const u = (x - map.x0) / map.step - 0.5;
  const v = (z - map.z0) / map.step - 0.5;
  const i = Math.floor(u);
  const j = Math.floor(v);
  const fu = u - i;
  const fv = v - j;
  const top = levelAt(map, i, j) * (1 - fu) + levelAt(map, i + 1, j) * fu;
  const bottom =
    levelAt(map, i, j + 1) * (1 - fu) + levelAt(map, i + 1, j + 1) * fu;
  return top * (1 - fv) + bottom * fv;
}
