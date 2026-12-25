// The garden's engine as the page around it sees it.

export interface Place {
  id: string;
  name: string;
  /** Blender axes: x east, y north; then which way it looks, in degrees. */
  stand: [number, number, number];
  arrive: [number, number, number];
}

export interface Pose {
  name: string;
  label: string;
}

/** What he wears over his coat: nothing, the cloak, the cloak with its hood up. */
export type Wear = "off" | "cloak" | "hood";

export type Mode =
  "title" | "play" | "book" | "map" | "menu" | "photo" | "film" | "game";

/** Cutting a row of bamboo: which round, the keys to press and how it goes. */
export interface RowState {
  id: "row";
  phase: "ready" | "keys" | "key" | "miss" | "cut" | "done";
  round: number;
  name: string;
  keys: string[];
  /** The next key. */
  at: number;
  why: "wrong" | "late";
  /** Seconds for all four rounds, and how often he slipped. */
  time: number;
  slips: number;
}

/** Fishing: how far a cast is, why the last one failed, and what was caught. */
export interface FishState {
  id: "fish";
  phase: "ready" | "back" | "fly" | "wait" | "bite" | "fight" | "caught";
  why: "early" | "gone" | "snap" | null;
  /** The fish runs: let go. */
  runs: boolean;
  kind: string;
  name: string;
  says: string;
  cm: number;
  /** How many kinds there are. */
  of: number;
}

export type GameState = RowState | FishState;

/** What changed in a game; the rest stays as it was. */
export type GameNews = {
  [S in GameState as S["id"]]: Pick<S, "id" | "phase"> & Partial<S>;
}[GameState["id"]];

/** Everything that happens in the garden, by name. */
export interface Happenings {
  begin: undefined;
  mode: Mode;
  /** The thing he could use now: a place, "bell", "ring", or nothing. */
  near: string | null;
  /** The milestone he stands by, counted from the gate. */
  stone: number | null;
  stamping: string;
  stamped: { id: string; count: number; all: boolean };
  open: string;
  arrived: string;
  wind: string;
  bell: undefined;
  game: GameNews;
  /** The next words of the film at the end: 0, 1, 2. */
  film: number;
  /** Evening comes, or goes. */
  evening: boolean;
  wear: Wear;
  /** A key that belongs to a panel: enter, back, menu, map, book, photo. */
  key: string;
  fps: { fps: number; scale: number; tris: number; calls: number };
}

/** One happening with what belongs to it, as `tell` hands it over. */
export type News = {
  [K in keyof Happenings]: [what: K, detail: Happenings[K]];
}[keyof Happenings];

export interface GameSound {
  mute(off: boolean, seconds?: number): void;
  page(): void;
  tick(): void;
  on: boolean;
}

export interface Game {
  poses: Pose[];
  places: Place[];
  begin(): void;
  mode(mode: Mode): void;
  open(id: string): void;
  go(id: string): void;
  wind(id?: string): boolean;
  pose(name: string | null): void;
  /** His emotions, for photos. */
  faces: Pose[];
  face(name: string | null): void;
  /** Without a word: the cloak on, then its hood up, then both off. */
  wear(what?: Wear): void;
  lens(blur: number): void;
  photo(): Promise<Blob | null>;
  press(name: string): boolean;
  where(): { x: number; y: number; deg: number };
  anchor(element: HTMLElement | null): void;
  /** Its children go where the game at hand wants them. */
  slots(element: HTMLElement | null): void;
  /** Out of a game. */
  leave(): void;
  /** Fetches the evening ahead of time. */
  prepare(): Promise<void>;
  evening(on: boolean, seconds?: number): Promise<void>;
  /** Starts the film for a full book. False while the evening isn't here yet. */
  finale(): boolean;
  /** To the film's last picture; from there back into the garden. */
  skip(): void;
  sound: GameSound;
  stop(): void;
}

export interface GameOptions {
  base?: string;
  hero?: string;
  marks?: (id: string) => string;
  years?: string[];
  stamps?: string[];
  font?: string;
  /** Skips the opening picture and puts him here. */
  resume?: { x: number; y: number; deg: number } | null;
  /** Opens in the evening. */
  evening?: boolean;
  wear?: Wear;
  signal?: AbortSignal;
  progress?: (share: number) => void;
  tell?: (...news: News) => void;
}

export const PLACES: Place[];
export const POSES: Pose[];
export const FACES: Pose[];
export function startGame(
  canvas: HTMLCanvasElement,
  options: GameOptions,
): Promise<Game>;
