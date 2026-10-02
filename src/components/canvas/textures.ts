import {
  ClampToEdgeWrapping,
  LinearFilter,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
  Texture,
} from "three";

import { assetBuffer } from "./assets";

const loaded = new Map<string, Promise<Texture>>();

/**
 * A texture decoded from the file the loader panel downloaded, cached per
 * URL. "tile" is a colour texture repeating across the world; "data" holds
 * numbers (a splat map), read exactly: no colour conversion, no mipmaps.
 * Pass the promise to React's use() inside Suspense.
 */
export function loadTexture(url: string, kind: "tile" | "data") {
  let texture = loaded.get(url);
  if (!texture) {
    texture = assetBuffer(url).then(async (buffer) => {
      const bitmap = await createImageBitmap(new Blob([buffer]), {
        colorSpaceConversion: "none",
        premultiplyAlpha: "none",
      });
      const result = new Texture(bitmap);
      // ImageBitmaps can't be flipped on upload; nothing here needs it.
      result.flipY = false;
      if (kind === "tile") {
        result.colorSpace = SRGBColorSpace;
        result.wrapS = result.wrapT = RepeatWrapping;
        result.anisotropy = 8;
      } else {
        result.colorSpace = NoColorSpace;
        result.wrapS = result.wrapT = ClampToEdgeWrapping;
        result.minFilter = LinearFilter;
        result.generateMipmaps = false;
      }
      result.needsUpdate = true;
      return result;
    });
    loaded.set(url, texture);
  }
  return texture;
}
