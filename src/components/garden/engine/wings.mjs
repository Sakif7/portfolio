// All of flying in one place: the suit and its fire, how he is steered and
// held up there, the roofs he can land on, what the land looks like from
// above, and the way through a cloud to the next place.
import * as THREE from "three";
import { Flight } from "../hero/flight.mjs";
import { Above } from "./above.mjs";
import { backs } from "./backs.mjs";
import { Flyer } from "./flyer.mjs";
import { SUITS } from "./gear.mjs";
import { Impact } from "./impact.mjs";
import { read, texture } from "./load.mjs";
import { rim } from "./outside.mjs";
import { Suit } from "./suit.mjs";

const { Vector3: V } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
/** How he comes down: free is from when on he may walk off. */
const LANDINGS = {
  fly_land: { free: 0.22, fade: 0.09 },
  fly_crash: { free: 0.62, fade: 0.05 },
  sword_land: { free: 0.22, fade: 0.09 },
  sword_crash: { free: 0.62, fade: 0.05 },
};
/**
 * Where one can fly, for each place: round what, how far, how high; the lowest
 * point; where its middle lies in the garden's own axes; what its clouds look
 * like; and the light up there, from east, west, above, below, south and north
 * (for the garden twice: by day, and in the evening). backs: it has a file of
 * what one sees only from above. firm: he can come down anywhere there, not
 * only where he walks. water: how high it is beyond that map. empty: where there is
 * nothing but a picture below him, he stays above this height.
 */
const REALM = {
  garden: {
    firm: true,
    water: -1.55,
    x: 0,
    z: 0,
    r: 36,
    top: 22,
    low: -3,
    lies: [0, 0, 0],
    cloud: [1.02, 0.9, 0.82],
    air: [
      [0.17, 0.17, 0.22, 0.36, 0.33, 0.33, 0.28, 0.36, 0.58],
      [0.055, 0.065, 0.04, 0.16, 0.17, 0.22, 0.31, 0.31, 0.36],
    ].flat(),
    late: [
      [0.045, 0.055, 0.1, 0.15, 0.09, 0.14, 0.085, 0.09, 0.18],
      [0.014, 0.015, 0.016, 0.045, 0.05, 0.095, 0.12, 0.08, 0.135],
    ].flat(),
  },
  dojo: {
    backs: true,
    firm: true,
    empty: -5,
    x: 0,
    z: 0,
    r: 34,
    top: 18,
    low: -12,
    lies: [-16, 9.5, -46],
    cloud: [0.95, 0.5, 0.42],
    air: [
      [0.06, 0.05, 0.09, 0.28, 0.155, 0.2, 0.2, 0.145, 0.26],
      [0.022, 0.017, 0.017, 0.115, 0.075, 0.12, 0.135, 0.088, 0.13],
    ].flat(),
  },
  lake: {
    firm: true,
    x: 12,
    z: 6,
    r: 48,
    top: 22,
    low: -3,
    lies: [-74, -1.55, -35.5],
    cloud: [0.1, 0.12, 0.2],
    air: [
      [0.034, 0.046, 0.088, 0.018, 0.024, 0.05, 0.026, 0.036, 0.075],
      [0.01, 0.014, 0.025, 0.02, 0.026, 0.052, 0.022, 0.028, 0.056],
    ].flat(),
  },
  street: {
    backs: true,
    firm: true,
    water: -3.9,
    x: 0,
    z: -18,
    r: 42,
    top: 20,
    low: -4.2,
    lies: [8.35, 0.1, 91.7],
    cloud: [0.055, 0.038, 0.055],
    air: [
      [0.105, 0.062, 0.085, 0.13, 0.072, 0.09, 0.085, 0.062, 0.115],
      [0.2, 0.1, 0.055, 0.105, 0.062, 0.082, 0.11, 0.064, 0.085],
    ].flat(),
  },
};
/** How long the cloud takes to close, and to open again, in seconds. */
const CLOUD = [0.5, 0.95];
/** The same for the light at the end of a shaft. */
const LIGHT = [0.34, 0.5];
/** The land from above, by day and in the evening. */
const SIGHTS = ["top", "far", "top-eve", "far-eve", "rim", "rim-eve"];

