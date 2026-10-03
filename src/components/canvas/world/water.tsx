"use client";

import { useFrame } from "@react-three/fiber";
import { use, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  Color,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  Mesh,
  RGFormat,
  Vector4,
  type MeshStandardMaterial,
  type Object3D,
} from "three";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import {
  waterColor,
  waterEmissive,
  waterFragmentHead,
  waterVertex,
  waterVertexHead,
} from "@/shaders/water";

import { loadGLTF } from "../gltf";
import { SKY, SUN_DISC } from "./environment";
import { GATE_URL } from "./gate-plaza";
import {
  groundMapOf,
  levelAt,
  loadGroundMap,
  type GroundMap,
} from "./ground-map";
import { windUniforms } from "./wind";
import { worldMaterials } from "./world-material";

/** The water at dusk. */
const COLOURS = {
  deep: "#22508f",
  shallow: "#3a9fa6",
  // Over the sand at the very edge, where the water is barely there.
  edge: "#a6d2c3",
  foam: "#e9e2d2",
  glint: "#ffcf9a",
};
/** The glints' strength: over the bloom threshold, so they flare. */
const GLINT = 3;
/** The blur's reach either side, in texels, for each of its passes. */
const BLUR = 3;
/** The boat on the swell: rise and fall (metres), pitch and roll (radians). */
const SWELL = { rise: 0.035, pitch: 0.02, roll: 0.03 };

/**
 * The sea, the pond and the stream, alive: depth from the ground map
 * colours them from clear at the edge to indigo in the deep, foam rims the
 * shore and rolls in and out, the stream flows, the sea mirrors the dusk sky
 * and glints in the low sun (see the water shader). The boat rocks on the
 * swell. Reduced motion stills the water and the boat.
 */
export function Water() {
  const gltf = use(loadGLTF(GATE_URL));
  const pixels = use(loadGroundMap());
  const reducedMotion = useReducedMotion();

  const material = useMemo(
    () => waterMaterial(gltf.scene, groundMapOf(gltf.scene, pixels)),
    [gltf, pixels],
  );
  useEffect(
    () => () => {
      material?.dispose();
    },
    [material],
  );

  useLayoutEffect(() => {
    const water = gltf.scene.getObjectByName("water");
    if (!(water instanceof Mesh) || !material) return;
    const before = water.material;
    water.material = material;
    return () => {
      water.material = before;
    };
  }, [gltf, material]);

  const boat = useRef<{ node: Object3D; y: number; x: number; z: number }>(
    null,
  );
  useLayoutEffect(() => {
    const node = gltf.scene.getObjectByName("boat");
    if (!node) return;
    boat.current = {
      node,
      y: node.position.y,
      x: node.rotation.x,
      z: node.rotation.z,
    };
    return () => {
      const rest = boat.current;
      if (rest) {
        rest.node.position.y = rest.y;
        rest.node.rotation.x = rest.x;
        rest.node.rotation.z = rest.z;
      }
      boat.current = null;
    };
  }, [gltf]);

  useFrame(() => {
    const rest = boat.current;
    if (!rest || reducedMotion) return;
    const t = windUniforms.uWindTime.value;
    rest.node.position.y = rest.y + SWELL.rise * Math.sin(t * 1.1);
    rest.node.rotation.x = rest.x + SWELL.pitch * Math.sin(t * 0.9 + 1.3);
    rest.node.rotation.z = rest.z + SWELL.roll * Math.sin(t * 0.7 + 0.4);
  });

  return null;
}

/** The world's palette material with the water's shading added. */
function waterMaterial(scene: Object3D, map: GroundMap) {
  const base = worldMaterials(scene)?.base;
  if (!base) return null;
  const material = base.clone() as MeshStandardMaterial;
  const uniforms = {
    uGround: { value: groundHeights(map) },
    uGroundRect: {
      value: new Vector4(
        map.x0,
        map.z0,
        map.width * map.step,
        map.height * map.step,
      ),
    },
    uSunDir: { value: SUN_DISC },
    uDeep: { value: new Color(COLOURS.deep) },
    uShallow: { value: new Color(COLOURS.shallow) },
    uEdge: { value: new Color(COLOURS.edge) },
    uFoam: { value: new Color(COLOURS.foam) },
    uSkyLow: { value: new Color(SKY.horizon) },
    // The sky high above mirrors bluer than the lavender band, or the sea goes pink.
    uSkyHigh: {
      value: new Color(SKY.middle).lerp(new Color(SKY.zenith), 0.55),
    },
    uGlint: { value: new Color(COLOURS.glint).multiplyScalar(GLINT) },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, {
      uWindTime: windUniforms.uWindTime,
    });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${waterVertexHead}`)
      .replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>\n${waterVertex}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${waterFragmentHead}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>\n${waterColor}`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>\n${waterEmissive}`,
      );
  };
  material.customProgramCacheKey = () => "water";
  material.addEventListener("dispose", () => uniforms.uGround.value.dispose());
  return material;
}

/**
 * The terrain's heights from the ground map, as a filtered texture: red
 * exact, green blurred over about a metre (two box passes each way), which
 * rounds off the terrain's triangles along the shore.
 */
function groundHeights(map: GroundMap) {
  const { width, height } = map;
  const exact = new Float32Array(width * height);
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) exact[j * width + i] = levelAt(map, i, j);
  }
  let blurred = exact;
  for (let pass = 0; pass < 2; pass++) {
    blurred = boxBlur(blurred, width, height, BLUR, 1, 0);
    blurred = boxBlur(blurred, width, height, BLUR, 0, 1);
  }
  const data = new Uint16Array(width * height * 2);
  for (let k = 0; k < width * height; k++) {
    data[k * 2] = DataUtils.toHalfFloat(exact[k]);
    data[k * 2 + 1] = DataUtils.toHalfFloat(blurred[k]);
  }
  const texture = new DataTexture(data, width, height, RGFormat, HalfFloatType);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** One box-blur pass along x (dx 1) or y (dy 1), clamped at the edges. */
function boxBlur(
  source: Float32Array,
  width: number,
  height: number,
  reach: number,
  dx: number,
  dy: number,
) {
  const out = new Float32Array(source.length);
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      let sum = 0;
      for (let k = -reach; k <= reach; k++) {
        const x = Math.min(width - 1, Math.max(0, i + k * dx));
        const y = Math.min(height - 1, Math.max(0, j + k * dy));
        sum += source[y * width + x];
      }
      out[j * width + i] = sum / (reach * 2 + 1);
    }
  }
  return out;
}
