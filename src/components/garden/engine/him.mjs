// Sakif himself: his model, and light on him that belongs to the place he
// stands in.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { Dress } from "../hero/dress.mjs";
import { Face } from "../hero/face.mjs";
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
    /** How bright he stands in the light around him: a little more at night. */
    this.gain = { value: 0.8 };
    this.extra = 0;
    this.less = 0;
    /** Clouds before the sun. */
    this.cloud = 0;
    this.first = true;
    this.eve = 0;
    this.fixed = [];
    /** Six sides that hold instead of those of the map, or null. */
    this.over = null;
    /** Small flames near him: { at, tone, k }, k is how strong at one metre. */
    this.glows = [];
    /** High up no wall and no lamp is near: { six, k }, k is how much of that. */
    this.open = null;
  }

  /** The second light, for the evening. */
  dusk(amb) {
    this.late = halves(amb);
  }

  /** How far the evening has come, 0 to 1. */
  turn(eve) {
    if (eve === this.eve) return;
    this.eve = eve;
    this.more(this.extra, this.less);
    for (const f of this.fixed) this.set(f);
  }

  /**
   * For a scene of its own: a little extra light on him where he stands with
   * his back to the sun, and less of the sun where it's in his face.
   */
  more(extra, less = 0) {
    this.extra = extra;
    this.less = less;
    this.gain.value = 0.8 + 0.45 * this.eve + extra;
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
    this.base ??= this.now.map((v) => v.clone());
    // a place of its own, such as a tower, has its light by name; where the map
    // knows none it stays what it was
    if (this.over) this.over.forEach((v, i) => this.base[i].copy(v));
    else this.sides(p.x, p.z, this.base);
    this.base.forEach((v, i) => this.now[i].copy(v));
    const { open } = this;
    if (open?.k > 0) this.now.forEach((v, i) => v.lerp(open.six[i], open.k));
    for (const { at, tone, k } of this.glows) {
      const d = [at.x - p.x, at.y - p.y - 1.15, at.z - p.z];
      const far = Math.hypot(...d);
      const much = k / (0.35 + far * far);
      this.now.forEach((v, i) => {
        const to = (d[i >> 1] / (far || 1)) * (i & 1 ? -1 : 1);
        if (to > 0) v.addScaledVector(tone, to * much);
      });
    }
    let sun = 0;
    for (const h of [0.35, 0.85, 1.3, 1.7])
      sun += this.sunAt(p.x + SUN.x * 0.15, p.y + h, p.z + SUN.z * 0.15) / 4;
    sun =
      clamp((sun - 0.06) / 0.72, 0, 1) *
      (1 - this.eve) *
      (1 - Math.max(this.less, this.cloud));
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
uniform vec3 amb[6]; uniform float ambK, ambS, grain, rim, close, eyes; varying float vLimb;
vec3 cube(vec3 n) { vec3 q = n * n; ivec3 s = ivec3(n.x < 0. ? 1 : 0, n.y < 0. ? 1 : 0, n.z < 0. ? 1 : 0); return q.x * amb[s.x] + q.y * amb[s.y + 2] + q.z * amb[s.z + 4]; }`;

// The light round him in his materials. Colours of the points are not colours
// but how much light his own folds leave there.
const lit = (own) => (shader) => {
  Object.assign(shader.uniforms, own);
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      "#include <common>\nattribute float limb; varying float vLimb;",
    )
    .replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvLimb = limb;",
    );
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\n${CUBE}`)
    .replace(
      "#include <color_fragment>",
      `float open = vColor.r;
      diffuseColor.rgb *= mix(1., open, .3);`,
    )
    .replace(
      "#include <lights_fragment_maps>",
      `#include <lights_fragment_maps>
      iblIrradiance = cube(inverseTransformDirection(geometryNormal, viewMatrix)) * PI * ambK * open;
      radiance *= ambS * mix(open, 1., .25);
      // the sky catches his edges, so that he stands out from the dark
      float edge = 1. - saturate(dot(geometryNormal, geometryViewDir));
      reflectedLight.indirectDiffuse += edge * edge * edge * open * ambK * rim * amb[2] * mix(diffuseColor.rgb, vec3(.3), .6);`,
    )
    .replace(
      "#include <clipping_planes_fragment>",
      `#include <clipping_planes_fragment>
      float near = length(vViewPosition), dot_ = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * grain, vec2(.06711056, .00583715))));
      if (near < .95 && dot_ > smoothstep(.4, .95, near) + close) discard;
      // with his own eyes one sees his arms and hands, and nothing else of him
      if (eyes > .5 && vLimb < .5) discard;`,
    );
};