export class Wings {
  /**
   * @param o.R       the renderer
   * @param o.him     who flies (him.mjs)
   * @param o.mover   where he is
   * @param o.follow  the lens behind him
   * @param o.world   the garden
   * @param o.film    the picture
   * @param o.light   the light on him
   * @param o.sound   the sounds
   * @param o.here    () => the place he is in, or null in the garden
   * @param o.where   () => its name
   * @param o.reach   (name) => fetches a place
   * @param o.enter   (name) puts him into it
   * @param o.sea     (x, z) => how high the water is there, or null
   * @param o.shake   (k) shakes the lens
   * @param o.on      (what, detail) for what others have to do about it
   * @param o.base    where the files are
   * @param o.kind    what his flight suit has on its back: see gear.mjs
   * @param o.signal  when all of it ends
   * @param o.pause   lets the picture go on while something is made
   */
  constructor(o) {
    Object.assign(this, o);
    const { him, mover, follow } = o;
    const { scene, u } = o.world;
    this.suit = new Suit({
      him,
      scene,
      res: u.res,
      base: o.base,
      signal: o.signal,
      pause: o.pause,
      kind: o.kind,
    });
    this.flight = new Flight(him.walker);
    him.walker.flight = this.flight;
    this.flyer = new Flyer({
      mover,
      flight: this.flight,
      view: follow,
      ground: mover.ground,
      sea: (x, z) => this.water(x, z),
      tell: (what, d) => this.hear(what, d),
    });
    mover.air = follow.air = this.flyer;
    this.maps = new Map();
    this.impact = new Impact(scene, o.light, { ground: mover.ground });
    /** The light of the engines on him. */
    this.glow = { at: new V(), tone: new V(1, 0.1, 0.13), k: 0 };
    o.light.glows.push(this.glow);
    /** The way through a cloud: { to, t, ready }, and how thick it is. */
    this.trip = null;
    this.mist = 0;
    this.t = 0;
    /** How fast he falls, when he goes over an edge without flying. */
    this.fell = 0;
    /** The place he was in a moment ago, and since when. */
    this.last = null;
    this.since = 0;
    /** The light on him where no wall and no lamp is near. */
    this.sky = { six: Array.from({ length: 6 }, () => new V()), k: 0 };
  }

  get flies() {
    return this.flyer.on;
  }

  /** Straight down onto what is under him: see Flyer. */
  plunge() {
    return this.flyer.plunge();
  }

  /** Fetches the suit, how he comes down and the land from above, ahead of time. */
  ready() {
    const get = (file) => read(this.base + file, undefined, this.signal);
    return (this.loading ??= Promise.all([
      this.suit.ready(),
      get("moves/fly.bin")
        .then((file) => this.him.learn(file, LANDINGS))
        .catch(() => {}),
      this.sights(get).catch(() => {}),
    ]).then(async () => {
      const { R, world, follow, pause } = this;
      // so that nothing stands still in the moment when he takes off
      if (pause) await R.compileAsync(world.scene, follow.camera);
      if (this.open && !this.here()) this.map();
    }));
  }

  async sights(get) {
    const list = [];
    for (const name of SIGHTS) {
      const all = name.startsWith("far"); // round the horizon
      const t = await texture(await get(`above/${name}.avif`), { mip: !all });
      if (all) t.wrapS = THREE.RepeatWrapping;
      this.R.initTexture(t);
      list.push(t);
      if (this.pause) await this.pause();
    }
    const { world } = this;
    const [top, far, top2, far2, near, near2] = list;
    world.u.highFar.value = far;
    world.u.highFarEve.value = far2;
    const { material } = world.outside.group.children[0];
    const { uniforms } = material;
    uniforms.highTop.value = top;
    uniforms.highTopEve.value = top2;
    uniforms.rimTop.value = near;
    uniforms.rimTopEve.value = near2;
    this.hind = backs(world, await get("above/backs.bin"));
    this.rim = rim(await get("above/rim.bin"), material);
    world.scene.add(this.rim);
    this.seen = list;
  }

