"use client";

import {
  CuboidCollider,
  RigidBody,
  TrimeshCollider,
} from "@react-three/rapier";
import { use, useLayoutEffect, useMemo } from "react";
import { Box3, Mesh, Quaternion, Vector3, type Object3D } from "three";

import { loadGLTF } from "../gltf";
import { setGround } from "./ground";
import { setCameraBlockers } from "./rig";
import { worldMaterials } from "./world-material";

export const GATE_URL = "/models/gate.glb";

/** Areas the camera can end up inside, or that can stand in front of him. */
const FADES = new Set(["gate", "nature", "shrine", "bell_mesh"]);
/** Colliders of the solid buildings, which the camera keeps out of. */
const BLOCKERS = /^col_(shrine_|board$|side_board$)/;

export interface Box {
  name: string;
  position: [number, number, number];
  rotation: [number, number, number, number];
  halfSize: [number, number, number];
}

/**
 * The island, built in Blender on the shared palette (one material, a draw
 * call per area): the gate, the plaza, the road up the hill and the shrine.
 * Boxes named col_* become fixed colliders, and the terrain collides as a
 * mesh.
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
    gltf.scene.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      if (object.name.startsWith("col_")) {
        object.visible = false;
        return;
      }
      object.receiveShadow = true;
      object.castShadow = object.name !== "terrain" && object.name !== "water";
      // Smooth normals are rebuilt only for the shadow map's normal offset,
      // which reads vertex normals: without them flat surfaces stripe with
      // acne. The shading itself is flat (see world-material).
      object.geometry.computeVertexNormals();
      // The camera can pass through trees and the gate; they dissolve.
      if (materials && FADES.has(object.name))
        object.material = materials.fading;
    });
    // What footsteps land on.
    setGround(
      ["terrain", "plaza", "gate", "road"]
        .map((name) => gltf.scene.getObjectByName(name))
        .filter((object) => object !== undefined),
    );
    setCameraBlockers(
      boxes.filter((box) => BLOCKERS.test(box.name)).map(boundsOf),
    );
    return () => {
      setGround([]);
      setCameraBlockers([]);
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
