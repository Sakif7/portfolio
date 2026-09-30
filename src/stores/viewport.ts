import { create } from "zustand";

export type Shading = "wireframe" | "solid" | "material" | "rendered";

/** The first-visit intro: it plays once per session and doubles as the loader. */
export type IntroState = "pending" | "playing" | "done";

/** 3: full post and shadows; 2: bloom; 1: tone mapping only; 0: posters, no WebGL. */
export type QualityTier = 0 | 1 | 2 | 3;

interface ViewportState {
  shading: Shading;
  introState: IntroState;
  quality: QualityTier;
  setShading: (shading: Shading) => void;
  setIntroState: (introState: IntroState) => void;
  setQuality: (quality: QualityTier) => void;
}

// Site-wide viewport state. One module-level store is safe because only the
// client writes to it; the server renders the defaults.
export const useViewport = create<ViewportState>()((set) => ({
  shading: "rendered",
  introState: "pending",
  quality: 2,
  setShading: (shading) => set({ shading }),
  setIntroState: (introState) => set({ introState }),
  setQuality: (quality) => set({ quality }),
}));