  /**
   * What only someone who flies can see of a place, the backs of its roofs and
   * what lies round it, is fetched when he first does.
   */
  over(place = this.here()) {
    if (!place || !REALM[place.name]?.backs) return Promise.resolve();
    return (place.fetched ??= (async () => {
      const get = (file) => read(this.base + file, undefined, this.signal);
      place.hind = backs(place, await get(`${place.name}/backs.bin`));
      await place.overhead?.(get, this.pause);
      const { R, world, follow, flyer } = this;
      if (this.pause) await R.compileAsync(world.scene, follow.camera);
      // now there is more to land on, and to fly into
      this.maps.delete(place.name);
      if (this.here() === place && flyer.on) flyer.over = this.map();
    })());
  }

  // everything solid in the place he is in
  map() {
    const name = this.where();
    if (!REALM[name]) return null;
    if (!this.maps.has(name)) {
      const place = this.here();
      const { world } = this;
      const list = place
        ? [
            ...(place.hard ?? []),
            ...(place.above ?? []),
            ...(place.hind ? [place.hind] : []),
          ]
        : [
            ...world.hard,
            ...world.thin,
            ...world.outside.group.children,
            ...(this.rim ? [this.rim, this.hind] : []),
          ];
      const { x, z, r, low, top } = REALM[name];
      this.maps.set(
        name,
        new Above(this.R, list, {
          x,
          z,
          half: r + 14,
          low,
          high: top + 10,
        }),
      );
    }
    return this.maps.get(name);
  }

  // how high the water is there, or null
  water(x, z) {
    const { water } = REALM[this.where()] ?? {};
    if (water === undefined || this.mover.ground.covers(x, z))
      return this.sea(x, z);
    const { over } = this.flyer;
    return !over || over.at(x, z) < water + 0.05 ? water : null;
  }

  /** Can he fly here at all? Not under a ceiling. */
  get open() {
    return !!REALM[this.where()];
  }

  /**
   * The key for a jump. In the air already, he takes off, if he has a suit on.
   * @returns whether that was meant for the suit
   */
  jump() {
    if (this.flies) return true;
    const { suit, him } = this;
    if (him.walker.act?.name !== "jump" || !this.open) return false;
    if (!suit.on) {
      this.on("bare");
      return false;
    }
    void this.off();
    return true;
  }

  async off() {
    const { suit, flyer } = this;
    if (!suit.nano) {
      // it is still on its way: he takes off when it is here
      if (this.wants) return;
      this.wants = true;
      await this.ready().catch(() => {});
      this.wants = false;
      if (!suit.nano) return;
    }
    if (!this.open || flyer.on) return;
    void this.over().catch(() => {});
    this.rule();
    this.mover.ground.perch = null;
    this.mover.ground.astray = false;
    const dressed = suit.on && suit.k > 0.9;
    this.on("dress", true);
    suit.turn(true);
    flyer.start(dressed);
  }

  /**
   * Straight up through a shaft, whatever place he is in; null: he may steer
   * again. See Flyer.
   */
  rocket(shaft) {
    const { flyer } = this;
    if (shaft && !flyer.on) {
      flyer.start(true);
      flyer.v.set(0, 1.2, 0);
    }
    flyer.shaft = shaft;
  }

  /** Into the light at the end of it. fn: he is somewhere else when it opens. */
  pierce(fn) {
    this.trip = { to: null, t: 0, ready: true, fn };
    this.quick = true;
  }

  // what holds in the place he is in
  rule() {
    const { flyer } = this;
    const place = this.here();
    flyer.realm = REALM[this.where()];
    flyer.over = this.map();
    flyer.ends = place?.ends ? (x, z) => place.ends(x, z) : null;
    const { ground } = this.mover;
    ground.meadow = this.where() !== "street";
    ground.past = (x, z) => flyer.beyond(x, z)[2];
  }

  /**
   * The suit alone, on or back into his collar.
   * @param now    at once
   * @param quiet  whoever asks brings out the mask himself
   */
  wear(on = !this.suit.on, now = false, quiet = false) {
    if (this.flies || on === this.suit.on) return false;
    // up on a roof there is no other way down
    const { ground } = this.mover;
    if (!on && !now && (ground.perch || ground.astray)) return false;
    this.on("dress", on, now, quiet);
    this.suit.turn(on, now);
    this.on("suit", on);
    return true;
  }

