// The hill behind the garden: a way of old steps under red gates, and at its
// top a terrace over the lake where the machines from the workshop are fought.
// The sun is always just going down here.
import { heading } from "./places.mjs";
import { Plates } from "./plates.mjs";
import { Site } from "./site.mjs";

/** The same light it was built in: see Blender. Directions in degrees. */
const LOOK = {
  name: "dojo",
  sun: { az: 262, el: 5.2, color: [1, 0.43, 0.15], strength: 7.5 },
  shine: 1.1,
  himGain: 0.85,
  gain: { petal: 1, air: 1, grass: 1.7, tree: 0.85, far: 1 },
  petals: 260,
  air: [
    [0.2, 0.15, 0.2],
    [1.7, 0.75, 0.32],
  ],
  haze: {
    // thin up here, thick between the gates further down
    thick: 0.0028,
    low: -9,
    deep: 4.5,
    sun: [1.5, 0.6, 0.2],
    amb: [0.12, 0.08, 0.125],
  },
  // what may stand between the sun and him: from where to where
  cast: {
    x0: -20,
    x1: 14,
    y0: -36,
    y1: 15,
    z0: -11,
    z1: 11,
    size: [2048, 1024],
  },
  solid: ["hill"],
  far: 62,
  film: { glow: 0.048, vig: 0.62 },
};
/** Where he comes in, and where he comes out in the garden: x, y, heading. */
const GATE = { in: [5.28, -30.75, -14], out: [-8.72, 11.65, 180] };

export default class Dojo extends Site {
  constructor(R, world, data, mirror, light, { duels }) {
    super(R, world, data, mirror, light, LOOK);
    const { board } = data.meta.places;
    this.plates = new Plates(this, data.pictures.names, board);
    for (const seed of duels) this.hang(seed);
    this.arrive = GATE.in;
    this.back = GATE.out;
    this.film = LOOK.film;
  }

  spots() {
    return [
      {
        id: "way-garden",
        at: this.place(5.45, -33.05, -8.2),
        top: this.place(5.45, -33.05, -7.25),
        reach: 1.35,
        goal: [5.42, -32.35, heading(180)],
      },
      {
        id: "duel",
        at: this.place(0, 0, 1.1),
        top: this.place(0, 0, 1.5),
        reach: 2.4,
      },
    ].map((s) => ({ ...s, where: this.name }));
  }

  /** The name of a machine he has beaten goes onto the wall. */
  hang(seed) {
    this.plates.hang(seed);
  }

  update() {}
}
