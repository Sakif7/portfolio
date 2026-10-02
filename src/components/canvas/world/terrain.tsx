"use client";

import { use, useEffect, useLayoutEffect, useMemo } from "react";
import {
  Color,
  Mesh,
  Vector4,
  type MeshStandardMaterial,
  type Object3D,
  type Texture,
  type WebGLProgramParametersWithUniforms,
} from "three";

import {
  groundVertex,
  groundVertexHead,
  pathColor,
  pathFragmentHead,
  terrainColor,
  terrainFragmentHead,
} from "@/shaders/terrain";

import { loadGLTF } from "../gltf";
import { loadTexture } from "../textures";
import { GATE_URL } from "./gate-plaza";
import { groundMapOf, loadGroundMap, type GroundMap } from "./ground-map";
import { worldMaterials } from "./world-material";

export const GROUND_TEXTURES = {
  splat: "/textures/ground-splat.png",
  grass: "/textures/grass.webp",
  moss: "/textures/moss.webp",
  sand: "/textures/sand.webp",
  path: "/textures/path.webp",
};
/** The palette colours each texture stands for (see the world build). */
const TINTS = {
  grass: "#4e6c33",
  dark: "#315027",
  moss: "#56843f",
  sand: "#aa9778",
};
/** Metres a texture covers before it repeats. */
const TILE = { ground: 3, path: 2.5 };

/**
 * The ground textured with Sakif's paintings: the terrain blends grass,
 * moss and sand by the splat map the world build exports (see the terrain
 * shader), and the paths and the yard take the bare earth's detail.
 */
export function Terrain() {
  const gltf = use(loadGLTF(GATE_URL));
  const pixels = use(loadGroundMap());
  const splat = use(loadTexture(GROUND_TEXTURES.splat, "data"));
  const grass = use(loadTexture(GROUND_TEXTURES.grass, "tile"));
  const moss = use(loadTexture(GROUND_TEXTURES.moss, "tile"));
  const sand = use(loadTexture(GROUND_TEXTURES.sand, "tile"));
  const path = use(loadTexture(GROUND_TEXTURES.path, "tile"));

  const materials = useMemo(
    () =>
      groundMaterials(gltf.scene, groundMapOf(gltf.scene, pixels), {
        splat,
        grass,
        moss,
        sand,
        path,
      }),
    [gltf, pixels, splat, grass, moss, sand, path],
  );
  useEffect(
    () => () => {
      materials?.terrain.dispose();
      materials?.path.dispose();
    },
    [materials],
  );

  useLayoutEffect(() => {
    if (!materials) return;
    const swaps: [Mesh, Mesh["material"]][] = [];
    for (const [name, material] of [
      ["terrain", materials.terrain],
      ["ground", materials.path],
    ] as const) {
      const mesh = gltf.scene.getObjectByName(name);
      if (!(mesh instanceof Mesh)) continue;
      swaps.push([mesh, mesh.material]);
      mesh.material = material;
    }
    return () => {
      for (const [mesh, before] of swaps) mesh.material = before;
    };
  }, [gltf, materials]);

  return null;
}

function groundMaterials(
  scene: Object3D,
  map: GroundMap,
  textures: Record<keyof typeof GROUND_TEXTURES, Texture>,
) {
  const base = worldMaterials(scene)?.base;
  if (!base) return null;

  const terrain = base.clone() as MeshStandardMaterial;
  const terrainUniforms = {
    uSplat: { value: textures.splat },
    uGroundRect: {
      value: new Vector4(
        map.x0,
        map.z0,
        map.width * map.step,
        map.height * map.step,
      ),
    },
    uGrassTex: { value: textures.grass },
    uMossTex: { value: textures.moss },
    uSandTex: { value: textures.sand },
    uGrassTint: { value: new Color(TINTS.grass) },
    uDarkTint: { value: new Color(TINTS.dark) },
    uMossTint: { value: new Color(TINTS.moss) },
    uSandTint: { value: new Color(TINTS.sand) },
    uTile: { value: TILE.ground },
  };
  terrain.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, terrainUniforms);
    addWorldPosition(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${terrainFragmentHead}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>\n${terrainColor}`,
      );
  };
  terrain.customProgramCacheKey = () => "terrain";

  const path = base.clone() as MeshStandardMaterial;
  const pathUniforms = {
    uPathTex: { value: textures.path },
    uTile: { value: TILE.path },
  };
  path.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, pathUniforms);
    addWorldPosition(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${pathFragmentHead}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>\n${pathColor}`,
      );
  };
  path.customProgramCacheKey = () => "path";

  return { terrain, path };
}

/** Passes each vertex's world position to the fragment shader. */
function addWorldPosition(shader: WebGLProgramParametersWithUniforms) {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${groundVertexHead}`)
    .replace(
      "#include <worldpos_vertex>",
      `#include <worldpos_vertex>\n${groundVertex}`,
    );
}
