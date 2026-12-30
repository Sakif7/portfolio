// The storm of cuts: lines that hang in the air, each of them a cut nobody saw.
// They glow until the sword is home again; then they flare up and break.
import * as THREE from "three";
import { BLEND, NOISE, away, colors, show } from "./glow.mjs";

const { Vector3: V } = THREE;
const MANY = 26;
const ALONG = 28; // places along one line

const VERT = /* glsl */ `
attribute vec3 mid, along, bow; attribute vec4 how; uniform float now, end; varying vec2 vP; varying float vT, vS, vE;
void main() {
  // how: when it's drawn, half its length, how wide it is, any number
  float s = position.x, t = now - how.x; vP = position.xy; vT = t; vS = how.w; vE = end < 0. ? -1. : now - end - how.w * .05;
  if (t < 0. || vE > .5) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float out_ = vE < 0. ? 0. : vE; vec3 p = mid + along * s * how.y * (1. + out_ * .25) + bow * (1. - s * s), u = normalize(along * how.y - bow * 2. * s), e = normalize(cross(u, cameraPosition - p));
  // thick while it's cut, then as thin as a hair, and thick once more when it breaks
  float thick = mix(.24, 1., exp(-t * 13.)) + (vE < 0. ? 0. : 1.25 * exp(-vE * 9.)), far = length(cameraPosition - p);
  p += e * position.y * clamp(how.z * thick, .0016 * far, .014 * far) * pow(max(0., 1. - s * s), .55); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;
const FRAG = /* glsl */ `
uniform vec3 hot, rim; varying vec2 vP; varying float vT, vS, vE; ${NOISE}
void main() {
  float u = vP.x * .5 + .5, head = vT / .05; if (u > head) discard; float x = abs(vP.y);
  float fresh = exp(-vT * 9.), flare = vE < 0. ? 0. : exp(-vE * 7.), core = 1. - smoothstep(.16 + .3 * max(fresh, flare), .42 + .34 * max(fresh, flare), x);
  float beat = .78 + .22 * sin(vT * 31. + vS * 40.), k = (1. - smoothstep(.55, 1., x)) * mix(beat, 1., max(fresh, flare));
  // it breaks into pieces that go out one after the other
  if (vE > 0.) { float n = n1(u * 23. + vS * 60.) * .7 + n1(u * 61. - vS * 20.) * .3; if (n < vE * 2.6 - .12) discard; }
  vec3 c = mix(rim * mix(.55, 1.2, max(fresh, flare)), hot, core * clamp(fresh * 1.4 + flare + .03, 0., 1.)); gl_FragColor = vec4(c * k, k * .96);
}`;

/** The lines of one storm. */
export class Strokes {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry();
    const p = [];
    const index = [];
    for (let i = 0; i <= ALONG; i++) {
      const s = (i / ALONG) * 2 - 1;
      p.push(s, -1, 0, s, 1, 0);
      if (!i) continue;
      const o = i * 2;
      index.push(o - 2, o - 1, o, o - 1, o + 1, o);
    }
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setIndex(index);
    const live = (name, size) => {
      const a = new THREE.InstancedBufferAttribute(
        new Float32Array(MANY * size),
        size,
      );
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    };
    this.mid = live("mid", 3);
    this.along = live("along", 3);
    this.bow = live("bow", 3);
    this.how = live("how", 4);
    g.instanceCount = 0;
    this.u = { ...colors(), now: { value: 0 }, end: { value: -1 } };
    this.mesh = show(
      scene,
      g,
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: this.u,
        side: THREE.DoubleSide,
        ...BLEND,
      }),
      10,
    );
    this.n = 0;
  }

  begin() {
    this.n = 0;
    this.u.now.value = 0;
    this.u.end.value = -1;
    this.mesh.visible = true;
  }

  /**
   * One more line.
   * @param mid    its middle
   * @param along  which way it goes
   * @param half   half its length
   * @param bow    how far its middle bends, and which way
   * @param wait   seconds until it's there
   */
  cut(mid, along, half, bow, wait = 0, wide = 0.05) {
    if (this.n >= MANY) return;
    const i = this.n++;
    this.mid.setXYZ(i, mid.x, mid.y, mid.z);
    this.along.setXYZ(i, along.x, along.y, along.z);
    this.bow.setXYZ(i, bow.x, bow.y, bow.z);
    this.how.setXYZW(i, this.u.now.value + wait, half, wide, Math.random());
    for (const a of [this.mid, this.along, this.bow, this.how])
      a.needsUpdate = true;
    this.mesh.geometry.instanceCount = this.n;
  }

  /** The sword is home. */
  break() {
    if (this.u.end.value < 0) this.u.end.value = this.u.now.value;
  }

  update(dt) {
    if (!this.mesh.visible) return;
    this.u.now.value += dt;
    const { now, end } = this.u;
    if (end.value >= 0 && now.value - end.value > 0.6)
      this.mesh.visible = false;
  }

  dispose() {
    away(this.mesh);
  }
}

/**
 * Where the lines of a storm go: round a place, crossing each other as seen
 * from the lens.
 * @param at    the middle of it
 * @param eye   where the lens is
 * @param wide  how far it reaches, in metres
 */
export function web(at, eye, wide, n) {
  const f = at.clone().sub(eye).setY(0).normalize();
  const r = new V(-f.z, 0, f.x);
  const up = new V(0, 1, 0);
  const rnd = (x) => (Math.random() * 2 - 1) * x;
  const first = Math.random() * 3;
  return Array.from({ length: n }, (_, i) => {
    const a = first + i * 2.39996 + rnd(0.22);
    const along = r
      .clone()
      .multiplyScalar(Math.cos(a))
      .addScaledVector(up, Math.sin(a) * 0.8)
      .addScaledVector(f, rnd(0.45))
      .normalize();
    const q = Math.random() ** 0.6;
    const b = Math.random() * 6.283;
    const mid = at
      .clone()
      .addScaledVector(r, Math.cos(b) * q * wide * 0.42)
      .addScaledVector(up, Math.sin(b) * q * wide * 0.26)
      .addScaledVector(f, rnd(wide * 0.45));
    const side = new V().crossVectors(along, f).normalize();
    return {
      mid,
      along,
      half: wide * (0.62 + Math.random() * 0.5),
      bow: side.multiplyScalar(rnd(0.3)),
      wide: 0.032 + Math.random() * 0.03,
    };
  });
}
