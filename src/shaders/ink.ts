/**
 * The world's ink-and-paper finish, as a postprocessing effect: ink lines
 * from the depth buffer, a colour grade, and paper grain. It runs after tone
 * mapping, so it works on the final colours.
 *
 * Lines come from depth alone, sampled `spacing` pixels either side, and work
 * in 1/distance, which is linear on screen across any plane:
 * - A silhouette is a neighbour far behind, beyond what the surface's slope
 *   on the other side predicts (so a plane at a grazing angle is no cliff),
 *   and on one side only. The line goes on the nearer side, so it belongs to
 *   the nearer thing and fades with its distance. Both sides far is the
 *   middle of something thin, which keeps its colour.
 * - A crease is where a surface's two sides meet at an angle. The slopes of
 *   1/distance give a plane's normal, so each side's normal comes from that
 *   side's slope alone.
 * Lines thin out with the fog, as distant ink washes out. They skip pixels a
 * dissolving surface or the grass has marked (see `DISSOLVE_MARK`), and
 * creases beside them.
 */
export const inkFragment = /* glsl */ `
uniform vec3 inkColor;
uniform float dissolveMark;
uniform float spacing;
uniform vec2 tanFov;
uniform vec2 silhouetteRange;
uniform vec2 creaseRange;
uniform float creaseWeight;
uniform float lineStrength;
uniform vec2 fogRange;
uniform float pixelRatio;
uniform float grainStrength;
uniform float gain;
uniform vec3 lift;
uniform float saturation;
uniform vec3 shadowTint;
uniform vec3 highlightTint;

float inkHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float inkNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(inkHash(i), inkHash(i + vec2(1.0, 0.0)), u.x),
    mix(inkHash(i + vec2(0.0, 1.0)), inkHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

// 1/distance from the camera along its axis.
float inkNearness(const in float depth) {
  return 1.0 / max(-getViewZ(depth), 1e-3);
}

// How far a pixel is marked (see DISSOLVE_MARK): wholly at the mark, partly
// where multisampling blended a marked surface's edge with an unmarked one.
float inkMarked(vec2 at) {
  float a = texture2D(inputBuffer, at).a;
  return (1.0 - smoothstep(dissolveMark + 0.02, 0.98, a)) * step(dissolveMark - 0.02, a);
}

float inkOneSided(vec2 behind) {
  float a = smoothstep(silhouetteRange.x, silhouetteRange.y, behind.x);
  float b = smoothstep(silhouetteRange.x, silhouetteRange.y, behind.y);
  return max(a * (1.0 - b), b * (1.0 - a));
}

// A plane's normal, up to sign, from 1/distance at a point and its slopes in
// normalized device coordinates.
vec3 inkNormal(vec2 ndc, float w, vec2 slope) {
  return normalize(vec3(slope / tanFov, dot(ndc, slope) - w));
}

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  vec2 offset = texelSize * spacing;
  float wc = inkNearness(depth);
  vec4 w = vec4(
    inkNearness(readDepth(uv - vec2(offset.x, 0.0))),
    inkNearness(readDepth(uv + vec2(offset.x, 0.0))),
    inkNearness(readDepth(uv - vec2(0.0, offset.y))),
    inkNearness(readDepth(uv + vec2(0.0, offset.y)))
  );

  // How far behind the centre each neighbour is, relative to its distance
  // (left, right, down, up), then beyond the opposite side's slope.
  vec4 raw = 1.0 - w / wc;
  vec4 behind = raw + min(raw.yxwz, 0.0);
  float silhouette = max(inkOneSided(behind.xy), inkOneSided(behind.zw));

  vec2 toNdc = resolution / (2.0 * spacing);
  vec2 slopeX = vec2(wc - w.x, w.y - wc) * toNdc.x;
  vec2 slopeY = vec2(wc - w.z, w.w - wc) * toNdc.y;
  vec2 mid = vec2(slopeX.x + slopeX.y, slopeY.x + slopeY.y) * 0.5;
  vec2 ndc = uv * 2.0 - 1.0;
  float bendX = 1.0 - dot(inkNormal(ndc, wc, vec2(slopeX.x, mid.y)), inkNormal(ndc, wc, vec2(slopeX.y, mid.y)));
  float bendY = 1.0 - dot(inkNormal(ndc, wc, vec2(mid.x, slopeY.x)), inkNormal(ndc, wc, vec2(mid.x, slopeY.y)));
  // Only across one continuous surface: either side of a silhouette the
  // slopes mix two.
  float broken = max(
    max(max(behind.x, behind.y), max(behind.z, behind.w)),
    -min(min(raw.x, raw.y), min(raw.z, raw.w))
  );
  float continuous = 1.0 - smoothstep(silhouetteRange.x * 0.5, silhouetteRange.x, broken);
  // Beside a marked surface, a crease is where it meets what it stands on (a
  // grass tuft's root in the ground), not an edge of anything.
  float besideMarked = max(
    max(inkMarked(uv - vec2(offset.x, 0.0)), inkMarked(uv + vec2(offset.x, 0.0))),
    max(inkMarked(uv - vec2(0.0, offset.y)), inkMarked(uv + vec2(0.0, offset.y)))
  );
  float crease = smoothstep(creaseRange.x, creaseRange.y, max(bendX, bendY)) * continuous * creaseWeight * (1.0 - besideMarked);

  float far = smoothstep(fogRange.x, fogRange.y, 1.0 / wc);
  float marked = inkMarked(uv);
  float line = max(silhouette, crease) * lineStrength * (1.0 - 0.85 * far) * (1.0 - marked);

  // Grade in a roughly perceptual space. The lift keeps the deepest shadow
  // above the ink, so lines read in shade too; then shadows lean toward
  // indigo and highlights toward warm paper.
  vec3 tone = sqrt(max(inputColor.rgb, 0.0)) * gain;
  tone = lift + tone * (1.0 - lift);
  float luma = dot(tone, vec3(0.2126, 0.7152, 0.0722));
  tone = max(mix(vec3(luma), tone, saturation), 0.0);
  tone *= mix(shadowTint, vec3(1.0), smoothstep(0.1, 0.55, luma));
  tone *= mix(vec3(1.0), highlightTint, smoothstep(0.5, 0.95, luma));

  tone = mix(tone, sqrt(inkColor), line);

  // Paper: fine fibres and broad, soft blotches, fixed to the screen.
  vec2 paper = uv * resolution / pixelRatio;
  float grain = inkNoise(paper / 1.3) * 0.5 + inkNoise(paper / 5.0) * 0.3 + inkNoise(paper / 48.0) * 0.2;
  tone += (grain - 0.5) * grainStrength;

  // Where nothing was drawn the page shows through, untouched. A marked pixel
  // is whole: its alpha was only the mark.
  float drawn = step(0.001, inputColor.a);
  outputColor = vec4(tone * tone * drawn, marked > 0.0 ? 1.0 : inputColor.a);
}
`;
