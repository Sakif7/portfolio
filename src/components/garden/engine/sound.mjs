// The sounds of the garden: recordings of real things, all of them free of
// rights (the README says where they come from). They lie cut and packed in
// four files; each one knows how loud it is, so everything below can say how
// loud it should be, in decibels.
import { read } from "./load.mjs";

const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const db = (x) => 10 ** (x / 20);

const PACKS = ["garden", "hall", "smithy", "wishes"];
/** Those that are only fetched when they are wanted: the duels'. */
const LATER = new Set();
/** What the page's meta file calls the loops; the rest plays once. */
const EDGE = 0.1;
/** How loud a step is on each ground, at a walk. */
const UNDERFOOT = { grass: -31, gravel: -29, stone: -29, wood: -28 };
/** The two tunes of the arcade machines. */
const TUNES = ["tune0", "tune1"];

const clamp01 = (x) => Math.max(0, Math.min(1, x));

export class Sound {
  /**
   * @param make  makes the audio context; another one for tests
   * @param base  the folder of the garden's files
   */
  constructor({
    base = "/garden/",
    make = () => new AudioContext({ latencyHint: "interactive" }),
    get = read,
  } = {}) {
    Object.assign(this, { base, make, get });
    this.level = { all: 0.9, music: 1 };
    this.on = true;
    this.ready = false;
    this.takes = {};
    this.beds = [];
    this.last = {};
  }

