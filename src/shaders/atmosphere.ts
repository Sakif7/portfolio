/**
 * The air's life (see the world's atmosphere): wind streaks, falling maple
 * leaves, fireflies and embers. Everything moves in the vertex shader from
 * per-instance seeds and the wind's clock (`uWindTime`, with `uWindDir`), so
 * nothing is updated on the CPU but a few uniforms.
 */

/**
 * Streaks of wind: thin ribbons travelling downwind with a lazy curl, each
 * living a few seconds somewhere near the player, then starting over
 * elsewhere. `position.x` runs 0 (head) to 1 (tail) along a ribbon,
 * `position.y` is -1 or 1 across it; `aSeed` is random per streak.
 */
export const streakVertex = /* glsl */ `
attribute vec4 aSeed;
uniform float uWindTime;
uniform vec2 uWindDir;
uniform vec3 uCentre;
uniform float uLife;
uniform float uReach;
varying float vAlpha;

float streakHash(float n) {
  return fract(sin(n) * 43758.5453);
}

vec3 streakPath(float s, vec3 origin, float phase) {
  vec3 along = vec3(uWindDir.x, 0.0, uWindDir.y);
  vec3 across = vec3(-uWindDir.y, 0.0, uWindDir.x);
  return origin + along * s
    + across * sin(s * 1.1 + phase) * 0.45
    + vec3(0.0, 1.0, 0.0) * sin(s * 0.55 + phase * 1.7) * 0.25;
}

void main() {
  float clock = uWindTime / uLife + aSeed.w;
  float cycle = floor(clock);
  float age = fract(clock);
  // Somewhere new each cycle, upwind of the player so it crosses the view.
  float n = cycle * 17.31 + aSeed.x * 113.7;
  vec3 along = vec3(uWindDir.x, 0.0, uWindDir.y);
  vec3 across = vec3(-uWindDir.y, 0.0, uWindDir.x);
  vec3 origin = uCentre
    + across * (streakHash(n) - 0.5) * uReach * 2.0
    - along * (0.3 + streakHash(n + 1.0) * 0.6) * uReach
    + vec3(0.0, 0.6 + streakHash(n + 2.0) * 2.6, 0.0);
  float span = 1.6 + aSeed.y * 1.4;
  float head = age * uLife * (5.0 + aSeed.z * 2.0);
  float s = head - position.x * span;
  vec3 p = streakPath(s, origin, aSeed.x * 6.2832);
  vec3 ahead = streakPath(s + 0.05, origin, aSeed.x * 6.2832);
  vec3 tangent = normalize(ahead - p);
  vec3 toCamera = normalize(cameraPosition - p);
  vec3 side = normalize(cross(tangent, toCamera));
  float width = 0.025 * sin(3.14159 * position.x);
  p += side * position.y * width;
  // Not every cycle: a gust now and then, not a constant stream.
  vAlpha = sin(3.14159 * position.x) * sin(3.14159 * age) * step(0.4, streakHash(n + 3.0));
  // Gone far off, and close to the camera, where one would sweep across the
  // whole view as a long white line.
  float away = distance(cameraPosition, p);
  vAlpha *= (1.0 - smoothstep(18.0, 30.0, away)) * smoothstep(9.0, 14.0, away);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

export const streakFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying float vAlpha;

void main() {
  float a = vAlpha * uOpacity;
  if (a < 0.003) discard;
  // Added to what's behind at strength a (additive blending scales by alpha).
  gl_FragColor = vec4(uColor, a);
}
`;

/**
 * Maple leaves on the wind, added to a standard material: each drifts
 * downwind and falls, fluttering and turning over, through a box that
 * follows the player (leaving one side, it comes back in at the other).
 * `aLeaf` is its place in the box (x, y, z, 0 to 1) and a seed.
 */
export const leafVertexHead = /* glsl */ `
attribute vec4 aLeaf;
attribute vec3 aTint;
uniform float uWindTime;
uniform vec2 uWindDir;
uniform vec3 uCentre;
uniform vec3 uBox;
uniform float uLeafSize;
varying vec3 vTint;

mat3 leafTurn(vec3 axis, float angle) {
  vec3 a = normalize(axis);
  float s = sin(angle);
  float c = cos(angle);
  float k = 1.0 - c;
  return mat3(
    a.x * a.x * k + c, a.y * a.x * k + a.z * s, a.z * a.x * k - a.y * s,
    a.x * a.y * k - a.z * s, a.y * a.y * k + c, a.z * a.y * k + a.x * s,
    a.x * a.z * k + a.y * s, a.y * a.z * k - a.x * s, a.z * a.z * k + c
  );
}
`;

