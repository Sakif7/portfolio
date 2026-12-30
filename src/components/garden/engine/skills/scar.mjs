// What a skill leaves in the ground or in a wall: a narrow furrow that glows,
// cools down, and is gone after a while.
import * as THREE from "three";
import { BLEND, NOISE, away, colors, show } from "./glow.mjs";

const { Vector3: V } = THREE;
const LONG = 72; // places along one furrow
const LASTS = 7; // seconds

const VERT = /* glsl */ `
attribute vec3 at; uniform float now; varying vec2 vP; varying float vT;
void main() { vP = at.xy; vT = now - at.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const FRAG = /* glsl */ `
uniform vec3 hot, rim, deep; uniform float seed; varying vec2 vP; varying float vT; ${NOISE}
void main() {
  if (vT < 0.) discard; float x = abs(vP.x), wild = n1(vP.y * 7. + seed) * .5 + n1(vP.y * 21. - seed) * .5;
  float wide = (.30 + .70 * wild) * smoothstep(0., .05, vT), d = x / max(wide, .01); if (d > 1.) discard;
  float cool = exp(-vT * 1.25), first = exp(-vT * 7.), gone = 1. - smoothstep(LASTS * .62, LASTS, vT);
  float split = 1. - smoothstep(.10, .42, d), glow = (1. - smoothstep(.0, .9, d)) * cool;
  vec3 c = rim * (split * cool * 1.3 + glow * .55) + hot * split * first * .8; float a = clamp((1. - smoothstep(.45, 1., d)) * .86 * gone + glow, 0., 1.);
  gl_FragColor = vec4(c * gone + deep * .06 * a, a); }`;

export class Scars {
  constructor(scene, many = 4) {
    this.now = { value: 0 };
    this.list = Array.from({ length: many }, () => {
      const g = new THREE.BufferGeometry();
      const live = (name) => {
        const a = new THREE.BufferAttribute(new Float32Array(LONG * 6), 3);
        a.setUsage(THREE.DynamicDrawUsage);
        g.setAttribute(name, a);
        return a;
      };
      const position = live("position");
      const at = live("at");
      const index = [];
      for (let i = 0; i < LONG - 1; i++) {
        const o = i * 2;
        index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
      }
      g.setIndex(index);
      const u = { ...colors(), now: this.now, seed: { value: 0 } };
      const mesh = show(
        scene,
        g,
        new THREE.ShaderMaterial({
          vertexShader: VERT,
          fragmentShader: FRAG,
          uniforms: u,
          defines: { LASTS: LASTS.toFixed(1) },
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -6,
          ...BLEND,
        }),
        2,
      );
      return { mesh, u, position, at, n: 0, last: -99 };
    });
  }

  /** A fresh one. wide: half its width in metres. */
  begin(wide = 0.09) {
    const s = this.list.pop();
    this.list.unshift(s);
    Object.assign(s, { n: 0, wide, went: 0, last: this.now.value });
    s.was = null;
    s.u.seed.value = Math.random() * 90;
    s.mesh.visible = false;
    return s;
  }

  /** It goes on to there. n: which way the surface looks. */
  add(s, p, n) {
    if (s.n >= LONG) return;
    const far = s.was ? p.distanceTo(s.was) : 0;
    if (s.was && far < 0.07) return;
    const way = s.was ? p.clone().sub(s.was).normalize() : null;
    s.went += far;
    const put = (i, at, across, thin, born) => {
      const { position, at: more } = s;
      for (const k of [0, 1]) {
        const e = (k * 2 - 1) * s.wide * thin;
        position.setXYZ(
          i * 2 + k,
          at.x + across.x * e,
          at.y + across.y * e,
          at.z + across.z * e,
        );
        more.setXYZ(i * 2 + k, k * 2 - 1, s.went, born);
      }
    };
    if (!way) {
      s.was = p.clone();
      s.first = n.clone();
      return;
    }
    const across = new V().crossVectors(n, way).normalize();
    // the first place gets its width as soon as one knows where it goes
    if (s.n === 0) put(s.n++, s.was, across, 0.05, this.now.value);
    put(s.n, p, across, 1, this.now.value);
    // whatever comes after the last one lies on it
    for (let i = s.n + 1; i < LONG; i++) put(i, p, across, 0, this.now.value);
    s.n++;
    s.was.copy(p);
    s.last = this.now.value;
    s.position.needsUpdate = s.at.needsUpdate = true;
    s.mesh.visible = true;
  }

  /** From one place to another at once, thin at both ends, as a cut is. */
  line(a, b, n, wide = 0.05) {
    const s = this.begin(wide);
    const way = b.clone().sub(a);
    const across = new V().crossVectors(n, way).normalize();
    const p = new V();
    for (let i = 0; i < LONG; i++) {
      const u = i / (LONG - 1);
      p.copy(a).addScaledVector(way, u);
      const e = s.wide * Math.sin(Math.PI * u) ** 0.6;
      for (const k of [0, 1]) {
        const q = (k * 2 - 1) * e;
        s.position.setXYZ(
          i * 2 + k,
          p.x + across.x * q,
          p.y + across.y * q,
          p.z + across.z * q,
        );
        s.at.setXYZ(i * 2 + k, k * 2 - 1, u * way.length(), this.now.value);
      }
    }
    s.n = LONG;
    s.last = this.now.value;
    s.position.needsUpdate = s.at.needsUpdate = true;
    s.mesh.visible = true;
    return s;
  }

  update(dt) {
    this.now.value += dt;
    for (const s of this.list)
      if (this.now.value - s.last > LASTS) s.mesh.visible = false;
  }

  dispose() {
    for (const { mesh } of this.list) away(mesh);
  }
}
