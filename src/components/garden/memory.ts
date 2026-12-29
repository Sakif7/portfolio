import { useSyncExternalStore } from "react";

import type {
  Armour,
  FlightSuit,
  Float,
  Pot,
  Wear,
  Worn,
} from "./engine/game.mjs";
import type { PlaceId } from "./types";
import type { Wish } from "./wishes";

// What the garden remembers on this computer: the stamps, the best scores,
// whether sound is wanted, the time of day, and what he wears.
// Nothing leaves the browser.

export interface Memory {
  stamps: PlaceId[];
  /** Seconds for the three rows and the straw man. */
  row: number | null;
  /** What came out of the pond, by kind, and how long it was. */
  fish: Partial<Record<string, number>>;
  /** The model kits in the cabinet, by their numbers, the oldest first. */
  kits: number[];
  /** The machines he has beaten in the dojo, by their numbers. */
  duels: number[];
  /** The stone lanterns in the lake that burn, by their numbers. */
  lit: number[];
  /** The paper lanterns on the lake with the visitor's words, the oldest first. */
  floats: Float[];
  /** The blades on the workshop's wall, by their numbers, the oldest first. */
  blades: number[];
  /** The pots on the shelf by the wheel, the oldest first. */
  pots: Pot[];
  /** The goldfish he has carried home, by what they look like. */
  goldfish: number[];
  /** What he has won at the shooting stall, each kind once. */
  prizes: string[];
  /** The best scores in the arcade machines, and at the drum, by game. */
  arcade: Partial<Record<string, number>>;
  /** What the visitor has tried: "shot", "ray", "blade" with his metal arm, and
   * another "armour". */
  arm: string[];
  /** What was written at the computer; null before the first time. */
  wishes: Wish[] | null;
  sound: boolean;
  /** The film for the full book has been shown. */
  ended: boolean;
  /** The garden lies in the evening light. */
  evening: boolean;
  /** Which of his armours he has on. */
  armour: Armour;
  /** His cloak: off, on, or on with its hood up. */
  wear: Wear;
  /** The mask out of his collar. */
  fang: boolean;
  /** The flight suit out of his collar, and which one it is. */
  suit: boolean;
  wings: FlightSuit;
  /** His mask from the festival, and where he has it. */
  mask: Worn | null;
}

const KEY = "sakif-garden";
const NOTHING: Memory = {
  stamps: [],
  row: null,
  fish: {},
  kits: [],
  duels: [],
  lit: [],
  floats: [],
  blades: [],
  pots: [],
  goldfish: [],
  prizes: [],
  arcade: {},
  arm: [],
  wishes: null,
  sound: true,
  ended: false,
  evening: false,
  armour: "crimson",
  wear: "off",
  fang: false,
  suit: false,
  wings: "oni",
  mask: null,
};
const listeners = new Set<() => void>();
let kept: Memory | null = null;

function read(): Memory {
  if (kept) return kept;
  try {
    kept = { ...NOTHING, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    kept = NOTHING;
  }
  return kept as Memory;
}

export function remember(part: Partial<Memory>) {
  kept = { ...read(), ...part };
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // Private windows may keep nothing: then it lasts as long as the page.
  }
  for (const tell of listeners) tell();
}

export function recall() {
  return read();
}

export function useMemory(): Memory {
  return useSyncExternalStore(
    (tell) => {
      listeners.add(tell);
      return () => listeners.delete(tell);
    },
    read,
    () => NOTHING,
  );
}

// Where he stood when the visitor left for a project, for the way back.
const SPOT = "sakif-garden-spot";

export interface Spot {
  x: number;
  y: number;
  deg: number;
}

export function leaveSpot(spot: Spot) {
  try {
    sessionStorage.setItem(SPOT, JSON.stringify(spot));
  } catch {
    // Then the garden opens at the start again.
  }
}

// Taken once per visit, however often it's asked for.
let taken: Spot | null | undefined;

export function takeSpot(): Spot | null {
  if (taken !== undefined) return taken;
  taken = null;
  try {
    const spot = sessionStorage.getItem(SPOT);
    sessionStorage.removeItem(SPOT);
    if (spot) taken = JSON.parse(spot) as Spot;
  } catch {
    // Then the garden opens at the start.
  }
  return taken;
}
