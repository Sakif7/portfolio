// The dock behind the lift: a round vault, in its middle the platform he powers
// up on, with a crane of six arms over it and a shaft up to the garden. Round
// it the four suits stand behind glass, the big swords in their rack, and at
// the far end the reactor. Here is what of it moves and shines; what happens
// there is in dock.mjs. The walls came out of Blender with their light on them.
//
// The numbers are those of the hall: x to the right, y from the lift to the
// machine (so the dock lies at negative ones), z up.
import * as THREE from "three";
import { painted, unfold } from "./games/drawn.mjs";
import { Range } from "./range.mjs";
import * as S from "./shaders.mjs";

const { Vector3: V, Matrix4: M4 } = THREE;
const RAD = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};

/** What the walls and the machines down here are painted with: see drawn.mjs. */
export const PAINTS = {
  K: [0.02, 0.021, 0.025, 0.15],
  D: [0.075, 0.078, 0.086, 0.85],
  R: [0.27, 0.008, 0.009, 0.12],
  S: [0.42, 0.43, 0.45, 0.9],
  E: [0.36, 0.365, 0.38, 0.85],
  U: [0.013, 0.013, 0.014, 0],
  W: [0.5, 0.47, 0.4, 0],
  L: [1, 0.018, 0.02, 2],
  I: [0.62, 0.82, 1, 2],
  P: [1, 0.02, 0.02, 2],
  Q: [1, 0.42, 0.3, 2],
};
/** What the suits and the big swords are called. */
export const NAMES = {
  oni: "Kuro-Oni",
  knife: "Knife wings",
  jet: "Jet",
  halo: "Halo of blades",
  sabre: "Long sabre",
  frame: "Frame blade",
  spine: "Spine blade",
  cleaver: "Cleaver",
};
/** Black figures without a face. */
const FIGURE = [0.011, 0.011, 0.013, 0.1];
/** How the arms of the crane stand, folded and at him: three joints, in degrees from outwards upwards. */
const FOLDED = [12, -155, -110];
const DOWN = [-85, -137, -136];

/** From the hall's axes into its own group. */
export const at = (x, y, z) => new V(x, z, -y);

/** A piece out of a file as a shape for the card. */
export function shape({ p, n, c }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(n, 4, true));
  g.setAttribute("color", new THREE.BufferAttribute(c, 4, true));
  return g;
}

