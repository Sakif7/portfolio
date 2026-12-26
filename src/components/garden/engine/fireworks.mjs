// Fireworks over the river. A shell climbs, bursts into some hundred stars, and
// each star draws a line of light behind it that bends as it falls. What they
// throw onto the town is one colour for all of it: `light`.
import * as THREE from "three";

const { Vector3: V, Vector4: V4 } = THREE;
const SHELLS = 9;
const STARS = 330;
const STEPS = 5; // corners along a star's line
const RED = [1, 0.075, 0.035];
const ICE = [0.6, 0.82, 1];
const GOLD = [1, 0.56, 0.17];
const EMBER = [1, 0.3, 0.05];
const PINK = [1, 0.36, 0.44];
/**
 * How a shell bursts. wide: metres to its edge; k: how fast the air stops the
 * stars; fall: how fast they sink; live: seconds; line: seconds their lines are
 * long; how: 0 a ball, 1 a ring round a ball, 2 few thick arms, 3 two balls;
 * end: how much they glitter at their end
 */
const KINDS = {
  peony: { wide: 13, k: 1.9, fall: 1.7, live: 2.5, line: 0.2, how: 0, end: 0 },
  mum: { wide: 15, k: 1.35, fall: 2, live: 3.4, line: 0.75, how: 0, end: 0.5 },
  willow: {
    wide: 12,
    k: 1.15,
    fall: 3,
    live: 5.2,
    line: 1.7,
    how: 0,
    end: 0.4,
  },
  ring: { wide: 14, k: 1.7, fall: 1.6, live: 2.7, line: 0.24, how: 1, end: 0 },
  palm: { wide: 15, k: 1.05, fall: 3, live: 3.4, line: 1.15, how: 2, end: 0.3 },
  twin: { wide: 14, k: 1.8, fall: 1.7, live: 2.8, line: 0.26, how: 3, end: 0 },
  frost: { wide: 13, k: 2.2, fall: 1.1, live: 3.6, line: 0.12, how: 0, end: 1 },
};
const TONES = {
  peony: [
    [RED, GOLD],
    [ICE, RED],
    [PINK, ICE],
    [GOLD, RED],
  ],
  mum: [
    [GOLD, RED],
    [GOLD, ICE],
    [EMBER, GOLD],
  ],
  willow: [[GOLD, EMBER]],
  ring: [
    [RED, ICE],
    [ICE, GOLD],
    [PINK, GOLD],
  ],
  palm: [
    [GOLD, EMBER],
    [EMBER, RED],
  ],
  twin: [
    [RED, ICE],
    [GOLD, RED],
    [PINK, ICE],
  ],
  frost: [
    [ICE, ICE],
    [GOLD, ICE],
  ],
};

