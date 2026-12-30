// Where the shaft of the dock comes out: a round lid in the lawn, flush with
// the ground. Eight blades open like an eye, light comes up out of it, and he
// after it.
import * as THREE from "three";
import { Facets } from "./games/facets.mjs";
import * as S from "./shaders.mjs";

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
/** How wide it is, and how high its rim stands over the grass. */
const R = 1.12;
const HIGH = 0.075;
const BLACK = [0.02, 0.021, 0.025, 0.2];
const EDGE = [0.3, 0.305, 0.32, 0.8];
const BLADE = [0.085, 0.088, 0.096, 0.75];
const LIGHT = [1, 0.02, 0.022, 2];

/** Facets for the shader of the machines: see kitF. */
function painted(f) {
  const g = f.done();
  const c = g.attributes.color;
  for (let i = 0; i < c.count; i++)
    c.setXYZW(
      i,
      c.getX(i) ** (1 / 2.6),
      c.getY(i) ** (1 / 2.6),
      c.getZ(i) ** (1 / 2.6),
      c.getW(i) > 1.5 ? 1 : c.getW(i) * 0.5,
    );
  return g;
}

// one looks down a pipe that isn't there: rings of light, further and further
const DEEP_V = `varying vec3 vP, vE; uniform vec3 eye; void main() { vP = position; vE = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const DEEP_F = /* glsl */ `
uniform float k, r; varying vec3 vP, vE;
void main() {
  vec3 d = normalize(vP - vE); float a = dot(d.xz, d.xz), b = dot(vP.xz, d.xz), c = dot(vP.xz, vP.xz) - r * r;
  float s = (-b + sqrt(max(b * b - a * c, 0.))) / max(a, 1e-5), y = vP.y + d.y * s; // where the look meets the wall, how deep
  float far = -y, ring = smoothstep(.07, .02, abs(fract(far / .9 + .5) - .5)); float dim = exp(-far * .30);
  vec3 wall = vec3(.020, .022, .027) * dim + vec3(.55, .78, 1.) * ring * dim * 1.6;
  wall = mix(vec3(.75, .90, 1.05), wall, clamp(dim * 1.35, 0., 1.));
  gl_FragColor = vec4(wall * k, 1.);
}`;
const FALL_V = `varying vec2 vUv; varying vec3 vW, vN; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FALL_F = `uniform float k; varying vec2 vUv; varying vec3 vW, vN; void main() { float f = abs(dot(normalize(vN), normalize(cameraPosition - vW))); gl_FragColor = vec4(vec3(.62, .78, 1.) * pow(f, 2.2) * pow(max(1. - vUv.y, 0.), 1.6) * k, 1.); }`;

