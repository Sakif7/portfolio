// What the skills have in common: how their light covers what is behind it, and
// the noise it burns with.
import * as THREE from "three";

/** Light that also covers: against a bright sky it stays crimson. */
export const BLEND = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  toneMapped: false,
};
/** White hot, crimson, and what is left of it in the end. */
export const TONES = {
  hot: [5.4, 4.0, 3.6],
  rim: [1.5, 0.004, 0.026],
  deep: [0.36, 0.001, 0.008],
};
export const colors = () =>
  Object.fromEntries(
    Object.entries(TONES).map(([k, c]) => [
      k,
      { value: new THREE.Vector3(...c) },
    ]),
  );
export const NOISE = /* glsl */ `
float h1(float p) { return fract(sin(p * 91.7) * 4375.5); }
float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n1(float p) { float i = floor(p); return mix(h1(i), h1(i + 1.), smoothstep(0., 1., fract(p))); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }`;

/** Something that is drawn by the skills: never culled, and seen by the lens alone. */
export function show(scene, geometry, material, order = 9) {
  const m = new THREE.Mesh(geometry, material);
  m.frustumCulled = false;
  m.layers.set(1);
  m.renderOrder = order;
  m.visible = false;
  scene.add(m);
  return m;
}
export function away(mesh) {
  mesh.removeFromParent();
  mesh.geometry.dispose();
  mesh.material.dispose();
}
