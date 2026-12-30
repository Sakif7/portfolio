// What he does at the dock behind the lift. He picks a suit behind its glass
// and a sword in the rack, and walks to the middle of the platform. There he
// goes low, a hand over his sword, the arms of the crane come down to him, the
// scabbard grows into the big blade, the suit forms from his heart outwards,
// the reactor flares up, and he draws. Twice up from the
// platform, and the engines carry him through the shaft into the garden.
import * as THREE from "three";
import { SUITS } from "./gear.mjs";
import { SWORDS } from "./great.mjs";

const { Vector3: V } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
/** When what happens while he powers up, in seconds, from when he goes low. */
const AT = {
  low: 0,
  crane: 0.05,
  blade: 0.5,
  // both of these begin a little before one sees it
  grows: 0.52,
  boom: 2.18,
  suit: 1.3,
  mask: 2.12,
  flare: 2.52,
  draw: 2.7,
  rest: 3.12,
  end: 4.2,
};
/** With the sword in his hand he puts it away first. */
const AWAY = 1.02;
/** How long the scabbard takes to become the big blade. */
const GROWS = 0.95;
/**
 * The way of the lens: when, from where, what it looks at and how wide. All of
 * it beside the middle of the platform: x to the right of who comes in there,
 * y towards the lift (that way he looks), z up.
 */
const SHOTS = [
  [-1.1, [2.1, 3.1, 1.4], [0, 0.1, 1.15], 40],
  [0, [1.5, 3.3, 1.2], [0, 0.1, 1.05], 40],
  [0.7, [-1.9, 2.6, 0.95], [-0.1, 0, 0.9], 40],
  [1.4, [-3.05, 0.75, 0.86], [-0.1, -0.2, 0.92], 40],
  [2.15, [-1.7, 2.85, 0.95], [0, 0, 1.12], 40],
  [2.65, [0.75, 3.3, 0.6], [0, 0, 1.28], 44],
  [3.3, [1.35, 3.25, 0.5], [0, 0, 1.4], 47],
  [4.3, [1.7, 3.2, 0.52], [0, 0, 1.4], 47],
];
/** The way up: how fast in the end, and when the cloud comes. */
const UP = { fast: 17, waits: 0.42, cloud: 0.6 };
/** Out in the garden: which way he looks, and where the lens waits for him, beside the lid. */
const OUT = { yaw: Math.PI * 1.2, lens: [2.4, 0.95, -2.9] };
/** He may start from so far beside the middle of the platform, in metres. */
const NEAR = 2.35;

/** One smooth line through points in time. */
function along(keys, t) {
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1][0] < t) i++;
  const p = [i - 1, i, i + 1, i + 2].map(
    (k) => keys[clamp(k, 0, keys.length - 1)],
  );
  const [, a, b] = p;
  const h = b[0] - a[0];
  const u = clamp((t - a[0]) / h, 0, 1);
  const flat = (k) => [...k[1], ...k[2], k[3]];
  const [y0, y1, y2, y3] = p.map(flat);
  const slope = (q, r, s, v) => (q === r ? 0 : (v - s) / (r - q));
  const [u2, u3] = [u * u, u * u * u];
  return y1.map((y, k) => {
    const m1 = slope(p[0][0], b[0], y0[k], y2[k]) * h;
    const m2 = slope(a[0], p[3][0], y1[k], y3[k]) * h;
    return (
      y * (2 * u3 - 3 * u2 + 1) +
      m1 * (u3 - 2 * u2 + u) +
      y2[k] * (3 * u2 - 2 * u3) +
      m2 * (u3 - u2)
    );
  });
}

export class Dock {
  /**
   * @param o  { him, mover, walker, wings, great, sword(name): he takes that
   *           one, fang(on), sound, weapon,
   *           follow, shake(k), tell(what, d), cut(sec): the lens gets that
   *           long to its next place, hall(): the hall or null,
   *           where(): where he is, enter(name), hatch(): the lid in the garden,
   *           calm }
   */
  constructor(o) {
    Object.assign(this, o);
    /** While he powers up: { t, told }. */
    this.power = null;
    /** While the engines carry him up: { t, out }. */
    this.rise = null;
    this.eye = { p: new V(), to: new V(), fov: 40 };
    /** What was told last about it. */
    this.said = null;
  }

