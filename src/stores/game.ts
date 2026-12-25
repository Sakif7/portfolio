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

/** Boards that open a panel when read: the quest board, with all the work. */
export type Board = "quest";

/**
 * Panels that open beside something the camera frames: the quest board's,
 * and the shrine's, which its bell opens (how to get in touch).
 */
export type Panel = Board | "shrine";

/** Where the player stands to use each panel's subject (see places). */
export const PANEL_PLACE: Record<Panel, string> = {
  quest: "quest-board",
  shrine: "shrine",
};

/**
 * Who speaks in the dialogue box: one of the content's dialogues, or a
 * milestone up the road, by its place in the timeline.
 */
export type SpeechId = DialogueId | `milestone-${number}`;

/**
 * Where the player steps to before he talks, for what he says at a door
 * (see places): the camera frames the spot, wherever he stood.
 */
export const SPEECH_PLACE: Partial<Record<SpeechId, string>> = {
  teahouse: "teahouse",
};

/** Where the player starts, when not on the pier. */
export type SpawnPoint = "quest-board" | "shrine" | "armory";

/** The pages the world can open over itself; the HUD does the navigating. */
export type WorldPage = "/3d";

/** What a notice on a board says: a title, and a line or two under it. */
export interface Notice {
  title: string;
  lines: string[];
}

/** A milestone as the world shows it: the year cut in it, and its prompt. */
export interface MilestoneMark {
  year: string;
  label: string;
}

interface GameState {
  /** Someone asked for the world; until then none of it is downloaded. */
  wanted: boolean;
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
  /** A board being read, or the shrine's panel; the camera is on it. */
  panel: Panel | null;
  dialogue: SpeechId | null;
  spawnAt: SpawnPoint | null;
  /** A page the world asked to open (going into the armory opens /3d). */
  visit: WorldPage | null;
  /** Each board's notices, handed over by the HUD with its content. */
  notices: Record<Board, Notice[]>;
  /** The milestones up the road, oldest first, also from the HUD. */
  milestones: MilestoneMark[];
  want: () => void;
  setPhase: (phase: GamePhase) => void;
  setProgress: (progress: number) => void;
  setNoWorld: (reason: NoWorldReason) => void;
  setPrompt: (prompt: Prompt | null) => void;
  setNearCut: (nearCut: boolean) => void;
  landCut: () => void;
  setOverlay: (overlay: boolean) => void;
  setPanel: (panel: Panel | null) => void;
  say: (dialogue: SpeechId) => void;
  endDialogue: () => void;
  setSpawnAt: (spawnAt: SpawnPoint | null) => void;
  setVisit: (visit: WorldPage | null) => void;
  setNotices: (notices: Record<Board, Notice[]>) => void;
  setMilestones: (milestones: MilestoneMark[]) => void;
}

export const useGame = create<GameState>()((set) => ({
  wanted: false,
  phase: "loading",
  progress: 0,
  noWorld: null,
  prompt: null,
  nearCut: false,
  cutsLanded: 0,
  overlay: false,
  panel: null,
  dialogue: null,
  spawnAt: null,
  visit: null,
  notices: { quest: [] },
  milestones: [],
  want: () => set({ wanted: true }),
  setPhase: (phase) => set({ phase }),
  setProgress: (progress) => set({ progress }),
  setNoWorld: (noWorld) => set({ noWorld }),
  setPrompt: (prompt) => set({ prompt }),
  setNearCut: (nearCut) => set({ nearCut }),
  landCut: () => set((s) => ({ cutsLanded: s.cutsLanded + 1 })),
  setOverlay: (overlay) => set({ overlay }),
  setPanel: (panel) => set({ panel }),
  say: (dialogue) => set({ dialogue }),
  endDialogue: () => set({ dialogue: null }),
  setSpawnAt: (spawnAt) => set({ spawnAt }),
  setVisit: (visit) => set({ visit }),
  setNotices: (notices) => set({ notices }),
  setMilestones: (milestones) => set({ milestones }),
}));

/** Something has the player's attention, so the world stops listening. */
export function isBusy(state: {
  overlay: boolean;
  panel: Panel | null;
  dialogue: SpeechId | null;
}) {
  return state.overlay || state.panel !== null || state.dialogue !== null;
}

/** True once the panel starts opening: the world owns the screen from then. */
export function isWorldOpen(phase: GamePhase) {
  return phase === "cutting" || phase === "playing";
}
