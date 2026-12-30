// What comes out of his arm: a lance of light, white hot inside and crimson at
// its rim, the rings it tears through the air, and what is left where it hits.
import * as THREE from "three";
import { Glint } from "./games/flair.mjs";
import { Sparks } from "./games/sparks.mjs";

const { Vector3: V, Quaternion: Q } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
/** The colours of all of it: the core, the rim, and what glows after. */
export const HEAT = {
  hot: [5.6, 4.3, 4.0],
  rim: [1.5, 0.002, 0.022],
  late: [1.3, 0.006, 0.03],
  star: [1, 0.16, 0.18],
};
/** The same in the light of a machine. */
export const heat = (glow) => {
  const most = Math.max(...glow);
  const [r, g, b] = glow.map((v) => v / most);
  return {
    hot: [4 + 1.6 * r, 4 + 1.6 * g, 4 + 1.6 * b],
    rim: [1.6 * r, 1.6 * g, 1.6 * b],
    late: [1.3 * r, 1.3 * g, 1.3 * b],
    star: [0.12 + 0.88 * r, 0.12 + 0.88 * g, 0.12 + 0.88 * b],
  };
};
const v3 = (a) => new V(...a);

const blend = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  toneMapped: false,
};

// ---- the lance. y runs from where it leaves to where it goes
const LANCE_V = /* glsl */ `
uniform vec3 a, b; uniform float r, tail, head, time, wild; varying vec3 vN, vE; varying float vY, vA; varying vec3 vX;
void main() {
  vec3 u = normalize(b - a), e = normalize(cross(u, abs(u.y) > .9 ? vec3(1., 0., 0.) : vec3(0., 1., 0.))), f = cross(u, e);
  float s = mix(tail, head, position.y), l = distance(a, b) * s, ang = atan(position.z, position.x);
  // thick in the middle, a point in front, and never quite still
  float w = smoothstep(0., .06, position.y) * (1. - .92 * smoothstep(.55, 1., position.y)) * (1. + wild * (.10 * sin(ang * 3. + l * 9. - time * 70.) + .07 * sin(l * 23. - time * 130.)));
  vec3 n = e * position.x + f * position.z, p = a + u * l + n * r * w;
  vN = n; vX = u; vE = cameraPosition - p; vY = l; vA = ang; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
const LANCE_F = /* glsl */ `
uniform vec3 hot, rim; uniform float k, time, core; varying vec3 vN, vE, vX; varying float vY, vA;
float h(float x) { return fract(sin(x * 91.7) * 4375.5); }
void main() {
  // how far from its middle one looks through it
  vec3 e = vE - vX * dot(vE, vX); float end = length(e) / max(length(vE), 1e-4), c = dot(normalize(vN), e / max(length(e), 1e-4)), x = sqrt(max(0., 1. - c * c)) * smoothstep(.02, .20, end);
  float torn = h(floor(vA * 2.6) + floor(vY * 2.2 - time * 26.) * 7.) * .16 + .07 * sin(vY * 31. - time * 150.);
  float inside = 1. - smoothstep(core - .05, core + .03, x + torn), edge = 1. - smoothstep(.86, .99, x);
  gl_FragColor = vec4(mix(rim * (.18 + 1.05 * (1. - x)), hot, inside) * edge * k, min(1., edge * mix(.80, 1., inside)) * k); }`;

// ---- a ring that opens across the way, torn in three
const RING_V = `uniform vec3 at; uniform vec4 turn; uniform float r; varying vec2 vP; vec3 q_(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); } void main() { vP = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(at + q_(turn, vec3(position.xy * r, 0.)), 1.); }`;
const RING_F = /* glsl */ `
uniform vec3 hot, rim; uniform float x, seed, n; varying vec2 vP;
void main() {
  float r = length(vP), a = (atan(vP.y, vP.x) / 6.28318 + .5) * n + seed, part = abs(fract(a) - .5) * 2., wide = .26 * (1. - x) * (1. - x) * (1. - part * part * .75);
  float on = step(part, .84) * (1. - smoothstep(wide * .8, wide, abs(r - .82))), in_ = 1. - smoothstep(wide * .16, wide * .30, abs(r - .84)); if (on < .01) discard;
  gl_FragColor = vec4(mix(rim, hot * .8, in_ * (1. - x)), 1.) * on * (1. - x * x); }`;

// ---- burnt ground: a black star whose edge still glows
const BURN_V = `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const BURN_F = /* glsl */ `
uniform vec3 rim; uniform float x, seed; varying vec2 vP;
float h(float p) { return fract(sin(p * 91.7 + seed) * 4375.5); } float n(float p) { float i = floor(p); return mix(h(i), h(i + 1.), smoothstep(0., 1., fract(p))); }
void main() {
  float a = atan(vP.y, vP.x), r = length(vP), edge = .42 + .30 * n(a * 4.1 + 20.) + .16 * n(a * 13. + 60.), d = r / edge, dark = 1. - smoothstep(.55, 1., d), glow = smoothstep(.45, .9, d) * (1. - smoothstep(.9, 1.06, d));
  float cool = pow(1. - x, 2.5), gone = 1. - smoothstep(.72, 1., x); if (d > 1.1) discard;
  gl_FragColor = vec4(rim * glow * cool * 1.5 + rim * .5 * dark * cool * cool, dark * .82 * gone); }`;

