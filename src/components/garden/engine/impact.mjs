// What is left of it when he comes down hard, or when the engines catch: a
// ring in the air, dust that runs away over the ground, and cracks in the
// stone that glow for a moment.
import * as THREE from "three";
import { Chips, Smoke } from "./blast.mjs";

const { Vector3: V, Quaternion: Q } = THREE;
const RINGS = 4;

const RING_V = /* glsl */ `
varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
// a thin edge that runs outward and gets thinner, torn a little
const RING_F = /* glsl */ `
uniform float x, seed; uniform vec3 tone, core; varying vec2 vP;
float h(float p) { return fract(sin(p * 91.7 + seed) * 4375.5); }
float n(float p) { float i = floor(p); return mix(h(i), h(i + 1.), smoothstep(0., 1., fract(p))); }
void main() {
  float r = length(vP), a = atan(vP.y, vP.x) / 6.28318 + .5, torn = n(a * 9.) * .5 + n(a * 23.) * .5;
  float wide = mix(.13, .018, sqrt(x)) * (.35 + 1.1 * torn), d = (r - .90) / wide;
  float on = d > 0. ? exp(-d * d * 9.) : exp(-d * d * .8);
  float k = on * pow(1. - x, 1.8) * smoothstep(1., .97, r) * smoothstep(.12, .5, torn);
  gl_FragColor = vec4(mix(tone, core, exp(-d * d * 14.) * (1. - x)) * k, 1.);
}`;
const CRACK_V = /* glsl */ `
varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const CRACK_F = /* glsl */ `
uniform float x, seed; varying vec2 vP;
vec2 h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973) + seed); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
// how far the next split is: between the two nearest stones
float split(vec2 p) {
  vec2 i = floor(p), f = fract(p), m = vec2(0.), o = vec2(0.); float d = 9.;
  for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) { vec2 g = vec2(float(z), float(y)), r = g + h2(i + g) - f; float l = dot(r, r); if (l < d) { d = l; m = r; o = g; } }
  d = 9.;
  for (int y = -2; y < 3; y++) for (int z = -2; z < 3; z++) { vec2 g = o + vec2(float(z), float(y)), r = g + h2(i + g) - f; if (dot(m - r, m - r) > 1e-5) d = min(d, dot(.5 * (m + r), normalize(r - m))); }
  return d;
}
void main() {
  float r = length(vP); if (r > 1.) discard;
  // long ones that run away from the middle, short ones between them
  float a = atan(vP.y, vP.x); vec2 q = vec2(a * 1.9 + .25 * sin(r * 9. + seed * 6.), r * 1.4 + 3.);
  float far = split(q) * r * .9, near_ = split(vP * 5.5 + seed * 7.);
  float reach = smoothstep(0., .10, x), w1 = .028 * (1. - r / reach), w2 = .040 * (1. - r / (.52 * reach));
  float line = max(smoothstep(w1, w1 * .3, far) * step(r, reach), smoothstep(w2, w2 * .3, near_) * step(r, .52 * reach));
  float cool = pow(max(0., 1. - x * 1.9), 2.), gone = 1. - smoothstep(.7, 1., x);
  float a_ = line * .9 * gone; if (a_ < .01) discard;
  gl_FragColor = vec4(vec3(2.3, .03, .06) * cool * line + vec3(.006, .005, .006) * a_, a_);
}`;

const plane = () => new THREE.PlaneGeometry(2, 2);

export class Impact {
  /**
   * @param scene  where it happens
   * @param light  the light there
   * @param o.ground  what one stands on
   */
  constructor(scene, light, { ground }) {
    Object.assign(this, { scene, light, ground });
    this.smoke = new Smoke(scene, 120);
    // dust: no fire in it
    const { u } = this.smoke;
    u.light.value.set(0.36, 0.33, 0.28);
    u.dark.value.set(0.11, 0.1, 0.085);
    u.rim.value.set(0.24, 0.21, 0.17);
    this.chips = new Chips(scene, light, 90);
    this.rings = Array.from({ length: RINGS }, () =>
      this.make(RING_V, RING_F, 10),
    );
    this.cracks = Array.from({ length: 3 }, () =>
      this.make(CRACK_V, CRACK_F, 2, true),
    );
  }

