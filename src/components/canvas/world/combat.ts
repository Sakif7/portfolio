/**
 * His three swings (made by scripts/moves), timed in seconds of clip time:
 * right shoulder to left hip, left shoulder to right hip, then a long step
 * and a level sweep. Each starts where the one before it is at its `chain`.
 * `hit` is the stroke, where the blade's tip moves faster than about 12 m/s
 * (it peaks near 30); the trail draws over it, and the cut lands at its
 * middle, as the blade points straight ahead and crosses `height` above his
 * feet. From `chain` a queued cut starts the next swing and moving ends this
 * one; by `done` he's back in stance.
 */
export interface Swing {
  clip: string;
  hit: [number, number];
  height: number;
  chain: number;
  done: number;
}

export const SWINGS: Swing[] = [
  { clip: "cut_1", hit: [0.345, 0.455], height: 1.26, chain: 0.56, done: 0.95 },
  { clip: "cut_2", hit: [0.345, 0.455], height: 1.26, chain: 0.56, done: 1.0 },
  { clip: "cut_3", hit: [0.39, 0.505], height: 0.98, chain: 0.72, done: 1.15 },
];

/** Swings play a touch faster than made, so a press answers quickly. */
export const SWING_SPEED = 1.2;

/**
 * Drawing from the hip. His hand closes on the handle at the swap, the blade
 * slides out along the scabbard and is free at 0.43 s, and by `ready` it is
 * coming down into the stance that the first swing starts from, so the swing
 * takes over there.
 */
export const DRAW = { clip: "draw", swap: 0.19, ready: 0.72, speed: 1.5 };

/** With the sword out: standing ready, and the same paces. */
export const DRAWN = {
  idle: "sword_idle",
  walk: "sword_walk",
  run: "sword_run",
  sprint: "sword_sprint",
};

/** Standing still this long with the sword out, he puts it away. */
export const SHEATHE_AFTER = 5;
export const SHEATHE_SPEED = 1.2;

/** How far a swing reaches, and how wide (cosine of the half-angle). */
export const REACH = 2.1;
export const ARC = Math.cos((80 * Math.PI) / 180);
/** A swing turns toward the nearest target in this wider cone. */
export const AIM_REACH = 2.9;
export const AIM_ARC = Math.cos((70 * Math.PI) / 180);

/** A cut freezes the swing this long (seconds), so it lands. */
export const HIT_STOP = 0.065;

/** Within this long (seconds) of a swing ending, the next one follows on. */
export const COMBO_GRACE = 0.6;
