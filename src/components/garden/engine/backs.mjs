// The backs of roofs and walls. Nobody who walks can see them, so they are not
// among the shapes a place comes with; someone who flies does. The light on
// them is on their corners.
import * as THREE from "three";
import { Columns } from "./outside.mjs";
import * as S from "./shaders.mjs";

const AXES = [
  [127, 0, 0],
  [0, 127, 0],
  [0, 0, 127],
];

/** Reads the file: columns of numbers, each the step from the one before. */
function shape(buffer) {
  const [n, faces, lights] = new Uint32Array(buffer, 0, 3);
  const c = new Columns(buffer.slice(16));
  const some = (k, by = 1) => Array.from({ length: k }, () => c.next(n, by));
  const at = some(3, 500);
  const look = some(3);
  const [kind, along] = some(2);
  const light = Array.from({ length: lights }, () => some(3));
  const f = Array.from({ length: 3 }, () => c.next(faces));
  const weave = (list, Type, more, of = list.length) => {
    const to = new Type(n * more);
    for (let i = 0; i < n; i++)
      for (let k = 0; k < of; k++) to[i * more + k] = list[k][i];
    return to;
  };
  const g = new THREE.BufferGeometry();
  const set = (name, array, size, norm = true) =>
    g.setAttribute(name, new THREE.BufferAttribute(array, size, norm));
  set("position", weave(at, Float32Array, 3), 3, false);
  // the fourth of them says what it is made of
  set("nrm", weave([...look, kind], Int8Array, 4), 4);
  const grain = new Int8Array(n * 4);
  for (let i = 0; i < n; i++) grain.set(AXES[along[i]], i * 4);
  set("grn", grain, 4);
  const first = weave(light[0], Uint8Array, 4);
  set("color", first, 4);
  set("color2", light[1] ? weave(light[1], Uint8Array, 4) : first, 4);
  const index = new Uint16Array(faces * 3);
  for (let i = 0; i < faces; i++)
    for (let k = 0; k < 3; k++) index[i * 3 + k] = f[k][i];
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
}

/**
 * @param place   the garden, or a place out of doors
 * @param buffer  its file
 * @returns a mesh in the place's own axes (z up), not to be seen yet
 */
export function backs(place, buffer) {
  const mesh = new THREE.Mesh(
    shape(buffer),
    place.material(S.cornerV, S.cornerF),
  );
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.layers.set(1);
  mesh.visible = false;
  place.group.add(mesh);
  return mesh;
}