  /** Another one of the four things on his back, in the air as well; without a word: the next one. */
  swap(kind = SUITS[(SUITS.indexOf(this.suit.kind) + 1) % SUITS.length]) {
    if (kind === this.suit.kind || !SUITS.includes(kind)) return false;
    void this.suit
      .take(kind)
      .then((on) => {
        if (!on) return;
        if (this.suit.on) this.sound.fly("swap");
        this.on("wings", kind);
      })
      .catch(() => {});
    return true;
  }

  /** Out of a cut's way, or a shot's. */
  dodge(side) {
    return this.flyer.dodge(side >= 0 ? 1 : -1);
  }

  /** He is somewhere else all at once: no more flying. */
  stop() {
    const { flyer, flight, mover } = this;
    flyer.shaft = null;
    if (flyer.on) {
      flyer.on = flight.on = false;
      flyer.told = false;
      flyer.fast = 0;
      Object.assign(flight.s, {
        fast: 0,
        brake: 0,
        gather: 0,
        burst: 0,
        roll: 0,
      });
      flyer.v.set(0, 0, 0);
      mover.speed = 0;
      this.on("down");
    }
    this.trip = null;
    this.mist = 0;
    mover.ground.perch = null;
    mover.ground.astray = false;
  }

  // what happens up there
  hear(what, d) {
    if (what === "edge") return this.leave(d);
    const { impact, mover, flyer, sound, follow } = this;
    const { p } = mover;
    const mid = new V(p.x, p.y + 0.9, p.z);
    const up = new V(0, 1, 0);
    if (what === "burst") {
      this.shake(0.55);
      impact.ring(mid, up, 2.0, 0.34);
      if (p.y - flyer.floor(p.x, p.z) < 3) impact.dust(p, 0.8);
    } else if (what === "quick") {
      this.shake(0.4);
      const way = flyer.ahead(follow, new V());
      impact.ring(mid.addScaledVector(way, -0.8), way, 1.15, 0.28);
    } else if (what === "land" || what === "crash") this.hit(what);
    sound.fly(what);
    this.on(what, d);
  }

  // feet first, or on one knee
  hit(how) {
    const { impact, mover } = this;
    const { p } = mover;
    if (how === "crash") {
      this.shake(0.9);
      const at = new V(Math.sin(mover.yaw), 0, Math.cos(mover.yaw))
        .multiplyScalar(0.36)
        .add(p);
      impact.crash(at, mover.ground.kind(at.x, at.z));
    } else impact.dust(p, 0.25);
    this.touch(how);
  }

  // down again: the move for it, if it is here
  touch(how) {
    const { walker } = this.him;
    const name = `${walker.out ? "sword" : "fly"}_${how}`;
    walker.arms = null;
    if (!walker.has(name)) walker.begin(null, 0.28);
    else walker.begin(name, LANDINGS[name].fade);
    if (how === "crash") {
      this.mover.speed = 0;
      this.suit.landed();
    }
  }

  // ---- to the next place

  // which place he comes over next that way, if there is one; d: where he
  // flies to, { x, z }
  ahead(d) {
    const from = REALM[this.where()];
    const { p } = this.mover;
    let best = null;
    for (const [name, to] of Object.entries(REALM)) {
      if (to === from) continue;
      const x = to.lies[0] + to.x - from.lies[0] - p.x;
      const z = to.lies[2] + to.z - from.lies[2] - p.z;
      const along = x * d.x + z * d.z;
      const beside = Math.abs(x * d.z - z * d.x);
      const r = to.r + 6;
      if (along <= 0 || beside > r) continue;
      // so far it still is to its edge, and so far it lies off his way
      const far = Math.max(0, along - Math.sqrt(r * r - beside * beside));
      const off = far + 12 * Math.atan2(beside, along);
      if (!best || off < best.off) best = { name, off };
    }
    return best?.name ?? null;
  }

