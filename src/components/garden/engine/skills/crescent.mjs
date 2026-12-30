// The flying crescent: what his sword cuts out of the air flies on by itself,
// white hot at its edge, and burns backwards in tongues.
import * as THREE from "three";
import { BLEND, NOISE, away, colors, show } from "./glow.mjs";

const { Vector3: V } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/** The thing itself, and how often one still sees where it was. */
const ECHOES = 9;
const AFTER = 0.0125; // seconds from one to the next
const OPEN = 1.36; // how far round it goes, to each side, in radians
const FAST = 25; // metres a second
/** How large it is at first, and how much larger it gets with every metre. */
const [SMALL, GROWS] = [1.15, 0.12];

const VERT = /* glsl */ `
attribute float echo; uniform vec3 mid[ECHOES], side, ahead, up; uniform float size[ECHOES]; varying vec2 vP; varying float vE;
void main() {
  int i = int(echo + .5); float a = position.x * OPEN, c = cos(a), s = sin(a), R = size[i];
  float w = .56 * pow(max(0., cos(position.x * 1.5708)), .72) * R * (1. - .30 * echo / float(ECHOES));
  vec3 d = ahead * c + side * s;
  // hollow like a sail, so that it has a body from behind too
  vec3 p = mid[i] + d * R - ahead * R * .8 - d * w * (1. - position.y) - up * w * .34 * (1. - position.y) * (1. - position.y);
  vP = position.xy; vE = echo; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;
const FRAG = /* glsl */ `
uniform vec3 hot, rim, deep; uniform float time, k, seed, torn; varying vec2 vP; varying float vE; ${NOISE}
void main() {
  float u = vP.x, v = vP.y;
  // streaks along it, tongues off its back
  float run = n2(vec2(u * 5. + seed, v * 13. - time * 1.5)) * .5 + n2(vec2(u * 11. - seed, v * 27.)) * .5;
  float tongue = n2(vec2(u * 13. + seed * 3., v * 2.1 + time * 9.)) * .62 + n2(vec2(u * 31. - seed, v * 4.6 + time * 17.)) * .38;
  float body = v * 1.18 + (tongue - .5) * .95 - .30 - torn * .9 - .10 * vE, on = smoothstep(.0, .16, body) * smoothstep(1., .90, abs(u));
  if (on < .01) discard;
  float edge = smoothstep(.905, .975, v), second = smoothstep(.055, .0, abs(v - .80 + .03 * run)) * smoothstep(.9, .3, abs(u));
  vec3 c = mix(deep, rim, smoothstep(.02, .62, body) * (.45 + .75 * run)); c = mix(c, rim * 1.35, second * .8); c = mix(c, hot, max(edge, second * second * .22) * (1. - torn));
  float a = on * mix(.62, .96, v) * k;
  if (vE > .5) { float f = 1. - vE / float(ECHOES); c = mix(deep, rim, .35 + .5 * edge) * f; a *= .30 * f * f; }
  gl_FragColor = vec4(c * a, a);
}`;

export class Crescent {
  constructor(scene) {
    const [along, across] = [48, 7];
    const p = [];
    const index = [];
    for (let i = 0; i <= along; i++)
      for (let j = 0; j <= across; j++)
        p.push((i / along) * 2 - 1, j / across, 0);
    for (let i = 0; i < along; i++)
      for (let j = 0; j < across; j++) {
        const o = i * (across + 1) + j;
        const n = o + across + 1;
        index.push(o, n, o + 1, o + 1, n, n + 1);
      }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setIndex(index);
    // the oldest first, so that it lies behind
    g.setAttribute(
      "echo",
      new THREE.InstancedBufferAttribute(
        Float32Array.from({ length: ECHOES }, (_, i) => ECHOES - 1 - i),
        1,
      ),
    );
    g.instanceCount = ECHOES;
    this.u = {
      ...colors(),
      mid: { value: Array.from({ length: ECHOES }, () => new V()) },
      size: { value: new Array(ECHOES).fill(1) },
      side: { value: new V(1, 0, 0) },
      ahead: { value: new V(0, 0, 1) },
      up: { value: new V(0, 1, 0) },
      time: { value: 0 },
      k: { value: 1 },
      seed: { value: 0 },
      torn: { value: 0 },
    };
    const material = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: this.u,
      defines: { ECHOES, OPEN },
      side: THREE.DoubleSide,
      ...BLEND,
    });
    this.mesh = show(scene, g, material, 9);
    this.on = false;
    this.big = 1;
    this.from = new V();
    this.way = new V();
    this.side = new V();
  }

  /**
   * It leaves the blade.
   * @param from  its middle
   * @param way   where it flies
   * @param side  along what it lies: from its lower to its upper end
   * @param far   how many metres it may go
   * @param big   how much larger it is than on the ground
   */
  fly(from, way, side, far, big = 1) {
    Object.assign(this, { on: true, t: 0, far, big, gone: 0, s: 0, was: 0 });
    this.from.copy(from);
    this.way.copy(way).normalize();
    this.side.copy(side).addScaledVector(this.way, -side.dot(this.way));
    this.side.normalize();
    const { u } = this;
    // its front edge is raised: so the lens behind him sees its whole face
    const up = new V().crossVectors(this.way, this.side).normalize();
    if (up.y < 0) up.negate();
    const lean = 0.5;
    u.ahead.value
      .copy(this.way)
      .multiplyScalar(Math.cos(lean))
      .addScaledVector(up, Math.sin(lean));
    u.up.value.crossVectors(u.ahead.value, this.side);
    if (u.up.value.y < 0) u.up.value.negate();
    u.side.value.copy(this.side);
    u.seed.value = Math.random() * 40;
    u.k.value = 1;
    u.torn.value = 0;
    this.mesh.visible = true;
  }

  /** How far it has gone after so many seconds: it hangs there, then it's off. */
  went(t) {
    if (t <= 0) return 0;
    return Math.min(this.far, FAST * (t - 0.055 * (1 - Math.exp(-t / 0.055))));
  }

  /** How large it is there. */
  size(s, t = 9) {
    return (
      this.big * (SMALL + GROWS * s) * (0.55 + 0.45 * clamp(t / 0.07, 0, 1))
    );
  }

  /** How far to its sides it cuts just now, in metres. */
  get wide() {
    return this.size(this.s, this.t) * 0.95;
  }

  /** The end: it tears itself apart. */
  tear() {
    if (!this.gone) this.gone = 1e-3;
  }

  /** @returns true in the picture in which it is where it ends */
  update(dt, time) {
    if (!this.on) return false;
    this.t += dt;
    this.was = this.s;
    this.s = this.went(this.t);
    const { u } = this;
    u.time.value = time;
    for (let i = 0; i < ECHOES; i++) {
      const t = this.t - i * AFTER;
      const s = this.went(t) + (this.gone && !i ? this.gone * 5 : 0);
      u.mid.value[i].copy(this.from).addScaledVector(this.way, s);
      u.size.value[i] = t < 0 ? 0.001 : this.size(s, t) * (1 + this.gone * 1.6);
    }
    const there = !this.gone && this.s >= this.far - 1e-3;
    if (this.gone) {
      this.gone += dt;
      const x = this.gone / 0.2;
      u.torn.value = x;
      u.k.value = 1 - 0.6 * x;
      if (x >= 1) {
        this.on = this.mesh.visible = false;
        this.gone = 0;
      }
    }
    return there;
  }

  dispose() {
    away(this.mesh);
  }
}
