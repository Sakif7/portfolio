// The suit in his collar: the armour of Kuro-Oni, made to fly. It grows over
// him from his chest outwards, as splinters. What he has on his back can be
// one of four things (gear.mjs); the armour under it is always the same.
import * as THREE from "three";
import { GEARS } from "./gear.mjs";
import { Jets } from "./jets.mjs";
import { read } from "./load.mjs";
import { Nano } from "./nano.mjs";

const { Vector3: V } = THREE;
/** How long it takes to come, and to go, in seconds. */
const SEC = [1.15, 0.8];
/** The same for its back alone, when he takes another one. */
const SWAP = [0.9, 0.5];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
/** How long what he has on his back stays open after a hard landing, in seconds. */
const HOLD = 0.62;
/** How it stands then: see Flyer.engines. */
const SPREAD = {
  push: 0,
  swing: 0,
  turn: 0,
  lift: 0,
  flare: 1.4,
  brake: 1,
  burst: 0,
  gather: 0,
  rolls: 0,
  quick: 0,
  fast: 0,
  held: true,
};
/** The middle of his chest: there it begins. */
const HEART = new V(0, 1.3, 0.09);
/** The trousers are this one pixel in the picture of his colours, his bare arm that one. */
const CLOTH = 73 / 255;
const SKIN = 33 / 255;

export class Suit {
  /**
   * @param o.him     who has it (him.mjs)
   * @param o.scene   where its light hangs in the air
   * @param o.res     how large the picture is: a uniform
   * @param o.base    where the files are
   * @param o.signal  when all of it ends
   * @param o.pause   lets the picture go on while it is made
   * @param o.kind    what he has on his back: a name out of gear.mjs
   */
  constructor(o) {
    Object.assign(this, o);
    /** What he wants on his back; `gear` is what he has. */
    this.kind = GEARS[o.kind] ? o.kind : "oni";
    this.gears = new Map();
    this.gear = null;
    /** Whether he wants it on. */
    this.on = false;
    /** How much of the armour has come, and how much of what is on his back. */
    this.k = 0;
    this.g = 0;
    this.bare = { value: 0 };
    this.sleeve = { value: 0 };
    this.jets = new Jets(o.res);
    /** How hard the engines push, and how flat he lies in the wind. */
    this.push = 0;
    this.quick = 0;
    /** After a hard landing it stays open for so long. */
    this.held = 0;
  }

  /** Fetches it, once. */
  ready() {
    return (this.loading ??= (async () => {
      const { kind } = this;
      const [nano] = await Promise.all([
        this.plates("base", 0.055),
        this.fetch(kind),
      ]);
      this.calves(nano);
      this.under();
      this.gear = this.gears.get(kind);
      this.nano = nano;
      this.show();
    })().catch((e) => {
      // the next time he wants it, it's tried again
      this.loading = null;
      throw e;
    }));
  }

  // a file of plates, made into splinters piece by piece
  async plates(name, cell) {
    const file = await read(
      `${this.base}armour/suit-${name}.bin`,
      undefined,
      this.signal,
    );
    const nano = new Nano(this.him, file, {
      cell,
      way: this.way(),
      slow: true,
    });
    for (const _ of nano.steps) {
      void _;
      if (this.pause) await this.pause();
    }
    return nano;
  }

  // one of the four backs
  async fetch(kind) {
    if (this.gears.has(kind)) return;
    const { him, scene, res, jets } = this;
    const { cell, Make } = GEARS[kind];
    const nano = await this.plates(kind, cell);
    this.gears.set(kind, new Make({ nano, him, scene, res, jets }));
  }

  /**
   * Another one of them on his back. The old one goes first.
   * @returns whether it is another one
   */
  async take(kind) {
    if (!GEARS[kind] || kind === this.kind) return false;
    const was = this.kind;
    this.kind = kind;
    if (!this.loading) return true;
    await this.loading;
    try {
      await this.fetch(kind);
    } catch (e) {
      if (this.kind === kind) this.kind = was;
      throw e;
    }
    return true;
  }

  /** He has come down hard: what he has on his back folds only when he gets up. */
  landed() {
    this.held = HOLD;
  }

