// He flies. Let go he hangs in the air; steered he glides to any side; with
// the key for running held down he lies flat in the wind and goes where the
// lens looks. Down on the ground he lands, on his feet or, out of a quick
// dive, on one knee.
//
// This says where he is and how fast. How he holds himself is told to
// hero/flight.mjs, what the engines do to suit.mjs.
import * as THREE from "three";
import { wrap } from "./mover.mjs";

const { Vector3: V } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mix = (a, b, k) => a + (b - a) * k;
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
/** Metres a second: gliding, up and down, and flat out. */
const PACE = { glide: 6.4, lift: 5.2, fast: 17 };
/** So quick on the way down, and it is a landing on one knee. */
const HARD = 6.5;
/** How long his body and the suit take to be ready, in seconds. */
const DRESS = 0.98;
const BURST = 0.34;
const ROLL = 0.52;
const WIDTH = 0.3;
/** So far above the ground he stands on something. */
const ON = 0.12;

export class Flyer {
  /**
   * @param o.mover   where he is (mover.mjs)
   * @param o.flight  how he holds himself (hero/flight.mjs)
   * @param o.suit    what he wears for it (suit.mjs)
   * @param o.view    where the lens looks: { yaw, pitch }
   * @param o.ground  what he can stand on
   * @param o.sea     (x, z) => how high the water is there, or null
   * @param o.tell    called with what happens: "off", "burst", "quick",
   *                  "calm", "land", "crash", "roll", "edge"
   */
  constructor(o) {
    Object.assign(this, o);
    this.on = false;
    /** How fast, in the page's axes. */
    this.v = new V();
    this.acc = new V();
    this.fast = 0;
    this.t = 0;
    /** Since when he is ready to fly; before that the suit still comes. */
    this.ready = 0;
    this.turn = 0;
    this.roll = null;
    /** Where he may fly: { x, z, r, top }, round where, how far, how high. */
    this.realm = { x: 0, z: 0, r: 34, top: 20 };
    /** What stands there from above: above.mjs, as soon as it is known. */
    this.over = null;
    /** Where the place ends of its own accord: (x, z) => as beyond(), or null. */
    this.ends = null;
    /**
     * Straight up through a shaft: { x, z, fast, rate }, its middle, how fast in
     * the end, and how soon. Meanwhile nobody steers him.
     */
    this.shaft = null;
  }

  /** What is under him there: the ground, a roof, the water. */
  floor(x, z) {
    let h = -99;
    const { ground, over } = this;
    const own = this.inside(x, z);
    if (own) h = ground.height(x, z);
    const top = over?.at(x, z) ?? h;
    const { low, empty } = this.realm;
    if (empty !== undefined && top < low + 0.2 && !own) return empty;
    // under a roof the ground counts, on top of it the roof; outside, under a
    // branch or a gate, the land as it is without them
    const up = this.mover.p.y + 0.55;
    if (top < up) h = Math.max(h, top);
    else if (!own) h = Math.min(over.wide(x, z), up);
    const sea = this.sea?.(x, z);
    return sea === null || sea === undefined ? h : Math.max(h, sea);
  }

  // the top of what stands under him there and can't be seen from above: a
  // table under a roof, a branch under others
  table(p, floor) {
    const { ground } = this;
    if (!this.inside(p.x, p.z)) return -99;
    const { cell } = ground.solid;
    for (let y = p.y + 0.3; y > floor + 0.3; y -= cell)
      if (ground.solidAt(p.x, y, p.z)) return y + cell * 0.5;
    return -99;
  }

  // off to the side, where nothing stands under him
  drift(dt, floor) {
    const { p } = this.mover;
    let way = null;
    for (let i = 0; i < 8; i++) {
      const x = Math.cos((i * Math.PI) / 4);
      const z = Math.sin((i * Math.PI) / 4);
      let r = 0.3;
      while (
        r < 1.6 &&
        this.table({ x: p.x + x * r, y: p.y, z: p.z + z * r }, floor) > floor
      )
        r += 0.3;
      if (!way || r < way.r) way = { x, z, r };
    }
    this.v.x += way.x * 14 * dt;
    this.v.z += way.z * 14 * dt;
  }

