// Sakif himself: his model, and light on him that belongs to the place he
// stands in.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { Life } from "../hero/life.mjs";
import { Poser } from "../hero/rig.mjs";
import { Walker } from "../hero/walker.mjs";

/** Where the morning sun stands, seen from anywhere in the garden. */
export const SUN = new THREE.Vector3(-0.6885, 0.43837, -0.57773);
export const SUN_COLOR = [1, 0.69, 0.4];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** Light at any place he can go: from six sides without the sun, and how much sun. */
export class Light {
  constructor(meta, numbers, strength = 11) {
    this.grid = meta.amb;
    this.six = halves(numbers.amb);
    this.vis = new Uint8Array(numbers.sunvis);
    this.box = meta.vis;
    this.strength = strength;
    this.u = {
      amb: {
        value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3(0.2, 0.2, 0.25)),
      },
      sunC: {
        value: new THREE.Vector3(...SUN_COLOR).multiplyScalar(
          strength / Math.PI,
        ),
      },
      sunK: { value: 0 },
    };
    /** How bright he stands in the light around him. */
    this.gain = { value: 0.74 };
    this.first = true;
    this.eve = 0;
    this.fixed = [];
  }

  /** The second light, for the evening. */
  dusk(amb) {
    this.late = halves(amb);
  }

  /** How far the evening has come, 0 to 1. */
  turn(eve) {
    if (eve === this.eve) return;
    this.eve = eve;
    for (const f of this.fixed) this.set(f);
  }

  /** Uniforms for something that stays where it is. sun: 0 to 1, if known. */
  still(x, y, z, sun = this.sunAt(x, y, z)) {
    const f = {
      x,
      z,
      sun,
      amb: { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3()) },
      sunK: { value: 0 },
    };
    this.fixed.push(f);
    this.set(f);
    return { amb: f.amb, sunK: f.sunK };
  }

  set({ x, z, sun, amb, sunK }) {
    this.sides(x, z, amb.value);
    sunK.value = sun * (1 - this.eve);
  }

  /** How much sun reaches a point of the air, 0 to 1. */
  sunAt(x, y, z) {
    const { n, lo, hi } = this.box;
    const p = [x, -z, y].map((v, k) =>
      clamp(((v - lo[k]) / (hi[k] - lo[k])) * (n[k] - 1), 0, n[k] - 1.001),
    );
    const i = p.map(Math.floor);
    const f = p.map((v, k) => v - i[k]);
    let s = 0;
    for (let c = 0; c < 8; c++) {
      const a = c & 1;
      const b = (c >> 1) & 1;
      const d = c >> 2;
      s +=
        this.vis[((i[2] + d) * n[1] + i[1] + b) * n[0] + i[0] + a] *
        (a ? f[0] : 1 - f[0]) *
        (b ? f[1] : 1 - f[1]) *
        (d ? f[2] : 1 - f[2]);
    }
    return s / 255;
  }

  // the six sides at a place, as x+ x- up down south north
  sides(x, z, out) {
    const g = this.grid;
    const u = clamp((x - g.x0) / g.cell, 0, g.nx - 1.001);
    const v = clamp((-z - g.y0) / g.cell, 0, g.ny - 1.001);
    const i = Math.floor(u);
    const j = Math.floor(v);
    const sum = new Float32Array(18);
    let w = 0;
    for (const [a, b] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ]) {
      const at = ((j + b) * g.nx + i + a) * 18;
      const k = (a ? u - i : 1 - u + i) * (b ? v - j : 1 - v + j) + 1e-4;
      let bright = 0;
      for (let c = 0; c < 18; c++) bright += this.six[at + c];
      if (bright < 0.06) continue; // a square inside a wall knows no light
      w += k;
      const { late, six } = this;
      const e = late ? this.eve : 0;
      for (let c = 0; c < 18; c++)
        sum[c] += (six[at + c] * (1 - e) + (e ? late[at + c] * e : 0)) * k;
    }
    if (!w) return false;
    [0, 1, 4, 5, 3, 2].forEach((side, k) => {
      out[k].set(
        sum[side * 3] / w,
        sum[side * 3 + 1] / w,
        sum[side * 3 + 2] / w,
      );
    });
    return true;
  }

  /** Follows him; the change of light takes a moment, as eyes do. */
  update(dt, p) {
    this.now ??= this.u.amb.value.map((v) => v.clone());
    this.sides(p.x, p.z, this.now);
    let sun = 0;
    for (const h of [0.35, 0.85, 1.3, 1.7])
      sun += this.sunAt(p.x + SUN.x * 0.15, p.y + h, p.z + SUN.z * 0.15) / 4;
    sun = clamp((sun - 0.06) / 0.72, 0, 1) * (1 - this.eve);
    const k = this.first ? 1 : 1 - Math.exp(-dt * 6);
    this.u.amb.value.forEach((v, i) => v.lerp(this.now[i], k));
    this.u.sunK.value += (sun - this.u.sunK.value) * k;
    this.first = false;
  }
}

function halves(buffer) {
  const h = new Uint16Array(buffer);
  const out = new Float32Array(h.length);
  for (let i = 0; i < h.length; i++)
    out[i] = THREE.DataUtils.fromHalfFloat(h[i]);
  return out;
}

