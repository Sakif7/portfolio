// His arms and legs: the crimson make he always has, and the four that belong
// to the suits (gear.mjs), all on the same bones. A change starts at his heart.
// From there a wave runs down his arms and legs. Before it the old plates let
// go and whirl round him, and behind it they lock again, in another shape.
import * as THREE from "three";
import { Arm, plates } from "./arm.mjs";
import { SUITS } from "./gear.mjs";

const { Vector3: V } = THREE;
/** What he has on without a suit. */
export const OWN = "crimson";
/** All there are: his own, and one for each suit. */
export const ARMOURS = [OWN, ...SUITS];
/** How long he takes to change, and how much of that a plate is in the air. */
const SEC = 1.35;
const AIR = 0.44;
/** So many of the plates are seen to fly. */
const MANY = 2400;
/** Far enough for the wave to be over him, in metres from his heart. */
const FAR = 1.5;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ---- the wave. Each plate has its moment; what is off has left, what is on
// has come
const WAVE_V = /* glsl */ `
uniform float span; uniform vec3 hub; flat varying float vGo;`;
const WAVE_GO = /* glsl */ `
vGo = clamp(distance(position, hub) * span, 0., 1.) * .82 + .18 * fract(sin(float(gl_VertexID) * 12.9898) * 43758.5453);`;
const WAVE_F = /* glsl */ `
uniform float off, on; flat varying float vGo;`;
const WAVE_OUT = /* glsl */ `
if (vGo < off || vGo > on) discard;`;
const WAVE_GLOW = /* glsl */ `
float front = max(0., 1. - min(abs(vGo - off), abs(vGo - on)) * 8.);
totalEmissiveRadiance += vec3(1.9, .008, .03) * front * front;`;