  /** Is that on the map he can walk on? */
  inside(x, z) {
    return this.ground.covers(x, z);
  }

  /** Can he come down there? In the town on anything, else only on the map. */
  firm(x, z) {
    const { realm, over } = this;
    if (this.inside(x, z)) return true;
    if (!realm.firm || !over) return false;
    // (and nothing over his head)
    const top = over.at(x, z);
    return top > realm.low + 0.2 && top < this.mover.p.y + 0.6;
  }

  /** Off the ground, or out of a jump. dressed: he has the suit on already. */
  start(dressed) {
    if (this.on) return;
    const { mover, flight, v } = this;
    const { p, yaw } = mover;
    this.on = true;
    this.t = 0;
    this.ready = dressed ? 0.16 : DRESS;
    v.set(
      Math.sin(yaw) * mover.speed * 0.6,
      Math.max(1.6, -mover.drop),
      Math.cos(yaw) * mover.speed * 0.6,
    );
    this.acc.set(0, 0, 0);
    this.fast = this.turn = 0;
    this.roll = null;
    this.quick = this.falls = false;
    this.from = p.y;
    mover.leap = false;
    mover.drop = 0;
    flight.on = true;
    flight.first = true;
    this.tell("off", { dressed });
  }

  /** Out of the way, round his own length. side: 1 to his right, -1 to his left. */
  dodge(side) {
    if (this.roll || this.t < this.ready) return false;
    this.roll = { t: 0, side };
    this.tell("roll");
    return true;
  }

  /**
   * Straight down, as if something had let go of him. What comes of it is told
   * with "crash": there `fell` is true. Not over water, and not out of a step's
   * height.
   */
  plunge() {
    const { p } = this.mover;
    if (!this.on || this.falls || this.t < this.ready) return false;
    const floor = this.floor(p.x, p.z);
    if (this.wet(p.x, p.z, floor) || !this.firm(p.x, p.z)) return false;
    if (p.y - floor < 2) return false;
    this.falls = true;
    this.roll = null;
    return true;
  }

