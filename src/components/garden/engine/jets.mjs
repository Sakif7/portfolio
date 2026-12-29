// Fire out of an engine: a white core in a crimson flame, longer the harder it
// pushes, and at full power with bright knots in it. And the line of light
// that something quick leaves in the air behind it.
import * as THREE from "three";

const { Vector3: V } = THREE;
const ROWS = 12;
const ROUND = 14;

// a pipe along -z, one long, as wide as the shader makes it
function pipe() {
  const at = [];
  const index = [];
  for (let i = 0; i <= ROWS; i++)
    for (let j = 0; j < ROUND; j++) {
      const a = (j / ROUND) * Math.PI * 2;
      at.push(Math.cos(a), Math.sin(a), i / ROWS);
      if (i === ROWS) continue;
      const [p, q] = [i * ROUND + j, i * ROUND + ((j + 1) % ROUND)];
      index.push(p, q, q + ROUND, p, q + ROUND, p + ROUND);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    "position",
    new THREE.BufferAttribute(new Float32Array(at), 3),
  );
  g.setIndex(index);
  return g;
}

const FLAME_V = /* glsl */ `
uniform float time, push, wide, long_, seed; uniform vec2 res; varying float vT, vFace, vThin;
float wave(float x) { return sin(x) * .6 + sin(x * 2.3 + 1.7) * .4; }
void main() {
  float t = position.z, k = clamp(push, 0., 1.6);
  // it swells behind the mouth and runs out in a point
  float r = wide * (.80 + .34 * smoothstep(0., .16, t)) * pow(max(0., 1. - t), .62) * mix(.65, 1., smoothstep(0., .4, k));
  r *= 1. + .10 * wave(time * 61. + t * 17. + seed) * t;
  float l = long_ * k * (1. + .09 * wave(time * 47. + seed * 3.));
  // never thinner than a pixel: then it is only paler
  float least = -(modelViewMatrix * vec4(0., 0., -t * l, 1.)).z / (projectionMatrix[1][1] * res.y * .5) * 1.3;
  vThin = min(1., r / least); r = max(r, least);
  vec3 p = vec3(position.xy * r, -t * l);
  p.xy += vec2(wave(time * 23. + t * 5. + seed), wave(time * 19. + t * 6. + seed * 2.)) * wide * .16 * t * t;
  vec4 v = modelViewMatrix * vec4(p, 1.);
  vec3 n = normalize(normalMatrix * vec3(position.xy, 0.));
  vFace = abs(dot(n, normalize(v.xyz))); vT = t;
  gl_Position = projectionMatrix * v;
}`;
const FLAME_F = /* glsl */ `
uniform float push, power; varying float vT, vFace, vThin;
void main() {
  // at its edge a point may lie a little outside of it
  float f = clamp(vFace, 0., 1.), t = clamp(vT, 0., 1.);
  float k = clamp(push, 0., 1.6), body = pow(f, 1.6) * pow(1. - t, 1.15);
  // knots of light, as in the breath of a rocket
  float knots = pow(max(0., cos(t * 23. - 1.1)), 6.) * smoothstep(.8, 1.3, k) * (1. - t);
  float core = smoothstep(.30, .86, pow(f, 1.4) * (1.08 - t * 1.25) + .35 * knots * f);
  vec3 c = mix(vec3(1.9, .018, .05), vec3(4.2, 2.9, 2.6), core);
  gl_FragColor = vec4(c * (body + .4 * knots * f) * power * clamp(vThin, 0., 1.) * smoothstep(0., .25, k), 1.);
}`;

export class Jets {
  /** @param res  how large the picture is: a uniform */
  constructor(res) {
    this.res = res;
    this.time = { value: 0 };
    this.shape = pipe();
    /** Every flame: { push, mesh }, push is how hard it burns, 0 to 1.6. */
    this.list = [];
  }

