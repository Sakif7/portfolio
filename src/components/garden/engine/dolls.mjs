// Men of straw to practise on. They rock when a shot meets them, come apart
// when it is too much for them or when a sword goes through, and after a while
// there is a fresh one on the same post.
import * as THREE from "three";
import { lay, sweep } from "./cutting.mjs";
import { between } from "./games/flair.mjs";
import { slice, solid, straw } from "./games/straw.mjs";
import { SUN_COLOR } from "./him.mjs";
import * as S from "./shaders.mjs";
import { Shapes } from "./shapes.mjs";
import { Tumble } from "./tumble.mjs";
import { upright } from "./upright.mjs";

const { Vector3: V, Quaternion: Q } = THREE;
const UP = new V(0, 1, 0);
const WOOD = [0.085, 0.052, 0.03];
/** The straw that flies off. */
export const CHAFF = [
  [0.5, 0.37, 0.17],
  [0.66, 0.52, 0.29],
  [0.36, 0.26, 0.11],
];
/** How thick he is round his middle, and from where to where he goes. */
const WIDE = 0.2;
const LOW = 0.62;
const HIGH = 1.72;
/** So many shots out of the palm he bears. */
const BEARS = 3;
/** Seconds until there is a fresh one. */
const AGAIN = 14;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const wild = (x) => (Math.random() * 2 - 1) * x;

export class Dolls {
  /**
   * @param spots  where they stand and which way they look: [x, y, degrees],
   *               in Blender axes
   * @param tell   called with "hit", "burst", "cut", "knock" and "fresh"
   */
  constructor(world, light, ground, spots, tell) {
    Object.assign(this, { world, ground, tell });
    this.group = new THREE.Group();
    world.scene.add(this.group);
    const { parts, hat } = straw();
    this.stock = { parts, body: solid(parts), hat: solid([hat]) };
    this.shade = this.shadow();
    this.list = spots.map(([x, y, deg]) => this.stand(x, y, deg, light));
    this.loose = [];
    this.last = [0, 1].map(() => ({ at: [new V(), new V()], on: false }));
  }

