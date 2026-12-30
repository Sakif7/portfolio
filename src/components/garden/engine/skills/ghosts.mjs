// What the eye still sees where he was a moment ago: a black shape of him, eaten
// up from its edges, that burns to ash.
import * as THREE from "three";
import { NOISE } from "./glow.mjs";

const { Skeleton } = THREE;

const VERT = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
varying vec3 vW;
void main() {
  #include <begin_vertex>
  #include <skinbase_vertex>
  #include <skinning_vertex>
  vec4 w = modelMatrix * vec4(transformed, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAG = /* glsl */ `
uniform float age, seed, k; varying vec3 vW; ${NOISE}
float n3(vec3 p) { return n2(p.xy + p.z * 1.7) * .5 + n2(p.zy * 1.3 - p.x * 1.1 + 7.) * .5; }
void main() {
  float n = n3(vW * 5.5 + seed) * .62 + n3(vW * 15. - seed) * .38, gone = age * 1.12 - .16; if (n < gone) discard;
  vec3 N = normalize(cross(dFdx(vW), dFdy(vW))), E = normalize(cameraPosition - vW); float f = pow(1. - abs(dot(N, E)), 2.4), burn = smoothstep(.12, .0, n - gone) * step(.001, age);
  gl_FragColor = vec4(vec3(.010, .004, .007) + vec3(1.3, .003, .02) * f * (1.15 - age) * k + mix(vec3(1.3, .01, .02), vec3(3.6, .85, .55), burn * burn) * burn, 1.);
}`;

class Ghost {
  constructor(scene) {
    this.u = {
      age: { value: 0 },
      seed: { value: 0 },
      k: { value: 1 },
    };
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: this.u,
      toneMapped: false,
    });
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);
    this.meshes = new Map();
    this.bones = new Map();
    this.sec = 0;
  }

  // his bones, as they are held now, and never again asked where they are
  still(skeleton) {
    let s = this.bones.get(skeleton);
    if (!s) {
      s = new Skeleton(skeleton.bones, skeleton.boneInverses);
      s.computeBoneTexture();
      s.update = () => {};
      this.bones.set(skeleton, s);
    }
    skeleton.update();
    s.boneMatrices.set(skeleton.boneMatrices);
    s.boneTexture.needsUpdate = true;
    return s;
  }

  // the same shape once more
  copy(o) {
    let m = this.meshes.get(o);
    const own = !o.isSkinnedMesh && o.geometry.attributes.position.usage;
    if (!m) {
      let g = o.geometry;
      if (own === THREE.DynamicDrawUsage) {
        // cloth: its places are other ones in every picture
        g = new THREE.BufferGeometry();
        g.setAttribute("position", o.geometry.attributes.position.clone());
        g.setIndex(o.geometry.index);
      }
      m = o.isSkinnedMesh
        ? new THREE.SkinnedMesh(g, this.material)
        : new THREE.Mesh(g, this.material);
      m.matrixAutoUpdate = m.frustumCulled = false;
      m.layers.set(1);
      this.group.add(m);
      this.meshes.set(o, m);
    }
    if (o.isSkinnedMesh) {
      m.skeleton = this.still(o.skeleton);
      m.bindMatrix.copy(o.bindMatrix);
      m.matrix.identity();
    } else {
      m.matrix.copy(o.matrixWorld);
      if (m.geometry !== o.geometry) {
        m.geometry.attributes.position.array.set(
          o.geometry.attributes.position.array,
        );
        m.geometry.attributes.position.needsUpdate = true;
      }
    }
    m.matrixWorldNeedsUpdate = true;
    m.visible = true;
  }

  forget(o, m) {
    m.removeFromParent();
    this.meshes.delete(o);
    if (m.geometry !== o.geometry) m.geometry.dispose();
    const own = o.skeleton;
    if (!own || [...this.meshes.keys()].some((q) => q.skeleton === own)) return;
    this.bones.get(own)?.dispose();
    this.bones.delete(own);
  }

  leave(list, sec, k) {
    for (const [o, m] of this.meshes) {
      m.visible = false;
      // an armour he has taken off
      if (!o.parent) this.forget(o, m);
    }
    for (const o of list) this.copy(o);
    Object.assign(this, { sec, t: 0 });
    this.u.seed.value = Math.random() * 30;
    this.u.k.value = k;
    this.u.age.value = 0;
    this.group.visible = true;
  }

  dispose() {
    this.group.removeFromParent();
    for (const [o, m] of this.meshes)
      if (m.geometry !== o.geometry) m.geometry.dispose();
    for (const s of this.bones.values()) s.dispose();
    this.material.dispose();
  }
}

export class Ghosts {
  constructor(him, scene, many = 8) {
    this.him = him;
    this.list = Array.from({ length: many }, () => new Ghost(scene));
    // so its shaders are made with all the others, before anybody sees one
    for (const o of this.shapes) this.list[0].copy(o);
  }

  // what is to be seen of him just now, without his glasses, what is glass on
  // his sword, and all that is only light
  get shapes() {
    const out = [];
    const walk = (o) => {
      if (!o.visible) return;
      const solid = o.isMesh && o.layers.mask & 1 && !o.material.transparent;
      if (solid && o !== this.him.part.glass) out.push(o);
      for (const c of o.children) walk(c);
    };
    walk(this.him.hero);
    return out;
  }

  /** He leaves his shape behind, for so many seconds. k: how much it glows. */
  leave(sec = 0.32, k = 1) {
    this.him.hero.updateMatrixWorld(true);
    const g = this.list.pop();
    this.list.unshift(g);
    g.leave(this.shapes, sec, k);
    return g;
  }

  update(dt) {
    for (const g of this.list) {
      if (!g.group.visible) continue;
      g.t += dt;
      g.u.age.value = Math.min(1, g.t / g.sec);
      if (g.t >= g.sec) g.group.visible = false;
    }
  }

  dispose() {
    for (const g of this.list) g.dispose();
  }
}
