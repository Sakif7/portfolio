// The garden's engine as the page around it sees it.

export interface Place {
  id: string;
  name: string;
  /** Blender axes: x east, y north; then which way it looks, in degrees. */
  stand: [number, number, number];
  arrive: [number, number, number];
}

/** A way out of the garden, to another place. */
export interface Way {
  id: string;
  stand: [number, number];
}

export interface Pose {
  name: string;
  label: string;
}

/** What he wears over his coat: nothing, the cloak, the cloak with its hood up. */
export type Wear = "off" | "cloak" | "hood";

/** His flight suits, by what they have on their backs. Arms, legs, cannon and blade go with them. */
export type FlightSuit = "oni" | "knife" | "jet" | "halo";
/** The big swords that go with the suits. */
export type BigSword = "sabre" | "frame" | "spine" | "cleaver";

/** What his metal arm is. */
export type ArmShape = "hand" | "cannon" | "blade";
/** What his sword can do beyond cutting. */
export type Skill = "crescent" | "storm" | "leap" | "dragon";

/** A mask from the festival: which one, and where he has it. */
export interface Worn {
  kind: string;
  how: "face" | "side" | "off";
}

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
  /** Which of the round's cuts these keys are for. */
  set?: number;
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

/** A model kit: which parts are out of their frame, and what it's called. */
export interface KitState {
  id: "kit";
  phase: "look" | "pick" | "wrong" | "fly" | "done";
  /** How many parts are on, of how many. */
  step: number;
  of: number;
  /** The numbers (from 0) that are gone from the frame. */
  taken: number[];
  /** How many were tried in vain, and which was the last. */
  wrong: number;
  at: number;
  seed: number;
  name: string;
  meaning: string;
  code: string;
  time: number;
}

/** The computer: the page writes on it, or what's written comes true. */
export interface CodeState {
  id: "code";
  phase: "write" | "show";
  /** Which line comes true just now. */
  line: number;
  /** It has been seen to work. */
  ran?: boolean;
}

/** One of the arcade machines. */
export interface ArcadeState {
  id: "arcade";
  phase: "play" | "over";
  game: "run" | "pond";
  score: number;
  /** Better than ever before. */
  fresh: boolean;
}

/** Forging: at the fire, on the anvil, at the tub, and what came out. */
export interface ForgeState {
  id: "forge";
  phase: "fire" | "anvil" | "tub" | "dip" | "done";
  round: number;
  /** How hot it was when he took it out, or put it into the water. */
  verdict: "cold" | "right" | "hot" | null;
  /** Which blow is next, of how many, and how the last one was. */
  beat: number;
  of: number;
  how: "tight" | "good" | "off" | null;
  name: string;
  meaning: string;
  seed: number;
  /** How much of it was right, 0 to 1. */
  share: number;
}

/** A pot: 26 radii from the foot to the rim, its height, and its glaze. */
export interface Pot {
  r: number[];
  h: number;
  g: number;
}

/** At the wheel: the clay, then a glaze, then the kiln. */
export interface PotState {
  id: "pot";
  phase: "shape" | "glaze" | "done";
  /** His hands have been on it. */
  touched: boolean;
  glaze: number;
  /** What it has become: a bowl, a vase, a cup. */
  what: string;
  pot: Pot;
}

/** The koto on the porch. */
export interface KotoState {
  id: "koto";
  phase: "play" | "done";
  /** The string that comes next in the song, and how much of it is played. */
  next: number;
  share: number;
}

/** On the terrace of the dojo, against one of the machines. */
export interface DuelState {
  id: "duel";
  /** stand: whoever moves first loses; open: it has lost its balance. */
  phase:
    | "wake"
    | "stand"
    | "fight"
    | "open"
    | "between"
    | "last"
    | "done"
    | "won"
    | "lost";
  name: string;
  meaning: string;
  lives: number;
  /** Plates it still has, and how many there were. */
  armour: number;
  of: number;
  /** How much of its balance it has lost, 0 to 1. */
  balance: number;
  /** What to do now; guard: hold the key as long as it keeps firing. */
  cue: "hold" | "wait" | "now" | "stop" | "guard" | "dodge" | "cut" | null;
  /** It fights from far away, and he hasn't beaten one that does what it does. */
  shoots?: boolean;
  fresh?: boolean;
  /** How many machines he has beaten. */
  wins: number;
  seed?: number;
  /** When he was hit last. */
  hit?: number;
  /** How much is in his metal arm, 0 to 1: enough for a shot from 0.28, for the cannon from 0.9. */
  arm: number;
}

