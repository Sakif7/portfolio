/**
 * The island's water: the sea, the pond and the stream, as additions to the
 * world's palette material (see the world's water). Every water surface is
 * flat, so it all happens per pixel:
 * - Depth, from the terrain's height under the pixel (`uGround`: metres,
 *   over the ground map's extent `uGroundRect`; red exact, green blurred):
 *   sandy and clear at the water's edge, teal in the shallows, indigo in the
 *   deep. Level water takes its shading from the blurred depth, so the
 *   shallows and the wash curve smoothly instead of tracing the terrain's
 *   triangles; the stream, narrow between banks the blur would raise, keeps
 *   the exact depth.
 * - The dusk sky, mirrored more at grazing angles.
 * - Foam: a rim where the water meets the land and a line of wash that rolls
 *   in and out, both broken up.
 * - Flow, where a surface slopes (only the stream's faces do): streaks
 *   carried downhill.
 * - Glints of the low sun off a rippling surface, bright enough to bloom.
 * Its clock is the wind's, so reduced motion stills it too.
 */
export const waterVertexHead = /* glsl */ `
varying vec3 vWaterWorld;
`;

export const waterVertex = /* glsl */ `
vWaterWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
`;

export const waterFragmentHead = /* glsl */ `
varying vec3 vWaterWorld;
uniform float uWindTime;
uniform sampler2D uGround;
uniform vec4 uGroundRect;
uniform vec3 uSunDir;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uEdge;
uniform vec3 uFoam;
uniform vec3 uSkyLow;
uniform vec3 uSkyHigh;
uniform vec3 uGlint;
float waterGlint = 0.0;

float waterHash(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float waterNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(waterHash(i), waterHash(i + vec2(1.0, 0.0)), u.x),
    mix(waterHash(i + vec2(0.0, 1.0)), waterHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
`;

export const waterColor = /* glsl */ `
{
  vec2 p = vWaterWorld.xz;
  float t = uWindTime;
  vec2 groundUv = (p - uGroundRect.xy) / uGroundRect.zw;
  vec2 ground = texture2D(uGround, groundUv).rg;
  float exact = max(vWaterWorld.y - ground.r, 0.0);

  // The face's own slope: the stream's faces tilt downhill, the sea and pond lie level.
  vec3 face = normalize(cross(dFdx(vWaterWorld), dFdy(vWaterWorld)));
  face *= sign(face.y);
  float slope = length(face.xz);
  bool flowing = slope > 0.002;
  float depth = flowing ? exact : max(vWaterWorld.y - ground.g, 0.0);

  // Clear over the sand at the edge, teal in the shallows, indigo beyond.
  float deepness = 1.0 - exp(-depth * 1.4);
  vec3 water = mix(uEdge, uShallow, smoothstep(0.0, 0.25, deepness));
  water = mix(water, uDeep, smoothstep(0.25, 0.9, deepness));

  if (flowing) {
    vec2 downhill = face.xz / slope;
    vec2 across = vec2(-downhill.y, downhill.x);
    vec2 q = vec2(dot(p, across) * 2.2, dot(p, downhill) * 0.9 - t * 1.6);
    float streak = smoothstep(0.62, 0.82, waterNoise(q) * 0.7 + waterNoise(q * 2.7) * 0.3);
    water = mix(water, uFoam, streak * 0.35);
  }

  // A rippling surface for the sky's mirror and the sun's glints.
  vec2 ripple = vec2(
    waterNoise(p * 0.9 + vec2(t * 0.35, t * 0.2)) - 0.5,
    waterNoise(p * 0.9 + vec2(7.3 - t * 0.25, 2.1 + t * 0.3)) - 0.5
  );
  vec3 surface = normalize(vec3(ripple.x * 0.35, 1.0, ripple.y * 0.35));
  vec3 view = normalize(cameraPosition - vWaterWorld);
  float grazing = pow(1.0 - max(dot(view, surface), 0.0), 3.0);
  vec3 sky = mix(uSkyHigh, uSkyLow, smoothstep(0.35, 0.95, grazing * 1.6));
  water = mix(water, sky, clamp(grazing * 0.5, 0.0, 0.3) * smoothstep(0.0, 0.4, depth));

  // Foam: a thin, broken rim on the true edge, and on level water a line of
  // wash rolling in and out.
  float breakup = waterNoise(p * 3.1 + vec2(t * 0.15, -t * 0.1));
  float rim = (1.0 - smoothstep(0.01, 0.035 + 0.03 * breakup, exact)) * (0.55 + 0.45 * breakup);
  float reach = 0.1 + 0.12 * (0.5 + 0.5 * sin(t * 0.8 + waterNoise(p * 0.25) * 4.0));
  float wash = (1.0 - smoothstep(0.0, 0.035, abs(depth - reach))) * smoothstep(0.35, 0.6, breakup);
  float foam = max(rim, flowing ? 0.0 : wash * 0.8);
  water = mix(water, uFoam, foam);

  vec3 reflected = reflect(-view, surface);
  float sparkle = smoothstep(0.55, 0.85, waterNoise(p * 5.0 + vec2(t * 0.6, t * 0.45)));
  waterGlint = pow(max(dot(reflected, uSunDir), 0.0), 120.0) * sparkle * (1.0 - foam) * smoothstep(0.05, 0.4, depth);

  diffuseColor.rgb = water;
}
`;

export const waterEmissive = /* glsl */ `
totalEmissiveRadiance += uGlint * waterGlint;
`;
