// What makes blades quick to read: the slash a sword leaves in the air, and
// the light that runs along it just before it falls.
import * as THREE from "three";

const { Vector3: V } = THREE;

const SLASH_V = `attribute vec3 at; varying vec3 v; void main() { v = at; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
// v: how old it is, from its root to its edge, and how far it has begun
const SLASH_F = `uniform vec3 body, rim, hot; uniform vec2 cool; uniform float k; varying vec3 v; float h(float x) { return fract(sin(x * 91.7) * 4375.5); } float n(float x) { float i = floor(x); return mix(h(i), h(i + 1.), smoothstep(0., 1., fract(x))); } void main() { float a = clamp(v.x, 0., 1.), u = clamp(v.y, 0., 1.), thin = a * .8; float b = smoothstep(thin, min(1., thin + .45), u) * pow(1. - a, 1.35) * v.z, r = smoothstep(.88, .985, u) * smoothstep(1.02, .99, u) * pow(1. - a, .9) * v.z, w = pow(1. - clamp(a * cool.x, 0., 1.), 2.) * smoothstep(cool.y, mix(.8, 1., cool.y), u); vec3 c = body * b * (.55 + .45 * n(u * 13. + 3.)) + rim * r + hot * w; float o = clamp(b * .74 + r * .75 + w * .85, 0., 1.) * k; if (o < .004) discard; gl_FragColor = vec4(c * k, o); }`;

/** What his slash looks like: the sheet itself, its edge, and where the blade is just now. */
export const RED = {
  body: [1.05, 0.012, 0.03],
  rim: [1.7, 0.42, 0.28],
  hot: [2, 1.35, 1.1],
};
/** That of the big swords: a deeper red, and only a thin line of it is hot. */
export const DEEP = {
  body: [1.15, 0.006, 0.018],
  rim: [2.1, 0.05, 0.06],
  hot: [3.2, 1.1, 0.95],
};
/** That of his metal arm: crimson, and white hot only at the edge itself. */
export const HOT = {
  body: [1.5, 0.008, 0.03],
  rim: [3.6, 1.7, 1.5],
  hot: [4.4, 3.3, 3.1],
};
/** That of a machine: steel, with something of the light it burns with. */
export const steel = (glow) => {
  const mix = (a, k, by) => a.map((v, i) => v * (1 - k) + glow[i] * by * k);
  return {
    body: mix([0.2, 0.24, 0.33], 0.4, 0.5),
    rim: mix([1.5, 1.45, 1.4], 0.55, 1.8),
    hot: [1.8, 1.7, 1.6],
  };
};

/**
 * Where a blade was on its way from one moment to the next: it goes round, and
 * what it goes round is where all of its movement can be one turn. k: 0 to 1.
 */
export function between(a0, b0, a1, b1, k) {
  const u = b0.clone().sub(a0);
  const w = b1.clone().sub(a1);
  const [l, m] = [u.length() || 1e-6, w.length()];
  const axis = new V().crossVectors(u, w).normalize();
  const angle = u.angleTo(w);
  u.multiplyScalar(1 - k + (k * m) / l).applyAxisAngle(axis, angle * k);
  const a = a0.clone().lerp(a1, k);
  if (angle > 0.05) {
    const went = a1.clone().sub(a0);
    const up = axis.dot(went);
    went.addScaledVector(axis, -up);
    const mid = a0
      .clone()
      .add(a1)
      .multiplyScalar(0.5)
      .addScaledVector(axis, -up / 2)
      .addScaledVector(
        new V().crossVectors(axis, went),
        0.5 / Math.tan(angle / 2),
      );
    a.copy(a0)
      .sub(mid)
      .applyAxisAngle(axis, angle * k)
      .add(mid)
      .addScaledVector(axis, up * k);
  }
  return [a, u.add(a)];
}

// one stroke
class Ribbon {
  constructor(scene, many, u) {
    this.many = many;
    const g = new THREE.BufferGeometry();
    const live = (name) => {
      const a = new THREE.BufferAttribute(new Float32Array(many * 6), 3);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a.array;
    };
    this.p = live("position");
    this.at = live("at");
    const index = [];
    for (let i = 0; i < many - 1; i++) {
      const o = i * 2;
      index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
    g.setIndex(index);
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        vertexShader: SLASH_V,
        fragmentShader: SLASH_F,
        uniforms: u,
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(1);
    this.mesh.renderOrder = 8;
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.list = [];
    this.t = 0;
  }

  begin() {
    this.list = [];
    this.t = 0;
  }

  // the blade is here now
  add(dt, a, b, root) {
    const last = this.list[0];
    this.t += dt;
    const put = (p, q, t) =>
      this.list.unshift({
        b: q,
        a: p,
        r: p.clone().lerp(q, root),
        t,
        on: this.t - t,
      });
    if (last) {
      const wide = last.b.clone().sub(last.a).angleTo(b.clone().sub(a));
      const n = Math.min(12, Math.ceil(wide / 0.07));
      for (let i = 1; i < n; i++)
        put(...between(last.a, last.b, a, b, i / n), dt * (1 - i / n));
    }
    put(a.clone(), b.clone(), 0);
    this.list.length = Math.min(this.list.length, this.many);
  }

  show(dt, keep) {
    for (const s of this.list) s.t += dt;
    while (this.list.length && this.list.at(-1).t > keep * 1.15)
      this.list.pop();
    const { list, many, p, at } = this;
    this.mesh.visible = list.length > 1;
    if (!this.mesh.visible) return;
    for (let i = 0; i < many; i++) {
      const s = list[Math.min(i, list.length - 1)];
      const o = i * 6;
      s.r.toArray(p, o);
      s.b.toArray(p, o + 3);
      const age = i < list.length ? s.t / keep : 1;
      const on = Math.min(1, s.on / 0.02);
      at.set([age, 0, on, age, 1, on], o);
    }
    const { position, at: more } = this.mesh.geometry.attributes;
    position.needsUpdate = more.needsUpdate = true;
  }
}

/** What a blade leaves in the air. */
export class Slash {
  /**
   * @param tone  its colours: body, rim, hot
   * @param cool  how fast it cools, and from where on the blade it is hot
   * @param keep  how long it stays, in seconds
   * @param root  where on the blade it begins, 0 at its guard
   * @param k     how strong it is
   */
  constructor(
    scene,
    {
      tone = RED,
      cool = [3.6, 0.1],
      keep = 0.24,
      root = 0.12,
      k = 1,
      many = 96,
    } = {},
  ) {
    Object.assign(this, { keep, root });
    this.u = {
      k: { value: k },
      cool: { value: new THREE.Vector2(...cool) },
    };
    for (const n in tone) this.u[n] = { value: new V(...tone[n]) };
    this.list = [0, 1, 2].map(() => new Ribbon(scene, many, this.u));
    this.on = false;
  }

  /** In other colours from now on. cool: see the constructor. */
  paint(tone, cool) {
    if (cool) this.u.cool.value.set(...cool);
    for (const n in tone) this.u[n].value.set(...tone[n]);
  }

  /** Once a frame. on: the blade cuts. a, b: from its guard to its tip. */
  update(dt, on, a, b) {
    const fresh = on && !this.on;
    this.on = on;
    if (fresh) {
      this.list.unshift(this.list.pop());
      this.list[0].begin();
    }
    for (const r of this.list) r.show(dt, this.keep);
    if (on) {
      this.list[0].add(fresh ? 0 : dt, a, b, this.root);
      this.list[0].show(0, this.keep);
    }
  }

  clear() {
    this.on = false;
    for (const r of this.list) {
      r.begin();
      r.mesh.visible = false;
    }
  }

  dispose() {
    for (const { mesh } of this.list) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}

const STAR_V = `uniform vec3 at; uniform float size; varying vec2 vP; void main() { vP = position.xy; vec4 v = viewMatrix * vec4(at, 1.); v.xy += position.xy * size; v.z += .3; gl_Position = projectionMatrix * v; }`;
const STAR_F = `uniform vec3 tone; uniform float k, turn; varying vec2 vP; void main() { float c = cos(turn), s = sin(turn); vec2 p = mat2(c, s, -s, c) * vP, q = abs(p); float r = length(p), rays = exp(-q.x * 34.) * exp(-q.y * 2.6) + exp(-q.y * 34.) * exp(-q.x * 2.6); float a = (rays * 1.3 + exp(-r * r * 26.) * .9) * smoothstep(1., .4, r) * k; gl_FragColor = vec4(tone * a * 2.9, min(1., a) * .55); }`;

/** A star of light that flashes up on steel. */
export class Glint {
  /** @param behind  what stands before it hides it */
  constructor(scene, behind = false) {
    this.u = {
      at: { value: new V() },
      size: { value: 0.5 },
      tone: { value: new V(1, 1, 1) },
      k: { value: 0 },
      turn: { value: 0 },
    };
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        vertexShader: STAR_V,
        fragmentShader: STAR_F,
        uniforms: this.u,
        transparent: true,
        depthTest: behind,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        toneMapped: false,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(1);
    this.mesh.renderOrder = 10;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** follow: called for where it is while it lasts. */
  flash(follow, { tone = [1, 0.95, 0.85], size = 0.55, sec = 0.3 } = {}) {
    Object.assign(this, { follow, sec, t: 0, big: size });
    this.u.tone.value.set(...tone);
    this.mesh.visible = true;
  }

  update(dt) {
    if (!this.mesh.visible) return;
    this.t += dt;
    const x = this.t / this.sec;
    if (x >= 1) {
      this.mesh.visible = false;
      return;
    }
    this.follow(this.u.at.value);
    this.u.k.value = Math.sin(Math.PI * Math.pow(x, 0.55));
    this.u.size.value = this.big * (0.6 + 0.6 * x);
    this.u.turn.value = 0.35 + x * 0.5;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

const LINE_V = `uniform vec3 a, b; uniform float wide; varying vec2 vP; void main() { vP = position.xy; vec4 p = viewMatrix * vec4(a, 1.), q = viewMatrix * vec4(b, 1.); vec2 d = normalize(q.xy - p.xy); vec4 v = mix(p, q, position.x * .5 + .5); v.xy += vec2(-d.y, d.x) * position.y * wide; v.z += .12; gl_Position = projectionMatrix * v; }`;
const LINE_F = `uniform vec3 rim, hot; uniform float x; varying vec2 vP; void main() { float u = vP.x * .5 + .5, w = abs(vP.y), head = min(1., x * 3.2), gone = clamp((x - .3) / .7, 0., 1.), thin = (1. - w) * sin(3.1416 * clamp(u, 0., 1.)) - gone * .9; if (u > head || thin <= 0.) discard; float core = smoothstep(.35, .8, thin), k = smoothstep(0., .22, thin) * (1. - gone * gone); gl_FragColor = vec4(mix(rim, hot, core) * k, k); }`;

/** A cut nobody saw: a line that flashes up where it went through. */
export class Gleam {
  constructor(scene, many = 8) {
    this.list = Array.from({ length: many }, () => {
      const u = {
        a: { value: new V() },
        b: { value: new V() },
        wide: { value: 0.03 },
        x: { value: 0 },
        rim: { value: new V(...RED.rim) },
        hot: { value: new V(2.2, 1.9, 1.8) },
      };
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
          vertexShader: LINE_V,
          fragmentShader: LINE_F,
          uniforms: u,
          transparent: true,
          depthWrite: false,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneMinusSrcAlphaFactor,
          side: THREE.DoubleSide,
          toneMapped: false,
        }),
      );
      mesh.frustumCulled = false;
      mesh.layers.set(1);
      mesh.renderOrder = 9;
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, u, t: 0, sec: 0 };
    });
  }

  /** From a to b, after so many seconds. */
  flash(a, b, { wide = 0.03, sec = 0.24, wait = 0 } = {}) {
    const l = this.list.pop();
    this.list.unshift(l);
    l.u.a.value.copy(a);
    l.u.b.value.copy(b);
    l.u.wide.value = wide;
    l.t = -wait;
    l.sec = sec;
  }

  update(dt) {
    for (const l of this.list) {
      if (!l.sec) continue;
      l.t += dt;
      l.u.x.value = l.t / l.sec;
      l.mesh.visible = l.t >= 0 && l.t < l.sec;
      if (l.t >= l.sec) l.sec = 0;
    }
  }

  dispose() {
    for (const { mesh } of this.list) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