  /**
   * @param on    what the engine is part of
   * @param at    its mouth, in the axes of that
   * @param way   where it blows
   * @param wide  how wide the mouth is, in metres from its middle
   * @param long  how long the flame is at full power
   */
  add(on, at, way, wide, long) {
    const u = {
      time: this.time,
      res: this.res,
      push: { value: 0 },
      wide: { value: wide },
      long_: { value: long },
      seed: { value: this.list.length * 2.7 },
      power: { value: 1 },
    };
    const mesh = new THREE.Mesh(
      this.shape,
      new THREE.ShaderMaterial({
        vertexShader: FLAME_V,
        fragmentShader: FLAME_F,
        uniforms: u,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    );
    mesh.position.copy(at);
    mesh.quaternion.setFromUnitVectors(
      new V(0, 0, -1),
      way.clone().normalize(),
    );
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 9;
    mesh.layers.set(1);
    on.add(mesh);
    const jet = { mesh, u, push: 0, long };
    this.list.push(jet);
    return jet;
  }

  update(dt) {
    this.time.value = (this.time.value + dt) % 1000;
    for (const { mesh, u, push } of this.list) {
      u.push.value = push;
      mesh.visible = push > 0.02;
    }
  }

  dispose() {
    this.shape.dispose();
    for (const { mesh } of this.list) {
      mesh.removeFromParent();
      mesh.material.dispose();
    }
  }
}

const TRAIL_V = /* glsl */ `
attribute vec3 along; attribute float side, age; uniform float wide; uniform vec2 res; varying float vSide, vAge, vThin;
void main() {
  vec4 p = viewMatrix * vec4(position, 1.), q = viewMatrix * vec4(position + along, 1.);
  vec2 d = q.xy - p.xy * (q.z / p.z), n = normalize(vec2(-d.y, d.x) + 1e-6);
  float w = wide * (1. - age * .7), least = -p.z / (projectionMatrix[1][1] * res.y * .5) * 1.4;
  vThin = min(1., w / least); p.xy += n * side * max(w, least);
  vSide = side; vAge = age; gl_Position = projectionMatrix * p;
}`;
const TRAIL_F = /* glsl */ `
uniform vec3 tone; uniform float power; varying float vSide, vAge, vThin;
void main() {
  float s = min(abs(vSide), 1.), l = 1. - clamp(vAge, 0., 1.);
  gl_FragColor = vec4(mix(tone, vec3(2.6, 1.3, 1.2), pow(1. - s, 5.) * l * .7) * l * l * (1. - s * s) * power * clamp(vThin, 0., 1.), 1.);
}`;

/** A thin line of light behind a point that flies. */
export class Trail {
  /**
   * @param scene   where it hangs
   * @param o.wide  half its width, in metres
   * @param o.keep  how long it stays, in seconds
   * @param o.res   how large the picture is: a uniform
   */
  constructor(scene, { wide = 0.016, keep = 0.55, n = 48, res }) {
    Object.assign(this, { keep, n });
    this.points = [];
    this.power = 0;
    const g = new THREE.BufferGeometry();
    const put = (name, size) =>
      g.setAttribute(
        name,
        new THREE.BufferAttribute(new Float32Array(n * 2 * size), size),
      );
    put("position", 3);
    put("along", 3);
    put("side", 1);
    put("age", 1);
    const index = [];
    for (let i = 0; i < n - 1; i++) {
      const a = i * 2;
      index.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
    g.setIndex(index);
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        vertexShader: TRAIL_V,
        fragmentShader: TRAIL_F,
        uniforms: {
          wide: { value: wide },
          tone: { value: new V(1.5, 0.012, 0.035) },
          res,
          power: { value: 1 },
        },
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 8;
    this.mesh.layers.set(1);
    scene.add(this.mesh);
  }

  /** @param power  how bright it is laid down now, 0 to 1 */
  update(dt, at, power) {
    const { points, keep, n } = this;
    for (const p of points) p.age += dt / keep;
    while (points.length && points[points.length - 1].age >= 1) points.pop();
    const last = points[0];
    if (power > 0.01 && (!last || last.at.distanceToSquared(at) > 0.0025)) {
      // far from the last one: he was put somewhere else
      if (last && last.at.distanceToSquared(at) > 9) points.length = 0;
      points.unshift({ at: at.clone(), age: 0, power });
      if (points.length > n) points.length = n;
    }
    const { mesh } = this;
    mesh.visible = points.length > 1;
    if (!mesh.visible) return;
    const { position, along, side, age } = mesh.geometry.attributes;
    const d = new V();
    for (let i = 0; i < n; i++) {
      const p = points[Math.min(i, points.length - 1)];
      const a = points[Math.max(0, Math.min(i, points.length - 1) - 1)];
      const b = points[Math.min(points.length - 1, i + 1)];
      d.subVectors(a.at, b.at);
      if (d.lengthSq() < 1e-8) d.set(0, 1e-3, 0);
      for (const s of [0, 1]) {
        const j = i * 2 + s;
        position.setXYZ(j, p.at.x, p.at.y, p.at.z);
        along.setXYZ(j, d.x, d.y, d.z);
        side.setX(j, s ? 1 : -1);
        age.setX(j, i < points.length ? 1 - (1 - p.age) * p.power : 1);
      }
    }
    for (const x of [position, along, side, age]) x.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
