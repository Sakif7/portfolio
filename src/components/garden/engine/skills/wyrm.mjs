// A dragon of red light. It comes out of the ground round him while the blade
// drinks its light, winds about him once, and goes where he thrusts: out along
// the sword, up in a great bow, and into the sky, where it falls to sparks.
//
// Its shape is that of the dragon over the lake; its body follows its head.
import * as THREE from "three";
import { coils, head, leg } from "../dragon.mjs";
import { ease } from "../games/keys.mjs";
import { colors } from "./glow.mjs";

const { Vector3: V, Vector4: V4 } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const RINGS = 84;
const GAP = 0.155; // metres from one ring of its body to the next
const SIDES = 12;
const LONG = RINGS * GAP;
const SIZE = 0.72; // against the one over the lake
/** So long it takes for its way round him, in seconds. */
const ROUND = 0.58;
/** Metres a second: in its loop, and away. */
const FAST = [13.5, 26];
/** Metres: how thick it is, so far behind its head. */
const thick = (s) => {
  const k = s / LONG;
  return (
    (0.13 + 0.17 * ease((s + 0.3) / 2.8)) *
    (1 - 0.95 * k ** 2.3) *
    (1 - 0.12 * Math.exp(-((s - 1.1) ** 2) * 4))
  );
};
/** Black scales, crimson where they end, and white hot teeth and eyes. */
const COALS = {
  GOLD: [0.012, 0.004, 0.007, 0],
  RIM: [0.62, 0.002, 0.012, 0],
  PALE: [0.13, 0.002, 0.006, 0],
  FLAME: [0.66, 0.003, 0.014, 0.6],
  HOT: [4.4, 2.6, 2.2, 2],
};

