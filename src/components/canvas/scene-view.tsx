"use client";

import { createPortal } from "@react-three/fiber";
import { useEffect, useState, type ReactNode } from "react";
import { PerspectiveCamera, Scene } from "three";

import { addViewJob } from "./view-renderer";

interface SceneViewProps {
  /** The id of the SceneAnchor on the page this view draws into. */
  anchor: string;
  /** Vertical field of view in degrees. */
  fov?: number;
  children: ReactNode;
}

/**
 * A scene with its own camera, drawn into a SceneAnchor's rectangle by the
 * ViewRenderer. Children read the camera from useThree() to place it.
 */
export function SceneView({ anchor, fov = 40, children }: SceneViewProps) {
  // The field of view is fixed when the view mounts.
  const [scene] = useState(() => new Scene());
  const [camera] = useState(() => new PerspectiveCamera(fov, 1, 0.1, 100));

  useEffect(
    () => addViewJob({ anchor, scene, camera }),
    [anchor, scene, camera],
  );

  return createPortal(children, scene, { camera });
}
