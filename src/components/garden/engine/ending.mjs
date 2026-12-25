// The film that runs when the stamp book is full. He walks out on the pier,
// the sun goes down behind the shrine, the lanterns come alight, and the last
// picture holds until the visitor decides. Places in Blender axes.

/** Where he stands meanwhile, and which way he looks: into the last light. */
export const PIER = { at: [5.25, -1.3], face: 306 };

/** One after the other: the lens from here to there, looking from this to that. */
export const SHOTS = [
  {
    sec: 14.5,
    lens: [
      [6.9, -4.5, 1.45],
      [8.4, -5.9, 2.2],
    ],
    look: [
      [2.5, 1.1, 1.05],
      [2.3, 1.5, 1.35],
    ],
    fov: [46, 44],
  },
  {
    sec: 9.5,
    lens: [
      [-2.95, -2.35, 0.34],
      [-1.95, -2.2, 0.44],
    ],
    look: [
      [5.0, -0.9, 1.0],
      [5.0, -0.75, 1.1],
    ],
    fov: [38, 36],
  },
  {
    sec: 13,
    lens: [
      [-1.2, -8.6, 1.5],
      [-1.7, -11.4, 3.7],
    ],
    look: [
      [0.5, 3.0, 1.9],
      [0.7, 3.4, 3.5],
    ],
    fov: [44, 46],
  },
];

/** What happens when, in seconds from the first picture. */
export const CUES = {
  dusk: 2.4, // the sun starts to go
  night: 10.4, // and takes this long
  words: [5.5, 15.6, 27.5],
  name: 31.2,
};
