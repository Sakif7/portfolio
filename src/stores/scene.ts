import { create } from "zustand";

/** "pending" while loading or detecting; "posters" when WebGL is off the table. */
export type SceneStatus = "pending" | "ready" | "posters";

interface SceneState {
  status: SceneStatus;
  /** Smoothed frame rate and triangles drawn, published at most twice a second. */
  fps: number;
  triangles: number;
  /** Ids of scene anchors near or inside the viewport. */
  visible: ReadonlySet<string>;
  setStatus: (status: SceneStatus) => void;
  setStats: (fps: number, triangles: number) => void;
  setAnchorVisible: (id: string, visible: boolean) => void;
}

// Runtime state of the WebGL canvas, for the DOM (posters, status bar).
export const useScene = create<SceneState>()((set) => ({
  status: "pending",
  fps: 0,
  triangles: 0,
  visible: new Set(),
  setStatus: (status) => set({ status }),
  setStats: (fps, triangles) => set({ fps, triangles }),
  setAnchorVisible: (id, visible) =>
    set((s) => {
      if (s.visible.has(id) === visible) return s;
      const next = new Set(s.visible);
      if (visible) next.add(id);
      else next.delete(id);
      return { visible: next };
    }),
}));