const starV = /* glsl */ `
uniform vec4 at[${SHELLS}], how[${SHELLS}], air[${SHELLS}]; uniform vec3 toneA[${SHELLS}], toneB[${SHELLS}]; uniform vec2 px; uniform float gain;
attribute vec4 iD; attribute vec2 iS; varying vec4 vC; varying float vX;
// where a star is so many seconds after the burst
vec3 star(float t, vec3 d, vec4 h, vec4 a) { float q = 1. - exp(-h.y * t); return d * h.x * q - vec3(0., a.x * (t - q / h.y) / max(h.y, .5), 0.); }
void main() {
  int i = int(iS.x + .5); vec4 p0 = at[i], h = how[i], a = air[i]; float t = p0.w, u = position.x; vX = position.y; vC = vec4(0.); gl_Position = vec4(2., 2., 2., 1.); if (t > 90.) return;
  vec3 d = iD.xyz, p, e, c; float bright, wide = 1.;
  if (t < 0.) { // it climbs
    float n = iS.y, up = clamp(1. + t / a.w, 0., 1.); if (n > 7.5 || up <= 0.) return;
    float lag = u * .13 + n * .012, s = max(up - lag, 0.); float rise = 1. - (1. - s) * (1. - s); p = p0.xyz - vec3(0., (1. - rise) * h.w, 0.) + vec3(sin(s * 23. + n) * .12, 0., 0.) * (1. - s); e = vec3(sin(s * 20.) * .1, 1., 0.); c = vec3(1., .62, .30); bright = (1. - u) * (1. - u) * (n < .5 ? 1.2 : .30) * (1. - smoothstep(.93, 1., up)); wide = .7; p.x += (n - 3.5) * .03 * lag * 6.;
  } else {
    float kind = floor(a.z + .5), own = iD.w; bool core = false;
    if (kind > .5 && kind < 1.5) { if (iS.y < 120.) { float w = iS.y / 120. * 6.2832; d = vec3(cos(w) * .90, sin(w) * .97, cos(w) * .43 - sin(w) * .24); } else { d *= .52; core = true; } }
    else if (kind > 1.5 && kind < 2.5) { if (iS.y > 41.5) return; wide = 2.4; }
    else if (kind > 2.5) { if (iS.y > 190.) { d *= .50; core = true; } }
    d *= .90 + .14 * own; float live = h.z * (.80 + .28 * own); if (t > live) return; float s = max(t - u * a.y * min(1., t / a.y + .25), 0.); p = p0.xyz + star(s, d, h, a); e = star(s + .03, d, h, a) - star(max(s - .03, 0.), d, h, a);
    float x = t / live; c = mix(core ? toneB[i] : toneA[i], toneB[i], smoothstep(.45, .85, x)); c = mix(c, vec3(1.2, 1.1, .95), exp(-t * 5.) * .8); bright = exp(-t * 1.1 / max(h.z * .33, .5)) * (1. - x * x) * 1.25 * pow(1. - u, 1.4);
    float g = fract(sin(dot(iS, vec2(12.98, 78.23)) + floor(t * 17. + own * 9.) * 37.7) * 43758.5); bright *= mix(1., g * g * 3.2, h.w < 0. ? 0. : smoothstep(.35, .7, x) * fract(h.w)); if (kind > 1.5 && kind < 2.5) bright *= 1.6;
  }
  vec4 q = projectionMatrix * viewMatrix * vec4(p, 1.), r = projectionMatrix * viewMatrix * vec4(p + normalize(e) * .2, 1.); vec2 k = normalize((r.xy / r.w - q.xy / q.w) / px + 1e-5), n = vec2(-k.y, k.x); float w = max(.085 * wide * projectionMatrix[1][1] / q.w / px.y, 1.15);
  q.xy += (n * vX * w - (u < .01 ? k * -w : vec2(0.))) * px * q.w; gl_Position = q; vC = vec4(c * bright * gain * 4.6, 1.);
}`;
const starF = /* glsl */ `
varying vec4 vC; varying float vX; void main() { float a = max(1. - vX * vX, 0.); gl_FragColor = vec4(vC.rgb * a, 1.); }`;

export class Fireworks {
  /**
   * @param into  what they are put into
   * @param o.sound (name, how) what is heard of it
   * @param o.px    one over how many pixels the picture has
   */
  constructor(into, { sound = () => {}, px }) {
    this.sound = sound;
    this.u = {
      at: { value: Array.from({ length: SHELLS }, () => new V4(0, 0, 0, 99)) },
      how: { value: Array.from({ length: SHELLS }, () => new V4()) },
      air: { value: Array.from({ length: SHELLS }, () => new V4(0, 0, 0, 1)) },
      toneA: { value: Array.from({ length: SHELLS }, () => new V()) },
      toneB: { value: Array.from({ length: SHELLS }, () => new V()) },
      px: { value: px },
      gain: { value: 1 },
    };
    this.shells = Array.from({ length: SHELLS }, () => ({ t: 99 }));
    /** What lies in the air just now, as one colour. */
    this.light = new V();
    this.list = [];
    this.next = 6;
    const g = new THREE.InstancedBufferGeometry();
    const p = [];
    const index = [];
    for (let i = 0; i < STEPS; i++) {
      for (const y of [-1, 1]) p.push(i / (STEPS - 1), y, 0);
      const a = i * 2;
      if (i) index.push(a - 2, a - 1, a, a - 1, a + 1, a);
    }
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setIndex(index);
    const n = SHELLS * STARS;
    const d = new Float32Array(n * 4);
    const s = new Float32Array(n * 2);
    // spread evenly over a ball, and none quite where it should be
    for (let k = 0; k < n; k++) {
      const i = k % STARS;
      const shell = Math.floor(k / STARS);
      const y = 1 - (2 * (i + 0.5)) / STARS;
      const r = Math.sqrt(1 - y * y);
      const a = i * 2.39996 + shell * 1.7;
      const v = new V(Math.cos(a) * r, y, Math.sin(a) * r);
      v.x += (Math.random() - 0.5) * 0.12;
      v.y += (Math.random() - 0.5) * 0.12;
      v.z += (Math.random() - 0.5) * 0.12;
      d.set([v.x, v.y, v.z, Math.random()], k * 4);
      s.set([shell, i], k * 2);
    }
    g.setAttribute("iD", new THREE.InstancedBufferAttribute(d, 4));
    g.setAttribute("iS", new THREE.InstancedBufferAttribute(s, 2));
    g.instanceCount = n;
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        vertexShader: starV,
        fragmentShader: starF,
        uniforms: this.u,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = 8;
    this.mesh.visible = false;
    into.add(this.mesh);
  }

