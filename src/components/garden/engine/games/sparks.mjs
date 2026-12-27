// Sparks that fly off, fall, and bounce once: short lines that burn.
import * as THREE from "three";

const { Vector3: V } = THREE;

const VERT = `uniform float wide; attribute vec3 tail; attribute vec2 side; attribute float hot; varying float vH; varying vec2 vS; void main() { vec4 a = viewMatrix * vec4(position, 1.), b = viewMatrix * vec4(tail, 1.); vec2 d = a.xy - b.xy; float l = length(d); d = l > 1e-5 ? d / l : vec2(1., 0.); vec4 v = mix(b, a, side.y); v.xy += vec2(-d.y, d.x) * side.x * (.0022 + .0011 * -v.z) * wide * smoothstep(0., .25, hot); vH = hot; vS = side; gl_Position = projectionMatrix * v; }`;
const FRAG = `uniform float solid; uniform vec3 last, warm, hot; varying float vH; varying vec2 vS; void main() { if (vH < .01) discard; vec3 c = mix(last, mix(hot, warm, solid), smoothstep(.2, .9, vH)); c = mix(c, hot, solid * step(.93, vH)); float k = vH * (.25 + .75 * vS.y); gl_FragColor = vec4(c * k * mix(9., 2.6, solid), solid * min(1., k * 1.8)); }`;

export class Sparks {
  /**
   * @param floor  how high the ground is
   * @param solid  they cover what is behind them, so that they stay orange
   *               against a bright sky
   */
  constructor(scene, floor, many = 140, solid = false) {
    Object.assign(this, { floor, many });
    const g = new THREE.BufferGeometry();
    const live = (name, size) => {
      const a = new THREE.BufferAttribute(
        new Float32Array(many * 4 * size),
        size,
      );
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a.array;
    };
    this.p = live("position", 3);
    this.t = live("tail", 3);
    this.h = live("hot", 1);
    const side = new Float32Array(many * 8);
    const index = [];
    for (let i = 0; i < many; i++) {
      side.set([-1, 0, 1, 0, 1, 1, -1, 1], i * 8);
      const o = i * 4;
      index.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    g.setAttribute("side", new THREE.BufferAttribute(side, 2));
    g.setIndex(index);
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: {
          last: { value: new V(1, 0.16, 0.02) },
          warm: { value: new V(1, 0.46, 0.07) },
          hot: { value: solid ? new V(1, 0.46, 0.07) : new V(1, 0.72, 0.3) },
          solid: { value: solid ? 1 : 0 },
          wide: { value: solid ? 1.5 : 1 },
        },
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
    this.mesh.renderOrder = 9;
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.list = [];
  }

  /** In other colours: at their end, while they burn, and at first. */
  paint(last, warm, hot) {
    const { uniforms: u } = this.mesh.material;
    u.last.value.set(...last);
    u.warm.value.set(...warm);
    u.hot.value.set(...hot);
  }

  /**
   * @param at    from where
   * @param n     how many
   * @param fast  metres a second
   * @param way   where most of them fly
   */
  throw(at, n, fast, way = new V(0, 1, 0)) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283;
      const y = Math.random() * 1.1 - 0.15;
      const v = new V(Math.cos(a), y, Math.sin(a))
        .normalize()
        .addScaledVector(way, 0.7);
      this.list.push({
        p: at.clone(),
        v: v.multiplyScalar(fast * (0.35 + Math.random() * 0.9)),
        t: 0,
        life: 0.25 + Math.random() * 0.6,
      });
    }
    while (this.list.length > this.many) this.list.shift();
    this.mesh.visible = true;
  }

  update(dt) {
    if (!this.mesh.visible) return;
    for (const s of this.list) {
      s.t += dt;
      s.v.y -= 9.8 * dt;
      s.v.multiplyScalar(1 - 0.9 * dt);
      s.p.addScaledVector(s.v, dt);
      if (s.p.y < this.floor + 0.004) {
        s.p.y = this.floor + 0.004;
        s.v.y *= -0.35;
        s.v.x *= 0.6;
        s.v.z *= 0.6;
      }
    }
    this.list = this.list.filter((s) => s.t < s.life);
    const { p, t, h, list, many } = this;
    for (let i = 0; i < many; i++) {
      const s = list[i];
      for (let k = 0; k < 4; k++) {
        h[i * 4 + k] = s ? 1 - s.t / s.life : 0;
        if (!s) continue;
        p.set([s.p.x, s.p.y, s.p.z], (i * 4 + k) * 3);
        t.set(
          [s.p.x - s.v.x * 0.022, s.p.y - s.v.y * 0.022, s.p.z - s.v.z * 0.022],
          (i * 4 + k) * 3,
        );
      }
    }
    for (const n of ["position", "tail", "hot"])
      this.mesh.geometry.attributes[n].needsUpdate = true;
    this.mesh.visible = list.length > 0;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
