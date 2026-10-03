import {
  Mesh,
  MeshDepthMaterial,
  Vector3,
  type Camera,
  type Material,
  type MeshStandardMaterial,
  type Object3D,
  type PerspectiveCamera,
  type WebGLProgramParametersWithUniforms,
} from "three";

import { windGlsl } from "@/shaders/wind";

import { DISSOLVE_MARK, dissolveMarks } from "../ink-effect";
import { windUniforms } from "./wind";

/**
 * Within these distances of the camera (metres), surfaces dissolve away:
 * foliage from a few metres off, as the camera pushes through a crown;
 * buildings, the gate and props only just before the camera would cut into
 * them (from 3 m, a whole wall dithered whenever a shot came in close).
 */
const NEAR = {
  foliage: [1.0, 3.0],
  solid: [0.35, 1.2],
} as const;
/**
 * Around the player on screen (in heights of the screen, centre to edge),
 * whatever stands between him and the camera dissolves, so he's never lost
 * behind a tree or a pillar.
 */
const SEE_INNER = 0.14;
const SEE_OUTER = 0.3;
/** Only what's at least this much nearer the camera than him (metres). */
const SEE_MARGIN = 0.8;
/**
 * At the top of the screen (from TOP_START to TOP_END in clip space), what's
 * this close to the camera thins out too: cut off by the edge, a beam or a
 * crown overhead reads as a bar across the view. The torii's tie beam does,
 * on a phone, while he's just past the gate.
 */
const TOP_START = 0.7;
const TOP_END = 0.95;
const TOP_NEAR = 5.0;
const TOP_FAR = 7.0;

export interface WorldMaterials {
  /** The palette material, flat shaded, for the ground, plaza and water. */
  base: MeshStandardMaterial;
  /**
   * The same, dissolving near the camera and in front of the player, for
   * what can get in the way: tree crowns, the gate, bamboo. A 4×4 ordered
   * dither discards more of a surface the deeper it is in either zone, so
   * it thins out instead of popping.
   */
  fading: MeshStandardMaterial;
  /**
   * The fading material, bending in the wind by each vertex's sway weight
   * (`_sway`, from the world build: crowns and fronds, not trunks or
   * rocks), for the plants; and the depth material their shadows need to
   * bend with them.
   */
  swaying: MeshStandardMaterial;
  swayingDepth: MeshDepthMaterial;
}

// Shared by every program built from the fading material.
const focus = { value: new Vector3(0, 0, -1) };
const aspect = { value: 1 };
const overhead = { value: 1 };
const point = new Vector3();

/**
 * Where the player is on screen: x and y in clip space, z his distance from
 * the camera; and how much of the thinning at the top of the screen applies
 * (1 in play, 0 in a shot framed on purpose, where an eave across the top is
 * part of the picture). Call once a frame, after the camera has moved.
 */
export function focusOn(target: Vector3, camera: Camera, overheadFade = 1) {
  camera.updateMatrixWorld();
  focus.value.z = point.copy(target).distanceTo(camera.position);
  point.project(camera);
  focus.value.x = point.x;
  focus.value.y = point.y;
  aspect.value = (camera as PerspectiveCamera).aspect ?? 1;
  overhead.value = overheadFade;
}

const prepared = new WeakMap<Object3D, WorldMaterials>();

/**
 * The world's one material, set up once per loaded scene. The ground, gate,
 * plaza and the cuttables all share it (a draw call per area, one texture).
 */
export function worldMaterials(scene: Object3D): WorldMaterials | null {
  const ready = prepared.get(scene);
  if (ready) return ready;
  const terrain = scene.getObjectByName("terrain");
  if (!(terrain instanceof Mesh)) return null;
  const base = terrain.material as MeshStandardMaterial;
  // Normals are dropped at export; flat shading derives them per face.
  base.flatShading = true;
  // At 1.5, over the bloom threshold (0.72), the lanterns and the energy veins
  // glow in the bright evening without washing out to white.
  base.emissiveIntensity = 1.5;
  base.needsUpdate = true;

  const fading = base.clone();
  fading.onBeforeCompile = (shader) => fadeAway(shader, fading, NEAR.solid);
  fading.customProgramCacheKey = () => "world-fade";

  const swaying = base.clone();
  swaying.onBeforeCompile = (shader) => {
    // What sways (crowns, fronds, cloth) fades from further off than the
    // rigid parts beside it (trunks, the town's stands and fences).
    fadeAway(shader, swaying, NEAR.solid, undefined, NEAR.foliage);
    bendInWind(shader);
  };
  swaying.customProgramCacheKey = () => "world-sway";
  const swayingDepth = new MeshDepthMaterial();
  swayingDepth.onBeforeCompile = bendInWind;
  swayingDepth.customProgramCacheKey = () => "world-sway-depth";

  const materials = { base, fading, swaying, swayingDepth };
  prepared.set(scene, materials);
  return materials;
}

/**
 * A house's material: the fading one, with the whole house dissolving as far
 * as `shown` says (1 whole, 0 gone) while it stands between the camera and
 * the player (see house-fade).
 */
export function houseMaterial(
  materials: WorldMaterials,
  shown: { value: number },
  sway: boolean,
) {
  const material = materials.base.clone();
  material.onBeforeCompile = (shader) => {
    fadeAway(shader, material, NEAR.solid, shown);
    // A house's noren bend in the wind too.
    if (sway) bendInWind(shader);
  };
  material.customProgramCacheKey = () =>
    sway ? "world-fade-house-sway" : "world-fade-house";
  return material;
}