// which of his corners belong to his arms
function limbs(mesh) {
  const { geometry: g, skeleton } = mesh;
  const arm = skeleton.bones.map((b) =>
    /^(arm_|forearm_|hand|thumb|index|middle|ring|pinky)/.test(b.name),
  );
  const { skinIndex: i, skinWeight: w } = g.attributes;
  const out = new Uint8Array(i.count);
  for (let v = 0; v < i.count; v++) {
    let sum = 0;
    for (let k = 0; k < 4; k++)
      if (arm[i.getComponent(v, k)]) sum += w.getComponent(v, k);
    out[v] = sum > 0.5 ? 1 : 0;
  }
  g.setAttribute("limb", new THREE.BufferAttribute(out, 1));
}

// a cloth as it lies in the file: its cut and how it behaves
function cut(mesh) {
  const { attributes: a, index } = mesh.geometry;
  const list = (x) => Float64Array.from(x.array);
  return {
    d: {
      rest: list(a.position),
      uv: list(a.uv),
      pin: list(a._pin),
      share: list(a._share),
      bone: Uint16Array.from(a._bone.array),
      tri: Uint16Array.from(index.array),
    },
    o: mesh.userData.o,
    bones: mesh.userData.bones.map((b) => ({
      ...b,
      name: THREE.PropertyBinding.sanitizeNodeName(b.name),
    })),
  };
}

// what is drawn of a cloth; its places change with every picture
function drape(cloth, material) {
  const g = new THREE.BufferGeometry();
  const live = (array, size, norm = false) => {
    const a = new THREE.BufferAttribute(array, size, norm);
    a.setUsage(THREE.DynamicDrawUsage);
    return a;
  };
  g.setAttribute("position", live(cloth.place, 3));
  g.setAttribute("normal", live(cloth.facing, 3));
  g.setAttribute("color", live(cloth.shade, 4, true));
  g.setAttribute("uv", new THREE.BufferAttribute(cloth.uvs, 2));
  g.setIndex(new THREE.BufferAttribute(cloth.index, 1));
  // the outside in its pattern, the inside in one deep red
  g.addGroup(0, cloth.outside, 0);
  g.addGroup(cloth.outside, cloth.inside, 1);
  g.addGroup(
    cloth.outside + cloth.inside,
    cloth.index.length - cloth.outside - cloth.inside,
    0,
  );
  const mesh = new THREE.Mesh(g, material);
  mesh.show = () => {
    cloth.draw();
    for (const n of ["position", "normal", "color"])
      g.attributes[n].needsUpdate = true;
  };
  return mesh;
}

const LINING = [0.125, 0.007, 0.0095];
/** What he wears over his coat: nothing, the cloak, the cloak with its hood up. */
export const WEAR = ["off", "cloak", "hood"];

/**
 * What one make of his armour is in the file: what lies under the plates, the
 * plates, and his metal hand in all its shapes.
 */
const PLATES = [
  "armour_in",
  "armour",
  "arm_hand",
  "arm_cannon",
  "arm_blade",
  "arm_palm",
];