const CORE_V = `varying vec3 vW, vN; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`;
// a crystal that burns from within: deep red where one sees along its faces,
// almost white where one looks straight in
const CORE_F = /* glsl */ `
uniform float time, k, clip, low; uniform vec3 mid; varying vec3 vW, vN;
float h(float p) { return fract(sin(p * 91.7) * 4375.5); }
float n(float p) { float i = floor(p); return mix(h(i), h(i + 1.), smoothstep(0., 1., fract(p))); }
void main() {
  if (clip > .5 && vW.y < low) discard;
  vec3 N = normalize(vN), E = normalize(cameraPosition - vW), p = vW - mid; float f = abs(dot(N, E));
  float veins = n(p.y * 3.1 - time * .9 + 4. * atan(p.z, p.x)) * n(p.y * 7.3 + time * 1.7);
  float hot = pow(f, 2.2) * (.35 + .9 * veins) * (.55 + .75 * k);
  vec3 c = mix(vec3(.62, .003, .008), vec3(2.6, .10, .08), f * (.45 + .55 * veins)); c = mix(c, vec3(4.6, 2.3, 1.8), clamp(hot, 0., 1.));
  gl_FragColor = vec4(c * (.75 + .95 * k), 1.);
}`;
const HALO_V = `uniform float size; varying vec2 vP; void main() { vP = position.xy; vec4 v = modelViewMatrix * vec4(0., 0., 0., 1.); v.xy += position.xy * size; v.z += .5; gl_Position = projectionMatrix * v; }`;
const HALO_F = `uniform vec3 tone; uniform float k; varying vec2 vP; void main() { float r = length(vP); if (r > 1.) discard; float a = pow(1. - r, 2.6); gl_FragColor = vec4(tone * a * k, 1.); }`;
// light that falls down the shaft, with a little dust in it
const FALL_V = `varying vec2 vUv; varying vec3 vW, vN; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FALL_F = /* glsl */ `
uniform float k, time; varying vec2 vUv; varying vec3 vW, vN;
void main() {
  float f = abs(dot(normalize(vN), normalize(cameraPosition - vW))), ray = .7 + .3 * sin(vUv.x * 44. + sin(time * .3 + vUv.x * 9.) * 2.);
  gl_FragColor = vec4(vec3(.62, .74, .90) * pow(f, 2.4) * ray * pow(max(vUv.y, 0.), 1.35) * k * .16, 1.);
}`;
const adds = {
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  toneMapped: false,
};

export class Vault {
  /**
   * @param hall   the hall it belongs to
   * @param files  { live, show }: what moves, and what stands behind glass
   */
  constructor(hall, { live, show }) {
    this.hall = hall;
    this.group = new THREE.Group();
    hall.own.add(this.group);
    const { parts, measures } = unfold(live, PAINTS);
    this.m = measures;
    this.shapes = Object.fromEntries(parts.map((p) => [p.id, shape(p)]));
    const [, cy, zp] = measures.vault;
    /** The middle of the platform, in the hall's axes and in the page's. */
    this.mid = { x: 0, y: cy, z: zp };
    this.stand = hall.place(0, cy, zp);
    this.t = 0;
    this.chosen = { suit: NAMES.oni, sword: NAMES.sabre };
    /** How bright the reactor burns: 1 as always, more when he powers up. */
    this.power = { value: 1 };
    this.surge = 0;
    /** How far he is from it, in metres. */
    this.far = 99;
    /** The arms of the crane: how far down they are, 0 to 1, and where to. */
    this.reach = 0;
    this.reachTo = 0;
    this.grips = 0;
    /** How far the shaft is open, and where to. */
    this.open = 0;
    this.openTo = 0;
    this.paint = this.stuff(0, cy, 3.4);
    this.crane();
    this.reactor();
    this.shaft();
    this.exhibits(show);
    this.range = new Range(this);
  }

  /** The paint of a machine that stands there, in the light of that place. */
  stuff(x, y, z, { gain = 1.5, power = 1, up = 0 } = {}) {
    const { hall } = this;
    const p = hall.place(x, y, z);
    const still = hall.light.still(p.x, p.y, p.z);
    const amb = still.amb.value.map((v) => v.clone());
    amb[2].addScalar(up);
    return hall.material(S.kitV, S.kitF, {
      ...still,
      amb: { value: amb },
      gain: { value: gain },
      power: { value: power },
    });
  }

  mesh(name, material, to = this.group) {
    const o = new THREE.Mesh(this.shapes[name] ?? name, material);
    o.layers.set(1);
    o.frustumCulled = false;
    to.add(o);
    return o;
  }

  // ---- six arms on a ring over the platform

  crane() {
    const { m, paint } = this;
    const [r, z] = m.crane.at;
    const [l1, l2, l3] = m.crane.long;
    this.boughs = Array.from({ length: 6 }, (_, i) => {
      const a = 60 * i + 30;
      const o = new THREE.Group();
      o.position.copy(at(0, this.mid.y, z));
      o.rotation.y = (90 - a) * RAD;
      this.group.add(o);
      const root = this.mesh("root", paint, o);
      root.position.x = r;
      const joint = (to, x) => {
        const g = new THREE.Group();
        g.position.x = x;
        to.add(g);
        return g;
      };
      const upper = joint(o, r);
      this.mesh("upper", paint, upper);
      const fore = joint(upper, l1);
      this.mesh("fore", paint, fore);
      const hand = joint(fore, l2);
      this.mesh("grab", paint, hand);
      const claws = [0, 1, 2].map((k) => {
        const g = joint(hand, l3 - 0.015);
        g.rotation.x = (k * 120 + 60) * RAD;
        const c = this.mesh("claw", paint, g);
        c.position.y = 0.04;
        return c;
      });
      const tip = joint(hand, l3 + 0.16);
      return {
        o,
        joints: [upper, fore, hand],
        claws,
        tip,
        late: (i * 0.37) % 1,
      };
    });
    this.bend(0);
  }

  // each of them on its own way down, a little before or after the others
  bend(dt) {
    this.reach += clamp(this.reachTo - this.reach, -dt / 0.75, dt / 0.95);
    this.boughs.forEach(({ joints, claws, late }, i) => {
      const k = clamp(this.reach * 1.3 - late * 0.3, 0, 1);
      const low = i % 2 ? 0.86 : 1;
      const works = soft((k - 0.8) / 0.2) * this.grips;
      let was = 0;
      joints.forEach((g, j) => {
        // the shoulder first, the hand last
        const u = soft((k * 1.25 - j * 0.1) / 1.05) * low;
        const shiver =
          works *
          [1.2, 2.6, 5][j] *
          Math.sin(this.t * (9 + 3 * j) + i * 2.1 + j);
        const deg = FOLDED[j] + (DOWN[j] - FOLDED[j]) * u + shiver;
        g.rotation.z = (deg - was) * RAD;
        was = deg;
      });
      const wide = 34 * (1 - k) * 0.2 + 26 * soft(k / 0.7) * (1 - works * 0.8);
      for (const c of claws) c.rotation.z = wide * RAD;
    });
  }

  /** Where the hands of the crane are, in the page. */
  hands() {
    return this.boughs.map(({ tip }) => tip.getWorldPosition(new V()));
  }

  // ---- the reactor

  reactor() {
    const { hall, m } = this;
    const [x, y, z] = m.core;
    const o = (this.core = new THREE.Group());
    o.position.copy(at(x, y, z));
    this.group.add(o);
    const { world } = hall;
    const burn = new THREE.ShaderMaterial({
      vertexShader: CORE_V,
      fragmentShader: CORE_F,
      uniforms: {
        time: world.u.time,
        k: this.power,
        mid: { value: hall.place(x, y, z) },
        clip: world.u.clip,
        low: hall.u.low,
      },
      toneMapped: false,
    });
    this.crystal = this.mesh("crystal", burn, o);
    this.shards = new THREE.Group();
    o.add(this.shards);
    for (let k = 0; k < 9; k++) {
      const a = (Math.PI * 2 * k) / 9 + 0.3 * (k % 2);
      const r = 0.5 + 0.05 * (k % 3);
      const s = this.mesh("shard", burn, this.shards);
      s.position.set(
        Math.cos(a) * r,
        -1 + 2 * (((k * 4) % 9) / 8),
        Math.sin(a) * r,
      );
      s.scale.setScalar(0.8 + 0.26 * (k % 3));
      s.userData = { y: s.position.y, a: k * 1.9 };
    }
    const metal = this.stuff(x, y + 1.2, z, { power: 1.2, gain: 1.9 });
    this.rings = [
      ["ringS", -0.87, 0.1, 0.5],
      ["ringL", 0, -0.16, -0.34],
      ["ringS", 0.87, 0.12, 0.42],
    ].map(([name, up, tilt, speed]) => {
      const g = new THREE.Group();
      g.position.y = up;
      g.rotation.set(tilt, 0, tilt * 0.8);
      o.add(g);
      return { m: this.mesh(name, metal, g), g, speed, tilt };
    });
    this.halo = this.mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        vertexShader: HALO_V,
        fragmentShader: HALO_F,
        uniforms: {
          tone: { value: new V(1, 0.03, 0.035) },
          k: { value: 0.3 },
          size: { value: 2.1 },
        },
        ...adds,
      }),
      o,
    );
    this.halo.renderOrder = 6;
    /** Its light on him. */
    this.glow = {
      at: hall.place(x, y + 0.6, 1.9),
      tone: new V(1, 0.05, 0.06),
      k: 0,
    };
    hall.light.glows.push(this.glow);
    /** The lamps over the platform: they show him from the front. */
    this.lamp = {
      at: hall.place(0.7, this.mid.y + 3.1, 3.3),
      tone: new V(0.92, 1, 1.12),
      k: 0,
    };
    hall.light.glows.push(this.lamp);
  }

  // ---- the shaft: eight blades close it like an eye, and light falls through

  shaft() {
    const { hall, m } = this;
    const { z } = m.shaft;
    const g = new THREE.BufferGeometry();
    this.blades = new THREE.BufferAttribute(new Float32Array(8 * 8 * 3), 3);
    g.setAttribute("position", this.blades);
    const index = [];
    for (let k = 0; k < 8; k++)
      for (const f of [
        [0, 1, 2, 3],
        [7, 6, 5, 4],
        [0, 4, 5, 1],
        [1, 5, 6, 2],
        [2, 6, 7, 3],
        [3, 7, 4, 0],
      ]) {
        const [a, b, c, d] = f.map((v) => k * 8 + v);
        index.push(a, b, c, a, c, d);
      }
    g.setIndex(index);
    const n = 64;
    const paint = new Uint8Array(n * 4);
    const up = new Int8Array(n * 4);
    for (let i = 0; i < n; i++) {
      paint.set([108, 109, 114, 108], i * 4);
      up.set([0, -127, 0, 0], i * 4);
    }
    g.setAttribute("color", new THREE.BufferAttribute(paint, 4, true));
    g.setAttribute("normal", new THREE.BufferAttribute(up, 4, true));
    this.lid = this.mesh(g, this.stuff(0, this.mid.y, 5, { gain: 2 }));
    this.lid.material.side = THREE.DoubleSide;
    this.lid.position.copy(at(0, this.mid.y, z));
    const tube = new THREE.CylinderGeometry(1.7, 2.35, z - 0.35, 40, 1, true);
    tube.translate(0, (z + 0.35) / 2, 0);
    this.fall = this.mesh(
      tube,
      new THREE.ShaderMaterial({
        vertexShader: FALL_V,
        fragmentShader: FALL_F,
        uniforms: { k: { value: 0 }, time: hall.world.u.time },
        ...adds,
      }),
    );
    this.fall.position.copy(at(0, this.mid.y, 0));
    this.fall.renderOrder = 6;
    this.eye(0);
  }

  eye(k) {
    const { r } = this.m.shaft;
    const a = this.blades.array;
    const open = 0.06 + 0.92 * soft(k);
    const r0 = 2.02 * open;
    for (let i = 0; i < 8; i++) {
      // on the way it turns a little, as an eye does
      const t = 45 * i * RAD + 0.55 * (1 - open);
      const s = 45 * i * RAD;
      const at4 = [
        [r0, t],
        [r, s - 0.05],
        [r, s + 0.78],
        [r0 * 1.02 + 0.1, t + 0.62],
      ];
      for (const h of [0, 1])
        at4.forEach(([q, b], j) =>
          a.set(
            [q * Math.sin(b), 0.012 * h + 0.004 * i, -q * Math.cos(b)],
            (i * 8 + h * 4 + j) * 3,
          ),
        );
    }
    this.blades.needsUpdate = true;
    this.fall.material.uniforms.k.value = soft(k) * 1.15;
    this.fall.visible = k > 0.01;
  }

  // ---- behind glass: the suits; in the rack: the swords

  exhibits(file) {
    const { hall, m } = this;
    const { parts } = unfold(file, { ...painted("oni"), z: FIGURE });
    const shapes = Object.fromEntries(parts.map((p) => [p.id, shape(p)]));
    const stuff = (x, y, z, up, more = {}) => {
      const p = hall.place(x, y, z);
      const still = hall.light.still(p.x, p.y, p.z);
      const amb = still.amb.value.map((v) => v.clone());
      amb[2].add(new V(1, 1.12, 1.24).multiplyScalar(up));
      for (const i of [0, 1, 4, 5])
        amb[i].add(new V(0.9, 1, 1.12).multiplyScalar(up * 0.36));
      amb[3].add(new V(0.5, 0.012, 0.016).multiplyScalar(up * 0.4));
      const u = {
        ...still,
        amb: { value: amb },
        slide: { value: new M4() },
        cut: { value: new THREE.Vector4(0, 1, 0, 0) },
        side: { value: 0 },
        heat: { value: 0 },
        hurt: { value: 0 },
        fade: { value: 0 },
        tone: { value: new V(1, 0.02, 0.03) },
        gain: { value: 1.5 },
        power: { value: 0.7 },
        ...more,
      };
      return { u, material: hall.material(S.foeV, S.foeF, u) };
    };
    /** The suits by name, and the swords: { u, mesh, there, spot }. */
    this.suits = {};
    this.swords = {};
    for (const [deg, was] of m.cases) {
      const name = was === "wings" ? "knife" : was;
      const a = deg * RAD;
      const [x, y] = [
        m.caseR * Math.sin(a),
        this.mid.y + m.caseR * Math.cos(a),
      ];
      const { u, material } = stuff(x, y, 1.4, 1.5);
      const mesh = this.mesh(shapes[name], material);
      mesh.position.copy(at(x, y, m.caseZ));
      // it looks at the platform
      mesh.rotation.y = -a;
      this.suits[name] = this.shown({ name, u, mesh, a, x, y, r: 1.12 });
    }
    for (const [name, x, y, z] of m.rack) {
      const { u, material } = stuff(x - 0.4, y, 1.3, 1.1, {
        gain: { value: 1.7 },
      });
      const mesh = this.mesh(shapes[name], material);
      mesh.position.copy(at(x, y, z));
      this.swords[name] = this.shown({
        name,
        u,
        mesh,
        a: 90 * RAD,
        x,
        y,
        r: 0.42,
      });
    }
  }

  // what marks the one he has chosen: a ring of light round its foot
  shown(e) {
    const { r } = e;
    const ring = new THREE.RingGeometry(r, r + 0.035, 72);
    ring.rotateX(-Math.PI / 2);
    e.mark = this.mesh(
      ring,
      new THREE.ShaderMaterial({
        vertexShader:
          "void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        fragmentShader:
          "uniform float k; void main() { gl_FragColor = vec4(vec3(2.4, .03, .05) * k, 1.); }",
        uniforms: { k: { value: 0 } },
        ...adds,
      }),
    );
    const x = r < 1 ? e.x - 0.95 : e.x;
    e.mark.position.copy(at(x, e.y, 0.008));
    if (r < 1) e.mark.scale.set(0.8, 1, 1);
    Object.assign(e, { fade: 0, gone: false, k: 0, chosen: false });
    return e;
  }

  /** Where he stands to choose it, and where what it's called is to be seen. */
  spot(e, far = e.r < 1 ? 1.35 : 1.72) {
    const [s, c] = [Math.sin(e.a), Math.cos(e.a)];
    const high = e.r < 1 ? 1.5 : 1.45;
    const { hall } = this;
    return {
      at: hall.place(e.x - s * far, e.y - c * far, 1.1),
      top: hall.place(
        e.x - s * (e.r < 1 ? 0.55 : 1.0),
        e.y - c * (e.r < 1 ? 0.55 : 1.0),
        high,
      ),
    };
  }

  /** Which suit and which sword he has chosen, and whether he wears them. */
  choose({ suit, sword, worn }) {
    /** What they are called. */
    this.chosen = { suit: NAMES[suit], sword: NAMES[sword] };
    for (const [set, name] of [
      [this.suits, suit],
      [this.swords, sword],
    ])
      for (const e of Object.values(set)) {
        e.chosen = e.name === name;
        e.gone = e.chosen && worn;
      }
  }

  /** How loud the reactor burns where he is, 0 to 1. */
  get burns() {
    return (0.55 + 0.75 * this.power.value) / (1 + (this.far / 5) ** 2);
  }

  /** Once a frame. p: where he is */
  update(t, dt, p) {
    this.t += dt;
    this.far = this.glow.at.distanceTo(p);
    this.surge *= Math.exp(-dt * 1.5);
    const beat = 0.5 + 0.5 * Math.sin(this.t * 1.7);
    this.power.value = 0.42 + 0.2 * beat + this.surge;
    const { core, crystal, shards, rings, halo, glow } = this;
    const fast = 1 + this.surge * 5;
    crystal.rotation.y += dt * 0.35 * fast;
    core.position.y = this.m.core[2] + 0.035 * Math.sin(this.t * 0.9);
    shards.rotation.y -= dt * 0.22 * fast;
    for (const s of shards.children) {
      s.position.y =
        s.userData.y + 0.05 * Math.sin(this.t * 0.8 + s.userData.a);
      s.rotation.x = 0.4 * Math.sin(this.t * 0.5 + s.userData.a);
    }
    for (const { m, g, speed, tilt } of rings) {
      m.rotation.y += dt * speed * fast;
      g.rotation.x = tilt * (1 + 0.6 * Math.sin(this.t * 0.4 + speed * 9));
    }
    halo.material.uniforms.k.value = 0.16 + 0.07 * beat + 0.55 * this.surge;
    halo.material.uniforms.size.value = 2.1 + 1.6 * Math.min(1, this.surge);
    glow.k = 0.5 + 0.9 * this.surge;
    const off = Math.hypot(p.x - this.stand.x, p.z - this.stand.z);
    this.lamp.k = 3.2 * soft((3.4 - off) / 1.6);
    this.bend(dt);
    const was = this.open;
    this.open += clamp(this.openTo - this.open, -dt / 0.9, dt / 0.42);
    if (was !== this.open) this.eye(this.open);
    for (const set of [this.suits, this.swords])
      for (const e of Object.values(set)) {
        // a suit he wears isn't behind its glass any more
        const to = e.gone ? 1 : 0;
        if (e.fade !== to) {
          e.fade = clamp(e.fade + (dt / 0.9) * Math.sign(to - e.fade), 0, 1);
          e.u.fade.value = e.fade;
          e.mesh.visible = e.fade < 1;
        }
        e.k += ((e.chosen ? 1 : 0) - e.k) * (1 - Math.exp(-dt * 6));
        e.mark.material.uniforms.k.value = e.k * (0.65 + 0.35 * beat);
        e.mark.visible = e.k > 0.01;
        e.u.power.value = 0.45 + 0.5 * e.k;
      }
    this.range.update(t, dt, p);
  }

  dispose() {
    this.range.dispose();
    this.group.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      o.material.dispose();
    });
  }
}
