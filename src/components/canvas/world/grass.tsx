"use client";

import { useFrame } from "@react-three/fiber";
import { use, useEffect, useMemo } from "react";
import {
  BufferAttribute,
  Color,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshStandardMaterial,
  Sphere,
  Vector2,
  Vector3,
  type Material,
  type Object3D,
} from "three";

import {
  grassBegin,
  grassFragmentHead,
  grassNormal,
  grassNormalFragment,
  grassVertexHead,
} from "@/shaders/grass";
import { windGlsl } from "@/shaders/wind";
import { useViewport, type QualityTier } from "@/stores/viewport";

import { loadGLTF } from "../gltf";
import { DISSOLVE_MARK, dissolveMarks } from "../ink-effect";
import { GATE_URL } from "./gate-plaza";
import {
  groundMapOf,
  heightAt,
  loadGroundMap,
  texel,
  type GroundMap,
} from "./ground-map";
import { rig } from "./rig";
import { windUniforms } from "./wind";

/** Tufts are drawn in square chunks this many metres across. */
const CHUNK = 8;
/** Tufts in a texel of the densest grass, on average. */
const PER_TEXEL = 1.6;
const BLADES = 7;
/** A tuft's height, shortest to tallest, in metres. */
const HEIGHT = [0.16, 0.5] as const;
/** From the camera, where tufts start thinning out and where the last goes. */
const THIN = [24, 44] as const;
/** The share of tufts each quality tier draws. */
const KEEP: Record<QualityTier, number> = { 0: 0, 1: 0.45, 2: 0.75, 3: 1 };
/** Base and tip colours for each ground swatch the map names (0: other). */
const SWATCHES: [string, string][] = [
  ["#4e6c33", "#6c9247"],
  ["#4e6c33", "#6c9247"],
  ["#315027", "#4e6c33"],
  ["#56843f", "#639748"],
];
/** How much darker a tuft is at its root than the ground's colour. */
const ROOT_SHADE = 0.82;

/**
 * Grass over the open ground, from the ground map the world build exports:
 * tufts of blades, denser and taller where it says, coloured from the ground
 * they grow out of. They bend in the wind, which rolls across in gusts, and
 * part round the player. The ink leaves them alone, as it does a dissolving
 * surface: every blade's edge would otherwise read as a line.
 */
export function Grass() {
  const gltf = use(loadGLTF(GATE_URL));
  const pixels = use(loadGroundMap());
  const quality = useViewport((s) => s.quality);

  const field = useMemo(
    () => new GrassField(groundMapOf(gltf.scene, pixels), gltf.scene),
    [gltf, pixels],
  );
  useEffect(() => () => field.dispose(), [field]);

  useFrame((state) => {
    field.update(state.camera.position, rig.player, KEEP[quality]);
  });

  return <primitive object={field.root} />;
}

interface Chunk {
  mesh: Mesh<InstancedBufferGeometry, Material>;
  count: number;
  /** The chunk's extent on the ground: x0, z0, x1, z1. */
  rect: [number, number, number, number];
}

/** The grass's chunks, their shared tuft and material, and its uniforms. */
class GrassField {
  readonly root = new Group();
  private readonly chunks: Chunk[] = [];
  private readonly material: MeshStandardMaterial;
  private readonly tuft = tuftGeometry();
  private readonly uniforms = {
    uView: { value: new Vector3() },
    uPlayer: { value: new Vector3() },
    uThin: { value: new Vector2(...THIN) },
    uKeep: { value: 1 },
    uBase: {
      value: SWATCHES.map(([base]) =>
        new Color(base).multiplyScalar(ROOT_SHADE),
      ),
    },
    uTip: { value: SWATCHES.map(([, tip]) => new Color(tip)) },
  };