  get vault() {
    return this.hall()?.vault ?? null;
  }

  /** Nobody else may tell him anything just now. */
  get busy() {
    return !!this.power || !!this.rise;
  }

  /** Is he on the platform? */
  get stands() {
    const { vault, mover } = this;
    if (!vault || this.where() !== "hall") return false;
    const { x, z } = vault.stand;
    return Math.hypot(mover.p.x - x, mover.p.z - z) < NEAR;
  }

  /** What is there to use: for the signs over it. */
  spots() {
    const { vault } = this;
    const out = [];
    for (const [kind, set] of [
      ["suit", vault.suits],
      ["blade", vault.swords],
    ])
      for (const e of Object.values(set))
        out.push({
          id: `${kind}-${e.name}`,
          where: "hall",
          ...vault.spot(e),
          reach: kind === "suit" ? 1.15 : 0.95,
          unless: () => e.chosen,
        });
    const { stand } = vault;
    out.push({
      id: "power",
      where: "hall",
      at: stand.clone().setY(stand.y + 1.1),
      top: stand.clone().setY(stand.y + 2.05),
      reach: 1.15,
      unless: () => this.wings.suit.on,
    });
    return out;
  }

  /** Another suit, or another sword. If he has a suit on, it changes at once. */
  pick(id) {
    const [kind, name] = id.split("-");
    const { wings, sound } = this;
    if (kind === "suit" && SUITS.includes(name)) {
      wings.swap(name);
      sound.dock("chosen");
    } else if (kind === "blade" && SWORDS.includes(name)) {
      void this.sword(name);
      sound.dock("chosen");
    }
  }

  /** Where he stands to power up, and which way he looks. */
  get place() {
    const { x, z } = this.vault.stand;
    return [x, z, this.hall().heading()];
  }

  start() {
    const { walker, vault } = this;
    this.power = { t: walker.out ? -AWAY : 0, told: {} };
    walker.arms = null;
    if (walker.out) walker.begin("sheathe", 0.2);
    vault.openTo = 0;
    this.cut(0.5);
  }

  /** The rest of it at once. */
  skip() {
    const { power, walker, wings, great, vault } = this;
    if (!power) return;
    this.power = null;
    great.hip = null;
    wings.wear(true, true);
    this.fang(true);
    vault.reachTo = 0;
    vault.grips = 0;
    walker.begin("draw", 0.06);
    this.cut(0.7);
  }

  // each of these once, when its time has come
  once(name, fn) {
    const { t, told } = this.power;
    if (told[name] || t < AT[name]) return;
    told[name] = true;
    fn();
  }

  run(dt) {
    const { power, walker, wings, great, vault, sound } = this;
    power.t += dt;
    const { t } = power;
    this.once("crane", () => {
      vault.reachTo = 1;
      sound.dock("crane");
    });
    this.once("low", () => {
      walker.begin("ready_to_draw", 0.36);
      vault.surge = 0.35;
      sound.cloth();
    });
    this.once("grows", () => sound.dock("grow"));
    if (t > AT.blade && !walker.out) {
      great.hip = soft((t - AT.blade) / GROWS);
      if (t < AT.blade + GROWS) this.glows(dt, great.hip);
    }
    this.once("suit", () => {
      wings.wear(true, false, true);
      vault.grips = 1;
      sound.fly("off");
    });
    this.once("boom", () => sound.dock("pulse"));
    this.once("mask", () => this.fang(true));
    if (t > AT.suit - 0.2 && t < AT.flare - 0.15) this.sparks(dt);
    this.once("flare", () => {
      vault.reachTo = 0;
      vault.grips = 0;
      vault.surge = 1.7;
      this.shake(0.75);
      const up = new V(0, 1, 0);
      const p = this.mover.p.clone();
      const { impact } = wings;
      impact.ring(p.clone().setY(p.y + 0.08), up, 3.1, 0.6, 1.1);
      impact.ring(p.clone().setY(p.y + 1.1), up, 1.9, 0.4, 0.8);
      sound.dock("crane");
    });
    this.once("draw", () => {
      walker.begin("draw", 0.07);
      this.shake(0.35);
    });
    this.once("rest", () => {
      if (walker.has("sword_shoulder")) walker.pose("sword_shoulder");
    });
    if (t < AT.end) return;
    this.power = null;
    this.cut(0.9);
  }