export class Hatch {
  /** @param at  where it lies, x and z in the page */
  constructor(world, light, ground, { x, z }) {
    this.group = new THREE.Group();
    /** The height of the lawn there: its highest place, for it isn't even. */
    this.y = -Infinity;
    for (let i = 0; i < 49; i++) {
      const [a, r] = [(i / 48) * Math.PI * 14, R * Math.sqrt(i / 48)];
      const here = ground.height(x + r * Math.sin(a), z + r * Math.cos(a));
      this.y = Math.max(this.y, here);
    }
    this.group.position.set(x, this.y, z);
    this.group.userData.casts = false;
    world.scene.add(this.group);
    const still = light.still(x, this.y + 0.3, z);
    const paint = (this.paint = world.material(S.kitV, S.kitF, {
      ...still,
      gain: { value: 1.5 },
      power: { value: 0.25 },
    }));
    const f = new Facets();
    f.turn(
      [
        [R + 0.3, -0.16],
        [R + 0.3, HIGH * 0.35],
        [R + 0.26, HIGH * 0.8, EDGE],
        [R + 0.17, HIGH],
        [R + 0.155, HIGH + 0.004, LIGHT],
        [R + 0.125, HIGH + 0.004, LIGHT],
        [R + 0.11, HIGH],
        [R + 0.015, HIGH],
        [R, HIGH - 0.014, EDGE],
        [R, 0],
      ],
      64,
      BLACK,
      { closed: false },
    );
    // eight feet that hold it in the ground
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.39;
      f.at(
        new THREE.Matrix4()
          .makeRotationY(a)
          .multiply(new THREE.Matrix4().makeTranslation(0, 0, R + 0.24)),
      ).plate([0, HIGH * 0.45, 0], [0.24, HIGH * 0.95, 0.2], BLACK, {
        edge: EDGE,
        bevel: 0.012,
      });
    }
    const add = (g, m, order = 0) => {
      const o = new THREE.Mesh(g, m);
      o.layers.set(1);
      o.frustumCulled = false;
      o.renderOrder = order;
      this.group.add(o);
      return o;
    };
    add(painted(f), paint);
    this.deep = add(
      new THREE.CircleGeometry(R, 48).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        vertexShader: DEEP_V,
        fragmentShader: DEEP_F,
        uniforms: { k: { value: 1 }, r: { value: R } },
        toneMapped: false,
      }),
    );
    this.deep.position.y = 0.03;
    // its blades: each a flat piece from the rim to the middle, one over the other
    this.leaf = new THREE.BufferAttribute(new Float32Array(8 * 18), 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", this.leaf);
    const c = new Float32Array(8 * 6 * 4);
    const n = new Float32Array(8 * 6 * 3);
    for (let i = 0; i < 48; i++) {
      const tone = Math.floor(i / 6) % 2 ? 1 : 0.8;
      c.set(
        [...BLADE.slice(0, 3).map((v) => (v * tone) ** (1 / 2.6)), 0.38],
        i * 4,
      );
      n.set([0, 1, 0], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(c, 4));
    g.setAttribute("normal", new THREE.BufferAttribute(n, 3));
    this.lid = add(g, paint);
    this.lid.position.y = HIGH - 0.03;
    this.beam = add(
      new THREE.CylinderGeometry(R * 1.35, R * 0.92, 5, 40, 1, true).translate(
        0,
        2.5,
        0,
      ),
      new THREE.ShaderMaterial({
        vertexShader: FALL_V,
        fragmentShader: FALL_F,
        uniforms: { k: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
      6,
    );
    this.k = 0;
    this.to = 0;
    this.eye(0);
    this.clear(world, ground, x, z);
  }

  // no grass grows through it, and he walks over it
  clear(world, ground, x, z) {
    const r = R + 0.29;
    for (const { name, at } of world.lots) {
      if (!["grass", "tall", "pg"].includes(name)) continue;
      const { array } = at.iA;
      for (let i = 0; i < array.length; i += 4)
        if (Math.hypot(array[i] - x, array[i + 1] + z) < r) array[i + 3] = 0;
      at.iA.needsUpdate = true;
    }
    const { x0, y0, nx, cell, base, span } = ground;
    const high = ((this.y + HIGH - base) / span) * 65535;
    const n = Math.ceil(r / cell);
    const [i, j] = [(x - x0) / cell, (-z - y0) / cell].map(Math.floor);
    for (let a = -n; a <= n; a++)
      for (let b = -n; b <= n; b++) {
        if (Math.hypot(a, b) * cell > r) continue;
        const o = (j + b) * nx + i + a;
        ground.h[o] = high;
        ground.k[o] = 3; // its iron sounds like stone
      }
  }

  /** Where he comes out. */
  get top() {
    return this.group.position.clone().setY(this.y + HIGH);
  }

  eye(k) {
    const open = 0.97 * soft(k);
    const a = this.leaf.array;
    const p = (r, t, y) => [r * Math.sin(t), y, r * Math.cos(t)];
    const w = Math.PI / 4 + 0.05;
    // (under the rim they go on: else grass shows between them and the ring)
    const out = R / Math.cos(w / 2);
    for (let i = 0; i < 8; i++) {
      const s = (i / 8) * Math.PI * 2;
      const t = s + 0.7 * open;
      const y = 0.0012 * i;
      const r0 = R * open;
      const q = [
        p(r0, t, y),
        p(out, s, y),
        p(out, s + w, y),
        p(Math.min(R, r0 + 0.004), t + w, y),
      ];
      a.set([...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]], i * 18);
    }
    this.leaf.needsUpdate = true;
    this.beam.visible = k > 0.01;
    this.deep.visible = k > 0.001;
    this.beam.material.uniforms.k.value = 0.27 * soft(k);
  }

  update(dt) {
    if (this.k === this.to) return;
    this.k = clamp(this.k + clamp(this.to - this.k, -dt / 1.1, dt / 0.3), 0, 1);
    this.paint.uniforms.power.value = 0.25 + 0.9 * this.k;
    this.eye(this.k);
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