/** Adds the wave to a shader. */
export const waves = (u) => (s) => {
  Object.assign(s.uniforms, u);
  s.vertexShader = s.vertexShader
    .replace("#include <common>", `#include <common>\n${WAVE_V}`)
    .replace("#include <begin_vertex>", `#include <begin_vertex>\n${WAVE_GO}`);
  s.fragmentShader = s.fragmentShader
    .replace("#include <common>", `#include <common>\n${WAVE_F}`)
    .replace(
      "#include <clipping_planes_fragment>",
      `#include <clipping_planes_fragment>\n${WAVE_OUT}`,
    )
    .replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>\n${WAVE_GLOW}`,
    );
};

// ---- the plates in the air: round him, once and a bit, on their way from
// where they were to where they belong
const FLY_V = /* glsl */ `
attribute vec3 mid, to, end; attribute vec4 dice, way; attribute vec2 fresh; attribute float bone;
uniform float gone; uniform vec3 foot; uniform vec2 burns; varying float vFly;
vec3 turned(vec3 v, vec3 a, float t) { float c = cos(t), s = sin(t); return v * c + cross(a, v) * s + a * dot(a, v) * (1. - c); }
vec3 round_(vec3 p) { vec3 d = p - foot; return vec3(length(d.xz), atan(d.z, d.x), d.y); }`;
const FLY_WHEN = /* glsl */ `
float went = clamp((gone - way.x) / ${AIR.toFixed(2)}, 0., 1.), there = went * went * went * (went * (6. * went - 15.) + 10.), high = sin(3.14159 * went);
vFly = smoothstep(0., .12, high);
float tint = went < .5 ? uv.x : fresh.x; if (vFly > .5) { if (dice.w < .3) tint = burns.x; if (dice.w < .06) tint = burns.y; }
vMapUv = vMetalnessMapUv = vRoughnessMapUv = vEmissiveMapUv = vec2(tint, .5);`;
const FLY_WHERE = /* glsl */ `
{
  vec4 m0 = bindMatrix * vec4(mid, 1.); mat4 F = getBoneMatrix(bone);
  vec3 c0 = (boneMatX * m0 * skinWeight.x + boneMatY * m0 * skinWeight.y + boneMatZ * m0 * skinWeight.z + boneMatW * m0 * skinWeight.w).xyz;
  vec3 p1 = (F * (bindMatrix * vec4(to, 1.))).xyz, c1 = (F * (bindMatrix * vec4(end, 1.))).xyz;
  vec3 a = round_(c0), b = round_(c1), l = mix(skinned.xyz - c0, p1 - c1, there);
  float turn = mod(b.y - a.y, 6.28318) + 6.28318 * step(dice.x, .35);
  float r = mix(a.x, b.x, there) + high * (.26 + .52 * dice.y * dice.y), g = a.y + turn * there, y = mix(a.z, b.z, there) + high * (dice.z - .42) * .62;
  vec3 c = foot + vec3(cos(g) * r, y, sin(g) * r);
  l = turned(l, normalize(dice.zxy * 2. - 1. + 1e-3), high * (2. + 5. * dice.y));
  float size = mix(way.y, way.z, there); l *= mix(1., clamp(.030 / max(size, 1e-4), .25, 2.6), high * way.w);
  // before it leaves and after it has come the armour itself is to be seen
  transformed = went <= 0. || went >= 1. ? vec3(0., -99., 0.) : (bindMatrixInverse * vec4(c + l, 1.)).xyz;
}`;

/** One make of his armour. */
export class Suit {
  /** @param part  its pieces, by name: see PLATES in him.mjs */
  constructor(him, name, part) {
    Object.assign(this, { him, name, part, arm: null });
    const { bones, boneInverses } = part.arm_hand.skeleton;
    const at = (n) =>
      new V().setFromMatrixPosition(
        boneInverses[bones.indexOf(him.poser.b[n])].clone().invert(),
      );
    const hand = at("handl");
    const { poser } = him;
    // how long a metre is in the numbers of the file
    this.unit =
      at("forearm_stretchl").distanceTo(hand) /
      poser.pos("forearm_stretchl").distanceTo(poser.pos("handl"));
    const heart = at("spine_03x");
    const place = {
      hub: { value: heart },
      span: { value: 1 / (FAR * this.unit) },
    };
    /** The plates, and what is under them. */
    this.wave = { off: { value: -1 }, on: { value: 2 }, ...place };
    this.under = { off: { value: -1 }, on: { value: 2 }, ...place };
    this.stuff = [
      him.stuff(part.armour.material, waves(this.wave), "armour"),
      him.stuff(part.armour_in.material, waves(this.under), "under armour"),
    ];
    [part.armour.material, part.armour_in.material] = this.stuff;
    part.arm_hand.material = this.stuff[0];
  }

  /** On him, or put away. */
  show(on) {
    const { part } = this;
    for (const n of ["armour", "armour_in", "arm_hand"]) part[n].visible = on;
    if (!on)
      for (const n of ["arm_cannon", "arm_blade", "arm_palm"])
        part[n].visible = false;
  }

  /** His metal arm in this make: made when it is needed, and kept. */
  ready() {
    return (this.arm ??= new Arm(this.him, this.part, waves(this.wave)));
  }

  /** Those of its plates that are seen to fly. */
  get many() {
    return (this.some ??= some(this, dice(7)));
  }

  dispose() {
    this.arm?.dispose();
    for (const m of this.stuff) m.dispose();
  }
}

// always the same dice
function dice(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

// some of its larger plates, in the order in which the wave comes to them
function some({ part, wave }, roll) {
  const { hub, span } = wave;
  const out = [];
  const [a, b, c, u, v] = Array.from({ length: 5 }, () => new V());
  for (const n of ["armour", "arm_hand"]) {
    const f = plates(part[n]);
    for (let i = 0; i < f.n; i++) {
      [a, b, c].forEach((p, k) => p.fromArray(f.p, i * 9 + k * 3));
      const size = Math.sqrt(
        u.subVectors(b, a).cross(v.subVectors(c, a)).length(),
      );
      const mid = a.clone().add(b).add(c).divideScalar(3);
      const when = clamp(mid.distanceTo(hub.value) * span.value, 0, 1);
      out.push({ f, i, size, mid, when, luck: roll() ** (1 / (size + 1e-9)) });
    }
  }
  // the larger ones have more luck
  const top = Math.max(...out.map((q) => q.size));
  for (const q of out) q.luck = roll() ** (top / (q.size + 1e-9));
  out.sort((p, q) => q.luck - p.luck);
  return out.slice(0, MANY).sort((p, q) => p.when - q.when);
}

/** Everything he can put on, and how he changes. */
export class Armours {
  /**
   * @param o  { him, light, get(name): its file, free(): his arm is a hand now,
   *           begin(sec): gives back when the plates should let go,
   *           hold(suit): called when its arm is the one he has,
   *           shade(mesh): makes the shaders of a mesh ahead, or of all there
   *           is; or null }
   */
  constructor(o) {
    Object.assign(this, o);
    const first = new Suit(o.him, ARMOURS[0], o.him.plates);
    this.suits = new Map([[first.name, first]]);
    this.coming = new Map(); // those that are being fetched
    /** What he has on. */
    this.now = first;
    /** What was asked for last. */
    this.goal = first.name;
    this.next = null; // it is here, and he puts it on as soon as he can
    this.way = null;
    this.glow = { at: new V(), tone: new V(1, 0.1, 0.12), k: 0 };
    o.light?.glows?.push(this.glow);
  }

  /** While he changes; 0 to 1, or null. */
  get k() {
    return this.way ? clamp(this.way.t / SEC, 0, 1) : null;
  }

  /** One of them, out of its file; only once. */
  async load(name) {
    const { him, suits, coming } = this;
    if (suits.has(name)) return suits.get(name);
    if (!coming.has(name))
      coming.set(
        name,
        (async () => {
          try {
            const part = await him.fit(await this.get(name));
            suits.set(name, new Suit(him, name, part));
          } finally {
            coming.delete(name); // if it failed, then once more next time
          }
        })(),
      );
    await coming.get(name);
    return suits.get(name);
  }

  /**
   * All of them, and what a change needs, while nobody waits for it.
   * @param pause  gives a promise for the next moment with nothing to do
   * @param names  which ones; the others come when they are asked for
   */
  async ahead(pause, names = [OWN]) {
    for (const name of names) {
      await pause();
      if (this.gone) return;
      const suit = await this.load(name);
      await pause();
      if (this.gone) return;
      suit.ready();
      await pause();
      if (this.gone) return;
      void suit.many;
    }
    await this.shade?.();
    if (this.gone) return;
    // the plates in the air have a shader of their own: one of them is enough
    const fly = this.swarm(this.now, this.now, 1);
    await this.shade?.(fly);
    fly.removeFromParent();
    fly.geometry.dispose();
  }

  /**
   * Another armour. at once: without a show, as when the game opens.
   * @returns whether he wears it, or is about to
   */
  async wear(name, { now = false } = {}) {
    if (!ARMOURS.includes(name) || name === this.goal) return false;
    this.goal = name;
    let suit;
    try {
      suit = await this.load(name);
    } catch {
      this.goal = this.now.name;
      return false;
    }
    if (this.goal !== name || this.gone) return false;
    if (now) this.put(suit);
    else this.next = suit;
    return true;
  }

  // on him, and the other one away
  put(suit) {
    const { now, him } = this;
    if (suit === now) return;
    now.show(false);
    suit.show(true);
    this.now = suit;
    Object.assign(him.part, suit.part);
    this.hold(suit);
  }

  change(to) {
    const from = this.now;
    if (to === from) return;
    // what takes a moment is done before anything moves
    to.ready();
    const fly = this.swarm(from, to);
    this.way = { t: -this.begin(SEC), from, to, fly };
    to.show(true);
    this.set(0);
  }

  // the plates that are seen to fly
  swarm(from, to, most = MANY) {
    const roll = dice(11);
    const [a, b] = [from.many, to.many];
    const n = Math.min(a.length, b.length, most);
    // both files have numbers of their own: from those of the one to the other
    const mesh = from.part.arm_hand;
    const into = mesh.skeleton.boneInverses[0]
      .clone()
      .invert()
      .multiply(to.part.arm_hand.skeleton.boneInverses[0]);
    const data = {
      position: [3, new Float32Array(n * 9)],
      mid: [3, new Float32Array(n * 9)],
      to: [3, new Float32Array(n * 9)],
      end: [3, new Float32Array(n * 9)],
      dice: [4, new Float32Array(n * 12)],
      way: [4, new Float32Array(n * 12)],
      fresh: [2, new Float32Array(n * 6)],
      bone: [1, new Float32Array(n * 3)],
      uv: [2, new Float32Array(n * 6)],
      color: [3, new Float32Array(n * 9).fill(1)],
      skinIndex: [4, new Uint16Array(n * 12)],
      skinWeight: [4, new Float32Array(n * 12)],
      limb: [1, new Float32Array(n * 3)],
    };
    const put = (name, i, values) =>
      data[name][1].set(values, i * data[name][0]);
    const p = new V();
    for (let j = 0; j < n; j++) {
      const [x, y] = [a[j], b[j]];
      const luck = [roll(), roll(), roll(), roll()];
      const when = ((x.when + y.when) / 2) * 0.82 + 0.09;
      const mid = y.mid.clone().applyMatrix4(into).toArray();
      for (let k = 0; k < 3; k++) {
        const i = j * 3 + k;
        const [s, q] = [x.i * 3 + k, y.i * 3 + k];
        put("position", i, x.f.p.subarray(s * 3, s * 3 + 3));
        put("mid", i, x.mid.toArray());
        put(
          "to",
          i,
          p
            .fromArray(y.f.p, q * 3)
            .applyMatrix4(into)
            .toArray(),
        );
        put("end", i, mid);
        put("dice", i, luck);
        put("way", i, [
          when * (1 - AIR),
          x.size / from.unit,
          y.size / to.unit,
          1,
        ]);
        put("fresh", i, [y.f.tone[q], y.f.shade[q]]);
        put("bone", i, [y.f.bone[q * 4]]);
        put("uv", i, [x.f.tone[s], 0.5]);
        put("skinIndex", i, x.f.bone.subarray(s * 4, s * 4 + 4));
        put("skinWeight", i, x.f.hold.subarray(s * 4, s * 4 + 4));
      }
    }
    const g = new THREE.BufferGeometry();
    for (const [name, [size, array]] of Object.entries(data))
      g.setAttribute(name, new THREE.BufferAttribute(array, size));
    this.u ??= {
      gone: { value: 0 },
      foot: { value: new V() },
      burns: {
        value: new THREE.Vector2(...from.part.arm_cannon.userData.lights),
      },
    };
    this.steel ??= this.him.stuff(
      from.stuff[0],
      (s) => {
        Object.assign(s.uniforms, this.u);
        s.vertexShader = s.vertexShader
          .replace("#include <common>", `#include <common>\n${FLY_V}`)
          .replace("#include <uv_vertex>", `#include <uv_vertex>\n${FLY_WHEN}`)
          .replace(
            "#include <skinning_vertex>",
            `#include <skinning_vertex>\n${FLY_WHERE}`,
          );
        s.fragmentShader = s.fragmentShader
          .replace(
            "#include <common>",
            "#include <common>\nvarying float vFly;",
          )
          .replace(
            "#include <emissivemap_fragment>",
            "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1. + 1.2 * vFly;",
          );
      },
      "armour that flies",
    );
    this.steel.side = THREE.DoubleSide;
    const fly = new THREE.SkinnedMesh(g, this.steel);
    fly.bind(mesh.skeleton, mesh.bindMatrix);
    fly.position.copy(mesh.position);
    fly.quaternion.copy(mesh.quaternion);
    fly.scale.copy(mesh.scale);
    fly.layers.set(1);
    fly.frustumCulled = false;
    fly.receiveShadow = true;
    mesh.parent.add(fly);
    return fly;
  }

  // how far the wave is
  set(k) {
    const { from, to } = this.way;
    const last = 1 - AIR;
    from.wave.off.value = k / last;
    to.wave.on.value = (k - AIR) / last;
    // what is under the plates changes at once, where they come down
    from.under.off.value = to.under.on.value = to.wave.on.value - 0.12;
    this.u.gone.value = k;
  }

  /** Once a frame, after he has moved. p: where he stands */
  update(dt, p) {
    if (!this.way && this.next && this.free()) {
      const { next } = this;
      this.next = null;
      this.change(next);
    }
    const { way } = this;
    if (!way) return;
    way.t += dt;
    const k = clamp(way.t / SEC, 0, 1);
    this.set(k);
    this.u.foot.value.copy(p);
    // the light of the plates that burn
    this.glow.at.set(p.x, p.y + 1.05, p.z + 0.02);
    this.glow.k = Math.sin(Math.PI * k) ** 2 * 0.55;
    if (k < 1) return;
    const { from, to, fly } = way;
    fly.removeFromParent();
    fly.geometry.dispose();
    for (const s of [from, to])
      for (const u of [s.wave, s.under]) {
        u.off.value = -1;
        u.on.value = 2;
      }
    this.way = null;
    this.glow.k = 0;
    this.put(to);
  }

  dispose() {
    this.gone = true;
    for (const s of this.suits.values()) s.dispose();
    this.way?.fly.geometry.dispose();
    this.steel?.dispose();
  }
}