  shadow() {
    return new THREE.ShaderMaterial({
      vertexShader: `varying vec2 q; void main() { q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      // his feet are narrow, his arms and his hat wide
      fragmentShader: `uniform float k; varying vec2 q; void main() { float x = abs(q.x * 2. - 1.), y = q.y, w = mix(.09, .42, smoothstep(.30, .42, y)); w = max(w, .98 * smoothstep(.66, .69, y) * smoothstep(.79, .75, y)); w = max(w * smoothstep(1., .985, y), .60 * smoothstep(.90, .915, y) * smoothstep(1., .93, y)); float a = smoothstep(w, w * .72, x) * mix(.62, .40, y) * k; gl_FragColor = vec4(mix(vec3(1.), vec3(.34, .38, .46), a), 1.); }`,
      uniforms: { k: { value: 1 } },
      blending: THREE.CustomBlending,
      blendSrc: THREE.DstColorFactor,
      blendDst: THREE.ZeroFactor,
      depthWrite: false,
      transparent: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
  }

  mesh(g, material, into = this.group) {
    const m = new THREE.Mesh(g, material);
    m.layers.set(1);
    m.frustumCulled = false;
    into.add(m);
    return m;
  }

  stand(x, y, deg, light) {
    const { ground } = this;
    const at = new V(x, ground.height(x, -y), -y);
    const sun = light.sunAt(x, at.y + 0.9, -y);
    const material = this.world.material(S.liveV, S.liveF, {
      ...light.still(x, at.y + 0.9, -y),
      sunC: { value: new V(...SUN_COLOR).multiplyScalar(7.5 / Math.PI) },
      gain: { value: 1 },
      glow: { value: 0 },
    });
    // what stands, turned to where he looks; it rocks round its foot
    const root = new THREE.Group();
    root.position.copy(at);
    this.group.add(root);
    const s = new Shapes();
    s.box([0, 0.035, 0], [0.62, 0.07, 0.085], WOOD);
    s.box([0, 0.034, 0], [0.085, 0.068, 0.62], WOOD);
    const foot = this.mesh(s.done(), material);
    foot.position.copy(at);
    const turn = new Q().setFromAxisAngle(UP, (deg * Math.PI) / 180);
    foot.quaternion.copy(turn);
    const post = { x: at.x, z: at.z, r: 0.24, on: true };
    ground.posts.push(post);
    const shade = this.mesh(
      new THREE.PlaneGeometry(1, 1, 1, 10),
      this.shade.clone(),
    );
    shade.renderOrder = 2;
    lay(shade, at, HIGH, ground, 1.12);
    const d = { at, turn, root, material, foot, post, shade, sun };
    this.fresh(d);
    return d;
  }

  /** A new one on the same post. */
  fresh(d) {
    this.strip(d);
    const { parts, body, hat } = this.stock;
    Object.assign(d, {
      parts,
      top: HIGH,
      bears: BEARS,
      gone: 0,
      hit: false,
      // how far it leans to x and z, and how fast that changes
      lean: { x: 0, z: 0, u: 0, w: 0 },
    });
    d.body = this.put(d, body, true);
    d.hat = this.put(d, hat, true);
    d.post.on = true;
    d.shade.visible = true;
  }

  put(d, { g, mid }, shared = false) {
    const m = this.mesh(g, d.material, d.root);
    m.position.copy(mid);
    m.userData.shared = shared;
    return m;
  }

  // a corner may be burnt: then the shape is this one's own
  own(m) {
    if (!m.userData.shared) return m.geometry;
    m.geometry = m.geometry.clone();
    m.userData.shared = false;
    return m.geometry;
  }

  drop(m) {
    m.removeFromParent();
    if (!m.userData.shared) m.geometry.dispose();
  }

  strip(d) {
    for (const m of [d.body, d.hat]) if (m) this.drop(m);
    d.body = d.hat = null;
  }

  // ---- a shot

  /** Where one may aim at them. */
  near() {
    return this.list
      .filter((d) => d.top > 1.2)
      .map((d) => ({ at: d.at.clone().add(new V(0, 1.18, 0)), r: 0.22 }));
  }

  /** Does a line meet one? wide: how thick the line is. */
  meet(d, from, way, far, wide) {
    if (d.top < LOW) return null;
    const m = upright(d.at, WIDE, from, way, far, wide);
    if (!m) return null;
    const y = m.y - d.at.y;
    if (y < LOW - wide || y > d.top + wide) return null;
    const at = from.clone().addScaledVector(way, m.far);
    return {
      key: d,
      far: m.far,
      at,
      n: way.clone().negate(),
      what: "straw",
      hit: (w, k) => this.shot(d, at, w, k),
    };
  }

  shot(d, at, way, k) {
    d.bears -= k > 1.4 ? BEARS : 1;
    const y = at.y - d.at.y;
    if (d.bears <= 0) {
      this.burst(d, y, way, k);
      return;
    }
    // it rocks back, the more the higher it was hit
    const turn = 2.7 * k * clamp(y / 1.2, 0.5, 1.3);
    d.lean.u += way.x * turn;
    d.lean.w += way.z * turn;
    this.burn(d, at, way);
    this.tell("hit", { at, way, k });
  }

  // a black place where it went in
  burn(d, at, way) {
    const m = d.body;
    const g = this.own(m);
    const { position: p, color: c } = g.attributes;
    d.root.updateMatrixWorld(true);
    const into = m.matrixWorld.clone().invert();
    const o = at.clone().applyMatrix4(into);
    const u = way.clone().transformDirection(into);
    const v = new V();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).sub(o);
      const along = v.dot(u);
      if (along > 0.16) continue; // not through to his back
      const r = v.addScaledVector(u, -along).length();
      const k = clamp((r - 0.05) / 0.11, 0.05, 1);
      if (k < 1) c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
    }
    c.needsUpdate = true;
  }

  // too much: what was above flies off in pieces
  burst(d, y, way, k) {
    const at = new V(0, clamp(y, LOW + 0.12, 1.36), 0);
    const back = d.turn.clone().invert();
    const dir = way.clone().applyQuaternion(back);
    const tilt = (a) => new V(wild(a), 1, wild(a)).normalize();
    // from the top down: head and shoulders, chest, and what is left
    const from = [at, new V(0, at.y + 0.3, 0)];
    if (k > 1.4) from.unshift(new V(0, Math.max(0.42, at.y - 0.34), 0));
    let rest = d.parts;
    const flies = [];
    for (const p of from.reverse()) {
      if (p.y > 1.52) continue;
      const [front, left] = slice(rest, p, tilt(0.5));
      if (front.length) flies.push(front);
      rest = left;
    }
    this.keep(d, rest, from.at(-1).y);
    const hat = d.hat;
    if (hat) this.fly(d, hat, dir, { fast: 1.6 * k, up: 3.4, spin: 9 });
    d.hat = null;
    for (const [i, list] of flies.entries())
      this.fly(d, this.put(d, solid(list)), dir, {
        fast: (1.9 + 0.7 * i) * k,
        up: 1.7 + 0.5 * k,
        spin: 6,
      });
    this.tell("burst", { at: d.at.clone().add(at), way, k });
  }

  // what is left on the post
  keep(d, parts, top) {
    if (d.body) this.drop(d.body);
    d.parts = parts;
    d.top = top;
    d.body = parts.length ? this.put(d, solid(parts)) : null;
    d.post.on = top > 0.5;
    d.shade.visible = top > 1;
  }

  // a piece on its own; way: in his own axes
  fly(d, m, way, { fast, up, spin }) {
    d.root.updateMatrixWorld(true);
    const at = new V();
    const turn = new Q();
    m.matrixWorld.decompose(at, turn, new V());
    this.group.add(m);
    m.position.copy(at);
    m.quaternion.copy(turn);
    const { boundingBox: b } = (m.geometry.computeBoundingBox(), m.geometry);
    const half = b.getSize(new V()).multiplyScalar(0.36).toArray();
    const v = way
      .clone()
      .applyQuaternion(d.turn)
      .multiplyScalar(fast)
      .add(new V(wild(0.8), up * (0.7 + Math.random() * 0.5), wild(0.8)));
    const w = new V(wild(spin), wild(spin), wild(spin));
    this.loose.push({ m, d, body: new Tumble(half, at, turn, v, w), t: 0 });
  }

  // ---- the sword

  // did the edge go through one on its way from the last frame to this one?
  pass([a0, b0], [a1, b1]) {
    for (const d of this.list) {
      if (d.hit || d.top < 0.7) continue;
      let near = Infinity;
      const mid = new V();
      const q = new V();
      for (let i = 0; i <= 6; i++) {
        const [a, b] = between(a0, b0, a1, b1, i / 6);
        for (let k = 0; k <= 10; k++) {
          q.lerpVectors(a, b, k / 10);
          const far = Math.hypot(q.x - d.at.x, q.z - d.at.z);
          if (far < near) {
            near = far;
            mid.copy(q);
          }
        }
      }
      const y = mid.y - d.at.y;
      if (near > 0.1 || y < 0.5 || y > d.top + 0.06) continue;
      d.hit = true;
      const along = new V().subVectors(b1, a1).normalize();
      const moved = new V().subVectors(b1, b0).normalize();
      const n = new V().crossVectors(along, moved);
      if (n.lengthSq() < 0.05) continue;
      n.normalize();
      if (n.y < 0) n.negate();
      this.cut(d, mid, n, moved, along);
    }
  }

  /** Cut from afar: see Cutting. */
  cleave(high, n, way, side) {
    const met = [];
    for (const d of this.list) {
      const y = d.top > 0.7 ? high(d.at) : null;
      if (y === null || y - d.at.y < 0.45) continue;
      const at = new V(d.at.x, Math.min(y, d.at.y + d.top - 0.12), d.at.z);
      this.cut(d, at, n, way, side);
      met.push(at);
    }
    return met;
  }

  /** Cut several times at once: see Targets. */
  mince(near, across, some) {
    return this.list
      .filter((d) => near(d) && d.top > 0.9)
      .flatMap((d) =>
        [1.42, 1.12, 0.8].map((k) => {
          const y = k + (Math.random() - 0.5) * 0.12;
          const at = new V(d.at.x, d.at.y + y, d.at.z);
          return {
            y,
            act: () =>
              y < d.top - 0.05 && this.cut(d, at, across(), some(), some()),
          };
        }),
      );
  }

  cut(d, at, n, moved, along) {
    const back = d.turn.clone().invert();
    const p = at.clone().sub(d.at).applyQuaternion(back);
    const [front, rest] = slice(d.parts, p, n.clone().applyQuaternion(back));
    if (!front.length || !rest.length) return;
    this.keep(d, rest, Math.min(d.top, p.y));
    const off = moved.clone().setY(0).applyQuaternion(back);
    this.fly(d, this.put(d, solid(front)), off, {
      fast: 0.9,
      up: 0.5,
      spin: 1.6,
    });
    if (d.hat) this.fly(d, d.hat, off, { fast: 0.7, up: 2, spin: 5 });
    d.hat = null;
    this.tell("cut", { at, n, along });
  }

  // ---- once a frame

  /**
   * @param edges  what cuts, each from root to tip in the world, or null
   * @param him    where he is
   */
  update(dt, edges, him) {
    if (!edges.some(Boolean)) for (const d of this.list) d.hit = false;
    sweep(this.last, edges, (from, to) => this.pass(from, to));
    const floor = (x, z) => Math.max(this.ground.height(x, z), -0.6);
    for (const d of this.list) {
      this.rock(d, dt);
      if (d.top > HIGH - 0.01) continue;
      const near = Math.hypot(him.x - d.at.x, him.z - d.at.z) < 1.3;
      if (near && d.gone < AGAIN) continue;
      d.gone += dt;
      if (d.gone < AGAIN) continue;
      for (const q of this.loose) if (q.d === d) q.end ??= q.t + 0.4;
      this.fresh(d);
      d.grown = 0;
      this.tell("fresh", { at: d.at });
    }
    this.loose = this.loose.filter((q) => {
      q.t += dt;
      q.body.step(dt, floor, (hard) => this.tell("knock", { hard }));
      q.m.position.copy(q.body.at);
      q.m.quaternion.copy(q.body.turn);
      if (q.end === undefined) return true;
      q.m.scale.setScalar(Math.max(0.01, (q.end - q.t) / 0.4));
      if (q.t < q.end) return true;
      this.drop(q.m);
      return false;
    });
  }

  // on his post he rocks back, forth, and stands
  rock(d, dt) {
    const l = d.lean;
    for (let i = 0; i < 2; i++) {
      const t = dt / 2;
      l.u += (-150 * l.x - 7 * l.u) * t;
      l.w += (-150 * l.z - 7 * l.w) * t;
      l.x += l.u * t;
      l.z += l.w * t;
    }
    const far = Math.hypot(l.x, l.z);
    d.root.quaternion.copy(d.turn);
    if (far > 1e-4)
      d.root.quaternion.premultiply(
        new Q().setFromAxisAngle(
          new V(l.z / far, 0, -l.x / far),
          Math.min(far, 0.6),
        ),
      );
    if (d.grown === undefined) return;
    // a fresh one comes up a little too far, and settles
    d.grown += dt;
    const x = d.grown / 0.6;
    d.root.scale.y =
      x < 1 ? Math.max(0.01, 1 - Math.cos(x * 4.4) * (1 - x) ** 2) : 1;
    if (x >= 1) d.grown = undefined;
  }

  /** In the evening the sun throws no shadow. */
  dusk(eve) {
    if (eve === this.eve) return;
    this.eve = eve;
    for (const d of this.list)
      d.shade.material.uniforms.k.value = Math.min(1, d.sun * 1.4) * (1 - eve);
  }

  dispose() {
    this.group.removeFromParent();
    for (const d of this.list) {
      this.strip(d);
      d.foot.geometry.dispose();
      d.shade.geometry.dispose();
      d.shade.material.dispose();
      d.material.dispose();
    }
    for (const q of this.loose) this.drop(q.m);
    this.shade.dispose();
    this.stock.body.g.dispose();
    this.stock.hat.g.dispose();
  }
}
