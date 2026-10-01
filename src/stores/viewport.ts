import { create } from "zustand";

/** 3: full post and shadows; 2: bloom; 1: tone mapping only; 0: no WebGL. */
export type QualityTier = 0 | 1 | 2 | 3;

interface ViewportState {
  quality: QualityTier;
  setQuality: (quality: QualityTier) => void;
}

// Site-wide viewport state. One module-level store is safe because only the
// client writes to it; the server renders the defaults.
export const useViewport = create<ViewportState>()((set) => ({
  quality: 2,
  setQuality: (quality) => set({ quality }),
}));
