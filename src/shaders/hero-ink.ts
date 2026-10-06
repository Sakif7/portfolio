/**
 * The title screen's ink on water (suminagashi). WebGL 1, no three.js: it
 * runs before the 3D code arrives, behind the name.
 *
 * Ink was dropped at a few points and spread in rings; where two drops' rings
 * meet they press flat against each other (a smooth minimum of the distances).
 * A slow current carries the whole surface (domain-warped noise), and the
 * pointer stirs a swirl round itself. The rings are faint paper on the
 * panel's indigo, each a band of its own width and density with feathered
 * edges, some left clear. They thin out toward the bottom left, where the
 * name stands.
 *
 * `uFlow` is the current's clock: it only advances while the water moves, so
 * a still surface is truly still.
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
// The pointer (screen coordinates, y down) and the swirl's turn in radians.
uniform vec3 uStir;

varying vec2 vScreen;

// Distance between rings, in screen heights, and how soft their edges are in
// pixels.
const float PERIOD = 0.034;
const float LINE = 1.2;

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

// The current: two broad swells and a finer ripple, drifting apart.
vec2 current(vec2 p, float t) {
  vec2 broad = vec2(
    noise(p * 1.25 + vec2(t * 0.11, -t * 0.07)),
    noise(p * 1.25 + vec2(5.2 - t * 0.09, 1.7 + t * 0.06))
  ) - 0.5;
  vec2 fine = vec2(
    noise(p * 3.4 + vec2(9.1 - t * 0.17, t * 0.13)),
    noise(p * 3.4 + vec2(2.3 + t * 0.15, 7.7 - t * 0.12))
  ) - 0.5;
  return broad * 0.24 + fine * 0.045;
}

void main() {
  float aspect = uResolution.x / uResolution.y;
  // In screen heights, so the rings stay round on any screen.
  vec2 p = vec2(vScreen.x * aspect, vScreen.y);

  // The stir: the water turns round the pointer, less with distance.
  vec2 centre = vec2(uStir.x * aspect, uStir.y);
  vec2 away = p - centre;
  float turn = uStir.z * exp(-dot(away, away) / 0.03);
  float c = cos(turn);
  float s = sin(turn);
  p = centre + mat2(c, s, -s, c) * away;

  p += current(p, uFlow);

  // The drops, mostly up and to the right, clear of the name; two lie off
  // screen, so their rings cross it as long arcs.
  float k = 0.05;
  float sum =
    exp(-distance(p, vec2(0.80 * aspect, 0.22)) / k) +
    exp(-distance(p, vec2(1.06 * aspect, 0.74)) / k) +
    exp(-distance(p, vec2(0.58 * aspect, -0.10)) / k) +
    exp(-distance(p, vec2(0.18 * aspect, -0.32)) / k);
  float field = -k * log(sum);

  // While the water moves, the rings spread outward from their drops: about
  // two rings' worth as the page opens. A fine wobble frays their edges, as
  // ink feathers on water.
  float rings = field / PERIOD - uFlow * 3.6;
  rings += (noise(p * 90.0) - 0.5) * 0.08;
  float ring = floor(rings);
  float phase = fract(rings);
  // How much of a ring one pixel spans, to keep the edges a pixel soft.
  float pixel = 1.0 / (PERIOD * uResolution.y);
  float soft = pixel * LINE;

  // Each ring is a band of ink of its own width and density, darker at its
  // edges where the ink gathers; now and then a ring stays clear water.
  float width = mix(0.12, 0.62, hash(vec2(ring, 3.1)));
  float density = mix(0.02, 0.075, hash(vec2(ring, 7.7)));
  density *= step(0.14, hash(vec2(ring, 1.9)));
  float inside = smoothstep(0.0, soft, phase) * (1.0 - smoothstep(width - soft, width, phase));
  float rim = 1.0 - smoothstep(soft, soft * 3.0, min(phase, abs(phase - width)));

  // Fainter toward the bottom left, where the name and the actions sit.
  float clear = smoothstep(0.15, 1.05, vScreen.x * 0.75 + (1.0 - vScreen.y) * 0.85);
  float ink = (inside * density + rim * inside * density * 0.8) * mix(0.25, 1.0, clear);

  vec3 deep = vec3(21.0, 23.0, 46.0) / 255.0;
  vec3 paper = vec3(239.0, 234.0, 224.0) / 255.0;
  vec3 colour = mix(deep, paper, ink);
  // A grain of dither, so the faint bands don't step.
  colour += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(colour, 1.0);
}
`;
