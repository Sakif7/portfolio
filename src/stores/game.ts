import { create } from "zustand";

// Types only: the store holds which dialogue is up, the HUD holds the words.
import type { DialogueId } from "@/lib/content";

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

/** Boards that open a panel when read: the quests, and everything else. */
export type Board = "quest" | "side";

/** Where the player starts, when not at the gate. */
export type SpawnPoint = "quest-board";

/** What a notice on a board says: a title, and a line or two under it. */
export interface Notice {
  title: string;
  lines: string[];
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
  /** A case study is open over the world. */
  overlay: boolean;
  /** A board being read; the camera is on it. */
  board: Board | null;
  dialogue: DialogueId | null;
  spawnAt: SpawnPoint | null;
  /** Each board's notices, handed over by the HUD with its content. */
  notices: Record<Board, Notice[]>;
  setPhase: (phase: GamePhase) => void;
  setProgress: (progress: number) => void;
  setNoWorld: (reason: NoWorldReason) => void;
  setPrompt: (prompt: Prompt | null) => void;
  setNearCut: (nearCut: boolean) => void;
  landCut: () => void;
  setOverlay: (overlay: boolean) => void;
  setBoard: (board: Board | null) => void;
  say: (dialogue: DialogueId) => void;
  endDialogue: () => void;
  setSpawnAt: (spawnAt: SpawnPoint | null) => void;
  setNotices: (notices: Record<Board, Notice[]>) => void;
}

export const useGame = create<GameState>()((set) => ({
  phase: "loading",
  progress: 0,
  noWorld: null,
  prompt: null,
  nearCut: false,
  cutsLanded: 0,
  overlay: false,
  board: null,
  dialogue: null,
  spawnAt: null,
  notices: { quest: [], side: [] },
  setPhase: (phase) => set({ phase }),
  setProgress: (progress) => set({ progress }),
  setNoWorld: (noWorld) => set({ noWorld }),
  setPrompt: (prompt) => set({ prompt }),
  setNearCut: (nearCut) => set({ nearCut }),
  landCut: () => set((s) => ({ cutsLanded: s.cutsLanded + 1 })),
  setOverlay: (overlay) => set({ overlay }),
  setBoard: (board) => set({ board }),
  say: (dialogue) => set({ dialogue }),
  endDialogue: () => set({ dialogue: null }),
  setSpawnAt: (spawnAt) => set({ spawnAt }),
  setNotices: (notices) => set({ notices }),
}));

/** Something has the player's attention, so the world stops listening. */
export function isBusy(state: {
  overlay: boolean;
  board: Board | null;
  dialogue: DialogueId | null;
}) {
  return state.overlay || state.board !== null || state.dialogue !== null;
}

/** True once the panel starts opening: the world owns the screen from then. */
export function isWorldOpen(phase: GamePhase) {
  return phase === "cutting" || phase === "playing";
}