const CUBE = /* glsl */ `
uniform vec3 amb[6]; uniform float ambK, ambS, grain;
vec3 cube(vec3 n) { vec3 q = n * n; ivec3 s = ivec3(n.x < 0. ? 1 : 0, n.y < 0. ? 1 : 0, n.z < 0. ? 1 : 0); return q.x * amb[s.x] + q.y * amb[s.y + 2] + q.z * amb[s.z + 4]; }`;

/** Loads his model into the scene. */
export async function loadHim(buffer, rig, { world, light, tell, aniso = 8 }) {
  const gltf = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(buffer, "");
  const hero = gltf.scene;
  const own = {
    amb: light.u.amb,
    ambK: light.gain,
    ambS: world.u.envK,
    grain: world.u.grain,
  };
  hero.traverse((o) => {
    o.layers.set(1);
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;
    const m = o.material;
    if (o.name.startsWith("sakif") || /^sakif/.test(m.name)) {
      o.geometry = toCreasedNormals(o.geometry, (38 * Math.PI) / 180);
      m.flatShading = false;
    }
    m.side = THREE.FrontSide;
    m.shadowSide = THREE.DoubleSide;
    if (m.emissive) m.emissiveIntensity = 1.2;
    for (const t of [m.map, m.roughnessMap]) if (t) t.anisotropy = aniso;
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, own);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\n${CUBE}`)
        .replace(
          "#include <lights_fragment_maps>",
          `#include <lights_fragment_maps>
          iblIrradiance = cube(inverseTransformDirection(geometryNormal, viewMatrix)) * PI * ambK;
          radiance *= ambS;`,
        )
        .replace(
          "#include <clipping_planes_fragment>",
          `#include <clipping_planes_fragment>
          float near = length(vViewPosition);
          if (near < .95 && fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * grain, vec2(.06711056, .00583715)))) > smoothstep(.4, .95, near)) discard;`,
        );
    };
    m.customProgramCacheKey = () => "sakif";
    m.needsUpdate = true;
  });
  world.scene.add(hero);
  const parts = {
    hand: hero.getObjectByName("katana_hand"),
    sheathed: hero.getObjectByName("katana_sheathed"),
  };
  const poser = new Poser(hero, rig);
  const life = new Life(poser, { tilt: 55, out: 24 });
  const walker = new Walker(poser, life, gltf.animations, parts, tell);
  walker.show(false);

  // the sun on him, with his own shadow on himself
  const sun = new THREE.DirectionalLight(
    new THREE.Color().setRGB(...SUN_COLOR),
    0,
  );
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -1.35,
    right: 1.35,
    top: 1.35,
    bottom: -1.35,
    near: 4,
    far: 12,
  });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.012;
  sun.shadow.radius = 3;
  sun.layers.enableAll();
  sun.shadow.camera.layers.enableAll();
  world.scene.add(sun, sun.target);

  // the shadow he throws on stone and grass: a small picture from the sun's side
  const eye = new THREE.OrthographicCamera(-1.6, 1.6, 1.6, -1.6, 3, 14);
  eye.layers.set(1);
  const map = new THREE.WebGLRenderTarget(1024, 1024, {
    type: THREE.UnsignedByteType,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  });
  const depth = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    side: THREE.DoubleSide,
  });
  world.u.shMap.value = map.texture;
  const half = new THREE.Matrix4().set(
    0.5,
    0,
    0,
    0.5,
    0,
    0.5,
    0,
    0.5,
    0,
    0,
    0.5,
    0.5,
    0,
    0,
    0,
    1,
  );
  const mid = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  const follow = () => {
    mid.copy(hero.position);
    mid.y += 0.95;
    sun.target.position.copy(mid);
    sun.position.copy(mid).addScaledVector(SUN, 8);
    sun.intensity = light.strength * light.u.sunK.value;
    eye.position.copy(sun.position);
    eye.lookAt(mid);
    eye.updateMatrixWorld();
    world.u.shMat.value
      .copy(half)
      .multiply(eye.projectionMatrix)
      .multiply(eye.matrixWorldInverse);
    world.u.him.value.set(hero.position.x, -hero.position.z, hero.position.y);
    // where his soles touch
    walker.contacts.forEach(([toe, heel, lift], i) => {
      const put = (v, to) =>
        to.copy(v).applyAxisAngle(up, hero.rotation.y).add(hero.position);
      put(toe, world.u.feet.value[i * 2]);
      put(heel, world.u.feet.value[i * 2 + 1]);
      world.u.press.value.setComponent(i, Math.max(0, 1 - lift / 40));
    });
  };
  const cast = (R) => {
    const { scene } = world;
    const hidden = scene.children.filter(
      (o) => o !== hero && !o.isLight && o.visible,
    );
    for (const o of hidden) o.visible = false;
    R.setRenderTarget(map);
    R.setClearColor(0xffffff, 1);
    R.clear();
    scene.overrideMaterial = depth;
    R.shadowMap.enabled = false;
    R.render(scene, eye);
    scene.overrideMaterial = null;
    R.shadowMap.enabled = true;
    R.setClearColor(0, 1);
    for (const o of hidden) o.visible = true;
  };
  const dispose = () => {
    map.dispose();
    depth.dispose();
    hero.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      for (const t of Object.values(o.material)) if (t?.isTexture) t.dispose();
      o.material.dispose();
    });
  };
  return {
    hero,
    poser,
    life,
    walker,
    sun,
    follow,
    cast,
    dispose,
    clips: gltf.animations.map((a) => a.name),
  };
}
