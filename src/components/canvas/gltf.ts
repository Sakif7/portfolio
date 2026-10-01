import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

import { assetBuffer } from "./assets";

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const parsed = new Map<string, Promise<GLTF>>();

/**
 * A glTF model parsed from the buffer the loader panel already downloaded,
 * cached per URL. Pass the promise to React's use() inside Suspense.
 */
export function loadGLTF(url: string): Promise<GLTF> {
  let gltf = parsed.get(url);
  if (!gltf) {
    gltf = assetBuffer(url).then((buffer) => loader.parseAsync(buffer, ""));
    parsed.set(url, gltf);
  }
  return gltf;
}