  /**
   * One shell. o: { kind, x, y, z (where it bursts), size, tones, rise: seconds,
   * climb: metres one sees of its way up }
   */
  fire(o = {}) {
    const i = this.shells.findIndex((s) => s.t > 60);
    if (i < 0) return null;
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    const kind = o.kind ?? pick(Object.keys(KINDS));
    const K = KINDS[kind];
    const size = o.size ?? 0.85 + Math.random() * 0.35;
    const [a, b] = o.tones ?? pick(TONES[kind]);
    const rise = o.rise ?? 1.5 + Math.random() * 0.4;
    const at = {
      x: o.x ?? (Math.random() - 0.5) * 56,
      y: o.y ?? 24 + Math.random() * 15,
      z: o.z ?? 62 + Math.random() * 14,
    };
    this.u.at.value[i].set(at.x, at.y, at.z, -rise);
    // while it climbs the last number is how far; then how it glitters
    this.u.how.value[i].set(K.wide * size, K.k, K.live, o.climb ?? at.y + 4);
    this.u.air.value[i].set(K.fall * 2.2, K.line, K.how, rise);
    this.u.toneA.value[i].set(...a);
    this.u.toneB.value[i].set(...b);
    this.shells[i] = { t: -rise, K, size, a, at, live: K.live * 1.1, kind };
    this.sound("launch", { x: at.x, z: at.z, size });
    return this.shells[i];
  }

  /** Many, one after the other: [[second, what], ...] from now on. */
  show(list) {
    this.list.push(...list.map(([t, o]) => ({ t, o })));
  }

  /** Still something to come, or in the air. */
  get busy() {
    return this.list.length > 0 || this.shells.some((s) => s.t < s.live);
  }

  /** by: whether one goes up by itself now and then. */
  update(dt, by = true) {
    for (const e of this.list) e.t -= dt;
    while (this.list.some((e) => e.t <= 0)) {
      const i = this.list.findIndex((e) => e.t <= 0);
      this.fire(this.list.splice(i, 1)[0].o);
    }
    if (by && (this.next -= dt) < 0) {
      this.next = 16 + Math.random() * 22;
      this.fire();
      if (Math.random() < 0.45) this.show([[0.5 + Math.random(), {}]]);
    }
    const { light } = this;
    light.set(0, 0, 0);
    let on = false;
    this.shells.forEach((s, i) => {
      if (s.t > 60) return;
      const was = s.t;
      s.t += dt;
      if (was < 0 && s.t >= 0) {
        this.u.how.value[i].w = s.K.end * 0.98;
        this.sound("burst", {
          x: s.at.x,
          z: s.at.z,
          size: s.size,
          kind: s.kind,
        });
      }
      if (s.t > s.live) s.t = 99;
      this.u.at.value[i].w = s.t;
      on ||= s.t < 60;
      if (s.t < 0 || s.t > 60) return;
      const k =
        s.size *
        s.size *
        (1.5 * Math.exp(-s.t * 5) + 0.55 * Math.exp(-s.t * 1.25));
      light.x += s.a[0] * k;
      light.y += s.a[1] * k;
      light.z += s.a[2] * k;
    });
    this.mesh.visible = on;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
