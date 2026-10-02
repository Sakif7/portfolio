/**
 * The island's wind, shared by everything that sways: how far it bends a
 * thing standing at a ground point (x, z), in metres per metre of height. A
 * steady lean downwind, gusts rolling across in wavering bands, and a flutter
 * of the thing's own (`phase`, 0 to 1, keeps neighbours out of step).
 * Uniforms: `windUniforms` in the world's wind module.
 */
export const windGlsl = /* glsl */ `
uniform float uWindTime;
uniform vec2 uWindDir;
uniform float uWindStrength;

vec2 windBend(vec2 p, float phase) {
  float along = dot(p, uWindDir);
  // Bands across the wind, bent by a slower wave so they never run straight.
  float waver = sin(dot(p, vec2(0.071, 0.113)) * 2.0 + uWindTime * 0.23) * 1.3;
  float gust = 0.5 + 0.5 * sin(along * 0.42 - uWindTime * 1.6 + waver);
  gust *= gust;
  float swell = 0.55 + 0.45 * sin(uWindTime * 0.31 + dot(p, vec2(0.05, -0.04)));
  float flutter = sin(uWindTime * 4.7 + phase * 6.2832 + along * 1.3) * (0.04 + 0.06 * gust);
  vec2 across = vec2(-uWindDir.y, uWindDir.x);
  return (uWindDir * (0.08 + 0.34 * gust * swell) + across * flutter) * uWindStrength;
}
`;
