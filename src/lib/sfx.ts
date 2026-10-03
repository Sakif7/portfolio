// The world's sound effects. Recorded ones are Kenney's CC0 packs (RPG Audio,
// Impact Sounds, Interface Sounds), trimmed and normalized into
// public/sounds; the swing's whoosh is synthesized. Everything goes through
// the master gain, so muting reaches it all.

import { getAudioContext, getOutput, isMuted, setMuted } from "./audio";

/** Each sample and how many takes it has (name-1.mp3, name-2.mp3...). */
const SAMPLES = {
  "step-stone": 5,
  "step-grass": 5,
  cloth: 3,
  draw: 1,
  sheathe: 1,
  slice: 2,
  chop: 1,
  thud: 1,
  bell: 1,
  "ui-pluck": 1,
  "ui-tick": 1,
  "ui-toggle": 1,
} as const;
type Sample = keyof typeof SAMPLES;

const buffers = new Map<Sample, AudioBuffer[]>();
let loading: Promise<void> | null = null;

/**
 * Fetches and decodes the samples (about 85 KB). An offline context needs no
 * user gesture, so this can run before the click that unlocks audio, and the
 * draw's ring is ready for it. Safe to call more than once.
 */
export function loadSounds() {
  if (loading) return loading;
  if (typeof window === "undefined" || !("OfflineAudioContext" in window)) {
    return Promise.resolve();
  }
  const decoder = new OfflineAudioContext(1, 1, 44100);
  loading = Promise.all(
    (Object.entries(SAMPLES) as [Sample, number][]).map(
      async ([name, takes]) => {
        const list = await Promise.all(
          Array.from({ length: takes }, async (_, i) => {
            const file = takes > 1 ? `${name}-${i + 1}` : name;
            const response = await fetch(`/sounds/${file}.mp3`);
            return decoder.decodeAudioData(await response.arrayBuffer());
          }),
        );
        buffers.set(name, list);
      },
    ),
  ).then(
    () => undefined,
    // A sound that fails to load stays silent; nothing else depends on it.
    () => undefined,
  );
  return loading;
}

/** A decoded take, for anything that routes a sample itself (the bell). */
export function sample(name: Sample) {
  const list = buffers.get(name);
  return list?.[Math.floor(Math.random() * list.length)] ?? null;
}

/** Up to `amount` off 1 either way, so repeats don't sound identical. */
const vary = (amount: number) => 1 + (Math.random() * 2 - 1) * amount;

const lastPlayed = new Map<Sample, number>();