  constructor(map: GroundMap, scene: Object3D) {
    // Lit as the ground is: the terrain's own roughness and metalness.
    const terrain = scene.getObjectByName("terrain");
    const ground =
      terrain instanceof Mesh &&
      terrain.material instanceof MeshStandardMaterial
        ? terrain.material
        : null;
    this.material = new MeshStandardMaterial({
      roughness: ground?.roughness ?? 1,
      metalness: ground?.metalness ?? 0,
      side: DoubleSide,
    });
    this.material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms, windUniforms, {
        uDissolveMarks: dissolveMarks,
      });
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>\n${grassVertexHead}\n${windGlsl}`,
        )
        .replace("#include <beginnormal_vertex>", grassNormal)
        .replace("#include <begin_vertex>", grassBegin);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\n${grassFragmentHead}`)
        .replace(
          "#include <color_fragment>",
          "#include <color_fragment>\ndiffuseColor.rgb *= vGrass;",
        )
        .replace("#include <normal_fragment_begin>", grassNormalFragment)
        .replace(
          "#include <dithering_fragment>",
          `#include <dithering_fragment>\ngl_FragColor.a = mix(gl_FragColor.a, ${DISSOLVE_MARK.toFixed(2)}, uDissolveMarks);`,
        );
    };
    this.material.customProgramCacheKey = () => "grass";

    for (const [key, tufts] of plant(map)) {
      const [ci, cj] = key.split(",").map(Number);
      const x0 = map.x0 + ci * CHUNK;
      const z0 = map.z0 + cj * CHUNK;
      const chunk = this.chunkOf(tufts, [x0, z0, x0 + CHUNK, z0 + CHUNK]);
      this.chunks.push(chunk);
      this.root.add(chunk.mesh);
    }
  }

  private chunkOf(tufts: Tuft[], rect: Chunk["rect"]): Chunk {
    // Lowest ranks first: drawing the first n instances draws the n kept.
    tufts.sort((a, b) => a.rank - b.rank);
    const roots = new Float32Array(tufts.length * 4);
    const shapes = new Float32Array(tufts.length * 4);
    const tilts = new Float32Array(tufts.length * 2);
    let low = Infinity;
    let high = -Infinity;
    tufts.forEach((tuft, k) => {
      roots.set([tuft.x, tuft.y, tuft.z, tuft.turn], k * 4);
      shapes.set([tuft.height, tuft.width, tuft.swatch, tuft.rank], k * 4);
      tilts.set([tuft.tiltX, tuft.tiltZ], k * 2);
      low = Math.min(low, tuft.y);
      high = Math.max(high, tuft.y + tuft.height);
    });

    const geometry = new InstancedBufferGeometry();
    geometry.setIndex(this.tuft.index);
    geometry.setAttribute("position", this.tuft.position);
    geometry.setAttribute("normal", this.tuft.normal);
    geometry.setAttribute("aT", this.tuft.along);
    geometry.setAttribute("aRoot", new InstancedBufferAttribute(roots, 4));
    geometry.setAttribute("aShape", new InstancedBufferAttribute(shapes, 4));
    geometry.setAttribute("aTilt", new InstancedBufferAttribute(tilts, 2));
    geometry.instanceCount = tufts.length;
    // The shader places every blade, so three.js can't measure the chunk:
    // its bounds are given, with room for the wind.
    const [x0, z0, x1, z1] = rect;
    geometry.boundingSphere = new Sphere(
      new Vector3((x0 + x1) / 2, (low + high) / 2, (z0 + z1) / 2),
      Math.hypot((x1 - x0) / 2, (high - low) / 2, (z1 - z0) / 2) + 0.6,
    );

    const mesh = new Mesh(geometry, this.material);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    // Clicks and taps go to the ground beneath.
    mesh.raycast = () => {};
    return { mesh, count: tufts.length, rect };
  }

  /**
   * Follows the camera and the player, and draws in each chunk only the
   * tufts its nearest point keeps.
   */
  update(camera: Vector3, player: Vector3, keep: number) {
    this.uniforms.uView.value.copy(camera);
    this.uniforms.uPlayer.value.copy(player);
    this.uniforms.uKeep.value = keep;
    for (const chunk of this.chunks) {
      const [x0, z0, x1, z1] = chunk.rect;
      const dx = Math.max(x0 - camera.x, 0, camera.x - x1);
      const dz = Math.max(z0 - camera.z, 0, camera.z - z1);
      const share =
        keep * (1 - smoothstep(THIN[0], THIN[1], Math.hypot(dx, dz)));
      chunk.mesh.visible = share > 0;
      chunk.mesh.geometry.instanceCount = Math.min(
        chunk.count,
        Math.ceil(chunk.count * (share * 1.12 + 0.01)),
      );
    }
  }

  dispose() {
    for (const chunk of this.chunks) chunk.mesh.geometry.dispose();
    this.material.dispose();
  }
}

