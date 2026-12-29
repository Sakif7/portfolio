// The suit in his collar: the armour of Kuro-Oni, made to fly. It grows over
// him from his chest outwards, as splinters. Its two cannons turn round and
// burn as engines, its tail steers.
import * as THREE from "three";
import { Jets, Trail } from "./jets.mjs";
import { read } from "./load.mjs";
import { Nano } from "./nano.mjs";

const { Vector3: V, Quaternion: Q } = THREE;
/** How long it takes to come, and to go, in seconds. */
const SEC = [1.15, 0.8];
const RAD = Math.PI / 180;
const X = new V(1, 0, 0);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
/** The middle of his chest: there it begins. */
const HEART = new V(0, 1.3, 0.09);
/** So far the engines are turned when they push him straight up. */
const LEVEL = 19;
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
   */
  constructor(o) {
    Object.assign(this, o);
    /** Whether he wants it on. */
    this.on = false;
    this.k = 0;
    this.bare = { value: 0 };
    this.sleeve = { value: 0 };
    this.jets = new Jets(o.res);
    this.trails = [];
    /** What the engines do: how hard they push, and how far they are turned. */
    this.push = 0;
    this.turned = { l: 170, r: 170 };
    this.t = 0;
  }

  /** Fetches it, once. */
  ready() {
    return (this.loading ??= (async () => {
      const file = await read(
        `${this.base}armour/wings-oni.bin`,
        undefined,
        this.signal,
      );
      const nano = new Nano(this.him, file, {
        cell: 0.055,
        way: this.way(),
        slow: true,
      });
      for (const _ of nano.steps) {
        void _;
        if (this.pause) await this.pause();
      }
      this.nano = nano;
      this.engines(nano);
      this.tail = this.chain(nano);
      this.under();
      this.show();
    })());
  }

  /** On, or back into his collar. now: at once. */
  turn(on = !this.on, now = false) {
    this.on = on;
    if (now) this.k = on ? 1 : 0;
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
      const limb = /arm|leg|thigh/.test(bone);
      let far = p.distanceTo(HEART);
      const from = p.clone();
      const past = p.clone();
      if (tail) {
        far = 0.62 + 0.078 * Number(tail[1]);
        // out of the piece before it
        from.copy(at.p).addScaledVector(V3(luck, 0.05), 1);
        past.lerp(at.p, 0.45).addScaledVector(V3(luck, 0.09), 1);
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
        const engine = /^(gun|shaft|wing)/.test(bone) || p.z < -0.1;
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

  // where the fire comes out
  engines(nano) {
    const { size } = nano;
    const down = new V(0, 0, -1);
    this.burn = { l: [], r: [] };
    for (const s of ["l", "r"]) {
      const shaft = nano.joints[`shaft${s}`];
      const { mouth, calf } = nano.head.jets;
      this.burn[s].push(
        this.jets.add(
          shaft,
          new V(...mouth[s]).multiplyScalar(size),
          down,
          0.034,
          0.95,
        ),
        this.jets.add(
          this.him.poser.b[`leg_stretch${s}`],
          new V(...calf[s].at).multiplyScalar(size),
          new V(...calf[s].way),
          0.02,
          0.46,
        ),
      );
      this.trails.push(new Trail(this.scene, { res: this.res }));
    }
  }

  // nine joints that follow each other: bent up at rest, stretched out behind
  // him when he is fast, always a little late
  chain(nano) {
    const list = [];
    // stretched out it lies along his back, a hand above his legs
    const { tail1, tail2 } = nano.joints;
    const way = tail2.position.clone().normalize();
    const back = new V(0, -0.94, -0.34).applyQuaternion(
      this.him.poser.B.rootx.q.clone().invert(),
    );
    const now = way.applyQuaternion(tail1.userData.q);
    this.out = new Q().setFromUnitVectors(now, back).multiply(tail1.userData.q);
    for (let i = 1; nano.joints[`tail${i}`]; i++)
      list.push({
        o: nano.joints[`tail${i}`],
        rest: nano.joints[`tail${i}`].userData.q,
        x: 0,
        z: 0,
        vx: 0,
        vz: 0,
      });
    return list;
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
    this.bare.value = soft((this.k - 0.6) / 0.16);
    this.sleeve.value = soft((this.k - 0.34) / 0.24);
  }

  /**
   * @param dt  how much time has passed
   * @param s   how he flies, or null: { push, swing, turn, side, fast }
   * @returns "shut" in the moment when it has closed, "gone" when it has left
   */
  update(dt, s = null) {
    const { nano, on } = this;
    if (!nano) return null;
    const to = on ? 1 : 0;
    let told = null;
    if (this.k !== to) {
      this.k = clamp(this.k + (dt / SEC[on ? 0 : 1]) * (on ? 1 : -1), 0, 1);
      this.show();
      if (this.k === to) told = on ? "shut" : "gone";
    }
    if (this.k > 0) this.move(dt, s);
    return told;
  }

  move(dt, s) {
    this.t += dt;
    const { nano, t } = this;
    const flies = !!s && this.k > 0.86;
    const near = (k) => 1 - Math.exp(-dt * k);
    this.push += ((flies ? s.push : 0) - this.push) * near(9);
    this.quick =
      (this.quick ?? 0) + ((flies ? s.quick : 0) - (this.quick ?? 0)) * near(6);
    for (const g of ["l", "r"]) {
      const side = g === "l" ? 1 : -1;
      // as cannons they stand up over his shoulders, as engines they hang down
      const goal = flies ? LEVEL + s.swing + side * s.turn * 14 : 168;
      this.turned[g] += (goal - this.turned[g]) * near(flies ? 8.5 : 5);
      const gun = nano.joints[`gun${g}`];
      gun.quaternion
        .copy(gun.userData.q)
        .multiply(new Q().setFromAxisAngle(X, this.turned[g] * RAD));
      const wing = nano.joints[`wing${g}`];
      const flare = flies ? (s.flare ?? 0) : 0;
      this.flare ??= { l: 0, r: 0 };
      this.flare[g] +=
        (flare + side * (s?.turn ?? 0) * 0.35 - this.flare[g]) * near(10);
      wing.quaternion.copy(wing.userData.q).multiply(
        // up at his shoulders; flat out they lie back
        new Q().setFromAxisAngle(
          X,
          (this.flare[g] * 26 - 66 * (this.quick ?? 0)) * RAD,
        ),
      );
      const [big, small] = this.burn[g];
      const lit = this.turned[g] < 60 ? 1 : 0;
      big.push = this.push * lit * (1 + side * (s?.turn ?? 0) * 0.18);
      small.push = this.push * lit * 0.85;
    }
    this.sway(dt, s, flies);
    this.jets.update(dt);
    nano.joints.gunl.updateMatrixWorld(true);
    const at = new V();
    ["l", "r"].forEach((g, i) => {
      this.burn[g][0].mesh.getWorldPosition(at);
      this.trails[i].update(dt, at, flies ? (s.fast ?? 0) : 0);
    });
    void t;
  }

  // the tail: each joint is drawn back to its place, thrown about by how he
  // turns and pushed out by the wind
  sway(dt, s, flies) {
    const fast = flies ? (s.fast ?? 0) : 0;
    const { t } = this;
    const h = Math.min(dt, 1 / 30);
    this.tail.forEach((j, i) => {
      const n = i / (this.tail.length - 1);
      const w = 13 - 6 * n;
      const beat = (0.8 + 0.7 * fast) * t * 2.1 - i * 0.62;
      const goalX =
        (3.2 + 2.2 * n) * Math.sin(beat) + (s?.lift ?? 0) * (2 + 5 * n);
      const goalZ =
        (4 + 4 * n) * Math.sin(beat * 0.73 + 1.1) * (1 - 0.6 * fast) +
        (s?.turn ?? 0) * (5 + 8 * n);
      j.vx += (w * w * (goalX - j.x) - 2 * 0.42 * w * j.vx) * h;
      j.vz += (w * w * (goalZ - j.z) - 2 * 0.42 * w * j.vz) * h;
      j.x += j.vx * h;
      j.z += j.vz * h;
      // stretched out: the curl of its rest goes
      j.o.quaternion.copy(j.rest).slerp(i ? STRAIGHT : this.out, 0.8 * fast);
      j.o.quaternion.multiply(
        new Q().setFromEuler(new THREE.Euler(j.x * RAD, j.z * RAD, 0)),
      );
    });
  }

  dispose() {
    this.nano?.dispose();
    this.jets.dispose();
    for (const x of this.trails) x.dispose();
  }
}

const STRAIGHT = new Q();
// a little to any side
function V3(luck, far) {
  return new V(luck[1] - 0.5, luck[2] - 0.5, luck[3] - 0.5).multiplyScalar(
    far * 2,
  );
}