export const leafNormal = /* glsl */ `
float leafSeed = aLeaf.w;
mat3 leafSpin = leafTurn(
  vec3(sin(leafSeed * 41.0), 0.7, cos(leafSeed * 23.0)),
  uWindTime * (1.2 + leafSeed * 2.2) + leafSeed * 31.0
);
vec3 objectNormal = leafSpin * vec3(0.0, 1.0, 0.0);
`;

export const leafBegin = /* glsl */ `
float t = uWindTime;
vec3 drift = vec3(uWindDir.x, 0.0, uWindDir.y) * t * (1.1 + leafSeed * 0.6)
  + vec3(sin(t * 0.9 + leafSeed * 13.0), 0.0, cos(t * 0.7 + leafSeed * 11.0)) * 0.5;
drift.y -= t * (0.35 + leafSeed * 0.25);
vec3 rel = mod(aLeaf.xyz * uBox + drift - uCentre + uBox * 0.5, uBox) - uBox * 0.5;
// Gone at the box's edges, so none pops in or out, and close to the camera,
// where one would loom as a big flat star.
vec3 edge = abs(rel) / (uBox * 0.5);
float shown = 1.0 - smoothstep(0.75, 1.0, max(max(edge.x, edge.z), edge.y));
shown *= smoothstep(2.5, 5.0, distance(cameraPosition, uCentre + rel));
vec3 transformed = leafSpin * position * uLeafSize * shown + uCentre + rel;
vTint = aTint;
`;

export const leafFragmentHead = /* glsl */ `
varying vec3 vTint;
uniform float uDissolveMarks;
`;

/** Lit on both faces as the face the light sees: a turning leaf flickers. */
export const leafNormalFragment = /* glsl */ `
float faceDirection = gl_FrontFacing ? 1.0 : -1.0;
vec3 normal = normalize(vNormal) * faceDirection;
vec3 nonPerturbedNormal = normal;
`;

/**
 * Glowing points: fireflies drifting and blinking over a place, or embers
 * rising off something and dying away. `position` is where each lives;
 * `aSeed` random per point.
 */
export const glowVertex = /* glsl */ `
attribute vec4 aSeed;
uniform float uWindTime;
uniform vec2 uWindDir;
uniform float uScale;
uniform float uSize;
uniform float uRise;
uniform float uLife;
varying float vGlow;

void main() {
  float t = uWindTime;
  vec3 p = position;
  float glow;
  if (uRise > 0.0) {
    // An ember: up from where it starts, carried downwind, flaring then fading.
    float age = fract(t / uLife + aSeed.w);
    p += vec3(uWindDir.x, 0.0, uWindDir.y) * age * 1.2
      + vec3(sin(age * 9.0 + aSeed.x * 6.28) * 0.12, age * uRise, cos(age * 7.0 + aSeed.y * 6.28) * 0.12);
    glow = smoothstep(0.0, 0.08, age) * (1.0 - smoothstep(0.35, 1.0, age));
    glow *= 0.7 + 0.3 * sin(t * 23.0 + aSeed.z * 40.0);
  } else {
    // A firefly: wandering slowly about its place, lit a second in every few.
    p += vec3(
      sin(t * 0.31 + aSeed.x * 6.28) * 0.8,
      sin(t * 0.47 + aSeed.y * 6.28) * 0.25,
      cos(t * 0.27 + aSeed.z * 6.28) * 0.8
    );
    float cycle = fract(t * (0.18 + aSeed.y * 0.1) + aSeed.w);
    glow = smoothstep(0.0, 0.12, cycle) * (1.0 - smoothstep(0.22, 0.42, cycle));
  }
  vec4 view = viewMatrix * vec4(p, 1.0);
  float depth = -view.z;
  vGlow = glow * (1.0 - smoothstep(30.0, 55.0, depth));
  gl_PointSize = uSize * uScale / max(depth, 0.5);
  gl_Position = projectionMatrix * view;
}
`;

export const glowFragment = /* glsl */ `
uniform vec3 uColor;
varying float vGlow;

void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float core = 1.0 - smoothstep(0.0, 1.0, d);
  float a = core * core * vGlow;
  if (a < 0.004) discard;
  gl_FragColor = vec4(uColor, a);
}
`;