  /** On, or back into his collar. now: at once. */
  turn(on = !this.on, now = false) {
    this.on = on;
    if (now) this.k = this.g = on ? 1 : 0;
    this.ready().catch(() => (this.on = false));
    if (this.nano) this.show();
    return on;
  }

  // Over the chest first, then down his arms and legs, each splinter from a
  // little further up and round the limb; the engines and the tail last.
  way() {
    const rest = new Map();
    const { B } = this.him.poser;
    const spot = (name, nano) => {
      if (rest.has(name)) return rest.get(name);
      const o = nano.joints[name];
      let at = o ? null : { p: B[name].p, q: B[name].q };
      if (o) {
        const up = spot(o.parent.name, nano);
        at = {
          p: o.position.clone().applyQuaternion(up.q).add(up.p),
          q: up.q.clone().multiply(o.quaternion),
        };
      }
      at.i = at.q.clone().invert();
      rest.set(name, at);
      return at;
    };
    return (mid, luck, { bone }, nano) => {
      const at = spot(bone, nano);
      const p = mid.clone().applyQuaternion(at.q).add(at.p);
      const tail = /^tail(\d)/.exec(bone);
      const blade = /^[kcsn][lr]\d/.test(bone);
      const limb = /_stretch|_twist/.test(bone);
      let far = p.distanceTo(HEART);
      const from = p.clone();
      const past = p.clone();
      if (tail) {
        far = 0.62 + 0.078 * Number(tail[1]);
        // out of the piece before it
        from.copy(at.p).addScaledVector(V3(luck, 0.05), 1);
        past.lerp(at.p, 0.45).addScaledVector(V3(luck, 0.09), 1);
      } else if (blade) {
        // a knife is drawn out of its own root
        far = 0.42 + 0.5 * far;
        from.copy(at.p).addScaledVector(V3(luck, 0.03), 1);
        past.lerp(at.p, 0.5).addScaledVector(V3(luck, 0.06), 1);
      } else if (limb) {
        const axis = new V(0, 1, 0).applyQuaternion(at.q);
        const out = p.clone().sub(at.p);
        out.addScaledVector(axis, -out.dot(axis)).normalize();
        const turn = (luck[1] > 0.5 ? 1 : -1) * (0.9 + luck[2]);
        from
          .addScaledVector(axis, -0.16 - 0.16 * luck[1])
          .addScaledVector(
            out.clone().applyAxisAngle(axis, turn),
            0.05 + 0.05 * luck[2],
          );
        past
          .addScaledVector(axis, -0.06)
          .addScaledVector(out.applyAxisAngle(axis, turn * 0.6), 0.09);
      } else {
        const engine = !!nano.joints[bone] || p.z < -0.1;
        if (engine) far = 0.42 + 0.7 * far;
        const start = engine
          ? new V(0, 1.38, -0.14)
          : new V(Math.sign(p.x) * 0.08, 1.45, p.z > -0.02 ? 0.06 : -0.08);
        from.lerp(start, 0.72).addScaledVector(V3(luck, 0.04), 1);
        past
          .lerp(start, 0.3)
          .add(new V(p.x * 0.25, 0, p.z > -0.02 ? 0.07 : -0.1))
          .addScaledVector(V3(luck, 0.04), 1);
      }
      const into = (v) => v.sub(at.p).applyQuaternion(at.i);
      const when = clamp(far / 1.42 + 0.05 * (luck[0] - 0.5), 0, 1);
      return [when, into(from), into(past)];
    };
  }

  // two small flames at his calves
  calves(nano) {
    const { size } = nano;
    const { calf } = nano.head.jets;
    this.feet = ["l", "r"].map((s) =>
      this.jets.add(
        this.him.poser.b[`leg_stretch${s}`],
        new V(...calf[s].at).multiplyScalar(size),
        new V(...calf[s].way),
        0.02,
        0.46,
      ),
    );
  }

