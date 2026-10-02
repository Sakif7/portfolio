import { create } from "zustand";

/**
 * loading: the first scene downloads behind the loader panel.
 * ready: it's on the GPU and one frame is drawn; the panel offers to draw.
 * cutting: the panel is being cut open.
 * playing: the world is on screen.
 * failed: the download broke; the panel says so.
 */
export type GamePhase = "loading" | "ready" | "cutting" | "playing" | "failed";

/** Why the world won't run here; the panel offers the quick view instead. */
export type NoWorldReason = "webgl" | "save-data" | "gpu";

/** The interaction point in reach, for the HUD's prompt. */
export interface Prompt {
  id: string;
  label: string;
}

interface GameState {
  phase: GamePhase;
  /** Share of the first scene loaded, 0 to 1, from real bytes. */
  progress: number;
  noWorld: NoWorldReason | null;
  prompt: Prompt | null;
  /** Something cuttable is in reach, for the HUD's cut prompt. */
  nearCut: boolean;
  /** Swings that cut something this visit. */
  cutsLanded: number;
  setPhase: (phase: GamePhase) => void;
  setProgress: (progress: number) => void;
  setNoWorld: (reason: NoWorldReason) => void;
  setPrompt: (prompt: Prompt | null) => void;
  setNearCut: (nearCut: boolean) => void;
  landCut: () => void;
}

export const useGame = create<GameState>()((set) => ({
  phase: "loading",
  progress: 0,
  noWorld: null,
  prompt: null,
  nearCut: false,
  cutsLanded: 0,
  setPhase: (phase) => set({ phase }),
  setProgress: (progress) => set({ progress }),
  setNoWorld: (noWorld) => set({ noWorld }),
  setPrompt: (prompt) => set({ prompt }),
  setNearCut: (nearCut) => set({ nearCut }),
  landCut: () => set((s) => ({ cutsLanded: s.cutsLanded + 1 })),
}));

/** True once the panel starts opening: the world owns the screen from then. */
export function isWorldOpen(phase: GamePhase) {
  return phase === "cutting" || phase === "playing";
}