// The plates of every make are alike for their shader: it finds out by itself
// which way each one faces, and what opens has two shapes to open into
function alike(o) {
  const g = o.geometry;
  g.deleteAttribute("normal");
  const shapes = g.morphAttributes.position;
  if (shapes?.length !== 1) return;
  const { count } = g.attributes.position;
  shapes.push(new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  o.morphTargetInfluences.push(0);
}

/** Loads his model into the scene. */
export async function loadHim(buffer, rig, { world, light, tell, aniso = 8 }) {
  const unpack = (file) =>
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(file, "");
  const gltf = await unpack(buffer);
  const hero = gltf.scene;
  const own = {
    amb: light.u.amb,
    ambK: light.gain,
    ambS: world.u.envK,
    rim: { value: 1.35 },
    grain: world.u.grain,
    close: world.u.close,
    eyes: { value: 0 },
  };
  // more: what else its shader does, and key its name
  const ready = (m, more = null, key = "") => {
    if (m.userData.ready) return m;
    m.userData.ready = true;
    m.side = THREE.FrontSide;
    m.shadowSide = THREE.DoubleSide;
    m.flatShading = m.vertexColors = true;
    m.emissiveIntensity = 1.35;
    if (m.map && m.map.image.width > 200) m.map.anisotropy = aniso;
    const light = lit(own);
    m.onBeforeCompile = (shader) => {
      light(shader);
      more?.(shader);
    };
    m.customProgramCacheKey = () => `sakif ${key}`;
    m.needsUpdate = true;
    return m;
  };
  const cuts = {};
  const part = {};
  hero.traverse((o) => {
    if (!o.isMesh) return;
    if (o.name.startsWith("cloth_")) cuts[o.name.slice(6)] = o;
    else {
      part[o.name] = o;
      ready(o.material);
      if (PLATES.includes(o.name)) alike(o);
      if (o.name === "body" || PLATES.includes(o.name)) limbs(o);
      // what his arm can turn into waits: see arm.mjs
      o.visible = !/^arm_(cannon|blade|palm)$/.test(o.name);
    }
  });
  const poser = new Poser(hero, rig);
  const dress = new Dress(
    poser,
    Object.fromEntries(Object.entries(cuts).map(([n, o]) => [n, cut(o)])),
  );
  const lining = ready(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color().setRGB(...LINING),
      roughness: 0.85,
      metalness: 0,
    }),
  );
  for (const [n, o] of Object.entries(cuts)) {
    o.removeFromParent();
    o.geometry.dispose();
    part[n] = drape(dress[n], [ready(o.material), lining]);
    part[n].name = n;
    hero.add(part[n]);
  }
  hero.traverse((o) => {
    o.layers.set(1);
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;
  });
  // glass throws no shadow worth drawing
  part.glass.castShadow = false;
  world.scene.add(hero);
  const face = new Face(part.face);
  const life = new Life(poser, { tilt: 55, out: 24 });
  const walker = new Walker(
    poser,
    life,
    dress,
    gltf.animations,
    {
      hand: [part.katana_hand, part.katana_hand_blade],
      sheathed: [part.katana_sheathed, part.katana_sheathed_blade],
    },
    tell,
  );
  walker.show(false);

  let worn = "off";
  /** Puts the cloak on, draws the hood up, or takes both off. */
  const wear = (what) => {
    worn = WEAR.includes(what) ? what : "off";
    const on = worn !== "off";
    dress.wear(on);
    part.cape.visible = part.mantle.visible = part.clasp.visible = on;
    part.hood_down.visible = worn === "cloak";
    part.hood_up.visible = part.hair_under.visible = worn === "hood";
    part.hair.visible = worn !== "hood";
  };
  wear("off");
  /**
   * Once a frame, after he has moved: his clothes and his face.
   * @param look what his head turns to, { yaw, pitch, k } in degrees, or null
   * @param lens where someone takes a photo of him: he looks at it if he can
   */
  const eye0 = new THREE.Vector3();
  const turn0 = new THREE.Quaternion();
  const straight = poser.B.headx.q.clone().invert();
  const show = (dt, look, lens = null) => {
    part.coat.show();
    if (worn !== "off") {
      part.cape.show();
      part.mantle.show();
    }
    let to = null;
    if (lens) {
      const { headx } = poser.b;
      headx.getWorldQuaternion(turn0).multiply(straight).invert();
      headx.getWorldPosition(eye0);
      eye0.y += 0.09;
      eye0.subVectors(lens, eye0).applyQuaternion(turn0);
      const yaw = (Math.atan2(eye0.x, eye0.z) * 180) / Math.PI;
      const pitch =
        (-Math.atan2(eye0.y, Math.hypot(eye0.x, eye0.z)) * 180) / Math.PI;
      if (Math.abs(yaw) < 42 && Math.abs(pitch) < 30) to = { yaw, pitch };
    } else if (look?.k > 0)
      // his eyes are there before his head
      to = {
        yaw: look.yaw - walker.look.yaw,
        pitch: look.pitch - walker.look.pitch,
      };
    face.update(dt, to);
  };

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
  /**
   * Where the light on him stands, and its colour. cast: where the light stands
   * that throws the shadows round him, if that's another one.
   */
  const lamp = {
    dir: SUN.clone(),
    cast: null,
    /** More than he throws a shadow: { mid, half }, round where and how far. */
    wide: null,
    color: (rgb) => sun.color.setRGB(...rgb),
  };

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
  const toMap = new THREE.Matrix4().set(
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
    sun.position.copy(mid).addScaledVector(lamp.dir, 8);
    sun.intensity = (lamp.strength ?? light.strength) * light.u.sunK.value;
    const half = lamp.wide?.half ?? 1.6;
    if (eye.right !== half) {
      eye.left = eye.bottom = -half;
      eye.right = eye.top = half;
      eye.near = lamp.wide ? 1 : 3;
      eye.updateProjectionMatrix();
    }
    const round = lamp.wide?.mid ?? mid;
    eye.position.copy(round).addScaledVector(lamp.cast ?? lamp.dir, 8);
    eye.lookAt(round);
    eye.updateMatrixWorld();
    world.u.shMat.value
      .copy(toMap)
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
      (o) => o !== hero && !o.isLight && o.visible && !o.userData.casts,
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
      for (const m of [o.material].flat()) {
        for (const t of Object.values(m)) if (t?.isTexture) t.dispose();
        m.dispose();
      }
    });
  };
  /**
   * Something more for him to wear, on one of his bones, in the light that is
   * on him.
   */
  const give = (mesh, bone) => {
    const m = mesh.material;
    ready(m);
    m.flatShading = false;
    m.side = THREE.DoubleSide;
    mesh.layers.set(1);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    poser.b[bone].add(mesh);
  };
  /** The pieces of another armour, out of a file of its own, on his bones. */
  const fit = async (file) => {
    const { scene } = await unpack(file);
    const list = {};
    scene.traverse((o) => {
      if (o.isSkinnedMesh) list[o.name] = o;
    });
    const steel = part.body.material;
    let bones = null;
    for (const name of PLATES) {
      const o = list[name];
      bones ??= new THREE.Skeleton(
        o.skeleton.bones.map((b) => poser.b[b.name]),
        o.skeleton.boneInverses,
      );
      o.bind(bones, o.bindMatrix);
      // all of them have the same few colours
      if (o.material !== steel) {
        for (const t of Object.values(o.material))
          if (t?.isTexture) t.dispose();
        o.material.dispose();
        o.material = steel;
      }
      alike(o);
      limbs(o);
      o.visible = false;
      o.layers.set(1);
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
      hero.add(o);
    }
    return list;
  };
  /** The same stuff once more, in the same light, with something of its own. */
  const stuff = (material, more, key) => {
    const m = material.clone();
    m.userData = {};
    return ready(m, more, key);
  };
  /** With his own eyes: only his arms are to be seen. */
  const eyes = (on) => {
    own.eyes.value = on ? 1 : 0;
  };
  return {
    eyes,
    hero,
    part,
    /** The pieces of the armour he comes in. */
    plates: Object.fromEntries(PLATES.map((n) => [n, part[n]])),
    fit,
    poser,
    stuff,
    life,
    walker,
    dress,
    face,
    give,
    wear,
    get worn() {
      return worn;
    },
    show,
    sun,
    lamp,
    follow,
    cast,
    dispose,
    /** The moves of one game: a file with nothing else in it. */
    learn: async (file, once) =>
      walker.learn((await unpack(file)).animations, once),
    clips: gltf.animations.map((a) => a.name),
  };
}
