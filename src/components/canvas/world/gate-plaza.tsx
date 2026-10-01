"use client";

import {
  CuboidCollider,
  RigidBody,
  TrimeshCollider,
} from "@react-three/rapier";
import { use, useLayoutEffect, useMemo } from "react";
import {
  Mesh,
  Quaternion,
  Vector3,
  type Material,
  type MeshStandardMaterial,
  type Object3D,
} from "three";

import { loadGLTF } from "../gltf";

export const GATE_URL = "/models/gate.glb";

interface Box {
  name: string;
  position: [number, number, number];
  rotation: [number, number, number, number];
  halfSize: [number, number, number];
}

/**
 * The gate and the plaza, built in Blender on the shared palette (one
 * material, a draw call per area). Boxes named col_* become fixed colliders,
 * and the terrain collides as a mesh.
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
    gltf.scene.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      if (object.name.startsWith("col_")) {
        object.visible = false;
        return;
      }
      object.receiveShadow = true;
      object.castShadow = object.name !== "terrain" && object.name !== "water";
      // Normals are dropped at export; flat shading derives them per face.
      // Smooth ones are rebuilt only for the shadow map's normal offset, which
      // reads vertex normals: without them flat surfaces stripe with acne.
      object.geometry.computeVertexNormals();
      for (const material of [
        object.material as Material | Material[],
      ].flat()) {
        const standard = material as MeshStandardMaterial;
        standard.flatShading = true;
        // At 1, with the bloom threshold at 0.5, the lanterns and the energy
        // veins glow without washing out to white.
        standard.emissiveIntensity = 1;
        material.needsUpdate = true;
      }
    });
  }, [gltf]);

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

/** A collider box: Blender's unit cube, scaled to size by its object. */
function boxOf(object: Object3D): Box {
  const position = new Vector3();
  const rotation = new Quaternion();
  const scale = new Vector3();
  object.matrixWorld.decompose(position, rotation, scale);
  return {
    name: object.name,
    position: position.toArray(),
    rotation: rotation.toArray() as Box["rotation"],
    halfSize: [scale.x / 2, scale.y / 2, scale.z / 2],
  };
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
