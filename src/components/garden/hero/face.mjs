// His face: emotions that blend into each other, blinking, and eyes that move
// a little ahead of his head.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// how much of each movement of his face makes an emotion
export const MOODS = {
  serious: { browDown: 0.42, squint: 0.12 },
  // at rest, with his eyes open
  easy: { browDown: 0.14, smile: 0.14 },
  focused: { browDown: 1, squint: 0.75 },
  smirk: { smirk: 1.25, browL: 0.9, browDown: 0.25, squint: 0.3, gazeX: 0.35 },
  smile: { smile: 1.15, happy: 0.3, browUp: 0.35 },
  laugh: { smile: 1, open: 0.8, happy: 1, browUp: 0.45 },
  surprised: { wide: 1, browUp: 1, open: 0.55 },
  angry: { browDown: 1.45, grit: 1, squint: 0.45, frown: 0.45 },
  tired: { lids: 0.34, browSad: 0.75, frown: 0.55, gazeY: -0.5 },
  sad: { browSad: 1.15, frown: 1, lids: 0.1, gazeY: -0.8 },
  calm: { lids: 1, browUp: 0.12 },
};
export const FACES = [
  { name: "serious", label: "Serious" },
  { name: "focused", label: "Focused" },
  { name: "smirk", label: "Smirk" },
  { name: "smile", label: "Smile" },
  { name: "laugh", label: "Laugh" },
  { name: "surprised", label: "Surprised" },
  { name: "angry", label: "Angry" },
  { name: "tired", label: "Tired" },
  { name: "sad", label: "Sad" },
  { name: "calm", label: "Eyes closed" },
];

export class Face {
  /** @param mesh the part of him that carries the movements of his face */
  constructor(mesh) {
    this.index = mesh.morphTargetDictionary;
    this.out = mesh.morphTargetInfluences;
    this.now = Object.fromEntries(Object.keys(this.index).map((k) => [k, 0]));
    this.now.lids = 0;
    this.base = "serious"; // what he shows as long as nothing happens
    this.held = null; // chosen by hand, in a photo
    this.flash = null; // { mood, left }: for a moment
    this.blink = { in: 2.4, t: 1 };
    this.look = [0, 0];
  }

  /** Shows an emotion for so many seconds, then goes back. */
  show(mood, sec = 1.4) {
    this.flash = { mood, left: sec };
  }

  /**
   * @param look { yaw, pitch }: how far what he looks at is from where his
   *             face points, in degrees
   */
  update(dt, look = null) {
    const { now, blink, flash } = this;
    if (flash && (flash.left -= dt) <= 0) this.flash = null;
    const mood = MOODS[this.held ?? this.flash?.mood ?? this.base] ?? {};
    const rate = 1 - Math.exp(-dt * (this.flash ? 16 : 7));
    // eyes
    const own = mood.gazeX || mood.gazeY; // some moods look elsewhere
    const to = look && !own ? look : { yaw: 0, pitch: 0 };
    const quick = 1 - Math.exp(-dt * 14);
    this.look[0] += (clamp(to.yaw / 24, -1, 1) - this.look[0]) * quick;
    this.look[1] += (clamp(-to.pitch / 20, -1, 1) - this.look[1]) * quick;
    for (const k in now) now[k] += ((mood[k] ?? 0) - now[k]) * rate;
    // a blink takes a sixth of a second; now and then two in a row
    blink.t += dt;
    blink.in -= dt;
    if (blink.in < 0) {
      blink.t = 0;
      blink.in = Math.random() < 0.18 ? 0.32 : 2 + Math.random() * 3.8;
    }
    const shut = this.held
      ? 0
      : blink.t < 0.06
        ? blink.t / 0.06
        : clamp(1 - (blink.t - 0.085) / 0.1, 0, 1);
    const { index, out } = this;
    for (const k in index) out[index[k]] = now[k];
    // eyes that laugh are shut already
    const lids = Math.max(now.lids, shut) * (1 - clamp(now.happy, 0, 1));
    out[index.blinkL] = Math.max(now.blinkL, lids);
    out[index.blinkR] = Math.max(now.blinkR, lids);
    out[index.gazeX] = clamp(now.gazeX + this.look[0], -1.1, 1.1);
    out[index.gazeY] = clamp(now.gazeY + this.look[1], -1.1, 1.1);
  }
}