/**
 * Dissolves a surface near the camera (over `range`, metres), in front of
 * the player and close overhead at the top of the screen (see `fading`),
 * and all over as far as `shown` says, when it's given. With `swaying`,
 * vertices with a sway weight (the material bends in the wind) fade over
 * that range instead.
 */
function fadeAway(
  shader: WebGLProgramParametersWithUniforms,
  material: Material,
  range: readonly [number, number],
  shown?: { value: number },
  swaying?: readonly [number, number],
) {
  const [near, far] = range;
  const [swayNear, swayFar] = swaying ?? range;
  shader.uniforms.uFocus = focus;
  shader.uniforms.uAspect = aspect;
  shader.uniforms.uOverhead = overhead;
  shader.uniforms.uShown = shown ?? { value: 1 };
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      /* glsl */ `#include <common>
        varying vec4 vClip;
        varying float vSways;`,
    )
    .replace(
      "#include <project_vertex>",
      /* glsl */ `#include <project_vertex>
        vClip = gl_Position;
        vSways = ${swaying ? "step(0.0001, _sway)" : "0.0"};`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      /* glsl */ `#include <common>
        varying vec4 vClip;
        varying float vSways;
        uniform vec3 uFocus;
        uniform float uAspect;
        uniform float uOverhead;
        uniform float uShown;`,
    )
    .replace(
      "#include <clipping_planes_fragment>",
      /* glsl */ `#include <clipping_planes_fragment>
        {
          float depth = length(vViewPosition);
          float fade = smoothstep(
            mix(${near.toFixed(2)}, ${swayNear.toFixed(2)}, vSways),
            mix(${far.toFixed(2)}, ${swayFar.toFixed(2)}, vSways),
            depth
          );
          if (depth < uFocus.z - ${SEE_MARGIN.toFixed(2)}) {
            vec2 offset = (vClip.xy / vClip.w - uFocus.xy) * vec2(uAspect, 1.0) * 0.5;
            fade = min(fade, smoothstep(${SEE_INNER.toFixed(2)}, ${SEE_OUTER.toFixed(2)}, length(offset)));
          }
          float top = uOverhead * smoothstep(${TOP_START.toFixed(2)}, ${TOP_END.toFixed(2)}, vClip.y / vClip.w);
          fade = min(fade, 1.0 - top * (1.0 - smoothstep(${TOP_NEAR.toFixed(2)}, ${TOP_FAR.toFixed(2)}, depth)));
          fade = min(fade, uShown);
          ${ditherDiscard("fade")}
        }`,
    );
  markDissolving(shader, material);
}

/**
 * Bends each vertex downwind as far as its sway weight says, in the wind
 * everything shares (`windBend`), sampled where the vertex stands.
 */
function bendInWind(shader: WebGLProgramParametersWithUniforms) {
  Object.assign(shader.uniforms, windUniforms);
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      `#include <common>
      attribute float _sway;
      ${windGlsl}`,
    )
    .replace(
      "#include <begin_vertex>",
      /* glsl */ `#include <begin_vertex>
      {
        vec2 bend = windBend((modelMatrix * vec4(transformed, 1.0)).xz, 0.0) * _sway;
        // In world metres: the mesh's transform carries its quantization's scale.
        transformed += inverse(mat3(modelMatrix)) * vec3(bend.x, 0.0, bend.y);
      }`,
    );
}

/**
 * Makes a material dissolve by the same dither, as far as `shown` says (1
 * whole, 0 gone): the player, stepping out of view of a board being read.
 */
export function makeDissolving(material: Material, shown: { value: number }) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uShown = shown;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        uniform float uShown;`,
      )
      .replace(
        "#include <clipping_planes_fragment>",
        /* glsl */ `#include <clipping_planes_fragment>
        ${ditherDiscard("uShown")}`,
      );
    markDissolving(shader, material);
  };
  material.customProgramCacheKey = () => "dissolving";
  material.needsUpdate = true;
}

/**
 * A 4×4 ordered dither: discards the share of fragments that `visible` (a
 * GLSL float, 1 keeps all) leaves out, so a surface thins out evenly. The
 * fragments it keeps set `dissolving` (see `markDissolving`).
 */
function ditherDiscard(visible: string) {
  return /* glsl */ `if (${visible} < 1.0) {
          const float bayer[16] = float[16](
            0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0,
            3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0
          );
          ivec2 cell = ivec2(mod(gl_FragCoord.xy, 4.0));
          if (${visible} <= (bayer[cell.x + cell.y * 4] + 0.5) / 16.0) discard;
          dissolving = 1.0;
        }`;
}

/**
 * Declares `dissolving` ahead of the dither, which must already be in, and
 * has an opaque colour pass mark the pixels a partly dissolved surface keeps,
 * so the ink skips them (see `DISSOLVE_MARK`). A transparent surface would
 * blend by the mark, and a depth pass has no `dithering_fragment`: its alpha
 * holds packed depth.
 */
function markDissolving(
  shader: WebGLProgramParametersWithUniforms,
  material: Material,
) {
  shader.uniforms.uDissolveMarks = dissolveMarks;
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      /* glsl */ `#include <common>
      uniform float uDissolveMarks;`,
    )
    .replace(
      "#include <clipping_planes_fragment>",
      /* glsl */ `#include <clipping_planes_fragment>
      float dissolving = 0.0;`,
    );
  if (material.transparent) return;
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <dithering_fragment>",
    /* glsl */ `#include <dithering_fragment>
    gl_FragColor.a = mix(gl_FragColor.a, ${DISSOLVE_MARK.toFixed(2)}, dissolving * uDissolveMarks);`,
  );
}