/** Pieces that fly off, turn over and fall: splinters, straw, clods. */
export class Chips {
  constructor(scene, light, many = 220) {
    Object.assign(this, { many, light });
    const g = new THREE.InstancedBufferGeometry();
    // a sliver with three sides
    const c = [
      [0, 0, 1],
      [0.5, -0.29, -0.8],
      [-0.5, -0.29, -1],
      [0, 0.58, -0.7],
    ];
    const p = [];
    for (const f of [
      [0, 2, 1],
      [0, 3, 2],
      [0, 1, 3],
      [1, 2, 3],
    ])
      for (const i of f) p.push(...c[i]);
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.computeVertexNormals();
    const live = (name, size) => {
      const a = new THREE.InstancedBufferAttribute(
        new Float32Array(many * size),
        size,
      );
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    };
    this.at = live("iP", 4);
    this.turn = live("iQ", 4);
    this.look = live("iC", 4);
    g.instanceCount = 0;
    this.u = {
      amb: { value: v3([0.3, 0.32, 0.36]) },
      sun: { value: v3([1.4, 1, 0.6]) },
      way: { value: v3([-0.6885, 0.43837, -0.57773]) },
    };
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        vertexShader: `attribute vec4 iP, iQ, iC; varying vec3 vC, vN; vec3 q_(vec3 v) { return v + 2. * cross(iQ.xyz, cross(iQ.xyz, v) + iQ.w * v); } void main() { vC = iC.rgb; vN = q_(normal); gl_Position = projectionMatrix * viewMatrix * vec4(iP.xyz + q_(position * vec3(iP.w * iC.a, iP.w * iC.a, iP.w)), 1.); }`,
        fragmentShader: `uniform vec3 amb, sun, way; varying vec3 vC, vN; void main() { vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; gl_FragColor = vec4(vC * (amb * (.7 + .3 * n.y) + sun * max(dot(n, way), 0.)), 1.); }`,
        uniforms: this.u,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(1);
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.list = [];
  }

  /**
   * @param at    from where, and r: how far round it
   * @param n     how many
   * @param way   which way and how fast most of them fly
   * @param look  { tones, size: [from, to], thin, wild, life, r }
   */
  throw(
    at,
    n,
    way,
    { tones, size = [0.02, 0.07], thin = 0.35, wild = 2.4, life = 3, r = 0.05 },
  ) {
    const rnd = () => Math.random() * 2 - 1;
    for (let i = 0; i < n; i++) {
      const c = tones[Math.floor(Math.random() * tones.length)];
      const k = 0.7 + Math.random() * 0.6;
      this.list.push({
        p: new V(at.x + rnd() * r, at.y + rnd() * r, at.z + rnd() * r),
        v: new V(
          rnd() * wild,
          rnd() * wild * 0.8 + 0.8,
          rnd() * wild,
        ).addScaledVector(way, 0.35 + Math.random() * 0.9),
        q: new Q(rnd(), rnd(), rnd(), rnd()).normalize(),
        w: new V(rnd(), rnd(), rnd()).multiplyScalar(14),
        size: size[0] + Math.random() ** 2 * (size[1] - size[0]),
        thin: thin * (0.7 + Math.random() * 0.6),
        c: c.map((x) => x * k),
        t: 0,
        life: life * (0.6 + Math.random() * 0.4),
        rest: false,
      });
    }
    while (this.list.length > this.many) this.list.shift();
  }

