// What can be told to the garden at the computer: when, and what then. Each in
// words, and as the same line would look in code ($ is where the rest goes).

export const WHEN = {
  jump: ["When he jumps,", 'sakif.on("jump", () => $);'],
  cut: ["When he cuts,", 'sword.on("cut", () => $);'],
  draw: ["When he draws his sword,", 'sword.on("drawn", () => $);'],
  run: ["When he sprints,", 'sakif.on("sprint", () => $);'],
  still: ["When he stands still,", 'sakif.on("rest", () => $);'],
  bridge: ["When he's on the bridge,", 'bridge.on("step", () => $);'],
  pond: ["When he comes to the pond,", 'pond.on("near", () => $);'],
  bell: ["When the bell rings,", 'bell.on("ring", () => $);'],
  every: ["Every half a minute,", "every(30, () => $);"],
  always: ["All the time,", "forever(() => $);"],
} as const satisfies Record<string, readonly [say: string, code: string]>;

export const THEN = {
  petals: ["a storm of petals comes.", 'wind.carry("petals")'],
  rain: ["it rains.", "sky.rain()"],
  snow: ["it snows.", "sky.snow()"],
  koi: ["the koi jump.", "koi.forEach((k) => k.jump())"],
  giant: ["a giant koi swims in the sky.", "sky.add(koi[0], { size: 14 })"],
  lanterns: ["paper lanterns rise.", "pond.lanterns.rise()"],
  fireworks: ["there are fireworks.", "sky.fireworks()"],
  gold: ["the blossom turns to gold.", 'blossom.color = "gold"'],
  high: ["he can jump far higher.", "sakif.jump.height *= 3"],
  bell: ["the bell rings.", "bell.ring()"],
} as const satisfies Record<string, readonly [say: string, code: string]>;

export type When = keyof typeof WHEN;
export type Then = keyof typeof THEN;
export type Wish = [when: When, then: Then];

/** What the computer shows to someone who sits down at it for the first time. */
export const FIRST: Wish[] = [["jump", "petals"]];
/** As many lines as fit on the screen. */
export const ROOM = 4;

/** Only what is still understood: old visits may remember other words. */
export function known(lines: readonly (readonly string[])[]): Wish[] {
  return lines
    .filter(([when, then]) => when in WHEN && then in THEN)
    .slice(0, ROOM) as Wish[];
}

/** A program in words, and as code. */
export function words(lines: readonly (readonly string[])[]) {
  const list = known(lines);
  return {
    say: list.map(([when, then]) => [WHEN[when][0], THEN[then][0]]),
    code: list.map(([when, then]) => WHEN[when][1].replace("$", THEN[then][1])),
  };
}
