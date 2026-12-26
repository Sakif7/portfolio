// What makes blades quick to read: the arc a sword leaves in the air, and the
// light that runs along it just before it falls.
import * as THREE from "three";

const { Vector3: V } = THREE;

const ARC_V = `attribute float age, up; varying float vA, vU; void main() { vA = age; vU = up; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const ARC_F = `uniform vec3 tone; uniform float k; varying float vA, vU; void main() { float u = clamp(vU, 0., 1.), a = pow(clamp(1. - vA, 0., 1.), 1.7) * (.08 * u + .92 * u * u * u * u * u) * smoothstep(1., .97, u) * k; if (a < .004) discard; gl_FragColor = vec4(tone * a * 1.35, a * .45); }`;

/** The arc of one blade. */
export class Arc {
  /** @param fine  how many more lines between two moments, so that it stays round */
  constructor(
    scene,
    { many = 22, keep = 0.16, tone = [1, 0.8, 0.62], fine = 0, k = 1 } = {},
  ) {
    Object.assign(this, { many, keep, fine });
    const g = new THREE.BufferGeometry();
    const live = (name, size) => {
      const a = new THREE.BufferAttribute(
        new Float32Array(many * 2 * size),
        size,
      );
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a.array;
    };
    this.p = live("position", 3);
    this.age = live("age", 1);
    const up = new Float32Array(many * 2).map((_, i) => i % 2);
    g.setAttribute("up", new THREE.BufferAttribute(up, 1));
    const index = [];
    for (let i = 0; i < many - 1; i++) {
      const o = i * 2;
      index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
    g.setIndex(index);
    this.u = { tone: { value: new V(...tone) }, k: { value: k } };
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        vertexShader: ARC_V,
        fragmentShader: ARC_F,
        uniforms: this.u,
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
  }

  /** on: the blade is quick enough to be seen. a, b: from its guard to its tip. */
  update(dt, on, a, b) {
    for (const s of this.list) s.t += dt;
    this.list = this.list.filter((s) => s.t < this.keep);
    if (on) {
      const last = this.list[0];
      for (let i = 1; last && i <= this.fine; i++) {
        // round its hand, not straight across
        const k = i / (this.fine + 1);
        const from = last.a;
        const p = from.clone().lerp(a, k);
        const u = last.b.clone().sub(from);
        const w = b.clone().sub(a);
        const long = u.length() * (1 - k) + w.length() * k;
        u.normalize().lerp(w.normalize(), k).normalize();
        this.list.unshift({
          a: p,
          b: p.clone().addScaledVector(u, long),
          t: last.t * (1 - k),
        });
      }
      this.list.unshift({ a: a.clone(), b: b.clone(), t: 0 });
      this.list.length = Math.min(this.list.length, this.many);
    }
    const { list, many } = this;
    this.mesh.visible = list.length > 1;
    if (!this.mesh.visible) return;
    for (let i = 0; i < many; i++) {
      const s = list[Math.min(i, list.length - 1)];
      this.p.set([s.a.x, s.a.y, s.a.z, s.b.x, s.b.y, s.b.z], i * 6);
      const age = i < list.length ? s.t / this.keep : 1;
      this.age[i * 2] = this.age[i * 2 + 1] = age;
    }
    for (const n of ["position", "age"])
      this.mesh.geometry.attributes[n].needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

const STAR_V = `uniform vec3 at; uniform float size; varying vec2 vP; void main() { vP = position.xy; vec4 v = viewMatrix * vec4(at, 1.); v.xy += position.xy * size; v.z += .3; gl_Position = projectionMatrix * v; }`;
const STAR_F = `uniform vec3 tone; uniform float k, turn; varying vec2 vP; void main() { float c = cos(turn), s = sin(turn); vec2 p = mat2(c, s, -s, c) * vP, q = abs(p); float r = length(p), rays = exp(-q.x * 34.) * exp(-q.y * 2.6) + exp(-q.y * 34.) * exp(-q.x * 2.6); float a = (rays * 1.3 + exp(-r * r * 26.) * .9) * smoothstep(1., .4, r) * k; gl_FragColor = vec4(tone * a * 2.9, min(1., a) * .55); }`;

/** A star of light that flashes up on steel. */
export class Glint {
  constructor(scene) {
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
        depthTest: false,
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