  update(dt, ground) {
    const { list } = this;
    this.mesh.visible = list.length > 0;
    if (!list.length) return;
    const spin = new Q();
    const axis = new V();
    for (const s of list) {
      s.t += dt;
      if (s.rest) continue;
      s.v.y -= 9.8 * dt;
      s.v.multiplyScalar(1 - Math.min(0.9, 1.1 * dt));
      s.p.addScaledVector(s.v, dt);
      const l = s.w.length();
      if (l > 0.01)
        s.q
          .premultiply(
            spin.setFromAxisAngle(axis.copy(s.w).divideScalar(l), l * dt),
          )
          .normalize();
      const floor = ground(s.p.x, s.p.z) + s.size * 0.25;
      if (s.p.y < floor) {
        s.p.y = floor;
        s.v.set(s.v.x * 0.45, -s.v.y * 0.28, s.v.z * 0.45);
        s.w.multiplyScalar(0.4);
        if (s.v.lengthSq() < 0.05) s.rest = true;
      }
    }
    this.list = list.filter((s) => s.t < s.life);
    this.list.forEach((s, i) => {
      const k = s.size * soft((s.life - s.t) / 0.4);
      this.at.setXYZW(i, s.p.x, s.p.y, s.p.z, k);
      this.turn.setXYZW(i, s.q.x, s.q.y, s.q.z, s.q.w);
      this.look.setXYZW(i, ...s.c, s.thin);
    });
    this.mesh.geometry.instanceCount = this.list.length;
    this.at.needsUpdate = this.turn.needsUpdate = this.look.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

// ---- smoke: round puffs that are eaten up from their edge. Two tones, as if
// they were painted
const SMOKE_V = `attribute vec4 iP, iV, iC; uniform float now; varying vec2 vP; varying float vT, vS, vK, vH;
void main() { float t = now - iP.w, s = t / iV.w; vT = s; vS = iC.y; vK = iC.z; vP = position.xy; if (t < 0. || s >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 p = iP.xyz + iV.xyz * (1. - exp(-2.6 * t)) / 2.6 + vec3(.05, .22, -.03) * t * t; vec4 q = viewMatrix * vec4(p, 1.); float a = iC.y * 6.28 + t * (iC.y - .5) * 2.; vec2 o = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * iC.x * (.35 + .95 * (1. - exp(-5. * s))); q.xy += o;
  vH = p.y + dot(viewMatrix[1].xy, o) - iC.w; gl_Position = projectionMatrix * q; }`;
const SMOKE_F = /* glsl */ `
uniform vec3 light, dark, rim; varying vec2 vP; varying float vT, vS, vK, vH;
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float r = length(vP), v = n(vP * 1.9 + vS * 31.) * .62 + n(vP * 4.3 - vS * 17.) * .38, body = 1. - r - (v - .30) * .62 - vT * vT * .95; if (body < 0.) discard;
  // lit from above; while it is young the light of the shot is still in it
  float up = smoothstep(-.34, .34, vP.y * .6 + (v - .5) * .9), a = smoothstep(0., .22, body) * mix(.62, .30, vT) * vK * smoothstep(0., .38, vH), glow = pow(1. - vT, 5.) * mix(.95, .35, up);
  gl_FragColor = vec4(mix(mix(dark, light, up), rim, glow) * a, a); }`;

// ---- fire: tongues that are eaten up from their edge, white hot where they
// are thick, crimson at the rim, and soot in the end
const FIRE_V = `attribute vec4 iP, iV, iC; uniform float now; varying vec2 vP; varying float vT, vS, vK;
void main() { float t = now - iP.w, s = t / iV.w; vT = s; vS = iC.y; vK = iC.z; vP = position.xy; if (t < 0. || s >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 p = iP.xyz + iV.xyz * (1. - exp(-iC.w * t)) / iC.w + vec3(0., .55, 0.) * t * t; vec4 q = viewMatrix * vec4(p, 1.);
  // drawn out along the way it flies
  vec2 w = (viewMatrix * vec4(iV.xyz, 0.)).xy; float l = length(w); w = l > .01 ? w / l : vec2(0., 1.); float grow = iC.x * (.22 + 1.05 * (1. - exp(-4.2 * s))), out_ = 1. + min(l * .055, .8) * (1. - s);
  float a = (iC.y - .5) * 1.4 + t * (iC.y - .5) * 5.; vec2 o = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy; q.xy += (w * o.y * out_ + vec2(w.y, -w.x) * o.x) * grow; gl_Position = projectionMatrix * q; }`;
const FIRE_F = /* glsl */ `
uniform vec3 hot, mid, rim, soot; varying vec2 vP; varying float vT, vS, vK;
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float r = length(vP), v = n(vP * vec2(2.3, 1.7) + vec2(vS * 37., vS * 19. - vT * 2.6)) * .6 + n(vP * vec2(5.1, 3.9) + vec2(-vS * 23., vS * 51. - vT * 5.)) * .4, body = 1. - r - (v - .28) * .74 - vT * vT * .85; if (body < 0.) discard;
  float heat = body * 1.25 + (1. - vT) * .72 - .58, cold = smoothstep(.50, .86, vT + (v - .5) * .6);
  vec3 c = mix(rim, mid, smoothstep(.06, .16, heat)); c = mix(c, hot, smoothstep(.40, .52, heat)); c = mix(c * vK, soot, cold);
  // each tongue covers what is behind it: so they keep their shapes
  float a = smoothstep(0., .07, body) * mix(1., .62 * (1. - vT), cold); gl_FragColor = vec4(c * a, a * .96); }`;

/** Smoke where it hits, and out of the arm when it was fired. */
export class Smoke {
  /** @param burns  it's fire, not smoke */
  constructor(scene, many = 90, burns = false) {
    Object.assign(this, { many, burns, next: 0, clock: 0, fresh: false });
    const g = new THREE.InstancedBufferGeometry();
    const quad = new THREE.PlaneGeometry(2, 2);
    g.index = quad.index;
    g.setAttribute("position", quad.attributes.position);
    [this.p, this.v, this.c] = ["iP", "iV", "iC"].map((name) => {
      const a = new THREE.InstancedBufferAttribute(
        new Float32Array(many * 4),
        4,
      );
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    });
    for (let i = 0; i < many; i++) {
      this.p.setW(i, -99);
      this.v.setW(i, 1);
    }
    g.instanceCount = many;
    this.u = {
      now: { value: 0 },
      light: { value: v3([0.17, 0.158, 0.16]) },
      dark: { value: v3([0.03, 0.028, 0.034]) },
      rim: { value: v3([0.62, 0.004, 0.014]) },
    };
    if (burns)
      Object.assign(this.u, {
        hot: { value: v3([3.8, 2.3, 1.75]) },
        mid: { value: v3([1.2, 0.028, 0.02]) },
        rim: { value: v3([0.5, 0.002, 0.008]) },
        soot: { value: v3([0.022, 0.014, 0.018]) },
      });
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        vertexShader: burns ? FIRE_V : SMOKE_V,
        fragmentShader: burns ? FIRE_F : SMOKE_F,
        uniforms: this.u,
        ...blend,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(1);
    this.mesh.renderOrder = 8;
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.until = 0;
  }

  /**
   * @param at    from where, r: how far round it
   * @param way   where it goes, in metres a second
   * @param size  how large each puff gets
   * @param slow  how soon the air stops it; only for fire
   * @param floor how high the ground is: there smoke gets thin, so that no edge
   *              is seen where it stands on it
   * @param even  0 to 1: how much they all fly at one speed
   */
  puff(
    at,
    n,
    way,
    {
      r = 0.06,
      size = 0.3,
      life = 1.2,
      wild = 0.7,
      k = 1,
      slow = 2.2,
      even = 0,
      floor = -99,
    } = {},
  ) {
    const rnd = (x) => (Math.random() * 2 - 1) * x;
    for (let j = 0; j < n; j++) {
      const i = this.next;
      this.next = (i + 1) % this.many;
      const l = life * (0.6 + Math.random() * 0.6);
      const s = even + (1 - even) * (0.3 + Math.random() * 0.9);
      this.p.setXYZW(
        i,
        at.x + rnd(r),
        at.y + rnd(r),
        at.z + rnd(r),
        this.clock + Math.random() * 0.05,
      );
      this.v.setXYZW(
        i,
        way.x * s + rnd(wild),
        way.y * s + rnd(wild),
        way.z * s + rnd(wild),
        l,
      );
      this.c.setXYZW(
        i,
        size * (0.6 + Math.random() * 0.7),
        Math.random(),
        k,
        this.burns ? slow : floor,
      );
      this.until = Math.max(this.until, this.clock + l + 0.1);
    }
    this.fresh = true;
  }

  update(dt) {
    this.clock += dt;
    this.u.now.value = this.clock;
    this.mesh.visible = this.clock < this.until;
    if (!this.fresh) return;
    this.fresh = false;
    for (const a of [this.p, this.v, this.c]) a.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

// ---- where the big shot will go: three arcs that close round a dot
const MARK_V = `uniform vec3 at; uniform float size; varying vec2 vP; void main() { vP = position.xy; vec4 v = viewMatrix * vec4(at, 1.); v.xy += position.xy * size * -v.z; gl_Position = projectionMatrix * v; }`;
const MARK_F = `uniform float k, load, time; varying vec2 vP; void main() { float r = length(vP), a = fract((atan(vP.y, vP.x) / 6.28318 + time * .12) * 3.), px = fwidth(r), R_ = mix(.86, .40, load), w = mix(.045, .085, load), arc = (1. - smoothstep(w, w + px * 1.5, abs(r - R_))) * step(abs(a - .5), mix(.26, .44, load)), dot_ = 1. - smoothstep(.07, .07 + px * 1.5, r), on = max(arc, dot_) * k; if (on < .01) discard; vec3 c = mix(vec3(1.15, .003, .025), vec3(2., 1.7, 1.6), dot_); gl_FragColor = vec4(c * on, on); }`;

/** Shows where the cannon points while it is being loaded. */
export class Mark {
  constructor(scene) {
    this.u = {
      at: { value: new V() },
      size: { value: 0.03 },
      k: { value: 0 },
      load: { value: 0 },
      time: { value: 0 },
    };
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        vertexShader: MARK_V,
        fragmentShader: MARK_F,
        uniforms: this.u,
        ...blend,
        depthTest: false,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(1);
    this.mesh.renderOrder = 12;
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.to = 0;
  }

  /** at: where, or null for nowhere; load: 0 to 1. */
  show(at, load = 0) {
    this.to = at ? 1 : 0;
    if (!at) return;
    if (!this.mesh.visible) this.u.at.value.copy(at);
    this.goal = at;
    this.u.load.value = load;
  }

  update(dt, time) {
    const { u } = this;
    u.k.value += (this.to - u.k.value) * (1 - Math.exp(-dt * 12));
    u.time.value = time;
    this.mesh.visible = u.k.value > 0.02;
    if (this.goal) u.at.value.lerp(this.goal, 1 - Math.exp(-dt * 26));
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** Everything one sees of a blast. */
export class Blast {
  /** @param many  how many lances there may be at once */
  constructor(scene, many = 4) {
    this.scene = scene;
    this.star = HEAT.star;
    const add = (g, vertexShader, fragmentShader, uniforms, more = {}) => {
      const m = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          vertexShader,
          fragmentShader,
          uniforms,
          ...blend,
          ...more,
        }),
      );
      m.frustumCulled = false;
      m.layers.set(1);
      m.renderOrder = 9;
      m.visible = false;
      scene.add(m);
      return m;
    };
    const tube = new THREE.CylinderGeometry(1, 1, 1, 20, 40, true).translate(
      0,
      0.5,
      0,
    );
    const color = () => ({
      hot: { value: v3(HEAT.hot) },
      rim: { value: v3(HEAT.rim) },
    });
    this.lances = Array.from({ length: many }, () => {
      const u = {
        ...color(),
        a: { value: new V() },
        b: { value: new V() },
        r: { value: 0.1 },
        tail: { value: 0 },
        head: { value: 0 },
        time: { value: 0 },
        wild: { value: 1 },
        k: { value: 1 },
        core: { value: 0.55 },
      };
      return { u, mesh: add(tube, LANCE_V, LANCE_F, u), t: 0, sec: 0 };
    });
    const flat = new THREE.PlaneGeometry(2, 2);
    this.rings = Array.from({ length: 20 }, () => {
      const u = {
        ...color(),
        at: { value: new V() },
        turn: { value: new THREE.Vector4() },
        r: { value: 0.1 },
        x: { value: 0 },
        seed: { value: 0 },
        n: { value: 3 },
      };
      return {
        u,
        mesh: add(flat, RING_V, RING_F, u, { side: THREE.DoubleSide }),
        t: 0,
        sec: 0,
      };
    });
    this.burns = [0, 1, 2, 3, 4, 5].map(() => {
      const u = {
        rim: { value: v3(HEAT.late) },
        x: { value: 1 },
        seed: { value: 0 },
      };
      const mesh = add(flat, BURN_V, BURN_F, u, {
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      mesh.renderOrder = 2;
      return { u, mesh, t: 0, sec: 0 };
    });
    this.stars = [new Glint(scene, true), new Glint(scene, true)];
    this.sparks = new Sparks(scene, 0, 160, true);
    this.sparks.paint([1, 0.02, 0.05], [1, 0.1, 0.12], [1, 0.82, 0.78]);
    this.smoke = new Smoke(scene);
    this.fire = new Smoke(scene, 300, true);
    this.fire.mesh.renderOrder = 9;
  }

  /** In other colours from now on: see heat(). */
  paint({ hot, rim, late, star }) {
    this.star = star;
    for (const { u } of [...this.lances, ...this.rings]) {
      u.hot.value.set(...hot);
      u.rim.value.set(...rim);
    }
    for (const { u } of this.burns) u.rim.value.set(...late);
    this.sparks.paint(
      rim.map((v) => v * 0.6),
      star,
      hot.map((v) => v / 5.6),
    );
  }

  // the one that was used longest ago
  next(list) {
    const l = list.pop();
    list.unshift(l);
    Object.assign(l, { t: 0, thin: 0, hair: false });
    return l;
  }

  /** A ring at a place, open across the way u, from r0 to r1. */
  ring(at, u, r0, r1, { sec = 0.3, wait = 0, n = 3 } = {}) {
    const l = this.next(this.rings);
    const q = new Q().setFromUnitVectors(new V(0, 0, 1), u);
    l.u.at.value.copy(at);
    l.u.turn.value.set(q.x, q.y, q.z, q.w);
    l.u.seed.value = Math.random();
    l.u.n.value = n;
    Object.assign(l, { t: -wait, sec, r0, r1 });
  }

  /**
   * A shot out of the open palm.
   * @param from  called for where the palm is while it lasts
   * @param to    where it ends
   * @param bare  the light alone: no star, no rings
   */
  shot(from, to, bare = false) {
    const l = this.next(this.lances);
    Object.assign(l, { from, sec: 0.27, big: false });
    l.u.b.value.copy(to);
    l.u.core.value = 0.42;
    l.u.wild.value = 1;
    const a = from(new V());
    const u = to.clone().sub(a);
    const far = u.length();
    u.normalize();
    const time = Math.min(0.09, far / 160);
    if (bare) return { far, time };
    this.stars[0].flash((p) => from(p), {
      tone: this.star,
      size: 0.5,
      sec: 0.2,
    });
    [
      [0.1, 0.05, 0.3, 0],
      [0.55, 0.05, 0.42, 0.018],
      [1.25, 0.04, 0.3, 0.036],
    ].forEach(([s, r0, r1, wait]) => {
      if (s < far)
        this.ring(a.clone().addScaledVector(u, s), u, r0, r1, {
          wait,
          sec: 0.26,
        });
    });
    return { far, time };
  }

  /**
   * A line as thin as an edge. It's there at once, and hangs in the air for a
   * moment after.
   */
  line(from, to, k = 1) {
    const a = from(new V());
    const u = to.clone().sub(a);
    const far = u.length();
    u.normalize();
    const fix = a.clone();
    const l = this.next(this.lances);
    Object.assign(l, { from, sec: 0.2, thin: 0.105 + 0.06 * k, big: false });
    l.u.b.value.copy(to);
    l.u.core.value = 0.7;
    l.u.wild.value = 0.4;
    // what stays: as thin as a hair, where it went
    const h = this.next(this.lances);
    Object.assign(h, {
      from: (v) => v.copy(fix),
      sec: 0.85,
      hair: true,
      big: false,
    });
    h.u.b.value.copy(to);
    h.u.core.value = 0.34;
    h.u.wild.value = 0.15;
    this.stars[0].flash((p) => from(p), {
      tone: this.star,
      size: 1.1,
      sec: 0.3,
    });
    // the air closes behind it
    for (let i = 0; i < 9; i++) {
      const s = 0.25 + i * (0.55 + i * 0.14);
      if (s > far) break;
      this.ring(a.clone().addScaledVector(u, s), u, 0.05, 0.62 - i * 0.035, {
        wait: 0.012 * i,
        sec: 0.3,
      });
    }
    return { far };
  }

  /** Something heavy that burns, on its way: at: where it is, u: which way. */
  comet(at, u, sec, { long = 1.5, wide = 0.2 } = {}) {
    const l = this.next(this.lances);
    const [a, b] = [new V(), new V()];
    Object.assign(l, {
      from: (v) => v.copy(a.copy(at).addScaledVector(u, -long)),
      to: (v) => v.copy(b.copy(at).addScaledVector(u, long * 0.16)),
      sec,
      big: true,
      wide,
      owed: -99,
    });
    l.u.core.value = 0.5;
    l.u.wild.value = 1.2;
    return l;
  }

  /** It bursts: a ball of fire, a wave over the ground, and smoke. */
  bang(at, n, k = 1, burn = true) {
    const up = new V(0, 1, 0);
    const p = at.clone().addScaledVector(n, 0.25);
    for (const [i, size] of [1.5, 1].entries())
      this.stars[i].flash((v) => v.copy(p), {
        tone: this.star,
        size: size * k,
        sec: 0.34 + 0.12 * i,
      });
    this.ring(p, up, 0.3, 3.5 * k, { sec: 0.5, n: 5 });
    this.ring(p, up, 0.2, 2.2 * k, { sec: 0.42, wait: 0.06, n: 3 });
    this.ring(p, n, 0.2, 1.7 * k, { sec: 0.34 });
    const { fire, smoke } = this;
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const h = Math.random() ** 0.8;
      const d = new V(Math.cos(a), 0, Math.sin(a))
        .multiplyScalar(Math.sqrt(1 - h * h * 0.8))
        .add(new V(0, h * 0.95, 0))
        .addScaledVector(n, 0.3);
      fire.puff(p, 1, d.multiplyScalar(6.4 * k), {
        r: 0.14,
        size: 0.62 * k,
        life: 0.72,
        wild: 0.8,
        slow: 5,
        even: 0.4,
      });
    }
    smoke.puff(p, 12, up.multiplyScalar(1.5), {
      r: 0.45 * k,
      size: 0.72 * k,
      life: 2.1,
      wild: 1.7,
    });
    this.sparks.floor = at.y - (n.y > 0.5 ? 0 : 1.2);
    this.sparks.throw(at, 90, 7.4, n);
    if (burn) this.scorch(at, n, 1.35 * k, 9);
  }

  /** The big one: it burns for sec seconds. from and to are asked all along. */
  ray(from, to, sec, r = 0.16) {
    const l = this.next(this.lances);
    Object.assign(l, { from, to, sec, big: true, wide: r, owed: 0 });
    l.u.core.value = 0.4;
    l.u.wild.value = 1.5;
    this.stars[0].flash((p) => from(p), {
      tone: this.star,
      size: r * 6,
      sec: 0.4,
    });
    return l;
  }

  /**
   * Where it hits.
   * @param n     which way the thing it hits looks
   * @param k     how hard, 1 for the palm
   * @param burn  it leaves a burnt place on the ground
   * @param more  it goes on where it already is: no new rings
   */
  hit(at, n, k = 1, burn = false, more = false) {
    this.stars[1].flash((p) => p.copy(at).addScaledVector(n, 0.06), {
      tone: this.star,
      size: 0.45 + 0.4 * k,
      sec: 0.22 + 0.05 * k,
    });
    if (!more) {
      const p = at.clone().addScaledVector(n, 0.04);
      this.ring(p, n, 0.06 * k, 0.55 * k, { sec: 0.32 });
      this.ring(p, n, 0.03 * k, 0.32 * k, { sec: 0.24, wait: 0.05, n: 5 });
    }
    this.sparks.floor = at.y - (n.y > 0.5 ? 0 : 1.2);
    this.sparks.throw(at, Math.round(16 * k + 8), 3.2 + 1.6 * k, n);
    this.smoke.puff(at, Math.round(3 + 3 * k), n.clone().multiplyScalar(1.4), {
      r: 0.07 * k,
      size: 0.17 + 0.11 * k,
      life: 0.9 + 0.35 * k,
      wild: 0.55 + 0.3 * k,
    });
    if (burn) this.scorch(at, n, 0.42 * (0.7 + 0.5 * k), 5 + 2 * k);
  }

  /** A burnt place on the ground. */
  scorch(at, n, size, sec = 6) {
    const l = this.next(this.burns);
    l.sec = sec;
    l.u.seed.value = Math.random() * 20;
    l.mesh.position.copy(at).addScaledVector(n, 0.012 + Math.random() * 0.004);
    l.mesh.quaternion.setFromUnitVectors(new V(0, 0, 1), n);
    l.mesh.rotateZ(Math.random() * 6);
    l.mesh.scale.setScalar(size);
  }

  update(dt, time) {
    for (const l of this.lances) {
      if (!l.sec) continue;
      l.t += dt;
      const x = l.t / l.sec;
      l.mesh.visible = x < 1;
      if (x >= 1) {
        l.sec = 0;
        continue;
      }
      const { u } = l;
      u.time.value = time;
      l.from(u.a.value);
      if (l.big) {
        l.to(u.b.value);
        // out at once, thick, and at the end it tears off
        u.head.value = soft(l.t / 0.07) * 0.999 + 0.001;
        u.tail.value = soft((l.t - l.sec + 0.12) / 0.12) * 0.98;
        const beat = 1 + 0.1 * Math.sin(time * 90) + 0.06 * Math.sin(time * 41);
        u.r.value =
          l.wide *
          beat *
          (0.35 + 0.65 * soft(l.t / 0.09)) *
          (1 - 0.75 * soft((l.t - l.sec + 0.14) / 0.14));
        u.k.value = 1;
        l.owed += dt * 22;
        while (l.owed > 1) {
          l.owed--;
          const way = u.b.value.clone().sub(u.a.value);
          const far = way.length();
          way.divideScalar(far);
          const s = 0.15 + Math.random() ** 2 * Math.min(far, 7);
          this.ring(
            u.a.value.clone().addScaledVector(way, s),
            way,
            l.wide * 0.9,
            l.wide * (2.4 + Math.random() * 1.6),
            { sec: 0.24 },
          );
        }
      } else if (l.hair) {
        // it goes out from both ends of the glow, never all at once
        u.head.value = 1;
        u.tail.value = 0.001;
        u.r.value = 0.032 * (1 - x) ** 0.7;
        u.k.value = (1 - soft((x - 0.35) / 0.65)) * (0.55 + 0.45 * (1 - x));
      } else if (l.thin) {
        u.head.value = soft(l.t / 0.025) * 0.999 + 0.001;
        u.tail.value = soft((x - 0.45) / 0.55) * 0.6;
        u.r.value = l.thin * (1 - 0.85 * soft((x - 0.1) / 0.9));
        u.k.value = 1;
      } else {
        u.head.value = soft(l.t / 0.05) * 0.999 + 0.001;
        u.tail.value = soft((l.t - 0.075) / 0.17) * 0.97;
        u.r.value = 0.085 * (1 - 0.8 * soft((x - 0.25) / 0.75));
        u.k.value = 1 - soft((x - 0.7) / 0.3) * 0.5;
      }
    }
    for (const l of this.rings) {
      if (!l.sec) continue;
      l.t += dt;
      const x = l.t / l.sec;
      l.mesh.visible = x >= 0 && x < 1;
      if (x >= 1) l.sec = 0;
      if (!l.mesh.visible) continue;
      l.u.x.value = x;
      l.u.r.value = l.r0 + (l.r1 - l.r0) * (1 - (1 - x) ** 3);
    }
    for (const l of this.burns) {
      if (!l.sec) continue;
      l.t += dt;
      l.u.x.value = l.t / l.sec;
      l.mesh.visible = l.t < l.sec;
      if (l.t >= l.sec) l.sec = 0;
    }
    for (const s of this.stars) s.update(dt);
    this.sparks.update(dt);
    this.smoke.update(dt);
    this.fire.update(dt);
  }

  dispose() {
    for (const l of [...this.lances, ...this.rings, ...this.burns]) {
      l.mesh.removeFromParent();
      l.mesh.geometry.dispose();
      l.mesh.material.dispose();
    }
    for (const s of this.stars) s.dispose();
    this.sparks.dispose();
    this.smoke.dispose();
    this.fire.dispose();
  }
}
