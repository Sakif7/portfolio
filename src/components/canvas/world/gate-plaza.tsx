"use client";

import {
  CuboidCollider,
  RigidBody,
  TrimeshCollider,
} from "@react-three/rapier";
import { use, useLayoutEffect, useMemo } from "react";
import {
  Box3,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
  type Material,
  type Object3D,
} from "three";

import { loadGLTF } from "../gltf";
import { setGround } from "./ground";
import { houseFade, setHouseBoxes } from "./house-fade";
import type { Place } from "./places";
import { setCameraBlockers, setWalkAreas, type WalkArea } from "./rig";
import { houseMaterial, worldMaterials } from "./world-material";

export const GATE_URL = "/models/gate.glb";

/** Areas the camera can end up inside, or that can stand in front of him. */
const FADES = new Set([
  "arrival",
  "boat_mesh",
  "gate",
  "town",
  "nature",
  "shrine",
  "bell_mesh",
]);
/** What footsteps land on. */
const GROUND = [
  "terrain",
  "ground",
  "arrival",
  "plaza",
  "town",
  "house_teahouse",
  "house_shop",
  "house_storehouse",
  "house_armory",
  "gate",
  "road",
];
/** Colliders of the solid buildings the camera never looks through. */
const BLOCKERS = /^col_(shrine_|board$)/;
/**
 * The houses' colliders. Each holds the walls, which people walk up to
 * under the eaves; a house fades while it's in the camera's way, and its
 * box for that takes in the roof as well: up past the ridge's end tiles and
 * out over the eaves, in metres.
 */
const HOUSES = /^col_house_/;
const ROOF = { rise: 2.1, eaves: 0.45 };
/** The houses' own meshes (house_<name>), each with its own fade. */
const HOUSE_MESH = /^house_/;
/** Writes depth and nothing else (see boat_mask). */
const waterMask = new MeshBasicMaterial({ colorWrite: false });

export interface Box {
  name: string;
  position: [number, number, number];
  rotation: [number, number, number, number];
  halfSize: [number, number, number];
}

/**
 * The island, built in Blender on the shared palette (one material, a draw
 * call per area): the pier and the beach, the gate, the plaza, the road up
 * the hill and the shrine, the water and the woods. Boxes named col_* become
 * fixed colliders, the terrain collides as a mesh, and the walk_* markers
 * outline where the player can go.
 */
export function GatePlaza() {
  const gltf = use(loadGLTF(GATE_URL));

  const { boxes, terrain } = useMemo(() => {
    gltf.scene.updateMatrixWorld(true);
    const boxes: Box[] = [];
    gltf.scene.traverse((object) => {
      if (object.name.startsWith("col_")) boxes.push(boxOf(object));
    });
    const ground = gltf.scene.getObjectByName("terrain");
    return {
      boxes,
      terrain: ground instanceof Mesh ? trimeshOf(ground) : null,
    };
  }, [gltf]);

  useLayoutEffect(() => {
    const materials = worldMaterials(gltf.scene);
    const made: Material[] = [];
    gltf.scene.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      if (object.name.startsWith("col_")) {
        object.visible = false;
        return;
      }
      if (object.name === "boat_mask") {
        // Depth only, after the boat and before the water: the hull's
        // floor is below the waterline, and the sea would show inside it.
        object.material = waterMask;
        object.renderOrder = 1;
        return;
      }
      if (object.name === "water") object.renderOrder = 2;
      object.receiveShadow = true;
      object.castShadow = object.name !== "terrain" && object.name !== "water";
      // Smooth normals are rebuilt only for the shadow map's normal offset,
      // which reads vertex normals: without them flat surfaces stripe with
      // acne. The shading itself is flat (see world-material).
      object.geometry.computeVertexNormals();
      // Houses fade whole while they're in the camera's way (their noren
      // still bend in the wind). The plants (the meshes with sway weights)
      // bend in the wind; the camera can pass through trees and the gate,
      // which dissolve.
      const sway = object.geometry.hasAttribute("_sway");
      if (materials && HOUSE_MESH.test(object.name)) {
        const material = houseMaterial(
          materials,
          houseFade(object.name).shown,
          sway,
        );
        made.push(material);
        object.material = material;
        if (sway) object.customDepthMaterial = materials.swayingDepth;
      } else if (materials && sway) {
        object.material = materials.swaying;
        object.customDepthMaterial = materials.swayingDepth;
      } else if (materials && FADES.has(object.name)) {
        object.material = materials.fading;
      }
    });
    setGround(
      GROUND.map((name) => gltf.scene.getObjectByName(name)).filter(
        (object) => object !== undefined,
      ),
    );
    setCameraBlockers(
      boxes.filter((box) => BLOCKERS.test(box.name)).map(boundsOf),
    );
    setHouseBoxes(
      new Map(
        boxes
          .filter((box) => HOUSES.test(box.name))
          .map((box) => [box.name.replace(/^col_/, ""), roofOf(box)]),
      ),
    );
    setWalkAreas(walkAreasOf(gltf.scene));
    return () => {
      setGround([]);
      setCameraBlockers([]);
      setHouseBoxes(null);
      setWalkAreas([]);
      for (const material of made) material.dispose();
    };
  }, [gltf, boxes]);

  return (
    <>
      <primitive object={gltf.scene} />
      <RigidBody type="fixed" colliders={false}>
        {boxes.map((box) => (
          <CuboidCollider
            key={box.name}
            args={box.halfSize}
            position={box.position}
            quaternion={box.rotation}
          />
        ))}
        {terrain ? (
          <TrimeshCollider args={[terrain.vertices, terrain.indices]} />
        ) : null}
      </RigidBody>
    </>
  );
}