interface Tuft {
  x: number;
  y: number;
  z: number;
  turn: number;
  height: number;
  width: number;
  swatch: number;
  rank: number;
  tiltX: number;
  tiltZ: number;
}

/**
 * Where tufts grow: in each texel, as many as its density says (on
 * average), scattered a little past its edges so no grid shows, at the
 * terrain's height. Grouped by chunk.
 */
function plant(map: GroundMap) {
  const chunks = new Map<string, Tuft[]>();
  const e = map.step;
  for (let j = 0; j < map.height; j++) {
    for (let i = 0; i < map.width; i++) {
      const { density, tall, swatch } = texel(map, i, j);
      if (density === 0) continue;
      const random = seeded(i * 7919 + j * 104729);
      const count = Math.floor(density * PER_TEXEL + random());
      for (let k = 0; k < count; k++) {
        const x = map.x0 + (i + 0.5 + (random() - 0.5) * 1.6) * e;
        const z = map.z0 + (j + 0.5 + (random() - 0.5) * 1.6) * e;
        const height =
          (HEIGHT[0] + (HEIGHT[1] - HEIGHT[0]) * tall) * (0.8 + 0.4 * random());
        const nx =
          (heightAt(map, x - e, z) - heightAt(map, x + e, z)) / (2 * e);
        const nz =
          (heightAt(map, x, z - e) - heightAt(map, x, z + e)) / (2 * e);
        const length = Math.hypot(nx, 1, nz);
        const key = `${Math.floor((x - map.x0) / CHUNK)},${Math.floor((z - map.z0) / CHUNK)}`;
        let tufts = chunks.get(key);
        if (!tufts) chunks.set(key, (tufts = []));
        tufts.push({
          x,
          y: heightAt(map, x, z),
          z,
          turn: random() * Math.PI * 2,
          height,
          width: height * 0.6 + 0.06,
          swatch,
          rank: random(),
          tiltX: nx / length,
          tiltZ: nz / length,
        });
      }
    }
  }
  return chunks;
}

/**
 * One tuft at unit size (1 m tall, 1 m across): blades fanning out from the
 * root, each a tapering strip curving outward, the first standing tallest.
 * `aT` is each vertex's height as a share of the tuft's.
 */
function tuftGeometry() {
  const random = seeded(7);
  const positions: number[] = [];
  const along: number[] = [];
  const index: number[] = [];
  for (let b = 0; b < BLADES; b++) {
    const angle = (b / BLADES) * Math.PI * 2 + random() * 0.9;
    const ox = Math.cos(angle);
    const oz = Math.sin(angle);
    const tall = b === 0 ? 1 : 0.6 + random() * 0.4;
    const lean = b === 0 ? 0.05 : 0.12 + random() * 0.28;
    const width = 0.22 + random() * 0.08;
    const root = 0.12 * random();
    const first = positions.length / 3;
    for (const t of [0, 0.5, 1]) {
      const reach = root + lean * t * t;
      const cx = ox * reach;
      const cz = oz * reach;
      const y = tall * t;
      const half = (width / 2) * (1 - t);
      if (t < 1) {
        positions.push(cx + oz * half, y, cz - ox * half);
        positions.push(cx - oz * half, y, cz + ox * half);
        along.push(y, y);
      } else {
        positions.push(cx, y, cz);
        along.push(y);
      }
    }
    index.push(first, first + 1, first + 3, first, first + 3, first + 2);
    index.push(first + 2, first + 3, first + 4);
  }
  // Never read (the ground's normal lights the tufts), but without normals
  // three.js would compile the material flat shaded.
  const normals = new Float32Array(positions.length);
  for (let k = 1; k < normals.length; k += 3) normals[k] = 1;
  return {
    position: new BufferAttribute(new Float32Array(positions), 3),
    normal: new BufferAttribute(normals, 3),
    along: new BufferAttribute(new Float32Array(along), 1),
    index: new BufferAttribute(new Uint16Array(index), 1),
  };
}

/** A small deterministic random sequence (mulberry32), 0 to 1. */
function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}
