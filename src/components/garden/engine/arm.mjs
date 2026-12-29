// His metal arm is more than an arm. Its plates let go of each other, and each
// of them finds its place in another shape: a cannon, a blade, and then the
// hand again. Here is only what the arm is made of; what he does with it is in
// weapon.mjs.
import * as THREE from "three";

const { Vector3: V } = THREE;
const FORE = "forearm_stretchl";
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
/** How long he takes into a shape, and out of it. */
const SEC = { cannon: [0.55, 0.5], blade: [0.34, 0.3] };

// always the same dice
function dice(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

// every plate of a mesh on its own: its corners as they are in the file, its
// colour, the shade on it, and the bones it hangs on
export function plates({ geometry: { attributes: a, index } }) {
  const n = index.count;
  const take = (x, size) => {
    const out = new Float32Array(n * size);
    for (let i = 0; i < n; i++)
      for (let c = 0; c < size; c++)
        out[i * size + c] = x.getComponent(index.getX(i), c);
    return out;
  };
  return {
    n: n / 3,
    p: take(a.position, 3),
    tone: take(a.uv, 1),
    shade: take(a.color, 1),
    bone: take(a.skinIndex, 4),
    hold: take(a.skinWeight, 4),
  };
}

// large plates in pieces no longer than that
function pieces(f, long) {
  const out = { p: [], tone: [], shade: [] };
  const cut = (c, tone) => {
    const side = (i) => {
      const [a, b] = [c[i], c[(i + 1) % 3]];
      return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    };
    const l = [0, 1, 2].map(side);
    const i = l.indexOf(Math.max(...l));
    if (l[i] < long) {
      for (const [x, y, z, s] of c) {
        out.p.push(x, y, z);
        out.shade.push(s);
        out.tone.push(tone);
      }
      return;
    }
    const [a, b, d] = [c[i], c[(i + 1) % 3], c[(i + 2) % 3]];
    const m = a.map((v, k) => (v + b[k]) / 2);
    cut([a, m, d], tone);
    cut([m, b, d], tone);
  };
  for (let i = 0; i < f.n; i++)
    cut(
      [0, 1, 2].map((k) => {
        const o = i * 3 + k;
        return [...f.p.slice(o * 3, o * 3 + 3), f.shade[o]];
      }),
      f.tone[i * 3],
    );
  return { ...out, n: out.tone.length / 3 };
}

// where the plates are round the arm: how far along it and on which side
function round(f, { o, u, e, f: s }) {
  const list = [];
  const [c, a, b] = [new V(), new V(), new V()];
  for (let i = 0; i < f.n; i++) {
    const k = i * 9;
    const [p, q, r] = [0, 3, 6].map((x) => new V().fromArray(f.p, k + x));
    c.copy(p).add(q).add(r).divideScalar(3);
    const size = Math.sqrt(
      a.subVectors(q, p).cross(b.subVectors(r, p)).length(),
    );
    a.subVectors(c, o);
    list.push({
      i,
      c: c.toArray(),
      size,
      along: a.dot(u),
      side: Math.atan2(a.dot(s), a.dot(e)),
    });
  }
  return list.sort((x, y) => x.along - y.along);
}

/**
 * Which plate goes where. Both lists run along the arm, so the change runs
 * along it too; of those nearby the one goes that lies on the same side.
 * @param stays  the arm stays an arm: what flies is only its skin
 * @returns [from, to, when, whole] where whole is false for a plate for which
 *          there is no place: it gets smaller on its way
 */
function pairs(from, to, stays, roll) {
  const [n, m] = [from.length, to.length];
  const free = new Uint8Array(n).fill(1);
  let left = n;
  const out = [];
  to.forEach((b, i) => {
    const mid = Math.floor((i * n) / m);
    let best = -1;
    let least = Infinity;
    for (let w = 90; best < 0; w *= 3)
      for (let k = Math.max(0, mid - w); k < Math.min(n, mid + w); k++) {
        if (!free[k]) continue;
        let d = Math.abs(from[k].side - b.side);
        d = Math.min(d, Math.PI * 2 - d) + roll() * 0.5;
        if (d < least) [least, best] = [d, k];
      }
    out.push([from[best], b, i / m, true]);
    if (stays) return;
    free[best] = 0;
    // more places than plates: then some of them come in two
    if (--left > 0) return;
    free.fill(1);
    left = n;
  });
  if (!stays)
    from.forEach((a, k) => {
      if (free[k]) out.push([a, to[Math.floor((k * m) / n)], k / n, false]);
    });
  return out;
}

const FLY_V = /* glsl */ `
attribute vec3 mid, to, end; attribute vec4 dice; attribute vec4 way; attribute vec2 fresh;
uniform float gone, fore, unit, stays; uniform vec3 oO, oU, oE, oF; uniform vec2 burns; varying float vFly;
vec3 turned(vec3 v, vec3 a, float t) { float c = cos(t), s = sin(t); return v * c + cross(a, v) * s + a * dot(a, v) * (1. - c); }
vec3 round_(vec3 c) { vec3 d = c - oO; vec2 p = vec2(dot(d, oE), dot(d, oF)); return vec3(dot(d, oU), atan(p.y, p.x), length(p)); }`;
// when it leaves, how far it is, and how high it flies
const FLY_WHEN = /* glsl */ `
float went = clamp((gone - way.x * .60 - dice.x * .10) / .30, 0., 1.), there = went * went * went * (went * (6. * went - 15.) + 10.), high = sin(3.14159 * went);
vFly = smoothstep(0., .12, high);
float tint = went < .5 ? uv.x : fresh.x; if (vFly > .5) { if (dice.w < .26) tint = burns.x; if (dice.w < .05) tint = burns.y; }
vMapUv = vMetalnessMapUv = vRoughnessMapUv = vEmissiveMapUv = vec2(tint, .5);`;
const FLY_WHERE = /* glsl */ `
{
  vec4 m0 = bindMatrix * vec4(mid, 1.); mat4 F = getBoneMatrix(fore);
  vec3 c0 = (bindMatrixInverse * (boneMatX * m0 * skinWeight.x + boneMatY * m0 * skinWeight.y + boneMatZ * m0 * skinWeight.z + boneMatW * m0 * skinWeight.w)).xyz;
  vec3 p1 = (bindMatrixInverse * (F * (bindMatrix * vec4(to, 1.)))).xyz, c1 = (bindMatrixInverse * (F * (bindMatrix * vec4(end, 1.)))).xyz;
  vec3 a = round_(c0), b = round_(c1), l = mix(transformed - c0, p1 - c1, there);
  float turn = mod(b.y - a.y + 3.14159, 6.28318) - 3.14159;
  float t = mix(a.x, b.x, there) + high * (dice.y - .5) * .085, g = a.y + turn * there + high * (.35 + dice.z * 1.3), r = mix(a.z, b.z, there) + high * (.010 + .085 * dice.w * dice.w);
  vec3 c = oO + oU * t + (oE * cos(g) + oF * sin(g)) * r;
  l = turned(l, normalize(dice.zxy * 2. - 1. + 1e-3), high * (1.5 + 3. * dice.y));
  // in the air they are all of about one size
  float size = mix(way.y, way.z, there); l *= mix(1., clamp(.0125 / max(size, 1e-4), .3, 1.9), high * way.w);
  transformed = went <= 0. ? (stays > .5 ? oO - oU * 99. : transformed) : went >= 1. ? p1 : c + l;
}`;

export class Arm {
  /**
   * @param him   what loadHim gives back
   * @param part  the pieces of the armour it belongs to
   * @param wave  what else its plates do: see armour.mjs
   */
  constructor(him, part, wave) {
    const { poser } = him;
    Object.assign(this, { him, part, P: poser });
    /** How strongly its lines burn, 0 to 1 and over. */
    this.charge = { value: 1 };
    const { skeleton } = part.arm_hand;
    const bone = skeleton.bones.indexOf(poser.b[FORE]);
    // the arm as it lies in the file: from the elbow to the wrist
    const at = (n) =>
      new V().setFromMatrixPosition(
        skeleton.boneInverses[skeleton.bones.indexOf(poser.b[n])]
          .clone()
          .invert(),
      );
    const o = at(FORE);
    const u = at("handl").sub(o);
    const unit = u.length() / poser.pos(FORE).distanceTo(poser.pos("handl"));
    u.normalize();
    const e = new V(0.2, 0.9, 0.3).cross(u).normalize();
    const line = { o, u, e, f: new V().crossVectors(u, e) };
    const lights = part.arm_cannon.userData.lights;
    this.u = {
      gone: { value: 0 },
      fore: { value: bone },
      unit: { value: unit },
      oO: { value: new V() },
      oU: { value: new V() },
      oE: { value: new V() },
      oF: { value: new V() },
      burns: { value: new THREE.Vector2(...lights) },
    };
    const flows = (s) => {
      wave(s);
      s.uniforms.charge = this.charge;
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform float charge;",
        )
        .replace(
          "#include <emissivemap_fragment>",
          "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= charge;",
        );
    };
    this.steel = him.stuff(part.arm_hand.material, flows, "arm");
    for (const n of ["arm_hand", "arm_cannon", "arm_blade", "arm_palm"])
      part[n].material = this.steel;
    const hand = plates(part.arm_hand);
    /** What flies, by the shape it flies to. */
    this.fly = {
      cannon: this.swarm(hand, plates(part.arm_cannon), line, unit, false),
      blade: this.swarm(
        hand,
        pieces(plates(part.arm_blade), 0.028 * unit),
        line,
        unit,
        true,
      ),
    };
    this.other = null; // the shape he is in, or on his way to or from
    this.k = 0; // how far: 0 it is his hand, 1 it is that
    this.way = 0;
    this.sec = 1;
    this.next = null;
    /** How far the palm is open, and where to; the same for claws and vents. */
    this.palm = 0;
    this.palmTo = 0;
    this.claws = 0;
    this.clawsTo = 0;
    this.vents = 0;
    // made ahead of time it stays out of sight: the hand is shown by who wears it
    for (const n of ["arm_cannon", "arm_blade", "arm_palm"])
      part[n].visible = false;
  }

  swarm(from, to, line, unit, stays) {
    const roll = dice(11);
    const list = pairs(round(from, line), round(to, line), stays, roll);
    const n = list.length * 3;
    const data = {
      position: [3, new Float32Array(n * 3)],
      mid: [3, new Float32Array(n * 3)],
      to: [3, new Float32Array(n * 3)],
      end: [3, new Float32Array(n * 3)],
      dice: [4, new Float32Array(n * 4)],
      way: [4, new Float32Array(n * 4)],
      fresh: [2, new Float32Array(n * 2)],
      uv: [2, new Float32Array(n * 2)],
      color: [3, new Float32Array(n * 3)],
      skinIndex: [4, new Uint16Array(n * 4)],
      skinWeight: [4, new Float32Array(n * 4)],
      limb: [1, new Float32Array(n).fill(1)],
    };
    const put = (name, i, values) => {
      const [size, array] = data[name];
      array.set(values, i * size);
    };
    list.forEach(([a, b, when, whole], j) => {
      const luck = [roll(), roll(), roll(), roll()];
      for (let k = 0; k < 3; k++) {
        const i = j * 3 + k;
        const p = a.i * 3 + k;
        const q = b.i * 3 + k;
        put("position", i, from.p.subarray(p * 3, p * 3 + 3));
        put("mid", i, a.c);
        put("to", i, whole ? to.p.slice(q * 3, q * 3 + 3) : b.c);
        put("end", i, b.c);
        put("dice", i, luck);
        put("way", i, [when, a.size / unit, b.size / unit, whole ? 1 : 0.4]);
        put("fresh", i, [to.tone[q], to.shade[q]]);
        put("uv", i, [from.tone[p], 0.5]);
        put("color", i, [from.shade[p], from.shade[p], from.shade[p]]);
        put("skinIndex", i, from.bone.subarray(p * 4, p * 4 + 4));
        put("skinWeight", i, from.hold.subarray(p * 4, p * 4 + 4));
      }
    });
    const g = new THREE.BufferGeometry();
    for (const [name, [size, array]] of Object.entries(data))
      g.setAttribute(name, new THREE.BufferAttribute(array, size));
    const still = { value: stays ? 1 : 0 };
    const m = this.him.stuff(
      this.steel,
      (s) => {
        Object.assign(s.uniforms, this.u, {
          charge: this.charge,
          stays: still,
        });
        s.vertexShader = s.vertexShader
          .replace("#include <common>", `#include <common>\n${FLY_V}`)
          .replace("#include <uv_vertex>", `#include <uv_vertex>\n${FLY_WHEN}`)
          .replace(
            "#include <color_vertex>",
            "#include <color_vertex>\nvColor.rgb = vec3(mix(mix(color.r, fresh.y, there), 1., vFly * .7));",
          )
          .replace(
            "#include <skinning_vertex>",
            `#include <skinning_vertex>\n${FLY_WHERE}`,
          );
        s.fragmentShader = s.fragmentShader
          .replace(
            "#include <common>",
            "#include <common>\nuniform float charge; varying float vFly;",
          )
          .replace(
            "#include <emissivemap_fragment>",
            "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= mix(charge, 3.4, vFly);",
          );
      },
      "arm that flies",
    );
    m.side = THREE.DoubleSide;
    const { arm_hand: hand } = this.part;
    const mesh = new THREE.SkinnedMesh(g, m);
    mesh.bind(hand.skeleton, hand.bindMatrix);
    mesh.position.copy(hand.position);
    mesh.quaternion.copy(hand.quaternion);
    mesh.scale.copy(hand.scale);
    mesh.layers.set(1);
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.visible = false;
    hand.parent.add(mesh);
    return mesh;
  }

  /** What it is now: "hand", "cannon" or "blade"; null on the way. */
  get shape() {
    if (!this.other) return "hand";
    return this.k >= 1 && this.way >= 0 ? this.other : null;
  }

  /** What it is going to be. */
  get goal() {
    return this.next ?? (this.way < 0 || !this.other ? "hand" : this.other);
  }

  /**
   * Into another shape. From one to the other it goes through the hand.
   * @param sec  how long it takes, if not as long as always
   */
  become(shape, sec) {
    if (shape === this.goal) return;
    this.next = null;
    this.asked = sec;
    if (shape === "hand") this.begin(-1);
    else if (!this.other || this.other === shape) {
      this.other = shape;
      this.begin(1);
    } else {
      this.next = shape;
      this.begin(-1);
      // on the way through it is a hand for a moment only
      this.sec *= 0.45;
    }
  }

  begin(way) {
    this.way = way;
    this.sec = this.asked ?? SEC[this.other][way > 0 ? 0 : 1];
  }

  show() {
    const { part, fly, other, k } = this;
    const on = k > 0 && k < 1;
    part.arm_hand.visible = other !== "cannon" || k <= 0;
    part.arm_cannon.visible = other === "cannon" && k >= 1;
    part.arm_blade.visible = other === "blade" && k >= 1;
    part.arm_palm.visible = this.palm > 0 && part.arm_hand.visible;
    for (const n in fly) fly[n].visible = on && other === n;
    if (!on) return;
    // the line they fly round, where the arm is now
    const { oO, oU, oE, oF, gone } = this.u;
    gone.value = k;
    const mesh = fly[other];
    const back = mesh.matrixWorld.clone().invert();
    const a = this.P.pos(FORE).applyMatrix4(back);
    const b = this.P.pos("handl").applyMatrix4(back);
    oO.value.copy(a);
    oU.value.subVectors(b, a).normalize();
    const side = new V(1, 0, 0)
      .applyQuaternion(this.P.quat(FORE))
      .transformDirection(back);
    oE.value
      .copy(side)
      .addScaledVector(oU.value, -side.dot(oU.value))
      .normalize();
    oF.value.crossVectors(oU.value, oE.value);
  }

  /** Once a frame, after he has moved. */
  update(dt) {
    if (this.way) {
      this.k = clamp(this.k + (this.way * dt) / this.sec, 0, 1);
      if (this.way > 0 ? this.k >= 1 : this.k <= 0) {
        this.way = 0;
        if (this.k <= 0) {
          this.other = this.next;
          this.next = null;
          if (this.other) this.begin(1);
        }
      }
    }
    const to = (now, goal, rate) =>
      Math.abs(goal - now) < 0.004
        ? goal
        : now + (goal - now) * (1 - Math.exp(-dt * rate));
    this.palm = clamp(
      this.palm + clamp(this.palmTo - this.palm, -dt * 5.5, dt * 11),
      0,
      1,
    );
    this.claws = to(this.claws, this.clawsTo, 16);
    this.vents = to(this.vents, 0, 6);
    const { arm_palm: palm, arm_cannon: cannon } = this.part;
    const set = (mesh, name, x) => {
      // not every cannon has something that opens behind the elbow
      const i = mesh.morphTargetDictionary?.[name];
      if (i !== undefined) mesh.morphTargetInfluences[i] = x;
    };
    set(palm, "in", 1 - soft(this.palm * 2));
    set(palm, "open", soft(this.palm * 2 - 1));
    set(cannon, "open", this.claws);
    set(cannon, "vent", this.vents);
    this.show();
  }

  /**
   * Where a point of the arm is, given as it lies along the forearm: metres
   * from the elbow, or beyond the wrist.
   */
  along(far, out = new V()) {
    const a = this.P.pos(FORE);
    return out
      .subVectors(this.P.pos("handl"), a)
      .normalize()
      .multiplyScalar(far)
      .add(a);
  }

  dispose() {
    for (const m of Object.values(this.fly)) {
      m.removeFromParent();
      m.geometry.dispose();
      m.material.dispose();
    }
    this.steel.dispose();
  }
}
