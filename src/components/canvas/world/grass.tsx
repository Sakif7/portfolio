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
/**
 * Each texel of the ground map is split into this many cells a side, and a
 * tuft roots in each (as the texel's density says), jittered in its cell:
 * an even cover, never clumps with bare ground between.
 */
const CELLS = 2;
const BLADES = 8;
/** A tuft's height, shortest to tallest, in metres. */
const HEIGHT = [0.18, 0.46] as const;
/**
 * From the camera, where tufts start thinning out and where the last goes,
 * by quality tier: near the player the cover is always full; lower tiers
 * draw less of the distance, where the ground's own texture carries on.
 */
const THIN: Record<QualityTier, readonly [number, number]> = {
  0: [0, 0],
  1: [11, 19],
  2: [16, 28],
  3: [22, 38],
};
/** Base and tip colours for each ground swatch the map names (0: other). */
const SWATCHES: [string, string][] = [
  ["#4e6c33", "#638841"],
  ["#4e6c33", "#638841"],
  ["#315027", "#436634"],
  ["#56843f", "#68984b"],
];
/**
 * A tuft's colour at its root against the ground's: the same, so the cover
 * melts into the ground instead of each tuft standing out.
 */
const ROOT_SHADE = 1;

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
    field.update(state.camera.position, rig.player, THIN[quality]);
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
    uThin: { value: new Vector2(...THIN[3]) },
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
      const rect: Chunk["rect"] = [x0, z0, x0 + CHUNK, z0 + CHUNK];
      const chunk = this.chunkOf(tufts, rect, ci * 131 + cj);
      this.chunks.push(chunk);
      this.root.add(chunk.mesh);
    }
  }

  /**
   * A chunk's instances from its tufts' numbers (TUFT of them each). Each
   * tuft takes a random slot, and its rank is its slot's place in the order:
   * drawing the first n instances draws an even sample of n, the ones kept.
   */
  private chunkOf(tufts: number[], rect: Chunk["rect"], seed: number): Chunk {
    const count = tufts.length / TUFT;
    const slots = shuffled(count, seeded(seed));
    const roots = new Float32Array(count * 4);
    const shapes = new Float32Array(count * 4);
    const tilts = new Float32Array(count * 2);
    let low = Infinity;
    let high = -Infinity;
    for (let k = 0; k < count; k++) {
      const at = k * TUFT;
      const slot = slots[k];
      const y = tufts[at + 1];
      const height = tufts[at + 4];
      roots.set([tufts[at], y, tufts[at + 2], tufts[at + 3]], slot * 4);
      shapes.set(
        [height, tufts[at + 5], tufts[at + 6], (slot + 0.5) / count],
        slot * 4,
      );
      tilts.set([tufts[at + 7], tufts[at + 8]], slot * 2);
      low = Math.min(low, y);
      high = Math.max(high, y + height);
    }

    const geometry = new InstancedBufferGeometry();
    geometry.setIndex(this.tuft.index);
    geometry.setAttribute("position", this.tuft.position);
    geometry.setAttribute("normal", this.tuft.normal);
    geometry.setAttribute("aT", this.tuft.along);
    geometry.setAttribute("aRoot", new InstancedBufferAttribute(roots, 4));
    geometry.setAttribute("aShape", new InstancedBufferAttribute(shapes, 4));
    geometry.setAttribute("aTilt", new InstancedBufferAttribute(tilts, 2));
    geometry.instanceCount = count;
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
    return { mesh, count, rect };
  }

  /**
   * Follows the camera and the player, and draws in each chunk only the
   * tufts its nearest point keeps, thinning over `thin` (from the camera).
   */
  update(camera: Vector3, player: Vector3, thin: readonly [number, number]) {
    this.uniforms.uView.value.copy(camera);
    this.uniforms.uPlayer.value.copy(player);
    this.uniforms.uThin.value.set(thin[0], thin[1]);
    const keep = thin[1] > 0 ? 1 : 0;
    this.uniforms.uKeep.value = keep;
    for (const chunk of this.chunks) {
      const [x0, z0, x1, z1] = chunk.rect;
      const dx = Math.max(x0 - camera.x, 0, camera.x - x1);
      const dz = Math.max(z0 - camera.z, 0, camera.z - z1);
      const share =
        keep * (1 - smoothstep(thin[0], thin[1], Math.hypot(dx, dz)));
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

/** Numbers per tuft: x, y, z, turn, height, width, swatch, tilt x, tilt z. */
const TUFT = 9;

/**
 * Where tufts grow: each texel split into CELLS by CELLS cells, a tuft in
 * each as often as the texel's density says, jittered within its cell (a
 * little past it, so no grid shows), its root just under the terrain so it
 * never floats. Grouped by chunk, as flat lists of TUFT numbers each.
 */
function plant(map: GroundMap) {
  const chunks = new Map<string, number[]>();
  const e = map.step;
  const cell = e / CELLS;
  for (let j = 0; j < map.height; j++) {
    for (let i = 0; i < map.width; i++) {
      const { density, tall, swatch } = texel(map, i, j);
      if (density === 0) continue;
      const random = seeded(i * 7919 + j * 104729);
      // The ground's slope, once a texel: the tufts are lit by it.
      const cx = map.x0 + (i + 0.5) * e;
      const cz = map.z0 + (j + 0.5) * e;
      const nx =
        (heightAt(map, cx - e, cz) - heightAt(map, cx + e, cz)) / (2 * e);
      const nz =
        (heightAt(map, cx, cz - e) - heightAt(map, cx, cz + e)) / (2 * e);
      const length = Math.hypot(nx, 1, nz);
      for (let a = 0; a < CELLS; a++) {
        for (let b = 0; b < CELLS; b++) {
          if (random() >= density) continue;
          const x = map.x0 + i * e + (a + 0.5 + (random() - 0.5) * 1.3) * cell;
          const z = map.z0 + j * e + (b + 0.5 + (random() - 0.5) * 1.3) * cell;
          const height =
            (HEIGHT[0] + (HEIGHT[1] - HEIGHT[0]) * tall) *
            (0.88 + 0.24 * random());
          const key = `${Math.floor((x - map.x0) / CHUNK)},${Math.floor((z - map.z0) / CHUNK)}`;
          let tufts = chunks.get(key);
          if (!tufts) chunks.set(key, (tufts = []));
          tufts.push(
            x,
            heightAt(map, x, z) - 0.02,
            z,
            random() * Math.PI * 2,
            height,
            height * 0.5 + 0.08,
            swatch,
            nx / length,
            nz / length,
          );
        }
      }
    }
  }
  return chunks;
}

/** The numbers 0 to n - 1 in a random order (Fisher-Yates). */
function shuffled(n: number, random: () => number) {
  const order = new Uint32Array(n);
  for (let k = 0; k < n; k++) order[k] = k;
  for (let k = n - 1; k > 0; k--) {
    const pick = Math.floor(random() * (k + 1));
    const held = order[k];
    order[k] = order[pick];
    order[pick] = held;
  }
  return order;
}

/**
 * One patch of grass at unit size (1 m tall, 1 m across): straight blades,
 * each a tapering triangle, rooted all over the patch rather than fanning
 * from one point, so neighbouring patches interleave and no tuft stands out
 * on its own. `aT` is each vertex's height as a share of the patch's.
 */
function tuftGeometry() {
  const random = seeded(7);
  const positions: number[] = [];
  const along: number[] = [];
  const index: number[] = [];
  for (let b = 0; b < BLADES; b++) {
    // Rooted anywhere in a disc across the patch.
    const r = 0.5 * Math.sqrt(random());
    const a = random() * Math.PI * 2;
    const rx = Math.cos(a) * r;
    const rz = Math.sin(a) * r;
    // Each blade faces its own way and leans a little, outward more often.
    const face = random() * Math.PI;
    const px = Math.cos(face);
    const pz = Math.sin(face);
    const lean = 0.08 + random() * 0.16;
    const lx = (Math.cos(a) * 0.7 + (random() - 0.5)) * lean;
    const lz = (Math.sin(a) * 0.7 + (random() - 0.5)) * lean;
    const tall = 0.62 + random() * 0.38;
    const half = 0.1 + random() * 0.05;
    const first = positions.length / 3;
    positions.push(rx + px * half, 0, rz + pz * half);
    positions.push(rx - px * half, 0, rz - pz * half);
    positions.push(rx + lx, tall, rz + lz);
    along.push(0, 0, tall);
    index.push(first, first + 1, first + 2);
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
