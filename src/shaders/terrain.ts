/**
 * The textured ground, added to the world's palette material. The terrain
 * blends grass, moss and sand textures by the splat map (`uSplat`, over the
 * ground map's extent `uGroundRect`: R sand, G moss, B dark grass), so sand
 * meets grass along a soft, wavering edge instead of the terrain's
 * triangles. Each texture is divided by its own average (its smallest mip)
 * and multiplied by the palette colour it stands for, so the ground keeps the
 * palette's dusk-tuned colours and gains the paintings' detail. Faces steep
 * enough to be stone keep the palette's colour, judged by the face's own
 * normal as the world build paints them. The grass texture is read at two
 * scales, so its repeat doesn't show.
 */
export const groundVertexHead = /* glsl */ `
varying vec3 vGroundWorld;
`;

export const groundVertex = /* glsl */ `
vGroundWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
`;

export const terrainFragmentHead = /* glsl */ `
varying vec3 vGroundWorld;
uniform sampler2D uSplat;
uniform vec4 uGroundRect;
uniform sampler2D uGrassTex;
uniform sampler2D uMossTex;
uniform sampler2D uSandTex;
uniform vec3 uGrassTint;
uniform vec3 uDarkTint;
uniform vec3 uMossTint;
uniform vec3 uSandTint;
uniform float uTile;

vec3 groundDetail(sampler2D tex, vec2 uv) {
  return texture2D(tex, uv).rgb / max(textureLod(tex, vec2(0.5), 20.0).rgb, vec3(0.01));
}
`;

export const terrainColor = /* glsl */ `
{
  vec2 p = vGroundWorld.xz;
  vec3 weights = texture2D(uSplat, (p - uGroundRect.xy) / uGroundRect.zw).rgb;
  vec2 uv = p / uTile;
  vec3 grass = mix(
    groundDetail(uGrassTex, uv),
    groundDetail(uGrassTex, uv * 0.37 + vec2(0.31, 0.77)),
    0.35
  );
  vec3 ground = uGrassTint * grass;
  ground = mix(ground, uDarkTint * grass, weights.b);
  ground = mix(ground, uMossTint * groundDetail(uMossTex, uv * 0.9), weights.g);
  // Slopes the build paints dark grass, short of stone.
  vec3 face = normalize(cross(dFdx(vGroundWorld), dFdy(vGroundWorld)));
  float up = abs(face.y);
  ground = mix(ground, uDarkTint * grass, (1.0 - smoothstep(0.78, 0.86, up)) * 0.8);
  ground = mix(ground, uSandTint * groundDetail(uSandTex, uv * 0.75), weights.r);
  float stone = 1.0 - smoothstep(0.66, 0.74, up);
  diffuseColor.rgb = mix(ground, diffuseColor.rgb, stone);
}
`;

/**
 * The paths and the yard laid over the terrain keep their palette colours,
 * with the bare earth's detail painted in.
 */
export const pathFragmentHead = /* glsl */ `
varying vec3 vGroundWorld;
uniform sampler2D uPathTex;
uniform float uTile;
`;

export const pathColor = /* glsl */ `
diffuseColor.rgb *= texture2D(uPathTex, vGroundWorld.xz / uTile).rgb
  / max(textureLod(uPathTex, vec2(0.5), 20.0).rgb, vec3(0.01));
`;