  // at the edge of the sky: a cloud takes him in
  leave({ x, z }) {
    if (this.trip) return;
    const { v } = this.flyer;
    const l = Math.hypot(v.x, v.z);
    const d = l > 1 ? { x: v.x / l, z: v.z / l } : { x, z };
    const to = this.ahead(d);
    const trip = (this.trip = { to, d, t: 0, ready: !to || to === "garden" });
    if (!trip.ready)
      this.reach(to)
        .then((place) => this.over(place).catch(() => {}))
        .then(
          () => (trip.ready = true),
          () => {
            trip.to = null;
            trip.ready = true;
          },
        );
  }

  pass(dt) {
    const { trip } = this;
    if (!trip && !this.mist) this.quick = false;
    const [shut, open] = this.quick ? LIGHT : CLOUD;
    this.mist = clamp(this.mist + (trip ? dt / shut : -dt / open), 0, 1);
    if (trip && this.mist >= 1) {
      trip.t += dt;
      if (trip.fn) {
        this.trip = null;
        trip.fn();
      } else if (trip.ready && trip.t > 0.2) this.arrive(trip);
    }
    const u = this.film.m.out.uniforms;
    u.mist.value = this.mist;
    u.now.value = this.t % 600;
    const { cloud } = REALM[this.where()] ?? REALM.garden;
    const eve = this.where() === "garden" ? this.world.u.eve.value : 0;
    this.tone ??= new V(...cloud);
    this.tone.lerp(
      new V(...cloud).lerp(new V(0.16, 0.13, 0.2), eve),
      1 - Math.exp(-dt * 6),
    );
    u.cloud.value.copy(this.tone);
  }

  // out of the cloud: over the next place, on the same line; or back again
  arrive({ to, d }) {
    const { mover, flyer, follow } = this;
    const { p } = mover;
    this.trip = null;
    const from = REALM[this.where()];
    const v = flyer.v;
    if (to) {
      const next = REALM[to];
      p.x += from.lies[0] - next.lies[0];
      p.y += from.lies[1] - next.lies[1];
      p.z += from.lies[2] - next.lies[2];
      this.enter(to);
      this.rule();
    } else {
      // nothing lies that way: he comes out of it the other way round
      d.x = flyer.realm.x - p.x;
      d.z = flyer.realm.z - p.z;
      const l = Math.hypot(d.x, d.z) || 1;
      d.x /= l;
      d.z /= l;
    }
    const { realm } = flyer;
    // he comes in at the edge, along his way
    const x = p.x - realm.x;
    const z = p.z - realm.z;
    const along = x * d.x + z * d.z;
    const side = clamp(x * d.z - z * d.x, -realm.r * 0.45, realm.r * 0.45);
    const back = -Math.sqrt((realm.r - 3) ** 2 - side ** 2);
    const far = to ? back : Math.min(along, back);
    p.x = realm.x + d.x * far + d.z * side;
    p.z = realm.z + d.z * far - d.x * side;
    for (let i = 0; i < 40 && flyer.beyond(p.x, p.z)[2] > -2; i++) {
      p.x += d.x;
      p.z += d.z;
    }
    p.y = clamp(p.y, flyer.floor(p.x, p.z) + 3.5, realm.top - 2);
    const speed = Math.max(9, Math.hypot(v.x, v.z));
    v.set(d.x * speed, v.y * 0.3, d.z * speed);
    mover.yaw = Math.atan2(d.x, d.z);
    this.flight.first = true;
    follow.snap(mover, clamp(follow.pitch, -0.4, 0.1));
    this.on("arrive", to);
  }

  // up there, and beyond the fence, the light on him is that of the sky
  bright() {
    const { sky, mover } = this;
    const { p, ground } = mover;
    const light = this.here()?.light ?? this.light;
    light.open = sky;
    sky.k = 0;
    const realm = REALM[this.where()];
    if (!realm || !(this.flies || ground.perch)) return;
    const { x0, y0, nx, ny, cell } = light.grid;
    const out = Math.max(
      x0 - p.x,
      p.x - x0 - nx * cell,
      y0 + p.z,
      -p.z - y0 - ny * cell,
    );
    const high = p.y - Math.max(ground.height(p.x, p.z), realm.low);
    sky.k = Math.max(soft((high - 1.6) / 3), soft((out + 1) / 2.5));
    const eve = realm.late ? this.world.u.eve.value : 0;
    sky.six.forEach((v, i) => {
      v.fromArray(realm.air, i * 3);
      if (eve) v.lerp(new V().fromArray(realm.late, i * 3), eve);
    });
  }