  // his wide trousers go as the plates come, and a tight black sleeve grows over
  // his bare arm
  under() {
    const { him } = this;
    const { body } = him.part;
    body.material = him.stuff(
      body.material,
      (s) => {
        s.uniforms.bare = this.bare;
        s.uniforms.sleeve = this.sleeve;
        s.fragmentShader = s.fragmentShader
          .replace(
            "#include <common>",
            "#include <common>\nuniform float bare, sleeve;",
          )
          .replace(
            "#include <map_fragment>",
            `#include <map_fragment>
            float black = abs(vMapUv.x - ${SKIN.toFixed(5)}) < .0019 ? sleeve : 0.;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.0125, .0125, .0145), black);`,
          )
          .replace(
            "#include <roughnessmap_fragment>",
            "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .44, black);",
          )
          .replace(
            "#include <metalnessmap_fragment>",
            "#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, .35, black);",
          )
          .replace(
            "#include <emissivemap_fragment>",
            "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(3., .04, .08) * black * (1. - black);",
          )
          .replace(
            "#include <clipping_planes_fragment>",
            `#include <clipping_planes_fragment>
            if (abs(vMapUv.x - ${CLOTH.toFixed(5)}) < .0019 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) < bare) discard;`,
          );
      },
      "under the suit",
    );
  }

  show() {
    this.nano.set(this.k);
    // the coat hangs over the plates on his legs
    this.him.dress.thick = 0.032 * this.k;
    for (const [, gear] of this.gears)
      gear.nano.set(gear === this.gear ? this.g : 0);
    this.bare.value = soft((this.k - 0.6) / 0.16);
    this.sleeve.value = soft((this.k - 0.34) / 0.24);
  }

  /**
   * @param dt    how much time has passed
   * @param s     how he flies, or null: see Flyer.engines
   * @param pace  how fast he walks, in metres a second
   * @param foot  how high the ground under him is
   * @returns "shut" in the moment when it has closed, "gone" when it has left
   */
  update(dt, s = null, pace = 0, foot = 0) {
    const { nano, on } = this;
    if (!nano) return null;
    const to = on ? 1 : 0;
    const way = on ? 1 : -1;
    const was = this.k + this.g;
    let told = null;
    const next = this.gears.get(this.kind);
    if (next !== this.gear) {
      // the old one flies apart, then the other one comes, if it is here yet
      this.g = clamp(this.g - dt / SWAP[1], 0, 1);
      if (next && this.g === 0) {
        this.gear = next;
        this.g = on && this.k > 0.9 ? 0.25 : this.k;
      }
    } else if (this.g !== to)
      this.g = clamp(
        this.g + (dt / (on && this.k === 1 ? SWAP[0] : SEC[on ? 0 : 1])) * way,
        0,
        1,
      );
    if (this.k !== to) {
      this.k = clamp(this.k + (dt / SEC[on ? 0 : 1]) * way, 0, 1);
      if (this.k === to) told = on ? "shut" : "gone";
    }
    if (was !== this.k + this.g || told) this.show();
    if (this.k > 0) this.move(dt, s, pace, foot);
    return told;
  }

  move(dt, s, pace, foot) {
    const { gear, nano } = this;
    const flies = !!s && this.k > 0.86;
    const near = (k) => 1 - Math.exp(-dt * k);
    this.push += ((flies ? s.push : 0) - this.push) * near(9);
    this.quick += ((flies ? s.quick : 0) - this.quick) * near(6);
    for (const jet of this.feet) jet.push = this.push * 0.85;
    const { quick } = this;
    this.held = flies ? 0 : this.held - dt;
    // half of it on his back is no engine yet
    const push = this.g > 0.86 ? this.push : 0;
    // how far down his chest is, when he kneels
    const { b, B } = this.him.poser;
    const chest = b.spine_03x.getWorldPosition(new V()).y - foot;
    const low = clamp(B.spine_03x.p.y / nano.size - chest, 0, 1);
    gear.update(dt, flies ? s : this.held > 0 ? SPREAD : null, {
      push,
      quick,
      pace,
      low,
    });
    for (const [, old] of this.gears) if (old !== gear) old.rest(dt);
    this.jets.update(dt);
  }

  dispose() {
    this.nano?.dispose();
    this.jets.dispose();
    for (const [, gear] of this.gears) gear.dispose();
  }
}

// a little to any side
function V3(luck, far) {
  return new V(luck[1] - 0.5, luck[2] - 0.5, luck[3] - 0.5).multiplyScalar(
    far * 2,
  );
}
