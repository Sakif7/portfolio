// The leap ends in the ground: it breaks open round his blade. Cracks run out
// and glow with what is down there, slabs rise at their edges, and sink again
// after a while as if nothing had been.
import * as THREE from "three";
import { BLEND, NOISE, away, colors, show } from "./glow.mjs";

const { Vector3: V, Quaternion: Q } = THREE;
const SLABS = 26;
const OPEN = 3.4; // metres from the middle to where the last crack ends
const LASTS = 5.2; // seconds
/** What the ground is made of: a slab's top, and the rest of it. */
const STUFF = {
  grass: [
    [0.04, 0.056, 0.02],
    [0.034, 0.025, 0.018],
  ],
  gravel: [
    [0.2, 0.185, 0.165],
    [0.1, 0.082, 0.062],
  ],
  stone: [
    [0.1, 0.096, 0.092],
    [0.058, 0.054, 0.05],
  ],
  wood: [
    [0.17, 0.085, 0.045],
    [0.095, 0.045, 0.024],
  ],
};

const CRACK_V = /* glsl */ `
varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const CRACK_F = /* glsl */ `
uniform vec3 hot, rim, deep; uniform float t, seed; varying vec2 vP; ${NOISE}
vec2 c2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973) + seed); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
// how far the next split is, and which stone this is
vec2 split(vec2 p) {
  vec2 i = floor(p), f = fract(p), m = vec2(0.), o = vec2(0.); float d = 9.;
  for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) { vec2 g = vec2(float(z), float(y)), r = g + c2(i + g) - f; float l = dot(r, r); if (l < d) { d = l; m = r; o = g; } }
  d = 9.;
  for (int y = -2; y < 3; y++) for (int z = -2; z < 3; z++) { vec2 g = o + vec2(float(z), float(y)), r = g + c2(i + g) - f; if (dot(m - r, m - r) > 1e-5) d = min(d, dot(.5 * (m + r), normalize(r - m))); }
  return vec2(d, h2(i + o + seed));
}
void main() {
  float r = length(vP); if (r > 1.) discard; float a = atan(vP.y, vP.x);
  // long ones run away from the middle, short ones cross them near it
  vec2 q = vec2(a * 1.75 + .22 * sin(r * 8. + seed * 6.), r * 1.15 + 3.); float reach = smoothstep(0., .16, t), far = split(q).x * r * .95; vec2 s = split(vP * 5.2 + seed * 7.);
  float w1 = .026 * (1. - r / reach), w2 = .034 * (1. - r / (.50 * reach)), one = smoothstep(w1, w1 * .35, far) * step(r, reach), two = smoothstep(w2, w2 * .35, s.x) * step(r, .50 * reach), line = max(one, two);
  // near the blade the stones themselves have sunk and lie in their shadow
  float pit = (1. - smoothstep(.10, .46, r)) * (.35 + .5 * s.y), cool = exp(-t * 1.05), beat = .8 + .2 * sin(t * 7. + r * 14.), gone = 1. - smoothstep(LASTS * .72, LASTS, t);
  float glow = line * cool * beat, white = line * exp(-t * 6.) * (1. - smoothstep(.0, .75, r));
  float shine = exp(-far * 34.) * (1. - smoothstep(.1, reach, r)) * exp(-t * 1.6) * .5;
  float a_ = clamp(line * .95 + pit * .62, 0., 1.) * gone; if (a_ + shine < .01) discard;
  gl_FragColor = vec4(rim * (glow * .95 + shine * .5) * gone + hot * white * .8 + vec3(.007, .005, .006) * a_, clamp(a_ + shine * .35, 0., 1.)); }`;

const SLAB_V = /* glsl */ `
attribute vec4 at, turn; attribute vec2 how; uniform float t; varying vec3 vN, vW; varying float vUp, vT; vec3 q_(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  // how: when it comes up, and any number
  float s = t - how.x, up = s < 0. ? 0. : 1. - exp(-s * 24.) * cos(s * 26.) , down = smoothstep(LASTS * .62 + how.y * .7, LASTS * .62 + how.y * .7 + .7, t);
  vec3 p = q_(turn, position * at.w); p.y += at.w * (-1.15 + 1.15 * up) - at.w * 1.35 * down; vec3 w = at.xyz + p; vW = w; vN = q_(turn, normal); vUp = position.y; vT = s;
  gl_Position = s < 0. || down >= 1. ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(w, 1.); }`;
const SLAB_F = /* glsl */ `
uniform vec3 amb, sun, way, rim, top, body; uniform float t, floor_; varying vec3 vN, vW; varying float vUp, vT; ${NOISE}
void main() {
  if (vW.y < floor_ - .3) discard; vec3 n = normalize(vN); float g = n2(vW.xz * 9. + vW.y * 7.) * .6 + n2(vW.xy * 23.) * .4;
  vec3 c = mix(body, top, step(.92, n.y * .5 + vUp * .62)) * (.62 + .7 * g); float low = clamp((vW.y - floor_) * 3.4, 0., 1.);
  vec3 o = c * (amb * (.55 + .45 * n.y) * mix(.35, 1., low) + sun * max(dot(n, way), 0.)); gl_FragColor = vec4(o + rim * exp(-max(vW.y - floor_, 0.) * 15.) * exp(-t * 1.6) * .4, 1.); }`;

export class Quake {
  /** @param light  the light on him: the slabs stand in it too */
  constructor(scene, light) {
    this.light = light;
    this.t = { value: 99 };
    this.u = {
      ...colors(),
      t: this.t,
      seed: { value: 0 },
    };
    this.cracks = show(
      scene,
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        vertexShader: CRACK_V,
        fragmentShader: CRACK_F,
        uniforms: this.u,
        defines: { LASTS: LASTS.toFixed(1) },
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -6,
        side: THREE.DoubleSide,
        ...BLEND,
      }),
      2,
    );
    // a wedge with a broken top: five corners above, five below
    const g = new THREE.InstancedBufferGeometry();
    const p = [];
    const ring = (y, r, dx) =>
      [0, 1, 2, 3, 4].map((k) => {
        const a = (k / 5) * 6.283 + (y > 0 ? 0.3 : 0);
        const s = r * (0.8 + 0.34 * Math.abs(Math.sin(k * 2.3 + y)));
        return [
          Math.cos(a) * s + dx,
          y + (y > 0 ? 0.16 * Math.sin(k * 1.9) : 0),
          Math.sin(a) * s * 0.55,
        ];
      });
    const [hi, lo] = [ring(1, 0.46, 0.08), ring(-0.35, 0.62, 0)];
    const mid = [0.06, 1.05, 0];
    for (let k = 0; k < 5; k++) {
      const n = (k + 1) % 5;
      for (const f of [
        [lo[k], hi[k], lo[n]],
        [lo[n], hi[k], hi[n]],
        [hi[k], mid, hi[n]],
      ])
        for (const v of f) p.push(...v);
    }
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.computeVertexNormals();
    const live = (name, size) => {
      const a = new THREE.InstancedBufferAttribute(
        new Float32Array(SLABS * size),
        size,
      );
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    };
    this.at = live("at", 4);
    this.turn = live("turn", 4);
    this.how = live("how", 2);
    g.instanceCount = SLABS;
    this.s = {
      t: this.t,
      rim: this.u.rim,
      amb: { value: new V() },
      sun: { value: new V() },
      way: { value: new V(-0.6885, 0.43837, -0.57773) },
      top: { value: new V() },
      body: { value: new V() },
      floor_: { value: 0 },
    };
    this.slabs = show(
      scene,
      g,
      new THREE.ShaderMaterial({
        vertexShader: SLAB_V,
        fragmentShader: SLAB_F,
        uniforms: this.s,
        defines: { LASTS: LASTS.toFixed(1) },
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
      0,
    );
  }

  /**
   * The ground breaks.
   * @param at      where the blade went in
   * @param on      what the ground is there: see Ground
   * @param ground  how high it is anywhere
   */
  break(at, on, ground) {
    this.t.value = 0;
    this.u.seed.value = Math.random();
    const floor = ground.height(at.x, at.z);
    this.cracks.position.set(at.x, floor + 0.022, at.z);
    // it lies as the ground lies there
    const e = 0.8;
    const slope = (x, z) =>
      ground.height(at.x + x, at.z + z) - ground.height(at.x - x, at.z - z);
    const n = new V(-slope(e, 0), 2 * e, -slope(0, e)).normalize();
    if (n.y < 0.8) n.set(0, 1, 0);
    this.cracks.quaternion
      .setFromUnitVectors(new V(0, 0, 1), n)
      .multiply(new Q().setFromAxisAngle(new V(0, 0, 1), Math.random() * 6));
    this.cracks.scale.setScalar(OPEN);
    const [top, body] = STUFF[on] ?? STUFF.stone;
    this.s.top.value.set(...top);
    this.s.body.value.set(...body);
    this.s.floor_.value = floor;
    const rnd = (x) => (Math.random() * 2 - 1) * x;
    const turn = new Q();
    const first = Math.random() * 6;
    for (let i = 0; i < SLABS; i++) {
      // two rings: large ones close by, small ones further out
      const near = i < 10;
      const a = first + (near ? i / 10 : (i - 10) / 16) * 6.283 + rnd(0.16);
      const r = near ? 0.95 + Math.random() * 0.4 : 1.75 + Math.random() * 1.1;
      const size = near
        ? 0.34 + Math.random() * 0.24
        : 0.14 + Math.random() * 0.17;
      const [x, z] = [at.x + Math.sin(a) * r, at.z + Math.cos(a) * r];
      const h = ground.height(x, z);
      // not where there's a wall or an edge
      const free = Math.abs(h - floor) < 0.35;
      // it leans out, its broad side to the middle
      const lean = near ? 0.62 + rnd(0.2) : 0.85 + rnd(0.3);
      turn
        .setFromAxisAngle(new V(Math.cos(a), 0, -Math.sin(a)), lean)
        .multiply(new Q().setFromAxisAngle(new V(0, 1, 0), a + rnd(0.5)));
      this.at.setXYZW(i, x, h - size * 0.1, z, free ? size : 0);
      this.turn.setXYZW(i, turn.x, turn.y, turn.z, turn.w);
      this.how.setXY(i, near ? 0.01 : 0.05 + (r - 1.7) * 0.05, Math.random());
    }
    for (const x of [this.at, this.turn, this.how]) x.needsUpdate = true;
    this.cracks.visible = this.slabs.visible = true;
  }

  update(dt) {
    if (!this.cracks.visible) return;
    this.t.value += dt;
    const { amb, sun } = this.s;
    const { amb: six, sunC, sunK } = this.light.u;
    // from above most, from the four sides a little
    amb.value.copy(six.value[2]).multiplyScalar(0.7);
    for (const i of [0, 1, 4, 5]) amb.value.addScaledVector(six.value[i], 0.12);
    sun.value.copy(sunC.value).multiplyScalar(sunK.value);
    if (this.t.value > LASTS + 1.2)
      this.cracks.visible = this.slabs.visible = false;
  }

  dispose() {
    away(this.cracks);
    away(this.slabs);
  }
}