  // light creeps along the scabbard while it grows
  glows(dt, k) {
    const { P } = this.walker;
    const { sparks } = this.weapon.blast;
    this.owed = (this.owed ?? 0) + dt * 46;
    while (this.owed > 1) {
      this.owed--;
      const at = P.pos("cc_sword_sheathed").addScaledVector(
        new V(1, 0, 0).applyQuaternion(P.quat("cc_sword_sheathed")),
        -0.15 + 1.5 * k + 0.1 * (Math.random() - 0.5),
      );
      sparks.floor = this.mover.p.y;
      sparks.throw(at, 1, 1.5);
    }
  }

  // the hands of the crane at work on him
  sparks(dt) {
    const { vault, weapon, mover } = this;
    if (vault.reach < 0.9) return;
    const { sparks } = weapon.blast;
    this.owed = (this.owed ?? 0) + dt * 120;
    const hands = vault.hands();
    const mid = mover.p.clone();
    mid.y += 1.15;
    while (this.owed > 1) {
      this.owed--;
      const from = hands[Math.floor(Math.random() * hands.length)];
      const to = from.clone().lerp(mid, 0.35 + 0.3 * Math.random());
      sparks.floor = mover.p.y;
      sparks.throw(to, 1, 2.4, from.clone().sub(mid).normalize());
    }
  }

  // ---- up through the shaft

  /**
   * The key for a jump. In the air over the platform, with a suit on, he leaves.
   * @returns whether that was meant for the dock
   */
  jump() {
    if (this.rise) return true;
    const { walker, wings } = this;
    if (walker.act?.name !== "jump" || !this.stands || !wings.suit.on)
      return false;
    this.launch();
    return true;
  }

  launch() {
    const { vault, wings } = this;
    const { x, z } = vault.stand;
    // the lens starts out from where it is now
    const { position } = this.follow.camera;
    this.rise = {
      t: 0,
      out: false,
      way: Math.atan2(position.x - x, position.z - z),
    };
    vault.openTo = 1;
    vault.reachTo = 0;
    vault.surge = 1.2;
    wings.rocket({ x, z, fast: 0.9, rate: 3 });
    this.sound.dock("iris");
    this.cut(0.35);
  }

  climb(dt) {
    const { rise, wings, vault, mover } = this;
    rise.t += dt;
    const { t } = rise;
    if (!rise.out) {
      if (t > UP.waits && !rise.goes) {
        rise.goes = true;
        wings.rocket({ ...wings.flyer.shaft, fast: UP.fast, rate: 2.6 });
        wings.flyer.tell("burst");
        vault.surge = 1.4;
      }
      if (t > UP.waits + UP.cloud && !rise.veiled) {
        rise.veiled = true;
        // through the light above, and out of the lid in the lawn
        wings.pierce(() => this.emerge());
      }
      // (whatever takes longer than it should: not through the ceiling)
      mover.p.y = Math.min(mover.p.y, 9.1);
      return;
    }
    const hatch = this.hatch();
    if (wings.mist < 0.8) hatch.to = 1;
    // one sees the light in the lawn first, and then him
    if (wings.mist < 0.3 && !rise.goes) {
      rise.goes = true;
      wings.rocket({ ...wings.flyer.shaft, fast: UP.fast, rate: 7 });
    }
    if (mover.p.y > hatch.y + 0.2 && !rise.burst) {
      rise.burst = true;
      const up = new V(0, 1, 0);
      wings.impact.dust(hatch.top, 1.1);
      wings.impact.ring(hatch.top, up, 3.0, 0.5, 1);
      this.shake(0.6);
      this.sound.fly("burst");
    }
    if (mover.p.y > hatch.y + 7) {
      wings.rocket(null);
      this.rise = null;
      hatch.to = 0;
      this.cut(0.8);
    }
  }

