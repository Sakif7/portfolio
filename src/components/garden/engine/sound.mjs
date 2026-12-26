// Every sound of the garden, made on the spot: no recordings, nothing to
// load. Wind and water run all the time, birds and a few plucked notes come
// and go, everything else answers what he does.

const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// how loud each ground is, so that they sit together
const UNDERFOOT = { grass: 2.6, gravel: 7.4, stone: 2.1, wood: 1.5 };

/** Sixteenths of a tune, in half tones; a dot is a rest. */
const tune = (text) =>
  text
    .trim()
    .split(/\s+/)
    .map((x) => (x === "." ? null : +x));
const LEAD = tune(`
  12 . . 15 . . 19 . 17 . 15 . 12 . 10 .
  12 . . 15 . . 22 . 19 . . . 17 . 15 .
  8 . . 12 . . 15 . 17 . 15 . 12 . 8 .
  10 . . 14 . . 17 . 19 . . . . . . .
`);
const LINE = tune(`
  24 . . 19 . . 21 . 16 . . . . . . .
  14 . . 16 . . 19 . 12 . . . . . . .
  21 . . 24 . . 26 . 24 . 21 . 19 . . .
  16 . . 19 . . 14 . 12 . . . . . . .
`);

export class Sound {
  /** @param make  makes the audio context; another one for tests */
  constructor(make = () => new AudioContext({ latencyHint: "interactive" })) {
    this.make = make;
    this.level = { all: 0.85, music: 1 };
    this.on = true;
    this.ready = false;
  }

  /** Browsers allow sound only after a click or a key. */
  start() {
    if (this.ready) {
      void this.c.resume?.();
      return;
    }
    const c = (this.c = this.make());
    this.ready = true;
    this.out = c.createGain();
    this.out.gain.value = 0;
    const limit = c.createDynamicsCompressor();
    limit.threshold.value = -9;
    limit.ratio.value = 8;
    limit.attack.value = 0.003;
    limit.release.value = 0.2;
    this.out.connect(limit).connect(c.destination);
    // one second of white noise, and the room: an open garden with a wall of trees
    this.noise = this.fill(2, (i, n) => rnd(1, -1) * (i < n ? 1 : 0));
    this.brown = (() => {
      let v = 0;
      return this.fill(4, () => (v = v * 0.985 + rnd(1, -1) * 0.12));
    })();
    const air = c.createConvolver();
    air.buffer = this.fill(
      2.6,
      (i, n) => rnd(1, -1) * Math.pow(1 - i / n, 3.2) * (i < 900 ? i / 900 : 1),
      2,
    );
    this.air = c.createGain();
    this.air.gain.value = 0.26;
    this.air.connect(air).connect(this.out);
    // the hall underground is another room: rock all round, and long
    const deep = c.createConvolver();
    deep.buffer = this.fill(
      4.6,
      (i, n) =>
        rnd(1, -1) * Math.pow(1 - i / n, 2.4) * (i < 1600 ? i / 1600 : 1),
      2,
    );
    this.cave = c.createGain();
    this.cave.gain.value = 0;
    this.air.connect(this.cave).connect(deep).connect(this.out);
    this.music = c.createGain();
    this.music.gain.value = this.level.music;
    this.music.connect(this.out);
    this.music.connect(this.air);
    this.around();
    this.mute(!this.on, 2.5);
    this.evening(this.eve ?? 0);
    this.next = {
      bird: c.currentTime + 3,
      note: c.currentTime + 6,
      drip: c.currentTime + 1,
    };
  }