  /** Browsers allow sound only after a click or a key. */
  start() {
    if (this.ready) {
      void this.c.resume?.();
      return;
    }
    const c = (this.c = this.make());
    this.ready = true;
    this.out = this.gain(0);
    // it lifts what is quiet and holds back the hard hits; what still comes
    // through goes softly round the corner instead of crackling
    const even = c.createDynamicsCompressor();
    even.threshold.value = -23;
    even.knee.value = 16;
    even.ratio.value = 3.2;
    even.attack.value = 0.004;
    even.release.value = 0.24;
    const round = c.createWaveShaper();
    round.curve = Float32Array.from({ length: 1025 }, (_, i) => {
      const x = i / 512 - 1;
      const a = Math.abs(x);
      return (
        Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.34 * Math.tanh((a - 0.6) / 0.34))
      );
    });
    this.out.connect(even).connect(round).connect(c.destination);
    // three rooms: the open garden, the wooden workshop, the hall in the rock
    this.air = this.gain(1);
    this.rooms = {
      garden: this.room(1.3, 5200, 0.16),
      shop: this.room(0.55, 3400, 0.4),
      hall: this.room(3.4, 2600, 0.62),
    };
    this.music = this.gain(this.level.music, this.out);
    this.music.connect(this.air);
    this.around();
    this.mute(!this.on, 2.5);
    this.enter(this.where ?? "garden");
    const t = c.currentTime;
    this.next = { bird: t + 5, note: t + 9, drip: t + 2, creak: 0, clay: 0 };
    this.loaded = this.fetch();
  }

  async fetch() {
    try {
      this.index ??= JSON.parse(
        new TextDecoder().decode(
          await this.get(`${this.base}sound/index.json`),
        ),
      );
      for (const pack of [...PACKS, ...LATER]) await this.load(pack);
    } catch {
      // without its recordings the garden is silent, and goes on
    }
  }

  /** A pack for one place only. */
  bring(pack) {
    if (LATER.has(pack)) return;
    LATER.add(pack);
    // before the first sound it simply comes along with the others
    if (this.ready) void this.load(pack).catch(() => LATER.delete(pack));
  }

  /** One pack: its recordings, ready to play. */
  async load(pack) {
    const file = await this.get(`${this.base}sound/${pack}.bin`);
    const jobs = [];
    for (const [name, takes] of Object.entries(this.index[pack]))
      takes.forEach(([at, length, loud, loop], i) => {
        const job = this.c
          .decodeAudioData(file.slice(at, at + length))
          .then((buffer) => {
            const take = { buffer, loud, loop, from: loop ? 0 : onset(buffer) };
            (this.takes[name] ??= [])[i] = take;
            for (const bed of this.beds) if (bed.name === name) this.fill(bed);
          });
        jobs.push(job);
      });
    await Promise.all(jobs);
  }

  gain(value, to = null) {
    const g = this.c.createGain();
    g.gain.value = value;
    if (to) g.connect(to);
    return g;
  }

  // an echo: it comes a moment later and loses its brightness on the way
  room(sec, bright, wet) {
    const { c } = this;
    const n = Math.floor(c.sampleRate * sec);
    const b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      let low = 0;
      for (let i = 0; i < n; i++) {
        const u = i / n;
        const cut = (bright * (1 - 0.8 * u)) / c.sampleRate;
        low += (rnd(1, -1) - low) * Math.min(1, cut * 6.28);
        const early = Math.min(1, i / (c.sampleRate * 0.012));
        d[i] = low * early * Math.exp(-6.2 * u);
      }
    }
    const echo = c.createConvolver();
    echo.buffer = b;
    const g = this.gain(0, this.out);
    this.air.connect(echo).connect(g);
    return { g, wet };
  }

  /** Which room he is in: garden, shop or hall. */
  enter(where) {
    this.where = where;
    if (!this.ready) return;
    for (const [name, { g, wet }] of Object.entries(this.rooms))
      g.gain.setTargetAtTime(
        name === where ? wet : 0,
        this.c.currentTime,
        0.25,
      );
  }

  mute(off, sec = 0.4) {
    this.on = !off;
    if (this.ready) this.fade(this.on, sec);
  }

  fade(on, sec) {
    const g = this.out.gain;
    const t = this.c.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(on ? this.level.all : 0, t + sec);
  }

  /** While the visitor looks at another tab nothing is heard; then it goes on where it was. */
  away(on) {
    if (!this.ready) return;
    clearTimeout(this.leaving);
    if (on) {
      this.fade(false, 0.3);
      this.leaving = setTimeout(() => void this.c.suspend(), 400);
    } else {
      void this.c.resume();
      this.fade(this.on, 0.8);
    }
  }

  quiet(on) {
    // behind an open book the garden is further away
    if (!this.ready) return;
    const f = this.far.frequency;
    f.cancelScheduledValues(this.c.currentTime);
    f.setTargetAtTime(on ? 900 : 16000, this.c.currentTime, 0.25);
  }

  // ---- building blocks

  /** One of a sound's takes, never the same twice in a row. */
  pick(name, i) {
    const all = this.takes[name];
    if (!all?.length) return null;
    if (i === undefined) {
      i = Math.floor(rnd(all.length));
      if (i === this.last[name]) i = (i + 1) % all.length;
      this.last[name] = i;
    }
    return all[Math.min(i, all.length - 1)];
  }

  /**
   * Plays a recording once.
   * @param loud  how loud, in decibels
   * @param rate  how fast: 1 as it was recorded
   * @param free  how much each time may differ, in loudness and pitch
   * @param air   how much of it goes into the room
   */
  play(
    name,
    {
      loud,
      at = 0,
      pan = 0,
      air = 0.5,
      rate = 1,
      free = 1,
      take,
      into = this.out,
      low = 0,
      sec = 0,
    },
  ) {
    if (!this.ready) return;
    const p = this.pick(name, take);
    if (!p) return;
    const { c } = this;
    const s = c.createBufferSource();
    s.buffer = p.buffer;
    s.playbackRate.value = rate * (1 + 0.035 * free * rnd(1, -1));
    const g = this.gain(db(loud - p.loud + 1.2 * free * rnd(1, -1)));
    let last = s;
    if (low) {
      const f = c.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = low;
      last = last.connect(f);
    }
    last = last.connect(g);
    if (pan) {
      const side = c.createStereoPanner();
      side.pan.value = clamp(pan, -1, 1);
      last = last.connect(side);
    }
    last.connect(into);
    if (air && into !== this.music) last.connect(this.gain(air, this.air));
    const t = c.currentTime + at;
    s.start(t, p.from);
    if (sec) {
      g.gain.setValueAtTime(g.gain.value, t + sec * 0.7);
      g.gain.linearRampToValueAtTime(0, t + sec);
      s.stop(t + sec + 0.02);
    }
  }

  /** A recording that goes round and round, silent at first. */
  bed(name, to = this.far) {
    const bed = { name, g: this.gain(0, to), k: 0 };
    this.beds.push(bed);
    this.fill(bed);
    return bed;
  }

  fill(bed) {
    const p = this.takes[bed.name]?.[0];
    if (!p || bed.s) return;
    const s = (bed.s = this.c.createBufferSource());
    s.buffer = p.buffer;
    s.loop = true;
    s.loopStart = EDGE;
    s.loopEnd = EDGE + p.loop;
    bed.own = db(-p.loud);
    s.connect(this.gain(bed.own)).connect(bed.g);
    const from = rnd(p.loop * 0.9);
    bed.begun = this.c.currentTime - from;
    bed.long = p.loop;
    s.start(this.c.currentTime, EDGE + from);
  }

  /** loud: in decibels; -90 and less is silence. */
  set(bed, loud, sec = 0.3) {
    const to = loud > -80 ? db(loud) : 0;
    if (Math.abs(to - bed.k) < 1e-4 * (to + 0.01)) return;
    bed.k = to;
    bed.g.gain.setTargetAtTime(to, this.c.currentTime, sec);
  }

  /** A string of a zither, at any pitch: the nearest one that was recorded. */
  string(freq, loud, at = 0, { into = this.music, air = 0, sec = 0 } = {}) {
    const { pitch } = this.index ?? {};
    if (!pitch) return;
    let i = 0;
    for (let k = 1; k < pitch.length; k++)
      if (
        Math.abs(Math.log(pitch[k] / freq)) <
        Math.abs(Math.log(pitch[i] / freq))
      )
        i = k;
    this.play("note", {
      loud,
      at,
      take: i,
      rate: freq / pitch[i],
      free: 0,
      into,
      air,
      sec,
    });
  }

  // ---- what is there all the time

  around() {
    const { c } = this;
    this.far = c.createBiquadFilter();
    this.far.type = "lowpass";
    this.far.frequency.value = 16000;
    this.far.connect(this.gain(1, this.out));
    this.yard = this.gain(1, this.far);
    this.under = this.gain(0, this.out);
    this.hum = this.bed("hum", this.under);
    this.deep = this.bed("deep", this.under);
    this.set(this.hum, -36);
    this.set(this.deep, -41);
    this.wind = this.bed("wind", this.yard);
    this.bamboo = this.bed("bamboo", this.yard);
    this.birds = this.bed("birds", this.yard);
    this.choir = this.bed("crickets", this.yard);
    this.side = c.createStereoPanner();
    this.side.connect(this.yard);
    this.water = this.bed("stream", this.side);
    // beyond the fence: the wind over a lake, and what sings at sunset
    this.hill = this.gain(0, this.far);
    this.breath = this.bed("wind", this.hill);
    this.dusk = this.bed("crickets", this.hill);
    this.set(this.dusk, -43);
    this.roll = this.bed("roll", this.hill);
    // the lake by night, and what burns and runs on it
    this.lake = this.gain(0, this.far);
    this.night = this.bed("night", this.lake);
    this.frogs = this.bed("frogs", this.lake);
    this.laps = this.bed("laps", this.lake);
    this.set(this.night, -41);
    this.set(this.frogs, -50);
    this.set(this.laps, -38);
    this.engine = this.bed("engine", this.lake);
    this.thrust = this.bed("thrust", this.lake);
    this.flames = this.bed("flames", this.lake);
    // the festival: its music, those who are there, what lies on the grill
    this.town = this.gain(0, this.far);
    this.feast = this.bed("festival", this.town);
    this.murmur = this.bed("murmur", this.town);
    this.sizzle = this.bed("sizzle", this.town);
    this.fizz = this.bed("fizz", this.town);
    this.place(this.at ?? "garden");
    this.evening(this.eve ?? 0);
  }

  /**
   * Where he is: in the garden, down in the hall (no wind and no birds, a hum,
   * water behind the glass), or on a hill beyond the fence.
   */
  place(where) {
    this.at = where;
    this.enter(where === "hall" ? "hall" : "garden");
    if (!this.ready) return;
    const t = this.c.currentTime;
    const turn = (g, on, sec) => g.gain.setTargetAtTime(on ? 1 : 0, t, sec);
    const home = where === "garden";
    const hall = where === "hall";
    turn(this.yard, home, home ? 0.9 : 0.6);
    turn(this.under, hall, hall ? 1.2 : 0.5);
    const lake = where === "lake";
    turn(this.lake, lake, lake ? 1.2 : 0.4);
    const street = where === "street";
    turn(this.town, street, street ? 1.4 : 0.4);
    const hill = !home && !hall && !lake && !street;
    turn(this.hill, hill, home || hall ? 0.5 : 1);
    if (lake) this.next.owl = t + 12;
  }

  /** How far the evening has come: birds fall silent, crickets begin. */
  evening(k) {
    this.eve = k;
    if (!this.ready) return;
    this.set(
      this.choir,
      -34 + 30 * Math.log10(clamp((k - 0.35) / 0.6, 1e-3, 1)),
      0.8,
    );
    this.set(
      this.birds,
      -36 + 40 * Math.log10(clamp(1 - k * 1.4, 1e-3, 1)),
      0.8,
    );
  }

  // ---- what he does

  step(kind, speed, foot) {
    const run = clamp((speed - 1.6) / 4, 0, 1.3);
    const pan = foot ? 0.1 : -0.1;
    const name = `step.${UNDERFOOT[kind] ? kind : "grass"}`;
    this.play(name, {
      loud: (UNDERFOOT[kind] ?? UNDERFOOT.grass) + 6 * run,
      pan,
      rate: 1 - 0.05 * run,
      air: 0.35,
    });
    // his coat goes along
    if (run > 0.4 && foot)
      this.play("cloth", { loud: -40 + 3 * run, rate: 1.15, air: 0.1 });
  }

  land(kind) {
    this.play("land", { loud: -21 });
    this.step(kind, 6, 0);
  }

  draw() {
    this.play("draw", { loud: -21, air: 0.8 });
  }

  sheathe() {
    this.play("sheathe", { loud: -25, rate: 1.25 });
  }

  /** Its guard meets the scabbard: it is home. */
  guard() {
    this.play("guard", { loud: -19, air: 0.9 });
  }

  /** The blade through the air. heavy: with all his weight. */
  swing(heavy = false) {
    this.play("swing", {
      loud: heavy ? -15 : -19,
      rate: heavy ? 0.82 : 1.12 + Math.random() * 0.14,
      air: 0.4,
    });
  }

  /** Heavy cloth swung round his shoulders. small: only the hood. */
  cloth(small = false) {
    this.play("cloth", { loud: small ? -32 : -26, rate: small ? 1.2 : 0.85 });
    if (!small) this.play("cloth", { loud: -30, rate: 0.75, at: 0.16 });
  }

  /** The blade goes through bamboo. at: seconds from now, pitch: 1 as it is. */
  chop(at = 0, pitch = 1) {
    this.play("chop", { loud: -17, at, rate: pitch, air: 0.7 });
  }

  /** The next key of a row was right: a string, each one higher. */
  key(i) {
    const steps = [0, 2, 3, 7, 8, 12, 14, 15, 19, 20, 24];
    const { out: into } = this;
    const f = 220 * 2 ** (steps[Math.min(i, 10)] / 12);
    this.string(f, -21, 0, { into, air: 0.5, sec: 1.6 });
    this.play("tick", { loud: -32 });
  }

  /** It was wrong, or too late. */
  slip() {
    this.play("slip", { loud: -19 });
  }

  /** Something small goes into the water, or out of it. k: how big. */
  plop(k = 1) {
    this.play("plop", {
      loud: -26 + 20 * Math.log10(k),
      rate: 1.25 - 0.3 * k,
      air: 0.6,
    });
  }

  /** Something big does, with its tail. */
  splash(k = 1) {
    this.play("splash", {
      loud: -20 + 20 * Math.log10(k),
      rate: 1.15 - 0.25 * k,
      air: 0.6,
    });
  }

  /** The rod under load. k: how much of it is left, 0 to 1. */
  creak(k) {
    if (!this.ready || this.c.currentTime < this.next.creak) return;
    this.next.creak = this.c.currentTime + rnd(0.5, 0.22);
    this.play("creak", { loud: -34 + 7 * k, rate: 0.8 + 0.7 * k, air: 0.2 });
  }

  /** The line breaks. */
  snap() {
    this.play("snap", { loud: -19 });
  }

  /** Straw, or paper, in a hurry. */
  rustle() {
    this.play("rustle", { loud: -25 });
  }

  /** A piece of bamboo comes down. */
  knock(hard = 1) {
    this.play("knock", {
      loud: -24 + 20 * Math.log10(clamp(hard, 0.1, 1.6)),
      air: 0.6,
    });
  }

  /** The shrine's bell: a brass shell with a ball in it, shaken by its rope. */
  bell(pan = 0, less = 0) {
    this.play("bell", { loud: -19 - less, pan, air: 0.9 });
  }

  // ---- his metal arm

  /** Its plates fly into another shape: "cannon", "blade", or "hand" again. */
  morph(to) {
    const name = { cannon: "morph", blade: "out" }[to] ?? "unmorph";
    this.play(name, { loud: to === "hand" ? -25 : -20, air: 0.6, free: 0.6 });
  }

  /** A shot out of his palm. */
  palm() {
    this.play("palm", { loud: -14, air: 1.1, free: 1.4 });
  }

  /** The cannon is being loaded. k: how full it is, 0 to 1; null: it isn't. */
  loading(k) {
    if (!this.ready) return;
    this.want("load", k === null ? 0 : 0.25 + 0.75 * k, -23, 0.09);
    if (k !== null) this.speed(this.calls.load, 0.7 + 1.25 * k, 0.08);
  }

  /** It goes off, and burns for so many seconds. k: how full it was. */
  cannon(k, sec) {
    if (!this.ready) return;
    this.play("cannon", { loud: -12 + 4 * k, air: 1.5, rate: 1.12 - 0.16 * k });
    this.want("lance", 1, -19 + 3 * k, 0.03);
    clearTimeout(this.burning);
    this.burning = setTimeout(
      () => this.want("lance", 0, -19, 0.1),
      sec * 1000,
    );
  }

  /** The line of the blades. */
  line(k) {
    this.play("line", { loud: -12 + 3 * k, air: 1.6, rate: 1.07 - 0.1 * k });
  }

  /** The dragon breathes fire: on, until it's told to stop. */
  blaze(on) {
    if (!this.ready) return;
    if (on) this.play("flare", { loud: -14, air: 1 });
    this.want("breath", on ? 1 : 0, -16, on ? 0.06 : 0.18);
  }

  /** The shell of the oni leaves. */
  mortar(k) {
    this.play("shell", { loud: -12 + 3 * k, air: 1.3, rate: 1.06 - 0.1 * k });
  }

  /** And it bursts, so many metres away. */
  bang(k, far = 5) {
    this.play("bang", {
      loud: -9 + 3 * k - 10 * Math.log10(1 + far / 14),
      at: far / 340,
      rate: 1.05 - 0.09 * k,
      air: 1.7,
    });
  }

  /** Another armour: its plates let go, whirl round him and lock again. */
  armour() {
    this.play("suit", { loud: -16, air: 0.8, free: 1 });
  }

  /**
   * The mask out of his collar: many small plates on their way; and, with
   * "shut", how the last ones lock.
   */
  fang(on) {
    if (on === "shut") this.play("guard", { loud: -24, rate: 1.35, air: 0.4 });
    else
      this.play("suit", {
        loud: -23,
        rate: on ? 1.7 : 1.95,
        air: 0.5,
        free: 1,
      });
  }

  /** The suit in the air: how its engines catch, throw him forward, and how he lands. */
  fly(what) {
    const say = {
      off: ["suit", { loud: -15, rate: 0.92, air: 0.9, free: 1 }],
      swap: ["suit", { loud: -17, rate: 1.12, air: 0.8, free: 1 }],
      burst: ["flare", { loud: -11, rate: 0.82, air: 1.2 }],
      quick: ["flare", { loud: -14, rate: 1.12, air: 0.9 }],
      land: ["vent", { loud: -19, air: 0.6 }],
      crash: ["bang", { loud: -14, rate: 1.25, air: 1.1 }],
    }[what];
    if (say) this.play(...say);
    if (what === "land" || what === "crash") this.land("stone");
  }

  /** While he flies. burn: how hard the engines push; wind: how fast he is, 0 to 1. */
  soar(burn, wind) {
    if (!this.ready) return;
    this.want("breath", clamp01(burn * 0.8), -25, 0.08);
    this.want("wind", wind * wind, -13, 0.2);
    if (this.calls?.wind) this.speed(this.calls.wind, 0.8 + 0.9 * wind);
    if (this.calls?.breath) this.speed(this.calls.breath, 0.62 + 0.3 * burn);
  }

  /** What it hits. k: 1 out of the palm, far: how far off, in metres. */
  struck(k = 1, far = 5) {
    this.play("struck", {
      loud: -20 + 9 * Math.log10(k) - 12 * Math.log10(1 + far / 9),
      at: far / 340,
      rate: 1.12 - 0.12 * Math.min(k, 2.4),
      air: 0.9,
    });
  }

  /**
   * One of the skills of his sword. what: the "crescent" leaves the blade; the
   * "flurry" of the storm, and how all of it falls "apart"; the "whirl" of the
   * leap, and the "quake"; light that the blade will "gather", and the "roar".
   */
  skill(what) {
    const say = {
      crescent: { loud: -11, air: 1.2 },
      flurry: { loud: -13, air: 0.8 },
      apart: { loud: -10, air: 1.6 },
      whirl: { loud: -14, air: 0.6 },
      quake: { loud: -8, air: 1.6 },
      gather: { loud: -14, air: 1 },
      roar: { loud: -8, air: 1.9 },
    }[what];
    if (say) this.play(what, say);
  }

  /** Smoke comes out of it; or there was nothing left in it. */
  vent(empty = false) {
    this.play(empty ? "spent" : "vent", { loud: empty ? -25 : -27, air: 0.5 });
  }

  // ---- the dock under the workshop, and the lab

  /**
   * What happens round him there. what: the arms of the "crane" move; his
   * scabbard has to "grow" into the big blade; the reactor's "pulse", its boom
   * a third of a second later; the "iris" in the shaft opens; he has "chosen" a
   * suit; the table of light puts another figure together, "holo"; a robot has
   * pressed a part on, "sits", or swings round, "servo". far: metres from him.
   */
  dock(what, far = 0) {
    const say = {
      crane: ["crane", { loud: -19, air: 1 }],
      grow: ["grow", { loud: -13, air: 0.9 }],
      pulse: ["pulse", { loud: -8, air: 1.4 }],
      iris: ["iris", { loud: -15, air: 1.2 }],
      chosen: ["chosen", { loud: -21, air: 0.7 }],
      holo: ["holo", { loud: -22, air: 0.8 }],
      sits: ["guard", { loud: -18.5, rate: 0.72, air: 0.8 }],
      servo: ["servo", { loud: -24, rate: 1.45, air: 0.7 }],
    }[what];
    if (!say) return;
    say[1].loud -= 20 * Math.log10(1 + far / 3.5);
    this.play(...say);
  }

  /**
   * What goes on there all the time. core: how loud the reactor burns where he
   * is, weld: the same for the torches, 0 to 1 each.
   */
  lab(core, weld) {
    this.want("core", core, -19, 0.12);
    this.want("weld", weld, -18.5, 0.03);
  }

  // ---- the lift

  /** The folding gate runs along its rail, open or shut, and catches. */
  gate(sec = 0.7) {
    this.play("gate", { loud: -23, rate: 0.7 / sec, air: 0.7 });
  }

  /** Iron on iron. */
  clank(at = 0, k = 1) {
    this.play("clank", { loud: -20 + 20 * Math.log10(k), at, air: 0.8 });
  }

  /** The winch, for so many seconds: it starts, runs, and slows down again. */
  winch(sec) {
    if (!this.ready) return;
    const p = this.takes.winch?.[0];
    if (!p) return;
    const { c } = this;
    const t = c.currentTime;
    const s = c.createBufferSource();
    s.buffer = p.buffer;
    s.loop = true;
    s.loopStart = EDGE;
    s.loopEnd = EDGE + p.loop;
    const r = s.playbackRate;
    r.setValueAtTime(0.45, t);
    r.linearRampToValueAtTime(0.92, t + 0.8);
    r.setValueAtTime(0.92, t + sec - 0.7);
    r.linearRampToValueAtTime(0.4, t + sec);
    const g = this.gain(0, this.out);
    const to = db(-24 - p.loud);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(to, t + 0.3);
    g.gain.setValueAtTime(to, t + sec - 0.45);
    g.gain.linearRampToValueAtTime(0, t + sec);
    s.connect(g).connect(this.gain(0.5, this.air));
    s.start(t, EDGE);
    s.stop(t + sec + 0.1);
  }

  // ---- what the computer calls up

  // a bed that is only made when someone wants it
  want(name, k, loud, sec = 0.4) {
    if (!this.ready || (k < 0.004 && !this.calls?.[name])) return;
    const bed = ((this.calls ??= {})[name] ??= this.bed(name));
    this.set(bed, k < 0.004 ? -99 : loud + 20 * Math.log10(k), sec);
  }

  /** Rain, 0 to 1: on the leaves, on the water, on the roofs. */
  rain(k) {
    this.want("rain", k, -23);
  }

  /** The wind that carries a storm of petals. */
  storm(k) {
    this.want("storm", k, -21);
  }

  /** A rocket goes up, bursts a second later, and crackles. */
  rocket(pan = 0) {
    this.play("launch", { loud: -31, pan, air: 0.6 });
    // it's far off: the bang comes after the light
    const at = 1.2;
    this.play("burst", { loud: -14, at, pan, air: 1.6, rate: 0.85 });
    if (rnd() < 0.6)
      this.play("crackle", { loud: -26, at: at + 0.5, pan, air: 0.8 });
  }

  /** Lanterns let go of the water. */
  rise() {
    [294, 330, 440, 494, 587, 659].forEach((f, i) =>
      this.string(f, -27, 0.2 + i * 0.34),
    );
  }

  // ---- at the festival

  /**
   * How near everything is, in metres: the drum tower, the nearest people, the
   * grill. The music stops while he plays himself.
   */
  feasting({ tower, people, grill, own = false }) {
    if (!this.ready) return;
    const fall = (loud, d, near) => loud - 20 * Math.log10(1 + d / near);
    this.set(this.feast, own ? -90 : fall(-22, tower, 17), own ? 0.25 : 0.6);
    this.set(this.murmur, fall(-31, people, 7) + (own ? -7 : 0), 0.6);
    this.set(this.sizzle, grill > 9 ? -90 : fall(-29.5, grill, 1.6), 0.4);
  }

  /** Which beat of the music it is, for those who dance to it; null: silence. */
  get beat() {
    const { feast } = this;
    if (!feast?.s || !this.ready || this.c.state !== "running") return null;
    const t = this.c.currentTime - feast.begun - this.late;
    return (((t % feast.long) + feast.long) % feast.long) / 0.6;
  }

  /** How much later one hears something than it is played. */
  get late() {
    return this.c.outputLatency || this.c.baseLatency || 0;
  }

  /** A wind chime. far: how far off it hangs. */
  chime(pan, far) {
    this.play("chime", {
      loud: -37 - 20 * Math.log10(1 + far / 2.5),
      pan,
      rate: rnd(1.06, 0.94),
      air: 0.8,
      free: 0.6,
    });
  }

  /** Over the river: a shell goes up, or opens. near: 0 far off, 1 close. */
  shell(what, { pan = 0, size = 1, near = 0.4, crackles = false } = {}) {
    if (what === "launch") {
      this.play("launch", { loud: -34 + 8 * near, pan, air: 0.8, rate: 0.9 });
      return;
    }
    // light is there before its sound
    const at = 0.3 - 0.2 * near;
    this.play("burst", {
      loud: -21 + 9 * near + 12 * Math.log10(Math.max(0.3, size)),
      at,
      pan,
      air: 1.7,
      rate: 0.92 - 0.16 * Math.min(1.4, size) + rnd(0.08),
    });
    if (crackles)
      this.play("crackle", {
        loud: -30 + 8 * near,
        at: at + 0.45,
        pan,
        air: 1,
      });
  }

  /** Fireworks far away: only the deep of it arrives, and late. */
  thunder(late, size = 1) {
    this.play("burst", {
      loud: -41 + 8 * Math.log10(Math.max(0.3, size)),
      at: late,
      pan: rnd(0.2),
      air: 2.2,
      rate: 0.62 + rnd(0.05),
    });
  }

  /** A tube that spits fire, 0 to 1. */
  spit(k) {
    if (this.ready) this.set(this.fizz, k > 0.02 ? -34 + 17 * k : -90, 0.15);
  }

  /** His drum: its skin, its edge, or both sticks at once. k: how hard. */
  hit(what, k = 1) {
    this.play(what, {
      loud: { don: -12, ka: -17, big: -9 }[what] + 20 * Math.log10(k),
      free: 0.35,
      air: 0.55,
    });
  }

  /** The song for his drum is fetched ahead of time. */
  song() {
    if (!this.ready) return Promise.resolve(null);
    return (this.sheet ??= this.get(`${this.base}sound/song.mp3`)
      .then((b) => this.c.decodeAudioData(b))
      .then((buffer) => ({ buffer, from: onset(buffer) }))
      .catch(() => (this.sheet = null)));
  }

  /**
   * It begins, so many seconds from now.
   * @returns { time(), stop(sec) } time: where in it one is, as one hears it
   */
  async sing(wait = 0) {
    const sheet = await this.song();
    if (!sheet || !this.ready) return null;
    const { c } = this;
    const s = c.createBufferSource();
    s.buffer = sheet.buffer;
    const g = this.gain(db(1.5), this.out);
    s.connect(g).connect(this.gain(0.22, this.air));
    const t = c.currentTime + wait;
    s.start(t, sheet.from);
    return {
      time: () =>
        c.state === "running" ? c.currentTime - t - this.late : null,
      stop: (sec = 0.4) => {
        g.gain.setTargetAtTime(0, c.currentTime, sec / 3);
        s.stop(c.currentTime + sec * 2);
      },
    };
  }

  // ---- in the smithy

  /** The fire, 0 to 1. */
  fire(k) {
    this.want("fire", k, -25, 0.25);
  }

  /** The bellows blow into it. */
  bellows() {
    this.play("bellows", { loud: -26, air: 0.3 });
  }

  /** The tongs close on the steel. */
  tong() {
    this.play("tong", { loud: -26 });
  }

  /** Hammer on steel on the anvil. true_: it was hit as it should be, and rings. */
  anvil(k, true_) {
    this.play(true_ ? "anvil" : "anvil.off", {
      loud: (true_ ? -15 : -20) + 16 * Math.log10(k),
      air: 0.6,
      free: 0.7,
    });
  }

  /** Hot steel goes into the water. */
  quench(k) {
    this.play("quench", { loud: -16 + 12 * Math.log10(k), free: 0.3 });
  }

  /** The light runs along the finished edge. */
  shine() {
    this.play("shine", { loud: -29, at: 0.15, air: 0.9, free: 0.2 });
    this.string(196, -25, 0.3);
    this.string(293.7, -26, 0.55);
    this.string(440, -26, 0.85);
  }

  /** A string of the koto, close by. */
  koto(freq, gain) {
    this.string(freq, -19 + 20 * Math.log10(gain * 2));
  }

  /** The potter's wheel, 0 to 1, and wet clay under his hands. */
  wheel(k) {
    this.want("wheel", k, -31, 0.2);
    if (!this.ready || k < 0.5 || this.c.currentTime < this.next.clay) return;
    this.next.clay = this.c.currentTime + rnd(1.1, 0.35);
    this.play("clay", { loud: -35, rate: rnd(0.9, 0.65), air: 0.2, low: 2600 });
  }

  // ---- the arcade machines

  /** what: jump, cut, coin, hit, end, start. n: which coin in a row. */
  bleep(what, n = 0) {
    const up = [0, 2, 4, 7, 9, 12, 14, 16, 19][Math.min(8, n)];
    this.play(`bit.${what}`, {
      loud: what === "end" ? -26 : what === "coin" ? -31 : -29,
      rate: what === "coin" ? 2 ** (up / 12) : 1,
      free: 0.3,
      air: 0.25,
      low: 7000,
    });
  }

  /** A machine's tune, out of its small speaker. i: which one; null: off. */
  async tune(i) {
    if (!this.ready) return;
    const old = this.playing;
    this.playing = null;
    const t = this.c.currentTime;
    if (old) {
      old.g.gain.setTargetAtTime(0, t, 0.12);
      old.s.stop(t + 0.8);
    }
    if (i === null || !this.index) return;
    const mine = (this.asked = {});
    const [name] = TUNES.slice(i);
    this.tunes ??= {};
    try {
      this.tunes[name] ??= this.get(`${this.base}sound/${name}.mp3`).then((b) =>
        this.c.decodeAudioData(b),
      );
      const buffer = await this.tunes[name];
      if (this.asked !== mine || !this.ready) return;
      const [loud, loop] = this.index.tunes[i];
      const { c } = this;
      const s = c.createBufferSource();
      s.buffer = buffer;
      s.loop = true;
      s.loopStart = EDGE;
      s.loopEnd = EDGE + loop;
      const small = c.createBiquadFilter();
      small.type = "highpass";
      small.frequency.value = 170;
      const g = this.gain(db(-33 - loud), this.out);
      s.connect(small).connect(g).connect(this.gain(0.3, this.air));
      s.start(c.currentTime + 0.05, EDGE);
      this.playing = { s, g };
    } catch {
      delete this.tunes[name];
    }
  }

  /** It gets faster as the game does. 1: as it was written. */
  tempo(k) {
    this.playing?.s.playbackRate.setTargetAtTime(k, this.c.currentTime, 0.3);
  }

  /** One of its buttons. */
  button() {
    this.play("button", { loud: -34, air: 0.2 });
  }

  // ---- at the table with the kits, and at the computer

  /** The cutters go through a peg of plastic. */
  snip() {
    this.play("snip", { loud: -21, air: 0.35 });
  }

  /** They open again. */
  open() {
    this.play("open", { loud: -35, air: 0.2 });
  }

  /** They are laid down, or taken up. */
  tool() {
    this.play("tool", { loud: -29 });
  }

  /** Loose parts, touched. */
  parts() {
    this.play("parts", { loud: -31 });
  }

  /** A part snaps onto the rest. k: how far it's built, 0 to 1. */
  click(k = 0) {
    this.play("snapon", { loud: -18, rate: 1.04 - 0.12 * k, air: 0.35 });
    // and one tone more of the scale each time
    const scale = [0, 3, 5, 7, 10, 12, 15, 17, 19];
    const f = 196 * 2 ** (scale[Math.round(k * 8)] / 12);
    this.string(f, -30, 0.05, { into: this.out, air: 0.4, sec: 1.4 });
  }

  /** That one doesn't fit. */
  nope() {
    this.play("nope", { loud: -25 });
    this.play("nope", { loud: -27, at: 0.12 });
  }

  /** Its eyes light up. */
  power() {
    this.play("power", { loud: -19, free: 0.2, air: 0.7 });
  }

  /** A key of the keyboard; big: the one that sends it off. */
  type(big = false) {
    this.play(big ? "enter" : "type", { loud: big ? -27 : -31, air: 0.3 });
  }

  /** A row of lamps goes on. i: which one; the last is the window. */
  lamps(i) {
    if (i > 4) this.play("window", { loud: -13, free: 0, air: 0.7 });
    else
      this.play("lamps", { loud: -24 + 1.2 * i, rate: 1 - 0.03 * i, air: 1 });
  }

  // ---- the page itself

  /** The stamp comes down on the page. */
  stamp() {
    this.play("stamp", { loud: -17, free: 0.3, air: 0.3 });
  }

  /** Softly on the ink pad. */
  dab() {
    this.play("stamp", { loud: -30, free: 0.6, air: 0.2 });
  }

  page() {
    this.play("page", { loud: -25, air: 0.2 });
  }

  tick() {
    this.play("tick", { loud: -33, air: 0.15 });
  }

  /** The wind that shows the way. */
  /** He throws himself out of the way. */
  dodge() {
    this.play("cloth", { loud: -22, rate: 1.25 });
    this.play("gust", { loud: -21, rate: 1.9, free: 0.35, air: 0.25 });
  }

  gust() {
    this.play("gust", { loud: -25, free: 0.6, air: 0.3 });
  }

  /** Three rising notes for something found; more for the full book. */
  found(all = false) {
    const list = all
      ? [293.7, 329.6, 440, 493.9, 587.3, 659.3, 880]
      : [440, 493.9, 659.3];
    list.forEach((f, i) => this.string(f, -23, 0.12 + i * (all ? 0.26 : 0.17)));
    this.play("found", { loud: -31, at: 0.5, take: all ? 1 : 0, air: 0.9 });
    if (all) this.gong();
  }

  gong() {
    this.play("gong", { loud: -16, free: 0, air: 0.8 });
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
      this.string(
        note(n),
        -18 + 20 * Math.log10(g),
        from + b * beat + rnd(0.018),
      );
    for (const [b, n] of low) this.string(note(n), -21, from + b * beat);
    this.next.note = this.c.currentTime + from + 40;
  }

  count(go) {
    this.play("count", { loud: go ? -20 : -23, take: go ? 1 : 0, free: 0.2 });
  }

  // ---- what comes and goes by itself

  // a few notes of an old five-note scale, with a lot of silence
  phrase() {
    const scale = [
      146.8, 155.6, 196, 220, 233.1, 293.7, 311.1, 392, 440, 466.2,
    ];
    let k = Math.floor(rnd(scale.length - 3, 1));
    let at = 0;
    const n = 1 + Math.floor(rnd(4));
    for (let i = 0; i < n; i++) {
      this.string(scale[k], rnd(-29, -33), at);
      if (rnd() < 0.18)
        this.string(scale[Math.max(0, k - 3)] / 2, -33, at + 0.02);
      k = clamp(k + Math.round(rnd(2.6, -2.6)), 0, scale.length - 1);
      at += [0.42, 0.63, 0.84, 1.26][Math.floor(rnd(4))];
    }
    return at;
  }

  /**
   * Once a frame.
   * @param water   metres to the pond
   * @param side    where the pond is, -1 left to 1 right
   * @param bamboo  metres to the bamboo
   * @param inside  he is under the workshop's roof
   */
  update({ water, side, bamboo = 20, inside = false, speed }) {
    if (!this.ready || this.c.state === "suspended") return;
    const t = this.c.currentTime;
    if (this.at === "hall") return this.drip(t);
    if (this.at === "lake") return this.owls(t);
    if (this.at !== "garden") return this.breeze(t, speed);
    if (inside !== (this.where === "shop"))
      this.enter(inside ? "shop" : "garden");
    const roof = inside ? 6 : 0;
    const blow =
      0.5 +
      0.3 * Math.sin(t * 0.23) +
      0.2 * Math.sin(t * 0.61 + 1) +
      0.03 * speed;
    this.set(this.wind, -38 + 9 * blow - roof, 0.5);
    this.set(this.bamboo, -44 + 9 * blow + 9 * near(bamboo, 9) - roof, 0.5);
    this.set(this.water, -56 + 26 * near(water, 9) - roof, 0.25);
    this.side.pan.setTargetAtTime(clamp(side, -0.7, 0.7), t, 0.2);
    if (t > this.next.bird) {
      // no birds after sunset
      if ((this.eve ?? 0) <= 0.3) {
        const o = { pan: rnd(0.9, -0.9), air: 1.4, into: this.yard };
        if (rnd() < 0.55)
          this.play("uguisu", { ...o, loud: rnd(-28, -36) - roof });
        else this.play("bird", { ...o, loud: rnd(-36, -43) - roof });
      }
      this.next.bird = t + rnd(24, 8);
    }
    if (t > this.next.note) this.next.note = t + this.phrase() + rnd(20, 9);
  }

  /** Two stand still and wait: a drum, far off, and no music. */
  suspense(on) {
    this.tense = on;
    if (this.ready) this.set(this.roll, on ? -31 : -90, on ? 1.6 : 0.12);
  }

  // ---- the lake, and the war machine in it

  /** How fast a loop runs: 1 as it was recorded. */
  speed(bed, rate, sec = 0.2) {
    bed.s?.playbackRate.setTargetAtTime(rate, this.c.currentTime, sec);
  }

  /**
   * on: how far its engine is up, 0 to 1; jet: how hard its thrusters burn;
   * fast: 0 to 1; fire: how close the nearest burning lantern is, 0 to 1.
   */
  machine(on, jet, fast, fire) {
    this.loud = on > 0.02;
    if (!this.ready) return;
    this.set(this.engine, on > 0.02 ? -39 + 9 * on + 4 * jet : -90, 0.25);
    this.speed(this.engine, 0.72 + 0.16 * on + 0.22 * jet + 0.1 * fast);
    this.set(this.thrust, jet > 0.03 ? -33.5 + 17 * jet : -90, 0.09);
    this.speed(this.thrust, 0.7 + 0.35 * jet, 0.1);
    this.set(this.flames, fire > 0.02 ? -52 + 22 * fire : -90, 0.4);
  }

  /** One lantern more burns: a low bell, each a little higher. i: from 0. */
  toll(i) {
    const step = [1, 9 / 8, 4 / 3, 3 / 2, 5 / 3, 2, 9 / 4][i] ?? 1;
    this.play("toll", { loud: -15, rate: step, free: 0, air: 1.4 });
  }

  /** The gate answers. part: 0 while the carp comes, 1 from the gate on. */
  rite(part) {
    this.play("rite", {
      take: part,
      loud: part ? -12 : -14,
      free: 0,
      air: 0.5,
      into: this.out,
    });
  }

  // ---- in the rowing boat

  /** How near the water is: 0 on the bank, 1 in the boat. */
  afloat(k) {
    if (this.ready) this.set(this.laps, -40 + 8 * k, 0.8);
  }

  /** The oar goes over to the other side. k: how hard; side: -1 or 1. */
  scull(k, side) {
    const o = { pan: 0.12 * side, air: 0.5 };
    this.play("creak", {
      ...o,
      loud: rnd(-37, -42) + 3 * k,
      rate: rnd(1.02, 0.86),
      free: 0.3,
    });
    this.play("stroke", {
      ...o,
      loud: rnd(-28, -32) + 3 * k,
      rate: rnd(1.1, 0.88),
      at: 0.08,
      free: 0.3,
    });
  }

  // an owl calls, on one side or the other; and when no machine drowns it, a
  // string is plucked now and then
  owls(t) {
    if (t > this.next.note)
      this.next.note = t + (this.loud ? 6 : this.phrase() + rnd(24, 11));
    if (t < this.next.owl) return;
    this.next.owl = t + rnd(48, 20);
    this.play("owl", { loud: rnd(-33, -39), pan: rnd(0.8, -0.8), air: 1.6 });
  }

  // up there the wind comes and goes, and now and then a string is plucked
  breeze(t, speed) {
    const blow =
      0.55 +
      0.3 * Math.sin(t * 0.19) +
      0.2 * Math.sin(t * 0.47 + 1) +
      0.03 * speed;
    this.set(this.breath, -36 + 10 * blow, 0.6);
    if (t > this.next.note && !this.tense)
      this.next.note = t + this.phrase() + rnd(26, 14);
  }

  // what one hears down there now and then: a drop, and iron that settles
  drip(t) {
    if (t < this.next.drip) return;
    this.next.drip = t + rnd(8, 2);
    const o = { pan: rnd(0.8, -0.8), air: 1.8, free: 3 };
    if (rnd() < 0.8) this.play("drip", { ...o, loud: rnd(-36, -42) });
    else this.play("clank", { ...o, loud: -46, rate: 0.6, low: 900 });
  }

  dispose() {
    clearTimeout(this.leaving);
    if (this.ready) void this.c.close?.();
    this.ready = false;
  }
}

/** 1 right beside something, 0 so many metres away from it. */
const near = (d, reach) => clamp(1 - d / reach, 0, 1);

/** When a recording really begins: files start with a little silence. */
function onset(buffer) {
  const d = buffer.getChannelData(0);
  let top = 0;
  for (let i = 0; i < d.length; i += 2) top = Math.max(top, Math.abs(d[i]));
  let i = 0;
  while (i < d.length && Math.abs(d[i]) < top * 0.02) i++;
  return Math.max(0, i / buffer.sampleRate - 0.002);
}
