"use client";

import { useFrame } from "@react-three/fiber";
import { use, useLayoutEffect, useMemo } from "react";
import {
  AnimationClip,
  AnimationMixer,
  LoopOnce,
  Mesh,
  type AnimationAction,
  type Material,
  type MeshStandardMaterial,
} from "three";

import { isWorldOpen, useGame } from "@/stores/game";

import { loadGLTF } from "../gltf";

export const SAKIF_URL = "/models/sakif.glb";

// The sheathe waits paused with the blade a hand's length from home, so the
// cut reveals it seating (frame 112, 1.85 s) a moment after the click.
const SHEATHE_FROM = 1.55;

export function Character() {
  const gltf = use(loadGLTF(SAKIF_URL));
  const mixer = useMemo(() => new AnimationMixer(gltf.scene), [gltf]);

  useLayoutEffect(() => {
    gltf.scene.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      // Skinned bounds don't follow the animation, so culling would misfire.
      object.frustumCulled = false;
      // His normals are dropped at export; flat shading derives them per face.
      if (
        object.name.startsWith("sakif") ||
        object.parent?.name.startsWith("sakif")
      ) {
        for (const material of [
          object.material as Material | Material[],
        ].flat()) {
          (material as MeshStandardMaterial).flatShading = true;
          material.needsUpdate = true;
        }
      }
    });

    const action = (name: string) => {
      const clip = AnimationClip.findByName(gltf.animations, name);
      if (!clip) throw new Error(`${SAKIF_URL} has no clip ${name}`);
      return mixer.clipAction(clip);
    };
    const sheathe = action("frank_unequip_remap").setLoop(LoopOnce, 1);
    sheathe.clampWhenFinished = true;
    const idle = action("frank_unequip_idle_remap");
    sheathe.play();
    sheathe.paused = true;
    sheathe.time = SHEATHE_FROM;
    mixer.update(0);

    const settle = (event: { action: AnimationAction }) => {
      if (event.action !== sheathe) return;
      idle.reset().play();
      sheathe.crossFadeTo(idle, 0.35, false);
    };
    mixer.addEventListener("finished", settle);

    const release = () => {
      if (isWorldOpen(useGame.getState().phase)) sheathe.paused = false;
    };
    release();
    const unsubscribe = useGame.subscribe(release);

    return () => {
      unsubscribe();
      mixer.removeEventListener("finished", settle);
      mixer.stopAllAction();
    };
  }, [gltf, mixer]);

  useFrame((_, delta) => {
    mixer.update(delta);
  });

  return <primitive object={gltf.scene} />;
}