  fill(sec, f, channels = 1) {
    const { c } = this;
    const n = Math.floor(c.sampleRate * sec);
    const b = c.createBuffer(channels, n, c.sampleRate);
    for (let ch = 0; ch < channels; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < n; i++) d[i] = f(i, n);
    }
    return b;
  }

  mute(off, sec = 0.4) {
    this.on = !off;
    if (!this.ready) return;
    const g = this.out.gain;
    const t = this.c.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(this.on ? this.level.all : 0, t + sec);
  }

  quiet(on) {
    // behind an open book the garden is further away
    if (!this.ready) return;
    const f = this.far.frequency;
    f.cancelScheduledValues(this.c.currentTime);
    f.setTargetAtTime(on ? 900 : 12000, this.c.currentTime, 0.25);
  }

  loop(buffer, type, freq, q, gain, to) {
    const { c } = this;
    const s = c.createBufferSource();
    s.buffer = buffer;
    s.loop = true;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.value = gain;
    s.connect(f).connect(g).connect(to);
    s.start(0, rnd(buffer.duration));
    return { f, g };
  }

  around() {
    const { c } = this;
    this.far = c.createBiquadFilter();
    this.far.type = "lowpass";
    this.far.frequency.value = 12000;
    this.yard = c.createGain();
    this.far.connect(this.yard).connect(this.out);
    this.under = c.createGain();
    this.under.gain.value = 0;
    this.under.connect(this.out);
    this.loop(this.brown, "lowpass", 95, 0.7, 0.34, this.under);
    this.loop(this.brown, "bandpass", 310, 1.4, 0.05, this.under);
    this.loop(this.noise, "bandpass", 5200, 0.6, 0.0016, this.under);
    if (this.down) this.below(true);
    this.wind = this.loop(this.brown, "lowpass", 420, 0.4, 0.03, this.far);
    this.leaves = this.loop(this.noise, "bandpass", 3600, 0.5, 0.008, this.far);
    this.water = c.createGain();
    this.water.gain.value = 0;
    this.side = c.createStereoPanner();
    this.water.connect(this.side).connect(this.far);
    this.loop(this.noise, "bandpass", 1250, 0.9, 0.03, this.water);
    this.loop(this.noise, "bandpass", 520, 1.2, 0.05, this.water);
    this.choir = c.createGain();
    this.choir.gain.value = 0;
    this.choir.connect(this.far);
  }

  // bell crickets: a bright, quick trill that swells and fades, "riiin, riiin".
  // Three of them sing round after round of different length, so it never repeats
  crickets() {
    const { c } = this;
    this.singing = true;
    for (const [pitch, sec, gain, pan, off] of [
      [4180, 5.3, 1, -0.6, 0],
      [4310, 6.1, 0.7, 0.55, 0.7],
      [3960, 7.7, 0.45, 0.1, 1.9],
    ]) {
      const s = c.createBufferSource();
      const sr = c.sampleRate;
      s.buffer = this.fill(sec, (i) => {
        const t = i / sr;
        let v = 0;
        for (const at of [0.2, 1.75, 3.35]) {
          const u = (t - at - off * 0.2) / 1.25;
          if (u <= 0 || u >= 1) continue;
          const swell = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.7)), 1.6);
          const wing = Math.pow(0.5 + 0.5 * Math.sin(6.2832 * 27 * t), 2.2);
          v +=
            swell *
            wing *
            (Math.sin(6.2832 * pitch * t) +
              0.18 * Math.sin(6.2832 * pitch * 2 * t));
        }
        return v;
      });
      s.loop = true;
      const g = c.createGain();
      g.gain.value = 0.024 * gain;
      const p = c.createStereoPanner();
      p.pan.value = pan;
      s.connect(g).connect(p).connect(this.choir);
      s.start(0, off);
    }
  }

  /** Down in the hall: no wind and no birds, a hum, water behind the glass. */
  below(on) {
    this.down = on;
    if (!this.ready) return;
    const t = this.c.currentTime;
    this.yard.gain.setTargetAtTime(on ? 0 : 1, t, on ? 0.6 : 0.9);
    this.under.gain.setTargetAtTime(on ? 1 : 0, t, on ? 1.2 : 0.5);
    this.cave.gain.setTargetAtTime(on ? 0.85 : 0, t, 0.3);
  }

  /** How far the evening has come: birds fall silent, crickets begin. */
  evening(k) {
    this.eve = k;
    if (!this.ready) return;
    if (k > 0.35 && !this.singing) this.crickets();
    this.choir.gain.setTargetAtTime(
      clamp((k - 0.4) / 0.6, 0, 1),
      this.c.currentTime,
      0.8,
    );
  }

  // ---- building blocks

  // a burst of filtered noise that sweeps from one pitch to another
  hiss({
    from,
    to = from,
    q = 1,
    gain,
    at = 0,
    attack = 0.004,
    sec,
    type = "bandpass",
    air = 0,
    pan = 0,
  }) {
    const { c } = this;
    const t = c.currentTime + at;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + sec);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(1e-4, t + sec);
    s.connect(f).connect(g);
    this.send(g, pan, air);
    s.start(t, rnd(1), sec + 0.05);
  }

  tone({
    freq,
    to = freq,
    gain,
    at = 0,
    attack = 0.003,
    sec,
    type = "sine",
    air = 0,
    pan = 0,
    into = null,
  }) {
    const { c } = this;
    const t = c.currentTime + at;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to !== freq) o.frequency.exponentialRampToValueAtTime(to, t + sec);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(1e-4, t + sec);
    o.connect(g);
    if (into) g.connect(into);
    else this.send(g, pan, air);
    o.start(t);
    o.stop(t + sec + 0.05);
  }

  send(node, pan, air) {
    let last = node;
    if (pan) {
      const p = this.c.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      node.connect(p);
      last = p;
    }
    last.connect(this.out);
    if (air) {
      const a = this.c.createGain();
      a.gain.value = air;
      last.connect(a).connect(this.air);
    }
  }

  // a plucked string, worked out sample by sample once per pitch
  pluck(freq, gain, at = 0, into = this.music) {
    const { c } = this;
    this.strings ??= new Map();
    const key = Math.round(freq * 10);
    if (!this.strings.has(key)) {
      const sr = c.sampleRate;
      const n = Math.max(2, Math.round(sr / freq));
      const line = new Float32Array(n);
      for (let i = 0; i < n; i++)
        line[i] = rnd(1, -1) * (1 - Math.abs((2 * i) / n - 1) * 0.35);
      // plucked near the end, and with something soft
      for (let k = 0; k < 2; k++)
        for (let i = 1; i < n; i++)
          line[i] = line[i] * 0.55 + line[i - 1] * 0.45;
      const keep = Math.pow(0.001, 1 / (freq * 3.4));
      let last = 0;
      this.strings.set(
        key,
        this.fill(3.6, (i, total) => {
          const k = i % n;
          const v = line[k];
          line[k] = keep * (0.5 * v + 0.5 * line[(k + 1) % n]);
          last += (v - last) * 0.72;
          return last * (i > total - 4000 ? (total - i) / 4000 : 1);
        }),
      );
    }
    const s = c.createBufferSource();
    s.buffer = this.strings.get(key);
    const g = c.createGain();
    g.gain.value = gain;
    s.connect(g).connect(into);
    s.start(c.currentTime + at);
  }

  // ---- what he does

  step(kind, speed, foot) {
    if (!this.ready) return;
    const v =
      clamp(0.35 + speed / 7, 0.4, 1.25) *
      rnd(1.15, 0.87) *
      (UNDERFOOT[kind] ?? 2.6);
    const pan = foot ? 0.12 : -0.12;
    if (kind === "wood") {
      this.tone({
        freq: rnd(150, 128),
        to: 92,
        gain: 0.13 * v,
        sec: 0.11,
        pan,
        air: 0.15,
      });
      this.tone({
        freq: rnd(330, 290),
        to: 240,
        gain: 0.035 * v,
        sec: 0.07,
        pan,
      });
      this.hiss({ from: 900, to: 380, q: 0.8, gain: 0.05 * v, sec: 0.05, pan });
    } else if (kind === "stone") {
      this.tone({
        freq: rnd(120, 100),
        to: 70,
        gain: 0.07 * v,
        sec: 0.06,
        pan,
      });
      this.hiss({
        from: 2600,
        to: 900,
        q: 0.7,
        gain: 0.06 * v,
        sec: 0.05,
        pan,
      });
    } else if (kind === "gravel") {
      for (let i = 0; i < 7; i++)
        this.hiss({
          from: rnd(5200, 1800),
          q: 2.2,
          gain: 0.05 * v * rnd(1, 0.3),
          at: i * rnd(0.016, 0.006),
          sec: 0.03,
          pan,
        });
      this.hiss({ from: 700, to: 300, q: 0.7, gain: 0.05 * v, sec: 0.06, pan });
    } else {
      this.hiss({
        from: rnd(2100, 1500),
        to: 700,
        q: 0.6,
        gain: 0.035 * v,
        attack: 0.018,
        sec: 0.12,
        pan,
      });
      this.tone({ freq: 88, to: 60, gain: 0.045 * v, sec: 0.06, pan });
    }
  }

  land(kind) {
    this.step(kind, 9, 0);
    this.step(kind, 7, 1);
  }

  draw() {
    if (!this.ready) return;
    this.hiss({
      from: 2400,
      to: 7200,
      q: 3,
      gain: 0.322,
      attack: 0.09,
      sec: 0.42,
      air: 0.5,
    });
    for (const [f, g] of [
      [3150, 0.02],
      [4720, 0.014],
      [6380, 0.009],
    ])
      this.tone({
        freq: f,
        gain: g,
        at: 0.1,
        attack: 0.02,
        sec: 0.9,
        air: 0.7,
      });
  }

  sheathe() {
    if (!this.ready) return;
    this.hiss({
      from: 5200,
      to: 1700,
      q: 2,
      gain: 0.105,
      attack: 0.05,
      sec: 0.34,
      air: 0.3,
    });
    this.tone({ freq: 240, to: 170, gain: 0.189, at: 0.3, sec: 0.07 });
    this.hiss({ from: 2600, to: 900, q: 1, gain: 0.147, at: 0.3, sec: 0.04 });
  }

  swing() {
    if (this.ready)
      this.hiss({
        from: 420,
        to: 1900,
        q: 1.1,
        gain: 0.6,
        attack: 0.07,
        sec: 0.22,
        air: 0.2,
      });
  }

  /** Heavy cloth swung round his shoulders. small: only the hood. */
  cloth(small = false) {
    if (!this.ready) return;
    const k = small ? 0.55 : 1;
    this.hiss({
      from: 420,
      to: 1500,
      q: 0.6,
      gain: 0.16 * k,
      attack: 0.07,
      sec: small ? 0.24 : 0.42,
      air: 0.12,
    });
    this.hiss({
      from: 2400,
      to: 700,
      q: 0.5,
      gain: 0.05 * k,
      at: 0.05,
      attack: 0.05,
      sec: 0.3,
    });
    for (const [at, gain] of small
      ? [[0.1, 0.08]]
      : [
          [0.16, 0.12],
          [0.27, 0.09],
          [0.41, 0.05],
        ])
      this.hiss({
        from: 300,
        to: 160,
        q: 0.9,
        gain,
        at,
        attack: 0.012,
        sec: 0.09,
      });
  }

  /** The blade goes through bamboo. at: seconds from now, pitch: 1 as it is. */
  chop(at = 0, pitch = 1) {
    if (!this.ready) return;
    this.hiss({
      from: 4200,
      to: 1300,
      q: 0.7,
      gain: 0.4,
      at,
      sec: 0.06,
      air: 0.4,
    });
    const f = rnd(470, 380) * pitch;
    this.tone({
      freq: f,
      to: f * 0.86,
      gain: 0.25,
      at,
      sec: 0.13,
      type: "triangle",
      air: 0.4,
    });
    this.tone({
      freq: f * 2.35,
      to: f * 2,
      gain: 0.08,
      at,
      sec: 0.08,
      air: 0.4,
    });
  }

  /** The next key of a row was right: a string, each one higher. */
  key(i) {
    if (!this.ready) return;
    const steps = [0, 2, 3, 7, 8, 12, 14, 15, 19, 20, 24];
    this.pluck(220 * 2 ** (steps[Math.min(i, 10)] / 12), 0.42, 0, this.out);
    this.tone({ freq: 1250, to: 900, gain: 0.05, sec: 0.03 });
  }

  /** It was wrong, or too late. */
  slip() {
    if (!this.ready) return;
    this.tone({ freq: 146, to: 110, gain: 0.26, sec: 0.34, type: "triangle" });
    this.tone({ freq: 155, to: 114, gain: 0.2, sec: 0.3, type: "triangle" });
  }

  /** Something small goes into the water, or out of it. k: how big. */
  plop(k = 1) {
    if (!this.ready) return;
    this.tone({
      freq: 190 + 60 * k,
      to: 620 + 240 * k,
      gain: 0.2 * k,
      attack: 0.012,
      sec: 0.11,
      air: 0.3,
    });
    this.tone({ freq: 420, to: 900, gain: 0.05 * k, at: 0.07, sec: 0.07 });
    this.hiss({ from: 1500, to: 700, q: 0.9, gain: 0.05 * k, sec: 0.12 });
  }

  /** Something big does, with its tail. */
  splash(k = 1) {
    if (!this.ready) return;
    this.hiss({
      from: 2400,
      to: 500,
      q: 0.45,
      gain: 0.34 * k,
      attack: 0.018,
      sec: 0.5,
      air: 0.35,
    });
    this.hiss({ from: 700, to: 260, q: 0.6, gain: 0.22 * k, sec: 0.28 });
    for (let i = 0; i < 6; i++)
      this.tone({
        freq: rnd(900, 380),
        to: rnd(1500, 900),
        gain: 0.03 * k,
        at: 0.12 + i * rnd(0.09, 0.05),
        attack: 0.008,
        sec: 0.06,
        air: 0.3,
      });
  }

  /** The rod under load. k: how much of it is left, 0 to 1. */
  creak(k) {
    if (!this.ready) return;
    const f = 130 + 260 * k + rnd(12);
    this.tone({
      freq: f,
      to: f * 1.12,
      gain: 0.07,
      sec: 0.05,
      type: "sawtooth",
    });
    this.hiss({
      from: 2600 + 1800 * k,
      to: 1900,
      q: 3,
      gain: 0.05 + 0.06 * k,
      sec: 0.05,
    });
  }

  /** The line breaks. */
  snap() {
    if (!this.ready) return;
    this.tone({ freq: 1500, to: 260, gain: 0.2, sec: 0.09, type: "triangle" });
    this.hiss({
      from: 6000,
      to: 1800,
      q: 0.6,
      gain: 0.22,
      sec: 0.06,
      air: 0.3,
    });
    this.pluck(98, 0.25, 0.03, this.out);
  }

  /** Straw, or paper, in a hurry. */
  rustle() {
    if (!this.ready) return;
    for (let k = 0; k < 5; k++)
      this.hiss({
        from: rnd(5200, 3200),
        to: rnd(2600, 1500),
        q: 0.6,
        gain: 0.11 * rnd(1, 0.5),
        at: k * 0.035 + rnd(0.02),
        attack: 0.01,
        sec: rnd(0.16, 0.08),
        air: 0.1,
      });
  }

  /** A piece of bamboo comes down. */
  knock(hard = 1) {
    if (!this.ready) return;
    const f = rnd(640, 420);
    this.tone({
      freq: f,
      to: f * 0.9,
      gain: 0.22 * hard,
      sec: 0.1,
      type: "triangle",
      air: 0.35,
    });
    this.hiss({ from: 1500, to: 500, q: 0.8, gain: 0.16 * hard, sec: 0.05 });
  }

  /** The shrine's bell: a ball in a brass shell, shaken by its rope. */
  bell(pan = 0) {
    if (!this.ready) return;
    for (let i = 0; i < 11; i++) {
      const at = i * 0.095 + rnd(0.03);
      const g = 0.15 * Math.pow(0.86, i) * rnd(1.2, 0.8);
      for (const [f, k, sec] of [
        [1180, 1, 0.5],
        [1870, 0.7, 0.42],
        [2640, 0.55, 0.3],
        [3910, 0.35, 0.2],
        [5230, 0.2, 0.12],
      ])
        this.tone({
          freq: f * rnd(1.006, 0.994),
          gain: g * k,
          at,
          sec,
          air: 0.7,
          pan,
        });
    }
  }

  // ---- the lift

  /** The folding gate runs along its rail, open or shut, and catches. */
  gate(sec = 0.7) {
    if (!this.ready) return;
    const n = 9;
    for (let i = 0; i < n; i++)
      this.hiss({
        from: rnd(3400, 2300),
        to: 1500,
        q: 3.5,
        gain: 0.09 * rnd(1.1, 0.6),
        at: (i / n) * sec * 0.92,
        sec: 0.05,
        air: 0.3,
      });
    this.clank(sec, 0.8);
  }

  /** Iron on iron. */
  clank(at = 0, k = 1) {
    if (!this.ready) return;
    this.tone({ freq: 92, to: 60, gain: 0.3 * k, at, sec: 0.16, air: 0.4 });
    for (const [f, g, sec] of [
      [410, 0.1, 0.22],
      [987, 0.07, 0.3],
      [1740, 0.045, 0.2],
      [2930, 0.03, 0.12],
    ])
      this.tone({ freq: f * rnd(1.03, 0.97), gain: g * k, at, sec, air: 0.6 });
    this.hiss({ from: 2600, to: 800, q: 0.8, gain: 0.16 * k, at, sec: 0.05 });
  }

  /** The winch, for so many seconds: a low drone, and the chain over its wheel. */
  winch(sec) {
    if (!this.ready) return;
    const { c } = this;
    const t = c.currentTime;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1, t + 0.35);
    g.gain.setValueAtTime(1, t + Math.max(0.4, sec - 0.45));
    g.gain.linearRampToValueAtTime(0, t + sec);
    const low = c.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 420;
    for (const [f, k] of [
      [48.5, 0.11],
      [72.9, 0.06],
      [97.4, 0.045],
    ]) {
      const o = c.createOscillator();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(f * 0.7, t);
      o.frequency.linearRampToValueAtTime(f, t + 0.6);
      o.frequency.setValueAtTime(f, t + Math.max(0.6, sec - 0.5));
      o.frequency.linearRampToValueAtTime(f * 0.6, t + sec);
      const v = c.createGain();
      v.gain.value = k;
      o.connect(v).connect(low);
      o.start(t);
      o.stop(t + sec + 0.1);
    }
    low.connect(g);
    this.send(g, 0, 0.35);
    for (let at = 0.25; at < sec - 0.2; at += 0.118)
      this.hiss({
        from: rnd(3100, 2500),
        to: 1700,
        q: 5,
        gain: 0.05 * rnd(1.1, 0.7),
        at,
        sec: 0.03,
        air: 0.25,
      });
  }

  // ---- what the computer calls up

  /** Rain, 0 to 1: on the leaves, on the water, on the roofs. */
  rain(k) {
    if (!this.ready || (k < 0.004 && !this.wet)) return;
    this.wet ??= (() => {
      const g = this.c.createGain();
      g.gain.value = 0;
      g.connect(this.far);
      this.loop(this.noise, "bandpass", 5400, 0.35, 0.1, g);
      this.loop(this.noise, "bandpass", 1500, 0.5, 0.055, g);
      this.loop(this.brown, "lowpass", 380, 0.5, 0.16, g);
      return g;
    })();
    this.wet.gain.setTargetAtTime(k < 0.004 ? 0 : k, this.c.currentTime, 0.4);
  }

  /** The wind that carries a storm of petals. */
  storm(k) {
    if (!this.ready || (k < 0.004 && !this.blown)) return;
    this.blown ??= (() => {
      const g = this.c.createGain();
      g.gain.value = 0;
      g.connect(this.far);
      const low = this.loop(this.brown, "bandpass", 420, 0.6, 0.42, g);
      this.loop(this.noise, "bandpass", 2900, 0.5, 0.03, g);
      return { g, low };
    })();
    const t = this.c.currentTime;
    this.blown.g.gain.setTargetAtTime(k < 0.004 ? 0 : k, t, 0.4);
    this.blown.low.f.frequency.setTargetAtTime(
      380 + 260 * Math.sin(t * 0.9) * k,
      t,
      0.5,
    );
  }

  /** A rocket goes up, bursts a second later, and crackles. */
  rocket(pan = 0) {
    if (!this.ready) return;
    this.tone({
      freq: rnd(620, 520),
      to: rnd(1700, 1300),
      gain: 0.02,
      attack: 0.2,
      sec: 1,
      pan,
      air: 0.5,
    });
    this.hiss({
      from: 900,
      to: 3200,
      q: 1.4,
      gain: 0.05,
      attack: 0.3,
      sec: 1,
      pan,
      air: 0.4,
    });
    // it's far off: the bang comes after the light
    const at = 1.22;
    this.tone({ freq: 96, to: 38, gain: 0.42, at, sec: 0.55, pan, air: 0.9 });
    this.hiss({
      from: 700,
      to: 120,
      q: 0.5,
      gain: 0.42,
      at,
      sec: 0.5,
      pan,
      air: 0.9,
    });
    for (let i = 0; i < 16; i++)
      this.hiss({
        from: rnd(6800, 3600),
        q: 2,
        gain: 0.035 * rnd(1, 0.3),
        at: at + 0.45 + rnd(1.2),
        sec: 0.025,
        pan,
        air: 0.5,
      });
  }

  /** Lanterns let go of the water. */
  rise() {
    if (!this.ready) return;
    [294, 330, 440, 494, 587, 659].forEach((f, i) =>
      this.pluck(f, 0.13, 0.2 + i * 0.34),
    );
  }

  // ---- in the smithy

  /** The fire, 0 to 1: it breathes and crackles. */
  fire(k) {
    if (!this.ready || (k < 0.004 && !this.embers)) return;
    this.embers ??= (() => {
      const g = this.c.createGain();
      g.gain.value = 0;
      g.connect(this.out);
      this.loop(this.brown, "lowpass", 210, 0.6, 0.3, g);
      this.loop(this.noise, "bandpass", 900, 0.4, 0.012, g);
      return g;
    })();
    this.embers.gain.setTargetAtTime(k * 0.45, this.c.currentTime, 0.25);
    if (k > 0 && Math.random() < 0.14 * k)
      this.hiss({
        from: rnd(5200, 1800),
        q: 3,
        gain: 0.09 * rnd(1, 0.2) * k,
        sec: rnd(0.03, 0.008),
      });
  }

  /** The tongs close on the steel. */
  tong() {
    if (!this.ready) return;
    for (const [f, g, sec] of [
      [1180, 0.06, 0.12],
      [2230, 0.04, 0.16],
      [3710, 0.02, 0.1],
    ])
      this.tone({ freq: f * rnd(1.03, 0.97), gain: g, sec, air: 0.25 });
    this.hiss({ from: 2200, to: 700, q: 0.7, gain: 0.14, sec: 0.12, air: 0.2 });
  }

  /** Hammer on steel on the anvil. true_: it was hit as it should be, and rings. */
  anvil(k, true_) {
    if (!this.ready) return;
    this.tone({ freq: 150, to: 70, gain: 0.34 * k, sec: 0.1 });
    this.hiss({
      from: 3400,
      to: 900,
      q: 0.7,
      gain: 0.3 * k,
      sec: 0.045,
      air: 0.2,
    });
    const base = true_ ? 1046 : 612;
    for (const [f, g, sec] of true_
      ? [
          [1, 0.13, 0.9],
          [2.42, 0.08, 0.6],
          [3.87, 0.05, 0.42],
          [5.3, 0.03, 0.25],
        ]
      : [
          [1, 0.1, 0.12],
          [1.73, 0.06, 0.08],
        ])
      this.tone({
        freq: base * f * rnd(1.012, 0.988),
        gain: g * k,
        sec,
        air: 0.45,
      });
  }

  /** Hot steel goes into the water. */
  quench(k) {
    if (!this.ready) return;
    this.hiss({
      from: 7200,
      to: 2600,
      q: 0.3,
      gain: 0.34 * k,
      attack: 0.03,
      sec: 1.9,
      air: 0.3,
    });
    this.hiss({
      from: 900,
      to: 300,
      q: 0.6,
      gain: 0.26 * k,
      attack: 0.02,
      sec: 1.1,
    });
    for (let i = 0; i < 14; i++)
      this.tone({
        freq: rnd(620, 180),
        to: rnd(1000, 400),
        gain: 0.028 * k,
        at: rnd(1.4),
        attack: 0.006,
        sec: 0.05,
      });
    this.tone({
      freq: 2900,
      to: 2100,
      gain: 0.02 * k,
      at: 0.02,
      sec: 0.5,
      air: 0.4,
    });
  }

  /** The light runs along the finished edge. */
  shine() {
    if (!this.ready) return;
    [1318, 1976, 2637, 3951].forEach((f, i) =>
      this.tone({
        freq: f,
        gain: 0.05 / (1 + i * 0.4),
        at: 0.25 + i * 0.07,
        attack: 0.02,
        sec: 2.2 - i * 0.3,
        air: 0.9,
      }),
    );
    this.pluck(196, 0.16, 0.3);
    this.pluck(294, 0.13, 0.55);
    this.pluck(440, 0.12, 0.85);
  }

  /** A string of the koto, close by. */
  koto(freq, gain) {
    if (!this.ready) return;
    this.hiss({ from: 4200, to: 2400, q: 1.6, gain: 0.05, sec: 0.02 });
    this.pluck(freq, gain);
    this.tone({
      freq: freq * 2.004,
      gain: 0.018,
      attack: 0.004,
      sec: 0.7,
      air: 0.5,
    });
  }

  /** The potter's wheel, 0 to 1: a low hum, and wet clay under his hands. */
  wheel(k) {
    if (!this.ready || (k < 0.004 && !this.turning)) return;
    this.turning ??= (() => {
      const g = this.c.createGain();
      g.gain.value = 0;
      g.connect(this.out);
      const low = this.loop(this.brown, "bandpass", 92, 2.5, 0.5, g);
      this.loop(this.noise, "bandpass", 640, 0.8, 0.018, g);
      return { g, low };
    })();
    const t = this.c.currentTime;
    this.turning.g.gain.setTargetAtTime(k * 0.42, t, 0.2);
    this.turning.low.f.frequency.setTargetAtTime(60 + 40 * k, t, 0.3);
  }

  // ---- the arcade machines: square waves and a tune of their own

  /** what: jump, cut, coin, hit, end. n: which coin in a row. */
  bleep(what, n = 0) {
    if (!this.ready) return;
    const o = { type: "square", air: 0.12 };
    if (what === "jump")
      this.tone({ ...o, freq: 210, to: 620, gain: 0.05, sec: 0.13 });
    else if (what === "cut")
      this.hiss({
        from: 5200,
        to: 1400,
        q: 0.8,
        gain: 0.12,
        sec: 0.09,
        air: 0.1,
      });
    else if (what === "coin") {
      const f =
        660 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19][Math.min(8, n)] / 12);
      this.tone({ ...o, freq: f, gain: 0.04, sec: 0.06 });
      this.tone({ ...o, freq: f * 1.5, gain: 0.04, at: 0.055, sec: 0.12 });
    } else if (what === "hit") {
      this.tone({ ...o, freq: 420, to: 90, gain: 0.07, sec: 0.12 });
      this.hiss({ from: 2400, to: 500, q: 0.6, gain: 0.16, sec: 0.1 });
    } else {
      [440, 370, 311, 220].forEach((f, i) =>
        this.tone({
          ...o,
          freq: f,
          to: f * 0.97,
          gain: 0.055,
          at: i * 0.11,
          sec: 0.16,
        }),
      );
      this.hiss({ from: 900, to: 160, q: 0.5, gain: 0.2, at: 0.02, sec: 0.4 });
    }
  }

  /** One sixteenth of a machine's tune. i: which machine, n: 0 to 63. */
  chip(i, n) {
    if (!this.ready) return;
    const f = (k) => 110 * 2 ** (k / 12);
    const bar = n >> 4;
    const o = { type: "square", air: 0.1 };
    if (i === 0) {
      // over the roofs: a bass that runs, and few notes on top
      const root = [0, 0, -4, -2][bar];
      if (n % 2 === 0)
        this.tone({
          ...o,
          freq: f(root + (n % 4 ? 12 : 0)),
          gain: 0.028,
          sec: 0.09,
        });
      const lead = LEAD[n];
      if (lead !== null)
        this.tone({ ...o, freq: f(lead + 12), gain: 0.02, sec: 0.17 });
      if (n % 8 === 4)
        this.hiss({ from: 3000, to: 900, q: 0.6, gain: 0.05, sec: 0.06 });
      if (n % 8 === 0) this.tone({ freq: 120, to: 45, gain: 0.12, sec: 0.08 });
      return;
    }
    // in the pond: slow, five notes
    const root = [0, -5, -3, -7][bar];
    if (n % 8 === 0)
      this.tone({
        type: "triangle",
        freq: f(root),
        gain: 0.07,
        sec: 0.7,
        air: 0.4,
      });
    const line = LINE[n];
    if (line !== null)
      this.tone({
        type: "triangle",
        freq: f(line),
        gain: 0.05,
        sec: 0.5,
        attack: 0.01,
        air: 0.5,
      });
  }

  // ---- at the table with the kits

  /** Pliers take a part out of its frame. */
  snip() {
    if (!this.ready) return;
    for (const at of [0, 0.055]) {
      this.tone({
        freq: rnd(3300, 2700),
        to: 1500,
        gain: 0.09,
        at,
        sec: 0.03,
        type: "triangle",
      });
      this.hiss({
        from: 5200,
        to: 2600,
        q: 1.2,
        gain: 0.16,
        at,
        sec: 0.03,
        air: 0.15,
      });
    }
  }

  /** A part clicks onto the rest. k: how far it's built, 0 to 1. */
  click(k = 0) {
    if (!this.ready) return;
    this.tone({ freq: 210 - 60 * k, to: 90, gain: 0.26, sec: 0.07, air: 0.15 });
    this.tone({
      freq: 1250 + 500 * k,
      to: 900,
      gain: 0.12,
      sec: 0.035,
      type: "square",
    });
    this.hiss({
      from: 4200,
      to: 1300,
      q: 0.9,
      gain: 0.24,
      sec: 0.04,
      air: 0.2,
    });
    // and one tone more of the scale each time
    const scale = [0, 3, 5, 7, 10, 12, 15, 17, 19];
    this.pluck(
      196 * 2 ** (scale[Math.round(k * 8)] / 12),
      0.16,
      0.03,
      this.out,
    );
  }

  /** That one doesn't fit. */
  nope() {
    if (!this.ready) return;
    for (const at of [0, 0.09]) {
      this.tone({
        freq: 170,
        to: 120,
        gain: 0.16,
        at,
        sec: 0.07,
        type: "square",
      });
      this.hiss({ from: 900, to: 500, q: 1, gain: 0.12, at, sec: 0.04 });
    }
  }

  /** Its eyes light up. */
  power() {
    if (!this.ready) return;
    this.hiss({ from: 5200, to: 7000, q: 3, gain: 0.07, sec: 0.05 });
    this.hiss({ from: 5200, to: 7000, q: 3, gain: 0.07, at: 0.14, sec: 0.05 });
    for (const [f, to, g, at, attack, sec] of [
      [70, 140, 0.2, 0, 0.35, 1.6],
      [140, 281, 0.08, 0.05, 0.4, 1.5],
      [420, 1260, 0.035, 0.1, 0.45, 1.1],
    ])
      this.tone({
        freq: f,
        to,
        gain: g,
        at,
        attack,
        sec,
        type: "sawtooth",
        air: 0.5,
      });
    for (const [f, at] of [
      [392, 0.62],
      [587.3, 0.7],
      [880, 0.78],
    ])
      this.tone({ freq: f, gain: 0.09, at, attack: 0.01, sec: 1.8, air: 0.8 });
  }

  /** A row of lamps goes on. i: which one; the last is the window. */
  lamps(i) {
    if (!this.ready) return;
    if (i > 4) {
      // the deep lights up: something opens, far down
      for (const [f, g, attack, sec] of [
        [55, 0.3, 0.9, 5.5],
        [82.4, 0.16, 1.3, 5],
        [110, 0.1, 1.6, 5],
        [164.8, 0.05, 2, 4.4],
      ])
        this.tone({ freq: f, gain: g, attack, sec, air: 0.9 });
      this.hiss({
        from: 180,
        to: 700,
        q: 0.6,
        gain: 0.2,
        attack: 1.2,
        sec: 3.4,
        air: 0.6,
      });
      return;
    }
    this.clank(0, 0.55 + 0.12 * i);
    this.tone({
      freq: 118,
      to: 112,
      gain: 0.05,
      at: 0.05,
      attack: 0.02,
      sec: 0.5,
      type: "sawtooth",
      air: 0.5,
    });
  }

  /** The stamp comes down on the page. */
  stamp() {
    if (!this.ready) return;
    this.tone({ freq: 130, to: 62, gain: 0.47, sec: 0.16, air: 0.15 });
    this.hiss({ from: 900, to: 260, q: 0.6, gain: 0.25, sec: 0.07 });
    this.hiss({
      from: 3000,
      to: 1800,
      q: 0.8,
      gain: 0.18,
      at: 0.22,
      attack: 0.03,
      sec: 0.12,
    });
  }

  page() {
    if (this.ready)
      this.hiss({
        from: 1500,
        to: 4600,
        q: 0.6,
        gain: 0.21,
        attack: 0.05,
        sec: 0.26,
      });
  }

  tick() {
    if (this.ready)
      this.tone({
        freq: 820,
        to: 620,
        gain: 0.09,
        sec: 0.04,
        type: "triangle",
      });
  }

  /** The wind that shows the way. */
  gust() {
    if (!this.ready) return;
    this.hiss({
      from: 380,
      to: 900,
      q: 0.5,
      gain: 0.304,
      attack: 0.7,
      sec: 2.6,
      air: 0.4,
    });
    this.hiss({
      from: 2600,
      to: 4200,
      q: 0.6,
      gain: 0.057,
      attack: 0.9,
      sec: 2.4,
    });
  }

  /** Three rising notes for something found; more for the full book. */
  found(all = false) {
    if (!this.ready) return;
    const list = all
      ? [293.7, 329.6, 440, 493.9, 587.3, 659.3, 880]
      : [440, 493.9, 659.3];
    list.forEach((f, i) => this.pluck(f, 0.34, 0.12 + i * (all ? 0.26 : 0.17)));
    if (all) this.gong();
  }

  gong() {
    for (const [f, g, s] of [
      [98, 0.3, 7],
      [147.6, 0.12, 6],
      [196.9, 0.14, 5],
      [263, 0.06, 4],
      [412, 0.04, 2.6],
    ])
      this.tone({ freq: f, gain: g, sec: s, attack: 0.012, air: 0.6 });
  }

  /** The song for the end of the day: eight slow bars on the strings. */
  evensong() {
    if (!this.ready) return;
    const beat = 1.06;
    const from = 1.6;
    const D3 = 146.83;
    const note = (steps) => D3 * Math.pow(2, steps / 12);
    // [beat, steps above the low D, how loud]
    const song = [
      [0, 19, 1],
      [1, 21, 0.8],
      [1.5, 24, 1],
      [4, 28, 1],
      [5.5, 26, 0.75],
      [6, 24, 0.85],
      [7, 21, 0.8],
      [8, 19, 0.9],
      [9, 21, 0.75],
      [9.5, 24, 0.85],
      [10, 26, 1],
      [12, 26, 0.7],
      [12.5, 24, 0.75],
      [13, 21, 0.8],
      [14, 19, 0.95],
      [16, 16, 0.8],
      [17, 19, 0.85],
      [18, 21, 0.9],
      [19, 24, 0.95],
      [20, 26, 0.9],
      [21, 28, 1],
      [22, 31, 1.05],
      [24, 28, 0.9],
      [25, 26, 0.85],
      [26, 24, 0.85],
      [27, 21, 0.75],
      [28, 24, 1],
      [30, 12, 0.6],
      [30.5, 16, 0.5],
      [31, 19, 0.5],
      [31.5, 24, 0.55],
    ];
    const low = [
      [0, 0],
      [2, 7],
      [4, -3],
      [6, 4],
      [8, -7],
      [10, 0],
      [12, -5],
      [14, 2],
      [16, 0],
      [18, 7],
      [20, -3],
      [22, 4],
      [24, -7],
      [26, 0],
      [28, 0],
    ];
    for (const [b, n, g] of song)
      this.pluck(note(n), 0.66 * g, from + b * beat + rnd(0.018));
    for (const [b, n] of low) this.pluck(note(n), 0.52, from + b * beat);
    // breath under the strings: one long chord for every bar
    [
      [0, 7, 16],
      [-3, 4, 12],
      [-7, 0, 9],
      [-5, 2, 11],
      [0, 7, 16],
      [-3, 4, 12],
      [-7, 0, 9],
      [0, 7, 12],
    ].forEach((chord, bar) => {
      for (const n of chord)
        this.tone({
          freq: note(n),
          gain: 0.045,
          at: from + bar * 4 * beat,
          attack: 1.9,
          sec: 5.8,
          type: "triangle",
          air: 0.8,
        });
    });
    this.next.note = this.c.currentTime + from + 40;
  }

  count(go) {
    if (this.ready)
      this.tone({
        freq: go ? 880 : 587,
        gain: 0.18,
        sec: go ? 0.5 : 0.16,
        type: "triangle",
        air: 0.4,
      });
  }

  // ---- what comes and goes by itself

  // a bush warbler, the bird of spring: one long whistle, then a quick turn
  warbler() {
    const pan = rnd(0.9, -0.9);
    const g = rnd(0.07, 0.036);
    const f = rnd(1950, 1750);
    this.tone({
      freq: f,
      to: f * 1.012,
      gain: g,
      attack: 0.35,
      sec: 1.15,
      air: 1.6,
      pan,
    });
    this.tone({
      freq: f * 1.55,
      to: f * 2.1,
      gain: g * 1.3,
      at: 1.12,
      attack: 0.02,
      sec: 0.11,
      air: 1.6,
      pan,
    });
    this.tone({
      freq: f * 1.35,
      to: f * 1.12,
      gain: g * 1.3,
      at: 1.24,
      attack: 0.015,
      sec: 0.12,
      air: 1.6,
      pan,
    });
    this.tone({
      freq: f * 2.0,
      to: f * 1.25,
      gain: g * 1.2,
      at: 1.38,
      attack: 0.02,
      sec: 0.24,
      air: 1.6,
      pan,
    });
  }

  sparrow() {
    const pan = rnd(1, -1);
    const n = 2 + Math.floor(rnd(4));
    let at = 0;
    for (let i = 0; i < n; i++) {
      const f = rnd(5200, 3900);
      this.tone({
        freq: f,
        to: f * rnd(0.86, 0.72),
        gain: rnd(0.045, 0.02),
        at,
        attack: 0.008,
        sec: 0.07,
        air: 1.2,
        pan,
      });
      at += rnd(0.22, 0.1);
    }
  }

  // a few notes of an old five-note scale, with a lot of silence
  phrase() {
    const scale = [
      146.8, 155.6, 196, 220, 233.1, 293.7, 311.1, 392, 440, 466.2,
    ];
    let k = Math.floor(rnd(scale.length - 3, 1));
    let at = 0;
    const n = 1 + Math.floor(rnd(4));
    for (let i = 0; i < n; i++) {
      this.pluck(scale[k], rnd(0.3, 0.18), at);
      if (rnd() < 0.18)
        this.pluck(scale[Math.max(0, k - 3)] / 2, 0.19, at + 0.02);
      k = clamp(k + Math.round(rnd(2.6, -2.6)), 0, scale.length - 1);
      at += [0.42, 0.63, 0.84, 1.26][Math.floor(rnd(4))];
    }
    return at;
  }

  /**
   * Once a frame.
   * @param water  metres to the pond
   * @param side   where the pond is, -1 left to 1 right
   */
  update({ water, side, speed }) {
    if (!this.ready || this.c.state === "suspended") return;
    const t = this.c.currentTime;
    if (this.down) return this.drip(t);
    const blow = 0.5 + 0.3 * Math.sin(t * 0.23) + 0.2 * Math.sin(t * 0.61 + 1);
    this.wind.g.gain.setTargetAtTime(
      0.014 + 0.028 * blow + 0.0022 * speed,
      t,
      0.4,
    );
    this.wind.f.frequency.setTargetAtTime(
      300 + 260 * blow + 40 * speed,
      t,
      0.4,
    );
    this.leaves.g.gain.setTargetAtTime(0.003 + 0.012 * blow * blow, t, 0.5);
    this.water.gain.setTargetAtTime(clamp(1 - water / 9, 0, 1) ** 2, t, 0.2);
    this.side.pan.setTargetAtTime(clamp(side, -0.8, 0.8), t, 0.2);
    if (t > this.next.bird) {
      if ((this.eve ?? 0) > 0.3) {
        // no birds after sunset
      } else if (rnd() < 0.42) this.warbler();
      else this.sparrow();
      this.next.bird = t + rnd(15, 5);
    }
    if (t > this.next.note) this.next.note = t + this.phrase() + rnd(15, 6);
    if (t > this.next.drip) {
      if (water < 7) {
        const f = rnd(1500, 700);
        this.tone({
          freq: f,
          to: f * 1.7,
          gain: 0.05 * (1 - water / 7),
          sec: 0.07,
          air: 0.5,
          pan: clamp(side, -0.8, 0.8),
        });
      }
      this.next.drip = t + rnd(2.4, 0.25);
    }
  }

  // what one hears down there now and then: a drop, and iron that settles
  drip(t) {
    if (t < this.next.drip) return;
    this.next.drip = t + rnd(6.5, 1.2);
    const pan = rnd(0.8, -0.8);
    if (rnd() < 0.8) {
      const f = rnd(1300, 620);
      this.tone({
        freq: f,
        to: f * 1.8,
        gain: 0.035,
        sec: 0.08,
        air: 1.6,
        pan,
      });
    } else
      this.tone({
        freq: rnd(210, 120),
        to: 90,
        gain: 0.03,
        attack: 0.05,
        sec: 0.7,
        type: "triangle",
        air: 1.4,
        pan,
      });
  }

  dispose() {
    if (this.ready) void this.c.close?.();
    this.ready = false;
  }
}