  /** Once a frame, after he has moved. */
  update(dt) {
    this.t += dt;
    this.bright();
    const { suit, flyer, mover, glow, world, follow } = this;
    this.impact.update(dt);
    const told = suit.update(
      dt,
      flyer.engines,
      flyer.on ? 0 : mover.speed,
      mover.p.y,
    );
    if (told) this.on(told);
    glow.at.set(
      mover.p.x - Math.sin(mover.yaw) * 0.3,
      mover.p.y + 0.9,
      mover.p.z - Math.cos(mover.yaw) * 0.3,
    );
    glow.k = suit.k > 0 ? 0.16 * suit.push : 0;
    this.sound.soar(
      flyer.on ? suit.push : 0,
      flyer.on ? clamp(flyer.v.length() / 17, 0, 1) : 0,
    );
    this.pass(dt);
    // what only he sees who flies is fetched soon after he has come in
    const place = this.here();
    if (place !== this.last) {
      this.last = place;
      this.since = 0;
    }
    this.since += dt;
    if (place && this.since > 3 && !place.fetched && this.suit.nano)
      void this.over(place).catch(() => {});
    // near the edge the next place is fetched, so that the cloud can be short
    if (flyer.on && !this.trip && flyer.fast > 0.5) {
      const { x, z, r } = flyer.realm;
      const { v } = flyer;
      const l = Math.hypot(v.x, v.z) || 1;
      const d = { x: v.x / l, z: v.z / l };
      if (Math.hypot(mover.p.x - x, mover.p.z - z) > r * 0.42) {
        const to = this.ahead(d);
        if (to && to !== "garden") void this.reach(to).catch(() => {});
      }
    }
    // off the roof again
    const { ground, p } = mover;
    if ((ground.perch || ground.astray) && !flyer.on) {
      ground.perch = null;
      if (flyer.stands()) ground.perch = flyer.over;
      else ground.astray = ground.room(p.x, p.z) < 0.3;
    }
    // down from a roof without flying: it goes into his knees
    if (flyer.on) this.fell = 0;
    else if (mover.drop > 0) this.fell = mover.drop;
    else if (this.fell > 0) {
      if (this.fell > 5.6) {
        const how = this.fell > 8.4 ? "crash" : "land";
        this.hit(how);
        this.sound.fly(how);
      }
      this.fell = 0;
    }
    // off a roof or a rock and into the water: the engines catch him
    if (!flyer.on && (ground.perch || ground.astray)) {
      const sea = flyer.sea?.(p.x, p.z) ?? flyer.realm.low + 0.3;
      if (p.y < sea + 0.05) void this.off();
    }
    // from up there the land is another picture
    const up = flyer.on || ground.perch;
    // (and beside the garden as well: the old one was taken in its middle)
    const eye = follow.camera.position;
    const town = this.here()?.town;
    let to = 0;
    // (behind the houses, down in their gardens, there is only the town; and
    // over the railing the lens looks down on its river, also when he walks)
    if (town)
      to =
        ground.perch && p.y < 1
          ? 1
          : Math.max(soft((eye.y - 2.2) / 1.6), soft(town.beside(eye)));
    else if (up && this.seen && this.where() === "garden")
      to = Math.max(
        soft((eye.y - 2.4) / 3.4),
        soft((Math.hypot(eye.x - 0.4, eye.z - 1.4) - 12) / 6),
      );
    const { high } = world.u;
    high.value += (to - high.value) * (1 - Math.exp(-dt * 5));
    if (Math.abs(high.value - to) < 0.002) high.value = to;
    if (this.rim) this.rim.visible = high.value > 0 && !this.here();
    town?.see(high.value);
    const hind = this.here() ? this.here().hind : this.hind;
    if (hind) hind.visible = !!up;
  }

  dispose() {
    this.suit.dispose();
    this.impact.dispose();
    for (const t of this.seen ?? []) t.dispose();
    this.rim?.geometry.dispose();
  }
}
