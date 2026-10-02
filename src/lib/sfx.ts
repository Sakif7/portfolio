// Synthesized sound effects on the shared AudioContext. Stand-ins until
// recorded sounds arrive with the sound step; each is a few nodes long and
// silent until the click that opens the world has unlocked audio.

import { getAudioContext } from "./audio";

let noise: AudioBuffer | null = null;

function whiteNoise(context: AudioContext) {
  if (!noise) {
    noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noise;
}

/** A burst of filtered noise with a quick attack and an exponential fall. */
function burst(
  context: AudioContext,
  options: {
    type: BiquadFilterType;
    from: number;
    to: number;
    q: number;
    gain: number;
    duration: number;
  },
) {
  const now = context.currentTime;
  const source = context.createBufferSource();
  source.buffer = whiteNoise(context);
  const filter = context.createBiquadFilter();
  filter.type = options.type;
  filter.Q.value = options.q;
  filter.frequency.setValueAtTime(options.from, now);
  filter.frequency.exponentialRampToValueAtTime(
    options.to,
    now + options.duration,
  );
  const amp = context.createGain();
  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(options.gain, now + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + options.duration);
  source.connect(filter).connect(amp).connect(context.destination);
  source.start(now, Math.random() * 0.5, options.duration + 0.05);
}

/** A short pitched knock, for hollow bamboo. */
function knock(context: AudioContext, from: number, to: number, gain: number) {
  const now = context.currentTime;
  const tone = context.createOscillator();
  tone.type = "triangle";
  tone.frequency.setValueAtTime(from, now);
  tone.frequency.exponentialRampToValueAtTime(to, now + 0.09);
  const amp = context.createGain();
  amp.gain.setValueAtTime(gain, now);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
  tone.connect(amp).connect(context.destination);
  tone.start(now);
  tone.stop(now + 0.16);
}

export function whoosh() {
  const context = getAudioContext();
  if (!context) return;
  burst(context, {
    type: "bandpass",
    from: 500,
    to: 2600,
    q: 1.4,
    gain: 0.32,
    duration: 0.2,
  });
}

export function chop(material: "bamboo" | "straw") {
  const context = getAudioContext();
  if (!context) return;
  if (material === "bamboo") {
    knock(context, 760, 430, 0.35);
    burst(context, {
      type: "highpass",
      from: 3500,
      to: 2200,
      q: 0.7,
      gain: 0.22,
      duration: 0.05,
    });
  } else {
    burst(context, {
      type: "lowpass",
      from: 2400,
      to: 500,
      q: 0.6,
      gain: 0.4,
      duration: 0.14,
    });
  }
}

/** The blade leaving the scabbard. */
export function draw() {
  const context = getAudioContext();
  if (!context) return;
  burst(context, {
    type: "bandpass",
    from: 7000,
    to: 3200,
    q: 9,
    gain: 0.18,
    duration: 0.42,
  });
  burst(context, {
    type: "highpass",
    from: 5000,
    to: 4000,
    q: 0.7,
    gain: 0.08,
    duration: 0.3,
  });
}

/** The guard meeting the scabbard's mouth. */
export function sheathe() {
  const context = getAudioContext();
  if (!context) return;
  knock(context, 1800, 1200, 0.12);
  burst(context, {
    type: "bandpass",
    from: 1400,
    to: 900,
    q: 2,
    gain: 0.15,
    duration: 0.06,
  });
}
