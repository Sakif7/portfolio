// Motion tokens. Durations mirror the --duration-* properties in globals.css;
// both GSAP and Motion take seconds.
export const duration = {
  instant: 0,
  fast: 0.16,
  base: 0.32,
  slow: 0.64,
  scene: 1.2,
} as const;

// Cubic-bezier control points, matching --ease-* in globals.css. Motion takes
// these arrays directly; GSAP gets them as named CustomEases in lib/gsap.
export const bezier = {
  outExpo: [0.16, 1, 0.3, 1],
  inOutQuart: [0.76, 0, 0.24, 1],
} as const;

// UI state springs: no bounce, per the design's motion rules.
export const spring = { type: "spring", bounce: 0, duration: 0.4 } as const;
