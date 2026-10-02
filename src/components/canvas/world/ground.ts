import { Raycaster, Vector3, type Object3D } from "three";

import type { Surface } from "@/lib/sfx";

/**
 * What a foot lands on, read from the world itself: a ray down from above
 * the foot hits the ground meshes, and the palette texel under it says what
 * the surface is. The ROCK strip is stone, the WOOD strip wood (except the
 * sand texel), and the rest (grass, moss) grass.
 */
const raycaster = new Raycaster();
const down = new Vector3(0, -1, 0);
const from = new Vector3();
let ground: Object3D[] = [];

/** The meshes underfoot (terrain, plaza, gate, road), set as the world loads. */
export function setGround(meshes: Object3D[]) {
  ground = meshes;
}

/**
 * The surface under a point at height `y`. The ray starts a metre above it,
 * not over everything, or under the torii it would land on the crossbeam.
 */
export function surfaceAt(x: number, y: number, z: number): Surface {
  if (ground.length === 0) return "grass";
  raycaster.set(from.set(x, y + 1, z), down);
  const uv = raycaster.intersectObjects(ground, false)[0]?.uv;
  if (!uv) return "grass";
  // glTF UVs run down from the atlas's top, like the texel rows.
  const tx = Math.floor(uv.x * 128);
  const ty = Math.floor(uv.y * 128);
  if (tx === 19 && ty === 66) return "sand";
  if (ty >= 56 && tx >= 33 && tx <= 47) return "stone";
  if (ty >= 56 && tx >= 17 && tx <= 31) return "wood";
  return "grass";
}