function play(
  name: Sample,
  options: {
    gain?: number;
    rate?: number;
    pan?: number;
    once?: boolean;
    /** Seconds from now. */
    at?: number;
  } = {},
) {
  const context = getAudioContext();
  const output = getOutput();
  const buffer = sample(name);
  if (!context || !output || !buffer) return;
  // Interface sounds asked for twice at once (an effect run twice) play once.
  if (options.once) {
    const last = lastPlayed.get(name) ?? -1;
    if (context.currentTime - last < 0.05) return;
    lastPlayed.set(name, context.currentTime);
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = options.rate ?? 1;
  const amp = context.createGain();
  amp.gain.value = options.gain ?? 1;
  source.connect(amp);
  if (options.pan) {
    const panner = context.createStereoPanner();
    panner.pan.value = options.pan;
    amp.connect(panner).connect(output);
  } else {
    amp.connect(output);
  }
  source.start(context.currentTime + (options.at ?? 0));
}

let noise: AudioBuffer | null = null;

function whiteNoise(context: AudioContext) {
  if (!noise) {
    noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noise;
}

/** The blade through the air: band-passed noise sweeping up. */
export function whoosh() {
  const context = getAudioContext();
  const output = getOutput();
  if (!context || !output) return;
  const now = context.currentTime;
  const source = context.createBufferSource();
  source.buffer = whiteNoise(context);
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 1.4;
  filter.frequency.setValueAtTime(500, now);
  filter.frequency.exponentialRampToValueAtTime(2600, now + 0.2);
  const amp = context.createGain();
  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(0.28, now + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
  source.connect(filter).connect(amp).connect(output);
  source.start(now, Math.random() * 0.5, 0.25);
}

/**
 * Washing at the fountain: a ladle's water poured over the hands, a soft rush
 * of filtered noise that bubbles as it falls, then drips into the basin.
 */
export function splash() {
  const context = getAudioContext();
  const output = getOutput();
  if (!context || !output) return;
  const now = context.currentTime;
  const source = context.createBufferSource();
  source.buffer = whiteNoise(context);
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 2.2;
  filter.frequency.setValueAtTime(1500, now);
  // The bubbling: the band wobbles quickly as the water breaks up.
  const wobble = context.createOscillator();
  wobble.frequency.value = 23;
  const depth = context.createGain();
  depth.gain.value = 500;
  wobble.connect(depth).connect(filter.frequency);
  const amp = context.createGain();
  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(0.16, now + 0.08);
  amp.gain.setValueAtTime(0.16, now + 0.5);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
  source.connect(filter).connect(amp).connect(output);
  source.start(now, Math.random() * 0.5, 1.3);
  wobble.start(now);
  wobble.stop(now + 1.3);
  // Drips after the pour.
  for (const [at, pitch] of [
    [1.15, 1250],
    [1.4, 980],
    [1.75, 1150],
  ] as const) {
    const drop = context.createOscillator();
    drop.type = "sine";
    drop.frequency.setValueAtTime(pitch, now + at);
    drop.frequency.exponentialRampToValueAtTime(pitch * 1.8, now + at + 0.06);
    const level = context.createGain();
    level.gain.setValueAtTime(0.0001, now + at);
    level.gain.exponentialRampToValueAtTime(0.05, now + at + 0.005);
    level.gain.exponentialRampToValueAtTime(0.0001, now + at + 0.09);
    drop.connect(level).connect(output);
    drop.start(now + at);
    drop.stop(now + at + 0.1);
  }
}

/** A cut: the blade's slice, and a hollow knock for bamboo or a thud for straw. */
export function chop(material: "bamboo" | "straw") {
  if (material === "bamboo") {
    play("slice", { gain: 0.4, rate: vary(0.05) });
    play("chop", { gain: 0.5, rate: 1.05 * vary(0.06) });
  } else {
    play("slice", { gain: 0.36, rate: 0.85 * vary(0.05) });
    play("thud", { gain: 0.45, rate: vary(0.08) });
  }
}

/**
 * The shrine's bell, shaken by its rope: the bell sample an octave up, struck
 * a few times in quick succession and dying away, as a suzu rattles.
 */
export function ringBell() {
  const strikes = [0, 0.12, 0.21, 0.36, 0.47];
  strikes.forEach((at, i) => {
    play("bell", {
      gain: 0.3 * (1 - i * 0.15),
      rate: 2 * vary(0.05),
      pan: i % 2 ? 0.1 : -0.1,
      at: at + Math.random() * 0.02,
    });
  });
}

/** The blade leaving the scabbard (and the loader's cut). */
export function draw() {
  play("draw", { gain: 0.75 });
}

/** The guard meeting the scabbard's mouth. */
export function sheathe() {
  play("sheathe", { gain: 0.4, rate: vary(0.03) });
}

export type Surface = "stone" | "wood" | "grass" | "sand";

/** A foot coming down; strength is 0 for a slow walk to 1 for a sprint. */
export function footstep(surface: Surface, strength: number) {
  const s = Math.min(1, Math.max(0, strength));
  if (surface === "stone" || surface === "wood") {
    play("step-stone", {
      gain: 0.16 + 0.22 * s,
      rate: (surface === "wood" ? 0.82 : 1) * vary(0.06),
    });
  } else {
    play("step-grass", {
      gain: (surface === "sand" ? 0.16 : 0.22) + 0.26 * s,
      rate: (surface === "sand" ? 0.85 : 1) * vary(0.07),
    });
  }
}

/** The coat moving: a jump, a landing, a swing. */
export function cloth(strength = 1) {
  play("cloth", { gain: 0.22 * strength, rate: vary(0.08) });
}

/** A panel opening or closing: a plucked string, lower on the way out. */
export function uiOpen() {
  play("ui-pluck", { gain: 0.22, once: true });
}

export function uiClose() {
  play("ui-pluck", { gain: 0.18, rate: 0.84, once: true });
}

/** A tab, a dialogue page. */
export function uiTick() {
  play("ui-tick", { gain: 0.14, rate: vary(0.04), once: true });
}

/** The sound itself switching on or off. */
export function uiToggle() {
  play("ui-toggle", { gain: 0.22, once: true });
}

/** Sound off or on; the toggle's click is heard either way. */
export function toggleSound() {
  if (isMuted()) {
    setMuted(false);
    uiToggle();
  } else {
    uiToggle();
    // A beat later, so the click itself isn't cut off.
    window.setTimeout(() => setMuted(true), 80);
  }
}