/** In the war machine, out on the lake. */
export interface TitanState {
  id: "titan";
  /** in: down in the hall; rise: it comes up; light: at a lantern; rite: the gate answers. */
  phase: "in" | "rise" | "free" | "light" | "rite" | "end";
  name: string;
  meaning: string;
  /** How many of the seven lanterns burn. */
  lit: number;
  /** The lantern it could light now, by its number. */
  near: number | null;
  /** What has been done already: "go", "glide", "leap", "blow", "draw", "fire", "lash". */
  tried: string[];
  /** The one that has just been lit. */
  lantern?: number;
}

/** A paper lantern on the lake: what stands on it, and where it swims. */
export interface Float {
  t: string;
  x: number;
  z: number;
}

/** In the rowing boat, and on the islet in the lake. */
export interface BoatState {
  id: "boat";
  /** write: words for a lantern; set, after: it goes into the water; rest: on the bench. */
  phase: "row" | "write" | "set" | "after" | "rest";
  /** What he could do here. */
  near: "jetty" | "islet" | "lantern" | null;
  /** What has been done already: "go". */
  tried: string[];
  /** How many letters a lantern has room for. */
  room: number;
  /** His lanterns, once there's one more. */
  floats?: Float[];
}

/** Up on the drum tower. */
export interface DrumState {
  id: "drum";
  phase: "ready" | "play" | "done";
  /** So many strokes in a row, and how the last one was. */
  run: number;
  how?: "great" | "good" | "early" | "late" | "other";
  /** Counts up with every stroke. */
  hoop: number;
  /** Nobody has struck yet: then the keys are named. */
  hint: boolean;
  /** Strokes at the end, where only speed counts. */
  rolled: number;
  /** How it went, in per cent, and the best before that. */
  share: number;
  hits: number;
  all: number;
  longest: number;
  before: number;
}

/** At the tub with the goldfish. */
export interface GoldfishState {
  id: "goldfish";
  phase: "play" | "done";
  /** Papers that are still whole, and whether one has just torn. */
  left: number;
  torn: boolean;
  /** How many swim in his bowl. */
  count: number;
  /** One lies on the paper just now. */
  carries: boolean;
  /** He has dipped the hoop once. */
  tried: boolean;
  /** What they look like, once it's over: 0 red, 1 white and red, 2 black, 3 gold. */
  kinds?: number[];
}

/** At the shooting stall. */
export interface ShootState {
  id: "shoot";
  phase: "play" | "done";
  /** Corks that are left; ready: one is in the barrel. */
  left: number;
  ready: boolean;
  tried: boolean;
  /** What went over the edge, by its kind, and what the last one is called. */
  won: string[];
  last?: string;
}

/** On a stool at the noodle stall. */
export interface RamenState {
  id: "ramen";
  phase: "order" | "thanks" | "eat" | "soup" | "done";
  /** What he picked: one broth, and what goes on top, by number. */
  broth: number;
  tops: number[];
  /** The one the arrows stand on. */
  mark?: number;
  /** He is at it just now; how many bites are left. */
  busy: boolean;
  left: number;
  tried: boolean;
}

/** By the river, with the fireworks. */
export interface WorksState {
  id: "works";
  /** tube: he holds the one that spits fire; sky: only what flies is left. */
  phase: "tube" | "sky";
  /** How many the visitor has sent up, and in which colours. */
  count: number;
  tone: number;
  /** Nobody has sent one up yet. */
  hint: boolean;
}

/** At the stall with the masks. */
export interface MasksState {
  id: "masks";
  /** choose: before the rack; tie: he puts one on; on: it's on his face. */
  phase: "choose" | "tie" | "on";
  kind: string;
  how: Worn["how"];
}

export type GameState =
  | BoatState
  | DrumState
  | GoldfishState
  | ShootState
  | RamenState
  | WorksState
  | MasksState
  | DuelState
  | TitanState
  | RowState
  | FishState
  | KitState
  | CodeState
  | ArcadeState
  | ForgeState
  | PotState
  | KotoState;

/** What changed in a game; the rest stays as it was. */
export type GameNews = {
  [S in GameState as S["id"]]: Pick<S, "id" | "phase"> & Partial<S>;
}[GameState["id"]];

/** The garden, the hall under the workshop, or a place beyond the fence. */
export type Where = "garden" | "hall" | "dojo" | "lake" | "street";