const LIGHT = /* glsl */ `
uniform vec3 hot, rim, deep; uniform float gone, glow, time;
float h3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
// where it is eaten away its edge burns
vec3 tear(vec3 w) { float n = n3(w * 3.4) * .6 + n3(w * 9.) * .4, g = gone * 1.06 - .03; if (n < g) discard; float t = smoothstep(.17, .0, n - g) * step(.001, gone); return mix(rim, hot, t * t) * t * 1.5; }
float rimmed(vec3 n, vec3 w) { return pow(1. - abs(dot(n, normalize(cameraPosition - w))), 3.2); }
// it steps aside for the lens
void aside(vec3 w) { if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) > smoothstep(.55, 1.7, distance(cameraPosition, w))) discard; }`;
const HARD_V = /* glsl */ `
attribute vec4 color; varying vec3 vN, vW, vC; flat varying float vK;
void main() { vK = color.a; vC = color.rgb; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const HARD_F = /* glsl */ `
varying vec3 vN, vW, vC; flat varying float vK; ${LIGHT}
void main() {
  aside(vW); vec3 t = tear(vW), c = vC; if (vK > .3 && vK < 1.) c *= .7 + .5 * sin(time * 17. + vW.x * 5. + vW.y * 8.);
  gl_FragColor = vec4((c + rim * rimmed(normalize(vN), vW) * .4) * glow + t, 1.); }`;
const BODY_V = /* glsl */ `
uniform vec4 spine[RINGS]; uniform vec3 back[RINGS]; uniform float time; varying vec3 vN, vW; varying vec2 vU; flat varying float vK; varying float vR;
void main() {
  float r = position.x; int i = int(clamp(floor(r), 0., float(RINGS - 2))); float k = r - float(i); vec4 s = mix(spine[i], spine[i + 1], k); vec3 up = normalize(mix(back[i], back[i + 1], k));
  int a = max(i - 1, 0), b = min(i + 2, RINGS - 1); vec3 t = normalize(spine[a].xyz - spine[b].xyz + 1e-5), x = normalize(cross(up, t)), y = cross(t, x), p; vK = position.z; vR = s.w; float m = r * APART;
  if (vK < .5) { float c = cos(position.y), n = sin(position.y); p = s.xyz + (x * n * .92 + y * (c * 1.06 + .10 * pow(max(c, 0.), 6.))) * s.w; vN = normalize(x * n + y * c); vU = vec2(m, position.y / 6.2831853); }
  else if (vK < 1.5) { float tail = smoothstep(LONG * .7, LONG * .97, m), h = s.w * (.80 + 1.2 * tail) + .26 * tail * step(.001, s.w); p = s.xyz + y * (s.w * .98 + position.y * h) - t * position.y * (h * 1.1 + .4 * tail) + x * position.y * h * .22 * sin(m * 7. - time * 19.); vN = x; vU = vec2(m, position.y); }
  else { float o = vK < 2.5 ? 1. : -1., q = r / 15.5, w = sin(r * .9 - time * 9. + o) * .16 * q; p = s.xyz + t * (.83 * (1. - q)) + x * o * (.11 + .54 * q + .36 * sin(q * 3.1)) + y * (.04 + .36 * sin(q * 4.) * (1. - q) + w) + x * w * .6; p += (y * (position.y - .5)) * .042 * (1. - q * .8) * step(.001, s.w); vN = x; vU = vec2(q, position.y); if (spine[0].w < .001) p = vec3(0., -99., 0.); }
  vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;
const BODY_F = /* glsl */ `
varying vec3 vN, vW; varying vec2 vU; flat varying float vK; varying float vR; ${LIGHT}
void main() {
  if (vR < .004) discard; aside(vW); vec3 t = tear(vW), n = normalize(vN); float f = rimmed(n, vW), run = .5 + 1.2 * pow(.5 + .5 * sin(vU.x * 1.3 + time * 11.), 4.); // light runs along it from the head
  if (vK > 1.5) { gl_FragColor = vec4(rim * (.7 - .4 * vU.x) * glow + t, 1.); return; }
  if (vK > .5) { float q = fract(vU.x / .27); if (vU.y > 1.02 - q * .86) discard; gl_FragColor = vec4(mix(rim * .62, deep * .5, vU.y) * (.4 + .6 * run) * glow + t, 1.); return; }
  float down = abs(vU.y - .5) * 2.; // 0 under it, 1 on its back
  vec3 c; if (down < .25) { float b = fract(vU.x / .12); c = mix(hot * .012 + rim * .25, rim * .03, smoothstep(.5, 1., b)) * (.5 + .55 * run) * (1. - .5 * smoothstep(.12, .25, down)); }
  else { // scales, each lying over the next
    vec2 q = vec2(vU.x / .10, vU.y * 22.); q.y += .5 * mod(floor(q.x), 2.); vec2 g = vec2(fract(q.x), fract(q.y) - .5); float d = length(vec2(g.x, g.y * 1.25)); vec2 id = floor(q);
    if (d > 1.) d -= .55; float edge = smoothstep(.66, .97, d), tone = .6 + .8 * h3(vec3(id, 3.)); c = vec3(.011, .004, .007) * tone + rim * edge * edge * (.06 + .34 * run) * mix(.7, 1.3, tone - .4) + rim * smoothstep(.86, .98, down) * .3 * run;
  }
  gl_FragColor = vec4((c + rim * f * .38) * glow + t, 1.);
}`;

export class Wyrm {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);
    const list = (n, f) => Array.from({ length: n }, f);
    this.spine = list(RINGS, () => new V4(0, -99, 0, 0));
    this.back = list(RINGS, () => new V(0, 1, 0));
    this.u = {
      ...colors(),
      time: { value: 0 },
      spine: { value: this.spine },
      back: { value: this.back },
      /** 0: whole, 1: gone. */
      gone: { value: 0 },
      glow: { value: 1 },
    };
    const make = (vertexShader, fragmentShader) =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: this.u,
        defines: { RINGS, APART: GAP, LONG },
        side: THREE.DoubleSide,
        toneMapped: false,
      });
    const add = (g, m) => {
      const o = new THREE.Mesh(g, m);
      o.frustumCulled = false;
      o.layers.set(1);
      this.group.add(o);
      return o;
    };
    this.body = add(coils(RINGS, SIDES), make(BODY_V, BODY_F));
    this.head = add(head(COALS), make(HARD_V, HARD_F));
    this.legs = [
      [13, 1],
      [15, -1],
      [44, 1],
      [47, -1],
    ].map(([ring, side], i) =>
      Object.assign(add(leg(side, COALS), this.head.material), {
        ring,
        side,
        beat: i * 1.7,
      }),
    );
    for (const o of [this.head, ...this.legs]) o.matrixAutoUpdate = false;
    /** Where its head is, and which way it goes. */
    this.at = new V(0, -99, 0);
    this.way = new V(0, 0, 1);
    this.on = false;
  }

  /**
   * It comes out of the ground.
   * @param o    where he stands
   * @param yaw  which way he looks
   * @param way  where he will thrust
   */
  start(o, yaw, way) {
    const f = new V(Math.sin(yaw), 0, Math.cos(yaw));
    const r = new V(-f.z, 0, f.x);
    const up = new V(0, 1, 0);
    const put = (x, y, z) =>
      o
        .clone()
        .addScaledVector(r, x)
        .addScaledVector(up, y)
        .addScaledVector(f, z);
    // once and a half round him, to end at his right side
    const points = [];
    const turns = 1.55;
    for (let i = 0; i <= 14; i++) {
      const k = i / 14;
      const a = (k - 1) * turns * Math.PI * 2;
      const wide = 1.26 - 0.2 * k;
      // low behind him the first time, over his head the second
      const high =
        0.05 + 2.45 * ease(k / 0.86) - 0.55 * ease((k - 0.84) / 0.16);
      points.push(
        put(
          Math.cos(a) * wide,
          high,
          // round to his left, as the thrust turns him
          Math.sin(a) * wide,
        ),
      );
    }
    /** So far it winds about him. */
    this.round = new THREE.CatmullRomCurve3(points).getLength();
    // over his shoulder and out along the blade; then as it pleases
    const tip = put(0.16, 1.32, 1.7);
    points.push(tip);
    const on = (d, x, y) =>
      tip
        .clone()
        .addScaledVector(way, d)
        .addScaledVector(r, x)
        .addScaledVector(up, y);
    // straight on, a loop where the lens still sees it, and away
    points.push(
      on(2.2, 0, 0.1),
      on(5, 0.4, 0.3),
      on(8.6, 1.7, 1),
      on(11.6, 3.8, 2.5),
      on(13.4, 4.2, 4.6),
      on(13, 1.6, 6.3),
      on(11.8, -2, 5.9),
      on(12.6, -4.6, 4.2),
      on(16, -4, 3.7),
      on(20, -0.6, 5),
      on(25, 3, 8.6),
      on(31, 2, 13.6),
      on(39, -2, 20),
      on(50, -4, 30),
    );
    this.path = new THREE.CatmullRomCurve3(points, false, "centripetal");
    this.path.arcLengthDivisions = 700;
    this.long = this.path.getLength();
    this.far = 0;
    this.t = 0;
    this.on = this.group.visible = true;
    this.u.gone.value = 0;
    this.u.glow.value = 1;
    for (const s of this.spine) s.set(0, -99, 0, 0);
  }

  stop() {
    this.on = this.group.visible = false;
  }

  /** A point on its way, so many metres from where it came out. */
  point(far, out) {
    const u = clamp(far / this.long, 0, 1);
    this.path.getPointAt(u, out);
    // it winds from side to side as soon as it has room
    const wide = 0.42 * ease((far - this.round - 2.5) / 5);
    if (wide < 0.001) return out;
    const a = far * 0.95;
    const w = this.path.getTangentAt(u, this.v);
    const l = Math.hypot(w.x, w.z) || 1;
    out.x += (-w.z / l) * Math.sin(a) * wide;
    out.z += (w.x / l) * Math.sin(a) * wide;
    out.y += Math.cos(a * 0.8) * wide * 0.5;
    return out;
  }

  v = new V();

  put(o, at, way, up, size) {
    const z = way.clone().normalize();
    const x = new V().crossVectors(up, z).normalize();
    const y = new V().crossVectors(z, x);
    o.matrix
      .makeBasis(x, y, z)
      .scale(new V(size, size, size))
      .setPosition(at);
    o.matrixWorldNeedsUpdate = true;
  }

  /** @param time  for what flickers */
  update(dt, time) {
    if (!this.on) return;
    const { spine, back, u } = this;
    this.t += dt;
    u.time.value = time;
    const out = this.far - this.round;
    const [slow, last] = FAST;
    const first = this.round / ROUND;
    this.far +=
      dt *
      (first +
        (slow - first) * ease((out - 6) / 6) +
        (last - slow) * ease((out - 30) / 12));
    const [a, b, c] = [new V(), new V(), new V()];
    for (let i = 0; i < RINGS; i++) {
      const far = this.far - i * GAP;
      this.point(Math.max(0, far), a);
      spine[i].set(
        a.x,
        a.y,
        a.z,
        far <= 0 ? 0 : thick(i * GAP) * ease(far / 0.5),
      );
      // its back is up, and leans into the turn
      this.point(Math.max(0, far + 0.6), b);
      this.point(Math.max(0, far - 0.6), c);
      back[i]
        .set(0, 1, 0)
        .addScaledVector(b.add(c).addScaledVector(a, -2), 2.4)
        .normalize();
    }
    this.at.set(spine[0].x, spine[0].y, spine[0].z);
    this.point(this.far + 0.45, b);
    this.way.subVectors(b, this.at).normalize();
    this.put(this.head, this.at, this.way, back[0], SIZE);
    for (const o of this.legs) {
      const s = spine[o.ring];
      o.visible = s.w > 0.03;
      if (!o.visible) continue;
      const n = spine[o.ring - 2];
      a.set(s.x, s.y, s.z);
      b.set(n.x - s.x, n.y - s.y, n.z - s.z).normalize();
      const row = 0.35 * Math.sin(time * 6 + o.beat);
      const way = b.addScaledVector(back[o.ring], row).normalize();
      this.put(o, a, way, back[o.ring], SIZE * 1.02);
    }
    u.glow.value = 1 + 0.5 * Math.exp(-this.t * 3);
    // up there it is only light any more
    u.gone.value = 1 - ease((this.long - this.far) / 13);
    if (this.far > this.long) this.stop();
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      o.material.dispose();
    });
  }
}
