/**
 * Frank's stance-one swings, timed from the clips (seconds of clip time).
 * `hit` is the stroke, where the blade's tip moves faster than about 20 m/s
 * (it peaks near 85); the trail draws over it, and the cut lands at its
 * middle, as the blade crosses `height` above his feet. From `chain` a
 * queued cut starts the next swing and moving ends this one; by `done` he's
 * back in stance.
 */
export interface Swing {
  clip: string;
  hit: [number, number];
  height: number;
  chain: number;
  done: number;
}

export const SWINGS: Swing[] = [
  {
    clip: "frank_s1_attack01_remap",
    hit: [0.38, 0.45],
    height: 1.33,
    chain: 0.52,
    done: 0.95,
  },
  {
    clip: "frank_s1_attack02_remap",
    hit: [0.38, 0.47],
    height: 1.65,
    chain: 0.56,
    done: 1.0,
  },
  {
    clip: "frank_s1_attack03_remap",
    hit: [0.48, 0.55],
    height: 0.61,
    chain: 0.64,
    done: 1.05,
  },
];

/** Swings play a touch faster than captured, so a press answers quickly. */
export const SWING_SPEED = 1.2;

/**
 * Drawing from the hip into stance one. The blade leaves the scabbard at the
 * swap and is out by `ready`, rising into the stance that the first swing
 * starts from, so the swing takes over there.
 */
export const DRAW = {
  clip: "frank_stance1_equip_remap",
  swap: 0.683,
  ready: 0.9,
  speed: 2,
};

/** With the sword out: Frank's stance-one idle and his armed gaits. */
export const DRAWN = {
  idle: "frank_stance1_idle_remap",
  walk: "frank_walk_remap",
  run: "frank_run01_remap",
  sprint: "frank_run02_remap",
  /** Measured from the planted feet, like the sheathed gaits. */
  runGround: 5.31,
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
