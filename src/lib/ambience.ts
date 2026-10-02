// Evening at the shrine: wind, crickets, a glass wind bell now and then, and
// a distant temple bell. All synthesized but the bell (Kenney's, CC0), all
// quiet, all through the master gain. Runs while the world is being played.

import { getAudioContext, getOutput } from "./audio";
import { sample } from "./sfx";

let stopRunning: (() => void) | null = null;

/** Fades the ambience in over a few seconds; safe to call twice. */
export function startAmbience() {
  const context = getAudioContext();
  const output = getOutput();
  if (!context || !output || stopRunning) return;
  const bus = context.createGain();
  bus.gain.value = 0;
  bus.gain.setTargetAtTime(1, context.currentTime, 1.5);
  bus.connect(output);
  const parts = [
    wind(context, bus),
    crickets(context, bus),
    windBell(context, bus),
    templeBell(context, bus),
  ];
  stopRunning = () => {
    bus.gain.setTargetAtTime(0, context.currentTime, 0.3);
    window.setTimeout(() => {
      for (const stop of parts) stop();
      bus.disconnect();
    }, 1500);
  };
}

export function stopAmbience() {
  stopRunning?.();
  stopRunning = null;
}

/** Brown noise under a lowpass, its cutoff and level drifting in slow gusts. */
function wind(context: AudioContext, out: AudioNode) {
  const source = context.createBufferSource();
  source.buffer = brownNoise(context, 4);
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 420;
  filter.Q.value = 0.5;
  const amp = context.createGain();
  amp.gain.value = 0.05;
  const gust = context.createOscillator();
  gust.frequency.value = 0.07;
  const gustDepth = context.createGain();
  gustDepth.gain.value = 220;
  gust.connect(gustDepth).connect(filter.frequency);
  const swell = context.createOscillator();
  swell.frequency.value = 0.045;
  const swellDepth = context.createGain();
  swellDepth.gain.value = 0.025;
  swell.connect(swellDepth).connect(amp.gain);
  source.connect(filter).connect(amp).connect(out);
  source.start();
  gust.start();
  swell.start();
  return () => {
    source.stop();
    gust.stop();
    swell.stop();
  };
}

/** Three crickets, each chirping a few pulses every second or so. */
function crickets(context: AudioContext, out: AudioNode) {
  const voices = [
    { pitch: 4400, pan: -0.6 },
    { pitch: 4900, pan: 0.55 },
    { pitch: 4650, pan: 0.1 },
  ];
  const timers = new Set<number>();
  const chirp = (pitch: number, pan: number) => {
    const now = context.currentTime;
    const tone = context.createOscillator();
    tone.frequency.value = pitch * (1 + (Math.random() - 0.5) * 0.02);
    const amp = context.createGain();
    amp.gain.value = 0;
    const pulses = 3 + Math.floor(Math.random() * 2);
    for (let i = 0; i < pulses; i++) {
      const t = now + i * 0.045;
      amp.gain.setValueAtTime(0, t);
      amp.gain.linearRampToValueAtTime(0.01, t + 0.008);
      amp.gain.linearRampToValueAtTime(0, t + 0.03);
    }
    const panner = context.createStereoPanner();
    panner.pan.value = pan;
    tone.connect(amp).connect(panner).connect(out);
    tone.start(now);
    tone.stop(now + pulses * 0.045 + 0.05);
  };
  voices.forEach(({ pitch, pan }, i) => {
    const next = () => {
      chirp(pitch, pan);
      const id = window.setTimeout(
        () => {
          timers.delete(id);
          next();
        },
        650 + Math.random() * 900,
      );
      timers.add(id);
    };
    const id = window.setTimeout(next, 400 + i * 330);
    timers.add(id);
  });
  return () => {
    for (const id of timers) window.clearTimeout(id);
  };
}

/** A glass wind bell (furin) somewhere near: one to three tings at a time. */
function windBell(context: AudioContext, out: AudioNode) {
  // A6 to F#7 on a pentatonic scale.
  const notes = [1760, 1975.5, 2217.5, 2637, 2960];
  const timers = new Set<number>();
  const ting = (at: number) => {
    const pitch = notes[Math.floor(Math.random() * notes.length)];
    const panner = context.createStereoPanner();
    panner.pan.value = (Math.random() - 0.5) * 1.2;
    panner.connect(out);
    for (const [ratio, level] of [
      [1, 0.012],
      [2.76, 0.004],
    ]) {
      const tone = context.createOscillator();
      tone.frequency.value = pitch * ratio;
      const amp = context.createGain();
      amp.gain.setValueAtTime(0, at);
      amp.gain.linearRampToValueAtTime(level, at + 0.003);
      amp.gain.exponentialRampToValueAtTime(0.00001, at + 1.6);
      tone.connect(amp).connect(panner);
      tone.start(at);
      tone.stop(at + 1.7);
    }
  };
  const next = () => {
    const now = context.currentTime;
    const count = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i++)
      ting(now + i * (0.15 + Math.random() * 0.35));
    const id = window.setTimeout(
      () => {
        timers.delete(id);
        next();
      },
      10000 + Math.random() * 15000,
    );
    timers.add(id);
  };
  const first = window.setTimeout(next, 6000);
  timers.add(first);
  return () => {
    for (const id of timers) window.clearTimeout(id);
  };
}

/**
 * The temple bell across the island: the bell sample an octave down, dulled
 * by a lowpass and carried by a long reverb. First at 12 s, then about once a
 * minute.
 */
function templeBell(context: AudioContext, out: AudioNode) {
  const lowpass = context.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.value = 900;
  const reverb = context.createConvolver();
  reverb.buffer = impulse(context, 3.5);
  const dry = context.createGain();
  dry.gain.value = 0.05;
  const wet = context.createGain();
  wet.gain.value = 0.16;
  lowpass.connect(dry).connect(out);
  lowpass.connect(reverb).connect(wet).connect(out);
  const timers = new Set<number>();
  const ring = () => {
    const buffer = sample("bell");
    if (buffer) {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = 0.5;
      source.connect(lowpass);
      source.start();
    }
    const id = window.setTimeout(
      () => {
        timers.delete(id);
        ring();
      },
      50000 + Math.random() * 50000,
    );
    timers.add(id);
  };
  const first = window.setTimeout(ring, 12000);
  timers.add(first);
  return () => {
    for (const id of timers) window.clearTimeout(id);
    lowpass.disconnect();
    reverb.disconnect();
  };
}

function brownNoise(context: AudioContext, seconds: number) {
  const buffer = context.createBuffer(
    1,
    Math.floor(context.sampleRate * seconds),
    context.sampleRate,
  );
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    data[i] = last * 3.5;
  }
  return buffer;
}

/** A room for the bell: stereo noise falling away over `seconds`. */
function impulse(context: AudioContext, seconds: number) {
  const length = Math.floor(context.sampleRate * seconds);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
    }
  }
  return buffer;
}