  // the cloud is thick: he is under the lawn now
  emerge() {
    const { wings, mover, vault, rise } = this;
    const hatch = this.hatch();
    vault.openTo = 0;
    vault.open = 0;
    this.enter("garden");
    const { x, z } = hatch.group.position;
    mover.p.set(x, hatch.y - 2.4, z);
    mover.yaw = OUT.yaw;
    hatch.k = 0;
    hatch.to = 0;
    wings.rule();
    wings.rocket({ x, z, fast: 1.2, rate: 9 });
    wings.flyer.v.set(0, 1.2, 0);
    Object.assign(rise, { t: 0, out: true, goes: false });
    this.follow.snap(mover, -0.1);
  }

  // ---- the lens

  /** Where it is while something happens here, or null. */
  look() {
    const { power, rise, eye } = this;
    if (power) {
      const hall = this.hall();
      const { x, y } = this.vault.mid;
      const t = this.calm ? 0.3 : power.t;
      const [px, py, pz, qx, qy, qz, fov] = along(SHOTS, t);
      const { z } = this.vault.mid;
      eye.p.copy(hall.place(x + px, y + py, z + pz));
      eye.to.copy(hall.place(x + qx, y + qy, z + qz));
      eye.fov = fov;
      return eye;
    }
    if (!rise) return null;
    const { p } = this.mover;
    if (!rise.out) {
      const { x, y, z } = this.vault.stand;
      // from below: he goes up into the light
      const k = this.calm ? 0 : soft((rise.t - 0.2) / 0.55);
      const far = 3.3 - 2.35 * k;
      const high = Math.max(y + 0.3, p.y - 3.4);
      eye.p.set(
        x + Math.sin(rise.way) * far,
        y + 0.5 + (high - y - 0.5) * k,
        z + Math.cos(rise.way) * far,
      );
      eye.to.set(p.x, p.y + 0.95 + 0.75 * k, p.z);
      eye.fov = 48 + 14 * k;
      return eye;
    }
    const { x, z } = this.hatch().group.position;
    const { y } = this.hatch();
    const [a, b, c] = OUT.lens;
    eye.p.set(x + a, y + b, z + c);
    eye.to.set(x, Math.max(y + 0.75, p.y * 0.85 + 0.6), z);
    eye.fov = 56;
    return eye;
  }

  /** Once a frame. */
  update(dt) {
    const { vault, wings, great } = this;
    if (!vault) return;
    vault.choose({
      suit: wings.suit.kind,
      sword: great.kind,
      // while he powers up it leaves the glass
      worn: wings.suit.on,
    });
    if (this.power) this.run(dt);
    if (this.rise) this.climb(dt);
    // what the visitor is told about it
    const said = this.power
      ? "power"
      : this.rise
        ? "launch"
        : wings.suit.on && this.stands
          ? "ready"
          : null;
    if (said === this.said) return;
    this.said = said;
    this.tell("dock", said);
  }

  /** He is somewhere else all at once: nothing of it goes on. */
  stop() {
    if (this.power) {
      // (with half a suit on he keeps it, and the mask with it)
      if (this.wings.suit.on) this.fang(true);
      this.power = null;
      this.great.hip = null;
    }
    if (this.rise) this.wings.rocket(null);
    this.rise = null;
    const { vault } = this;
    if (vault) Object.assign(vault, { reachTo: 0, openTo: 0, grips: 0 });
  }
}