/** Everything that happens in the garden, by name. */
export interface Happenings {
  begin: undefined;
  mode: Mode;
  /** The thing he could use now: a place, "bell", "lift", or nothing. */
  near: string | null;
  /** The milestone he stands by, counted from the gate. */
  stone: number | null;
  /** He stands before the men of straw, or walks away from them. */
  range: boolean;
  /** What his metal arm just did: "shot", "ray", or became a "blade". */
  arm: string;
  /** One of the skills of his sword has begun. */
  skill: Skill;
  /** Up in the garden, in the hall under the workshop, or beyond the fence. */
  where: Where;
  /** On the way to another place. wait: it is still being fetched. */
  travel: { to: string; wait: boolean } | null;
  stamping: string;
  stamped: { id: string; count: number; all: boolean };
  open: string;
  arrived: string | null;
  /** The way to a place; "up", "back": first he has to leave where he is. */
  wind: string;
  bell: undefined;
  game: GameNews;
  /** The next words of the film at the end: 0, 1, 2. */
  film: number;
  /** Evening comes, or goes. */
  evening: boolean;
  wear: Wear;
  mask: Worn;
  /** The mask comes out of his collar, or goes back in. */
  fang: boolean;
  /** The flight suit closes round him, or goes back in. */
  suit: boolean;
  /** Another one of the four. */
  wings: FlightSuit;
  /** Another one of the big swords. */
  sword: BigSword;
  /** On the platform of the dock: the suit forms on him, he could launch, he does; null: none of it. */
  dock: "power" | "ready" | "launch" | null;
  /** He takes off, comes down again, or flies through a cloud to another place; bare: he would like to, without a suit. */
  fly: "off" | "down" | "arrive" | "bare";
  /** A key that belongs to a panel: enter, back, menu, map, book, photo; or which way an arrow of the gamepad points. */
  key: string;
  /** What he is steered with now: ps is a gamepad with a PlayStation's signs. */
  by: "keys" | "pad" | "ps";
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
  /** Where the ways to what lies beyond the fence begin. */
  ways: Way[];
  begin(): void;
  mode(mode: Mode): void;
  open(id: string): void;
  go(id: string): void;
  wind(id?: string): boolean;
  pose(name: string | null): void;
  /** His emotions, for photos. */
  faces: Pose[];
  face(name: string | null): void;
  /** What his metal arm is in a photo; without a word: what it is now. */
  arm(shape?: ArmShape): ArmShape;
  /** What stands on the paper lantern in his hands; done: it may swim. */
  write(text: string, done: boolean): void;
  /** The program at the computer: [[when, then], ...]. It holds from now on. */
  wishes(lines: readonly (readonly [string, string])[]): void;
  /** Goes up into the garden to see it happen. */
  run(): void;
  /** Without a word: the cloak on, then its hood up, then both off. */
  wear(what?: Wear): void;
  /** Without a word: his mask to the side of his head, off, on his face again. */
  mask(how?: Worn["how"]): boolean;
  /** The mask in his collar, out or in; without a word: the other way. */
  fang(on?: boolean): boolean;
  /** The flight suit, on or off; without a word: the other way. Not in the air. */
  suit(on?: boolean): boolean;
  /** Which one of the four it is; without a word: the next. */
  wings(kind?: FlightSuit): boolean;
  /** Which big sword goes with it. */
  sword(kind: BigSword): void;
  /** One of the skills of his sword, where he looks. */
  skill(name: Skill): boolean;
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
  mask?: Worn | null;
  fang?: boolean;
  /** He has the flight suit on; and which one. */
  suit?: boolean;
  wings?: FlightSuit;
  /** The big sword he has chosen for it. */
  sword?: BigSword;
  /** For visitors who asked for less motion: cuts instead of flights. */
  calm?: boolean;
  /** The numbers of the model kits he has built, the oldest first. */
  kits?: number[];
  /** The numbers of the machines he has beaten in the dojo, the first one first. */
  duels?: number[];
  /** The stone lanterns in the lake that burn, by their numbers. */
  lit?: number[];
  /** The paper lanterns that swim there, the oldest first. */
  floats?: Float[];
  /** The numbers of the blades he has forged, the oldest first. */
  blades?: number[];
  /** The pots he has made, the oldest first. */
  pots?: Pot[];
  /** The goldfish in his pond, by what they look like. */
  goldfish?: number[];
  /** What he has won at the shooting stall, by name. */
  prizes?: string[];
  /** The program for the garden, and how to put one into words and code. */
  wishes?: readonly (readonly [string, string])[];
  words?: (lines: readonly (readonly string[])[]) => {
    say: string[][];
    code: string[];
  };
  /** The best score so far in one of the arcade games. */
  best?: (game: string) => number;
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