  make(vertexShader, fragmentShader, order, flat = false) {
    const mesh = new THREE.Mesh(
      plane(),
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          x: { value: 1 },
          seed: { value: 0 },
          tone: { value: new V(1.5, 0.014, 0.04) },
          core: { value: new V(3.2, 1.9, 1.7) },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        ...(flat
          ? {
              blending: THREE.CustomBlending,
              blendSrc: THREE.OneFactor,
              blendDst: THREE.OneMinusSrcAlphaFactor,
              polygonOffset: true,
              polygonOffsetFactor: -2,
              polygonOffsetUnits: -4,
            }
          : { blending: THREE.AdditiveBlending }),
      }),
    );
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    mesh.layers.set(1);
    this.scene.add(mesh);
    return { mesh, t: 9, sec: 1, size: [0, 1] };
  }

  /**
   * A ring that opens.
   * @param at    its middle
   * @param way   what it looks along
   * @param size  how wide it is in the end, in metres from its middle
   * @param k     how bright
   */
  ring(at, way, size, sec = 0.42, k = 1) {
    const r = this.rings.pop();
    this.rings.unshift(r);
    r.mesh.position.copy(at);
    r.mesh.quaternion.copy(
      new Q().setFromUnitVectors(new V(0, 0, 1), way.clone().normalize()),
    );
    Object.assign(r, { t: 0, sec, size: [size * 0.12, size] });
    const { seed, tone, core } = r.mesh.material.uniforms;
    seed.value = Math.random() * 50;
    tone.value.set(1.5, 0.014, 0.04).multiplyScalar(k);
    core.value.set(3.2, 1.9, 1.7).multiplyScalar(k);
  }

  /** Dust that runs away from there over the ground. k: how much. */
  dust(at, k = 1) {
    const floor = this.ground.height(at.x, at.z);
    const n = Math.round(9 + 13 * k);
    const p = new V();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
      p.set(at.x + Math.sin(a) * 0.35, floor + 0.12, at.z + Math.cos(a) * 0.35);
      this.smoke.puff(
        p,
        1,
        new V(Math.sin(a), 0.1, Math.cos(a)).multiplyScalar(3.4 + 3 * k),
        {
          r: 0.05,
          size: 0.34 + 0.22 * k,
          life: 0.75 + 0.5 * k,
          wild: 0.35,
          k: 0.42,
          floor,
        },
      );
    }
  }

  /** He came down hard. on: what the ground is made of there. */
  crash(at, on) {
    const floor = this.ground.height(at.x, at.z);
    const p = new V(at.x, floor + 0.05, at.z);
    this.dust(p, 1);
    this.ring(new V(at.x, floor + 0.12, at.z), new V(0, 1, 0), 2.6, 0.36, 0.45);
    this.clods(p, on);
    if (on === "grass") return;
    const c = this.cracks.pop();
    this.cracks.unshift(c);
    c.mesh.position.copy(p).setY(floor + 0.015);
    c.mesh.rotation.set(-Math.PI / 2, 0, Math.random() * 6);
    Object.assign(c, { t: 0, sec: 4.2, size: [1.5, 1.5] });
    c.mesh.material.uniforms.seed.value = Math.random();
  }

  /** Pieces of the ground fly up. on: what it is made of there. */
  clods(p, on, much = 0) {
    const soft_ = on === "grass" || on === "gravel";
    const n = much || (soft_ ? 34 : 18);
    const k = much ? 1.6 : 1;
    this.chips.throw(p, n, new V(0, 2.6 * k, 0), {
      tones: soft_
        ? [
            [0.05, 0.035, 0.02],
            [0.075, 0.055, 0.03],
            [0.05, 0.08, 0.02],
          ]
        : [
            [0.16, 0.15, 0.14],
            [0.09, 0.085, 0.08],
          ],
      size: [0.02, 0.06 * k * k],
      thin: 0.7,
      wild: 2.6 * k,
      life: 2.2,
      r: 0.35 * k,
    });
  }

  update(dt) {
    this.smoke.update(dt);
    this.chips.update(dt, (x, z) => this.ground.height(x, z));
    for (const e of [...this.rings, ...this.cracks]) {
      e.t += dt;
      const x = e.t / e.sec;
      e.mesh.visible = x < 1;
      if (x >= 1) continue;
      const [a, b] = e.size;
      e.mesh.scale.setScalar(a + (b - a) * (1 - (1 - x) ** 3));
      e.mesh.material.uniforms.x.value = x;
    }
  }

  dispose() {
    this.smoke.dispose();
    this.chips.dispose();
    for (const { mesh } of [...this.rings, ...this.cracks]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
