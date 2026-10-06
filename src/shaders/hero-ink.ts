/**
 * The title screen's fire and ink. WebGL 1, no three.js: it runs before the
 * 3D code arrives, behind the name.
 *
 * On charcoal: the glow of a fire just below the frame, flickering along the
 * bottom edge; ink smoke curling up through it, lit red where it's low; and
 * embers rising from it, each with its own drift and flicker, burning out as
 * they climb. Three layers of embers at different sizes and speeds give the
 * depth.
 *
 * `uFlow` is the fire's clock: it only advances while the fire moves, so a
 * still frame is truly still.
 */
export const heroInkVertex = /* glsl */ `
attribute vec2 aPosition;
varying vec2 vScreen;

void main() {
  // Screen coordinates, 0 to 1, with y down.
  vScreen = vec2(aPosition.x * 0.5 + 0.5, 0.5 - aPosition.y * 0.5);
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

export const heroInkFragment = /* glsl */ `
precision highp float;

uniform vec2 uResolution;
uniform float uFlow;
// The pointer (screen coordinates, y down) and how hard it fans the fire.
uniform vec3 uStir;

varying vec2 vScreen;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float sum = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += noise(p) * amplitude;
    p = p * 2.03 + vec2(1.7, 9.2);
    amplitude *= 0.5;
  }
  return sum;
}

// One layer of embers: a grid moving up, an ember in some of its cells.
float embers(vec2 p, float cells, float speed, float size, float seed) {
  // y is down, so adding the clock carries the grid, and its embers, up.
  vec2 g = vec2(p.x * cells, (p.y + uFlow * speed) * cells);
  vec2 cell = floor(g);
  vec2 inside = fract(g);
  float pick = hash(cell + seed);
  if (pick > 0.32) return 0.0;
  float drift = sin(uFlow * 1.3 + pick * 40.0) * 0.18;
  vec2 at = vec2(hash(cell + seed + 3.1) * 0.6 + 0.2 + drift, hash(cell + seed + 7.7) * 0.6 + 0.2);
  float d = length(inside - at);
  float flicker = 0.55 + 0.45 * sin(uFlow * 9.0 + pick * 63.0);
  float core = 1.0 - smoothstep(0.0, size, d);
  float halo = exp(-d * d / (size * size * 6.0)) * 0.35;
  return (core + halo) * flicker;
}

void main() {
  float aspect = uResolution.x / uResolution.y;
  vec2 p = vec2(vScreen.x * aspect, vScreen.y);
  // 0 at the bottom edge, 1 at the top.
  float height = 1.0 - vScreen.y;

  // Fanning: near the pointer the smoke turns and the embers brighten.
  vec2 pointer = vec2(uStir.x * aspect, uStir.y);
  float near = exp(-dot(p - pointer, p - pointer) / 0.05) * uStir.z;

  // The fire below the frame, flickering along the edge.
  float flame = fbm(vec2(p.x * 2.2, uFlow * 0.6));
  float glow = exp(-height * (3.4 - flame * 1.4));

  // Ink smoke, rising and curling.
  vec2 q = vec2(p.x * 1.5, p.y * 1.5 + uFlow * 0.22);
  q += near * vec2(0.3, -0.2);
  vec2 warp = vec2(fbm(q + vec2(0.0, uFlow * 0.05)), fbm(q + vec2(5.2, 1.3)));
  float smoke = smoothstep(0.42, 0.9, fbm(q + warp * 1.6));
  smoke *= 0.45 + 0.55 * smoothstep(0.05, 0.6, height);

  // Embers, burning out as they climb.
  float spark =
    embers(p, 9.0, 0.32, 0.07, 1.0) +
    embers(p, 15.0, 0.45, 0.06, 13.0) * 0.8 +
    embers(p, 24.0, 0.6, 0.05, 29.0) * 0.6;
  spark *= 1.0 - smoothstep(0.15, 0.85, height);
  spark *= 1.0 + near * 1.5;

  vec3 charcoal = vec3(22.0, 19.0, 18.0) / 255.0;
  vec3 ink = vec3(52.0, 45.0, 41.0) / 255.0;
  vec3 ember = vec3(192.0, 39.0, 22.0) / 255.0;
  vec3 flameRed = vec3(255.0, 74.0, 31.0) / 255.0;
  vec3 hot = vec3(255.0, 176.0, 92.0) / 255.0;

  vec3 colour = charcoal;
  // The smoke takes the fire's red low down.
  vec3 smokeColour = mix(ink, ember * 0.55, glow * 0.8);
  colour = mix(colour, smokeColour, smoke * 0.5);
  colour += ember * glow * 0.28;
  colour += mix(flameRed, hot, clamp(spark - 0.6, 0.0, 1.0)) * spark * 0.85;
  // A grain of dither, so the soft glow doesn't step.
  colour += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(colour, 1.0);
}
`;