  /**
   * @param go  { x, y, pace, up, down }: as seen by the lens
   */
  update(dt, go) {
    if (this.shaft) return this.rockets(dt);
    const { mover, v, acc, flight, view } = this;
    const { p } = mover;
    const s = flight.s;
    this.t += dt;
    const was = v.clone();
    const flies = this.t >= this.ready;
    const size = Math.min(1, Math.hypot(go.x, go.y));
    const quick = flies && go.pace === "sprint" && go.y > -0.4;
    if (quick !== this.quick) {
      this.quick = quick;
      this.tell(quick ? "quick" : "calm");
      // the engines throw him forward at once
      if (quick)
        v.addScaledVector(this.ahead(view, new V()), 4.5).clampLength(
          0,
          PACE.fast,
        );
    }
    this.fast += ((quick ? 1 : 0) - this.fast) * (1 - Math.exp(-dt * 5.5));

    // ---- where he wants to go
    const goal = new V();
    let rate = 0;
    const lift = (go.up ? 1 : 0) - (go.down ? 1 : 0);
    if (!flies) {
      // carried up by nothing yet: he slows down and hangs there
      const k = this.t / this.ready;
      goal.set(0, k < 0.7 ? 1.1 : 0.4, 0);
      rate = 4.2;
    } else if (quick) {
      this.ahead(view, goal);
      goal.y += lift * 0.5;
      goal.normalize().multiplyScalar(PACE.fast);
      rate = 2.6;
    } else {
      const [sin, cos] = [Math.sin(view.yaw), Math.cos(view.yaw)];
      goal
        .set(sin * go.y - cos * go.x, 0, cos * go.y + sin * go.x)
        .multiplyScalar(PACE.glide);
      goal.y = lift * PACE.lift;
      // looking up or down, he goes that way a little too
      if (go.y > 0) goal.y += Math.sin(view.pitch + 0.13) * go.y * 3.2;
      rate = size > 0.08 || lift ? 3.4 : 2.7;
    }
    if (this.t < this.ready + BURST && flies) goal.y += 3.4;
    let most = 46;
    if (this.falls) {
      goal.set(Math.sin(mover.yaw) * 5, -38, Math.cos(mover.yaw) * 5);
      [rate, most] = [9, 190];
      if (this.wet(p.x, p.z, this.floor(p.x, p.z))) this.falls = false;
    }
    const step = goal.sub(v).multiplyScalar(1 - Math.exp(-dt * rate));
    v.add(step.clampLength(0, most * dt));
    if (this.roll) {
      const r = this.roll;
      r.t += dt;
      const k = r.t / ROLL;
      const push = 26 * Math.sin(Math.PI * clamp(k, 0, 1)) * dt;
      v.x -= Math.cos(mover.yaw) * r.side * push;
      v.z += Math.sin(mover.yaw) * r.side * push;
      if (k >= 1) this.roll = null;
    }
    this.edge(dt);

    // ---- there he goes, along what stands in his way
    const x0 = p.x;
    const z0 = p.z;
    this.slide(dt);
    p.y += v.y * dt;
    let floor = this.floor(p.x, p.z);
    const water = this.wet(p.x, p.z, floor);
    // above a table or a thin branch he drifts off to the side
    const table = this.table(p, floor);
    if (table > floor) {
      this.drift(dt, floor);
      floor = table;
    }
    const stands = !water && table < floor && this.firm(p.x, p.z);
    // so flat he goes lower
    const low = floor - 0.42 * this.fast + (stands ? 0 : 0.5);
    const gap = p.y - low;
    let down = false;
    if (gap <= 0) {
      // over a meadow at once, but over nothing at all a step takes a while
      p.y = floor === this.realm.empty ? Math.min(low, p.y + 9 * dt) : low;
      // flat out he may brush over it, but out of a dive he comes down
      const dives = this.ahead(view, new V()).y < -0.42 || v.y < -7;
      if (stands && flies && !go.up && (!quick || go.down || dives))
        down = true;
      else v.y = Math.max(v.y, 0);
    }
    // the engines press on the ground: they hold him a little off it
    else if (gap < 0.5 && !go.down && flies && v.y < 0 && !stands)
      v.y *= Math.exp(-dt * 9);

    // ---- which way he faces
    const before = mover.yaw;
    const flat = Math.hypot(v.x, v.z);
    let to = null;
    if (quick && flat > 1.5) to = Math.atan2(v.x, v.z);
    else if (flies && size > 0.08) to = view.yaw;
    if (to !== null)
      mover.yaw += clamp(
        wrap(to - mover.yaw) * (1 - Math.exp(-dt * (quick ? 9 : 5))),
        -6 * dt,
        6 * dt,
      );
    const spin = wrap(mover.yaw - before) / Math.max(dt, 1e-3);
    this.turn += (spin - this.turn) * (1 - Math.exp(-dt * 8));
    mover.turned = wrap(mover.yaw - before);
    mover.speed = Math.hypot(p.x - x0, p.z - z0) / Math.max(dt, 1e-3);

    // ---- and what his body feels of it, in his own axes
    const raw = v.clone().sub(was).divideScalar(Math.max(dt, 1e-3));
    acc.lerp(raw.clampLength(0, 40), 1 - Math.exp(-dt * 10));
    const own = (from, out) => {
      const [sin, cos] = [Math.sin(mover.yaw), Math.cos(mover.yaw)];
      return out.set(
        from.x * cos - from.z * sin,
        from.y,
        from.x * sin + from.z * cos,
      );
    };
    own(v, s.v);
    own(acc, s.acc);
    s.turn = this.turn;
    s.fast = this.fast;
    const against = -acc.dot(v) / Math.max(1.5, v.length());
    const brake = quick
      ? 0
      : soft((against - 7) / 11) * soft((v.length() - 2) / 5);
    s.brake +=
      (brake - s.brake) * (1 - Math.exp(-dt * (brake > s.brake ? 16 : 5)));
    s.near = soft((2.6 - (p.y - floor)) / 1.8);
    const k = this.t / this.ready;
    s.gather =
      this.ready > 0.5 ? soft(k / 0.3) * (1 - soft((k - 0.78) / 0.2)) : 0;
    s.burst =
      soft((this.t - this.ready + 0.1) / 0.12) *
      (1 - soft((this.t - this.ready - 0.16) / 0.42)) *
      (this.ready > 0.5 ? 1 : 0.55);
    s.roll = this.roll
      ? this.roll.side * soft(this.roll.t / ROLL) * Math.PI * 2
      : 0;
    if (flies && !this.told) {
      this.told = true;
      this.tell("burst");
    }
    if (down) this.land(-was.y);
  }

