import { Box3, Matrix4, SkinnedMesh, Vector3, type Object3D } from "three";

/**
 * The katana's cutting edge as two points in its socket's space, the guard
 * and the tip, and where they are in the world this frame and the last.
 */
export interface Blade {
  socket: Object3D;
  base: Vector3;
  tip: Vector3;
  worldBase: Vector3;
  worldTip: Vector3;
  lastTip: Vector3;
}

const SOCKET = "cc_sword";
const MESH = "katana_hand";

/**
 * Finds the blade from the katana's own vertices, so a new katana model
 * needs no new numbers. Its longest axis runs pommel to tip; the tip is the
 * end farther from the hand's grip (the socket's origin), and the guard is
 * where the cross-section is widest.
 */
export function findBlade(scene: Object3D): Blade | null {
  const mesh = scene.getObjectByName(MESH);
  if (!(mesh instanceof SkinnedMesh)) return null;
  const index = mesh.skeleton.bones.findIndex((bone) => bone.name === SOCKET);
  if (index < 0) return null;
  const socket = mesh.skeleton.bones[index];

  // Skinning maps a vertex to its bone's space by the bone's inverse bind
  // matrix after the mesh's bind matrix.
  const toSocket = new Matrix4().multiplyMatrices(
    mesh.skeleton.boneInverses[index],
    mesh.bindMatrix,
  );
  const position = mesh.geometry.getAttribute("position");
  const points = Array.from({ length: position.count }, (_, i) =>
    new Vector3().fromBufferAttribute(position, i).applyMatrix4(toSocket),
  );
  const box = new Box3().setFromPoints(points);
  const size = box.getSize(new Vector3());
  const axis =
    size.x >= size.y && size.x >= size.z ? 0 : size.y >= size.z ? 1 : 2;
  const [u, v] = [0, 1, 2].filter((k) => k !== axis);
  const lo = box.min.getComponent(axis);
  const hi = box.max.getComponent(axis);
  const tipEnd = Math.abs(hi) >= Math.abs(lo) ? hi : lo;

  // The widest slice along the length is the guard.
  const BINS = 48;
  const slices = Array.from({ length: BINS }, () => ({
    min: [Infinity, Infinity],
    max: [-Infinity, -Infinity],
  }));
  for (const p of points) {
    const t = (p.getComponent(axis) - lo) / (hi - lo);
    const slice = slices[Math.min(BINS - 1, Math.floor(t * BINS))];
    slice.min[0] = Math.min(slice.min[0], p.getComponent(u));
    slice.min[1] = Math.min(slice.min[1], p.getComponent(v));
    slice.max[0] = Math.max(slice.max[0], p.getComponent(u));
    slice.max[1] = Math.max(slice.max[1], p.getComponent(v));
  }
  const area = (k: number) =>
    Math.max(0, slices[k].max[0] - slices[k].min[0]) *
    Math.max(0, slices[k].max[1] - slices[k].min[1]);
  let guard = 0;
  for (let k = 1; k < BINS; k++) if (area(k) > area(guard)) guard = k;

  const centre = (k: number, along: number) => {
    const point = new Vector3();
    point.setComponent(axis, along);
    point.setComponent(u, (slices[k].min[0] + slices[k].max[0]) / 2);
    point.setComponent(v, (slices[k].min[1] + slices[k].max[1]) / 2);
    return point;
  };
  const tipSlice = tipEnd === hi ? BINS - 1 : 0;
  // The edge starts a little past the guard, toward the tip.
  const guardAt = lo + ((guard + 0.5) / BINS) * (hi - lo);
  const base = centre(guard, guardAt + (tipEnd - guardAt) * 0.06);
  const tip = centre(tipSlice, tipEnd);

  return {
    socket,
    base,
    tip,
    worldBase: new Vector3(),
    worldTip: new Vector3(),
    lastTip: new Vector3(),
  };
}

/** Moves the blade's world points on; call once a frame after posing. */
export function trackBlade(blade: Blade) {
  blade.lastTip.copy(blade.worldTip);
  blade.socket.updateWorldMatrix(true, false);
  blade.worldBase.copy(blade.base).applyMatrix4(blade.socket.matrixWorld);
  blade.worldTip.copy(blade.tip).applyMatrix4(blade.socket.matrixWorld);
}