/**
 * A collider box from a col_* cube. Its size is read from the geometry, not
 * assumed: quantizing the model normalizes the cube's corners to ±1 and moves
 * the rest into the node's scale, so the scale alone is half the size.
 */
export function boxOf(object: Object3D): Box {
  const position = new Vector3();
  const rotation = new Quaternion();
  const scale = new Vector3();
  object.matrixWorld.decompose(position, rotation, scale);
  const half = new Vector3(0.5, 0.5, 0.5);
  if (object instanceof Mesh) {
    const geometry = object.geometry;
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    if (box) {
      box.getSize(half).multiplyScalar(0.5);
      // An off-centre box moves its collider by the offset, in world space.
      const centre = box.getCenter(new Vector3());
      position.copy(centre.applyMatrix4(object.matrixWorld));
    }
  }
  return {
    name: object.name,
    position: position.toArray(),
    rotation: rotation.toArray() as Box["rotation"],
    halfSize: [half.x * scale.x, half.y * scale.y, half.z * scale.z],
  };
}

/**
 * Where the game starts: the spawn marker, on the pier, facing the way its +Z
 * points (toward the camera, which looks up the island).
 */
export function spawnOf(scene: Object3D): Place {
  scene.updateMatrixWorld(true);
  const marker = scene.getObjectByName("spawn");
  if (!marker) return { x: 0, y: 0, z: 0, facing: 0 };
  const at = marker.getWorldPosition(new Vector3());
  const facing = new Vector3(0, 0, 1).applyQuaternion(
    marker.getWorldQuaternion(new Quaternion()),
  );
  return { x: at.x, y: at.y, z: at.z, facing: Math.atan2(facing.x, facing.z) };
}

/**
 * The walkable areas from the walk_* markers: each holds its outline as JSON
 * pairs in Blender's x and y, which are three.js x and -z.
 */
function walkAreasOf(scene: Object3D) {
  const areas: WalkArea[] = [];
  scene.traverse((object) => {
    if (!object.name.startsWith("walk_")) return;
    const points: unknown = JSON.parse(String(object.userData.points ?? "[]"));
    if (!Array.isArray(points)) return;
    areas.push(points.map(([x, y]: [number, number]) => [x, -y]));
  });
  return areas;
}

/** A house's collider grown to take in its roof. */
function roofOf(box: Box) {
  const bounds = boundsOf(box);
  bounds.max.y += ROOF.rise;
  bounds.min.x -= ROOF.eaves;
  bounds.min.z -= ROOF.eaves;
  bounds.max.x += ROOF.eaves;
  bounds.max.z += ROOF.eaves;
  return bounds;
}

/** The world-space bounds of a collider box, however it's turned. */
function boundsOf(box: Box) {
  const centre = new Vector3(...box.position);
  const turn = new Quaternion(...box.rotation);
  const bounds = new Box3();
  const corner = new Vector3();
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      for (const z of [-1, 1]) {
        corner
          .set(x * box.halfSize[0], y * box.halfSize[1], z * box.halfSize[2])
          .applyQuaternion(turn)
          .add(centre);
        bounds.expandByPoint(corner);
      }
    }
  }
  return bounds;
}

/**
 * World-space triangles of a mesh. The positions are quantized integers with
 * the dequantization in the node's transform, so they're read through the
 * attribute and the world matrix, never from the raw array.
 */
function trimeshOf(mesh: Mesh) {
  const position = mesh.geometry.getAttribute("position");
  const vertices = new Float32Array(position.count * 3);
  const point = new Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    vertices.set([point.x, point.y, point.z], i * 3);
  }
  const index = mesh.geometry.getIndex();
  const indices = index
    ? Uint32Array.from(index.array)
    : Uint32Array.from({ length: position.count }, (_, i) => i);
  return { vertices, indices };
}