  // up through the shaft
  rockets(dt) {
    const { mover, v, acc, flight, shaft } = this;
    const { p } = mover;
    const { s } = flight;
    this.t += dt;
    const was = v.y;
    const near = 1 - Math.exp(-dt * 6);
    v.set(0, v.y + (shaft.fast - v.y) * (1 - Math.exp(-dt * shaft.rate)), 0);
    p.x += (shaft.x - p.x) * near;
    p.z += (shaft.z - p.z) * near;
    p.y += v.y * dt;
    this.fast *= 1 - near;
    this.turn *= 1 - near;
    mover.turned = 0;
    mover.speed = 0;
    acc.lerp(
      new V(0, clamp((v.y - was) / Math.max(dt, 1e-3), -40, 40), 0),
      1 - Math.exp(-dt * 10),
    );
    s.v.copy(v);
    s.acc.copy(acc);
    Object.assign(s, { turn: this.turn, fast: this.fast, brake: 0, gather: 0 });
    s.near = 0;
    s.roll = 0;
    s.burst = soft((v.y - 1.5) / 5) * 0.8;
    this.told = true;
  }

  // which way "ahead" is, flat out
  ahead({ yaw, pitch }, out) {
    // the lens looks a little down on him: level is level
    const up = clamp(pitch + 0.13, -1.2, 1.1);
    const c = Math.cos(up);
    return out.set(Math.sin(yaw) * c, Math.sin(up), Math.cos(yaw) * c);
  }

  /** What the engines do about it: see Suit. */
  get engines() {
    const { flight, t, ready, fast } = this;
    const { s } = flight;
    if (!this.on) return null;
    const lit = soft((t - ready + 0.12) / 0.14);
    const work = 0.42 + 0.05 * s.v.y + 0.3 * soft(Math.hypot(s.v.x, s.v.z) / 6);
    return {
      push:
        lit *
        clamp(mix(work, 1.3, fast) + 0.7 * s.burst + 0.5 * s.brake, 0.12, 1.6),
      swing: 10 * s.brake * -1 - 8 * clamp(s.v.z / 6, -1, 1) * (1 - fast),
      turn: clamp(s.turn / 2, -1, 1),
      lift: clamp(s.v.y / 6, -1, 1),
      flare: s.brake * 1.4 + 0.8 * s.burst,
      brake: s.brake,
      burst: s.burst,
      gather: s.gather,
      // round his own length: in the middle of it everything is close to him
      rolls: this.roll
        ? Math.sin(Math.PI * clamp(this.roll.t / ROLL, 0, 1))
        : 0,
      quick: fast,
      fast: fast * soft((s.v.length() - 6) / 6),
    };
  }

  /** Which way is out of where he may fly, and how far beyond its edge he is. */
  beyond(x, z) {
    const { realm, ends } = this;
    const dx = x - realm.x;
    const dz = z - realm.z;
    const far = Math.hypot(dx, dz) || 1;
    const out = [dx / far, dz / far, far - realm.r];
    const own = ends?.(x, z);
    return own && own[2] > out[2] ? own : out;
  }

  // at the end of the sky the wind turns against him; tell says it once, so
  // that a cloud can carry him on
  edge(dt) {
    const { p } = this.mover;
    const { v, realm } = this;
    const [x, z, over] = this.beyond(p.x, p.z);
    if (over > 0) {
      const out = v.x * x + v.z * z;
      if (out > 0) {
        this.tell("edge", { x, z });
        const k = 1 - Math.exp(-dt * (2 + 4 * over));
        v.x -= x * out * k;
        v.z -= z * out * k;
      }
      v.x -= x * over * 3 * dt;
      v.z -= z * over * 3 * dt;
    }
    const high = p.y - realm.top;
    if (high > -2 && v.y > 0) v.y *= Math.exp(-dt * (high + 2) * 3);
    if (high > 0) v.y -= high * 4 * dt;
  }

  /** Is he on something, or where the map of the ground doesn't reach? */
  stands() {
    const { p } = this.mover;
    const { ground } = this;
    return !this.inside(p.x, p.z) || p.y > ground.height(p.x, p.z) + ON;
  }

  wet(x, z, floor) {
    const sea = this.sea?.(x, z);
    return sea !== null && sea !== undefined && floor <= sea + 0.02;
  }

  // is there something at this height he would fly into?
  blocked(x, z, y) {
    const { ground, over } = this;
    const own = this.inside(x, z);
    const top = over?.at(x, z) ?? -99;
    // walls the coarse blocks know nothing of: the bank of the river, or a house
    // outside. What is as high but narrow, a gate or a bridge, he flies under
    const wall = y + 1.3;
    if (own ? ground.height(x, z) > wall : top > wall && over.wide(x, z) > wall)
      return true;
    // (what is lower than the first of these is a step: see floor)
    for (const h of [y + 0.58, y + 1, y + 1.55]) {
      if (own && ground.solidAt(x, h, z)) return true;
      // what the coarse blocks don't reach any more: a roof, a gate, a fir
      if (h > this.blocks && h < top) return true;
    }
    return false;
  }

  /** So high the coarse blocks of the map reach. */
  get blocks() {
    const s = this.ground.solid;
    return s.z0 + s.nz * s.cell;
  }

  slide(dt) {
    const { p } = this.mover;
    const { v } = this;
    const far = Math.hypot(v.x, v.z) * dt;
    const n = Math.max(1, Math.ceil(far / 0.12));
    for (let i = 0; i < n; i++) {
      const dx = (v.x * dt) / n;
      const dz = (v.z * dt) / n;
      const l = Math.hypot(dx, dz) || 1;
      const [ux, uz] = [(dx / l) * WIDTH, (dz / l) * WIDTH];
      if (!this.blocked(p.x + dx + ux, p.z + dz + uz, p.y)) {
        p.x += dx;
        p.z += dz;
        continue;
      }
      // over it, if that's not far: the engines lift him
      if (!this.blocked(p.x + dx + ux, p.z + dz + uz, p.y + 0.9)) {
        v.y = Math.max(v.y, 4.5);
        p.y += 0.03;
      }
      const sx = !this.blocked(p.x + dx + Math.sign(dx) * WIDTH, p.z, p.y);
      const sz = !this.blocked(p.x, p.z + dz + Math.sign(dz) * WIDTH, p.y);
      if (sx) p.x += dx;
      else v.x *= -0.15;
      if (sz) p.z += dz;
      else v.z *= -0.15;
      if (!sx && !sz) break;
    }
  }

  // down. quick: how fast he came
  land(quick) {
    const { mover, flight, v, ground } = this;
    const { p } = mover;
    this.on = false;
    this.told = false;
    flight.on = false;
    flight.s.burst = flight.s.gather = flight.s.brake = flight.s.roll = 0;
    p.y = this.floor(p.x, p.z);
    mover.speed = Math.min(6.4, Math.hypot(v.x, v.z));
    mover.was.set(v.x, 0, v.z);
    mover.push.set(0, 0, 0);
    mover.drop = 0;
    v.set(0, 0, 0);
    // on a roof or a rock, or down where he always walks?
    ground.perch = null;
    ground.astray = ground.room(p.x, p.z) < WIDTH;
    if (this.stands()) ground.perch = this.over;
    const fell = !!this.falls;
    this.falls = false;
    this.tell(fell || quick > HARD ? "crash" : "land", { quick, fell });
  }
}
