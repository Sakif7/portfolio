// The cutting yard: eight poles of fresh bamboo in a ring. The sword cuts them
// where it really passes, at the angle it really has, and the pieces fall.
import * as THREE from "three";
import { between } from "./games/flair.mjs";
import * as S from "./shaders.mjs";
import { Shapes } from "./shapes.mjs";
import { SUN, SUN_COLOR } from "./him.mjs";
import { upright } from "./upright.mjs";

const { Vector3: V } = THREE;
const R = 0.04;
const TALL = 1.42;
const FOOT = 0.09; // the pole stands on a peg this high
const SIDES = 12;
/** So long cut bamboo stays as it is, in seconds. */
const AGAIN = 16;
const GREEN = [0.085, 0.15, 0.03];
const RING = [0.27, 0.3, 0.13];
const INSIDE = [0.46, 0.42, 0.22];
const BURNT = [0.022, 0.016, 0.01];
const BROWN = [0.09, 0.085, 0.028];

/** The end of a pole that was shot through: long splinters. seed: any number. */
function torn(seed, t) {
  const k = Math.round((t / (Math.PI * 2)) * SIDES) % SIDES;
  const x = Math.sin(k * 127.1 + seed * 311.7) * 43758.5;
  return (x - Math.floor(x) - 0.4) * 0.15;
}

/**
 * A length of bamboo, standing at its own foot. low, high: how it ends there:
 * null for straight, the direction of a slanted cut, or { torn: a number }.
 */
export function pole(from, to, low, high, nodes) {
  const s = new Shapes();
  const tilt = (cut, t) => {
    if (!cut) return 0;
    if (cut.torn) return torn(cut.torn, t);
    return (
      (-(cut.x * Math.cos(t) + cut.z * Math.sin(t)) /
        Math.max(0.35, Math.abs(cut.y))) *
      Math.sign(cut.y || 1) *
      R
    );
  };
  // a shot leaves the end black, and brown a little way on
  const rings = low?.torn
    ? [
        [R, 0, BURNT],
        [R, 0.075, BROWN],
      ]
    : [[R, 0]];
  for (const n of nodes) {
    const y = n - from;
    if (y < (low?.torn ? 0.1 : 0.05)) continue;
    if (y > to - from - (high?.torn ? 0.1 : 0.05)) continue;
    rings.push(
      [R, y - 0.016],
      [R * 1.13, y - 0.004, RING],
      [R * 1.13, y + 0.003, RING],
      [R * 0.985, y + 0.014, [0.13, 0.19, 0.06]],
    );
  }
  if (high?.torn)
    rings.push([R, to - from - 0.075, BROWN], [R, to - from, BURNT]);
  else rings.push([R, to - from]);
  const height = (j, t, y) =>
    j === 0 ? y + tilt(low, t) : j === rings.length - 1 ? y + tilt(high, t) : y;
  s.turn(rings, SIDES, GREEN, { height });
  // the wall of the tube, seen at both ends, and a little way into it
  for (const [cut, y, up] of [
    [low, 0, -1],
    [high, to - from, 1],
  ]) {
    const points = [];
    const faces = [];
    for (let k = 0; k <= SIDES; k++) {
      const t = (k / SIDES) * Math.PI * 2;
      const h = y + tilt(cut, t);
      points.push(
        [Math.cos(t) * R, h, Math.sin(t) * R],
        [Math.cos(t) * R * 0.72, h, Math.sin(t) * R * 0.72],
        [Math.cos(t) * R * 0.7, h - up * 0.09, Math.sin(t) * R * 0.7],
      );
      if (k < SIDES) {
        const o = k * 3;
        faces.push(
          [o, o + 1, o + 4],
          [o, o + 4, o + 3],
          [o + 1, o + 2, o + 5],
          [o + 1, o + 5, o + 4],
        );
      }
    }
    s.put(
      points,
      [0, up, 0],
      points.map((_, i) =>
        i % 3 === 2 ? [0.05, 0.045, 0.02] : cut?.torn ? BROWN : INSIDE,
      ),
      faces,
    );
  }
  return s.done();
}

/**
 * Calls pass(from, to) for every edge that cut a moment ago and still does.
 * last: { at, on } for each; edges: [root, tip] for each, or null.
 */
export function sweep(last, edges, pass) {
  last.forEach((l, i) => {
    const e = edges[i];
    if (e) {
      if (l.on) pass(l.at, e);
      l.at[0].copy(e[0]);
      l.at[1].copy(e[1]);
    }
    l.on = !!e;
  });
}

/** Lays a pole's shadow on the ground, away from the sun. */
export function lay(mesh, at, tall, ground, wide = 0.17) {
  const far = tall / Math.tan(Math.asin(SUN.y));
  const flat = Math.hypot(SUN.x, SUN.z);
  const dx = -SUN.x / flat;
  const dz = -SUN.z / flat;
  const pos = mesh.geometry.attributes.position;
  const uv = mesh.geometry.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const s = (uv.getX(i) - 0.5) * wide;
    const l = uv.getY(i) * far;
    const x = at.x + dx * l - dz * s;
    const z = at.z + dz * l + dx * s;
    pos.setXYZ(i, x, Math.max(ground.height(x, z), -0.1) + 0.012, z);
  }
  pos.needsUpdate = true;
}

export class Cutting {
  /**
   * @param spots  where the stands are, in Blender axes
   * @param tell   called with "cut" and "knock"
   */
  constructor(world, light, ground, spots, tell) {
    Object.assign(this, { world, light, ground, tell });
    this.group = new THREE.Group();
    world.scene.add(this.group);
    this.middle = new V();
    for (const [x, y, z] of spots) this.middle.add(new V(x, z, -y));
    this.middle.divideScalar(spots.length);
    const lit = light.still(this.middle.x, 0.7, this.middle.z, 0.8);
    this.material = world.material(S.liveV, S.liveF, {
      ...lit,
      sunC: { value: new V(...SUN_COLOR).multiplyScalar(7.5 / Math.PI) },
      gain: { value: 1 },
      glow: { value: 0 },
    });
    this.shade = this.shadeMaterial();
    this.poles = spots.map(([x, y, z], k) => {
      const at = new V(x, z, -y);
      const post = { x: at.x, z: at.z, r: 0.13, on: true };
      ground.posts.push(post);
      const nodes = [];
      for (
        let h = 0.1 + ((k * 0.37) % 0.2);
        h < TALL;
        h += 0.25 + ((k * 0.61 + h) % 0.05)
      )
        nodes.push(h);
      const p = {
        at,
        post,
        nodes,
        turn: k * 1.7,
        top: TALL,
        high: null,
        sun: light.sunAt(x, z + 0.7, -y),
      };
      this.stand(p);
      return p;
    });
    this.pieces = [];
    this.due = [];
    // where each edge was a moment ago: the sword's, and that of his arm
    this.last = [0, 1].map(() => ({ at: [new V(), new V()], on: false }));
    this.first = true;
  }

  shadeMaterial() {
    // a pole's shadow on the ground, darker near its foot
    return new THREE.ShaderMaterial({
      vertexShader: `varying vec2 q; void main() { q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform float k; varying vec2 q; void main() { float w = mix(.30, .95, q.y), a = smoothstep(1., 1. - w, abs(q.x * 2. - 1.)) * mix(.62, .22, q.y) * smoothstep(1., .96, q.y) * k; gl_FragColor = vec4(mix(vec3(1.), vec3(.34, .38, .46), a), 1.); }`,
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

  mesh(g, material = this.material) {
    const m = new THREE.Mesh(g, material);
    m.layers.set(1);
    m.frustumCulled = false;
    this.group.add(m);
    return m;
  }

  // a standing pole, from its foot up to where it was cut last
  stand(p) {
    if (p.mesh) {
      p.mesh.geometry.dispose();
      this.group.remove(p.mesh);
    }
    p.mesh = this.mesh(pole(0, p.top, null, p.high, p.nodes));
    p.mesh.position.set(p.at.x, p.at.y + FOOT, p.at.z);
    p.mesh.rotation.y = p.turn;
    if (!p.shadow) {
      p.shadow = this.mesh(
        new THREE.PlaneGeometry(1, 1, 1, 6),
        this.shade.clone(),
      );
      p.shadow.material.uniforms.k.value = Math.min(1, p.sun * 1.4);
      p.shadow.renderOrder = 2;
    }
    lay(p.shadow, p.at, p.top + FOOT, this.ground);
  }

  /** Out of the way while something else is played here; then fresh poles. */
  hide(on) {
    this.group.visible = !on;
    if (!on) {
      this.clear();
      this.renew();
    }
  }

  /** Fresh poles on every stand. */
  renew() {
    for (const p of this.poles) {
      Object.assign(p, { top: TALL, high: null, down: 0, grown: undefined });
      p.post.on = true;
      this.stand(p);
    }
  }

  /** The pole a cut should go to: near, and roughly where he looks. */
  aim(p, yaw) {
    let best = null;
    let score = 2.35;
    for (const q of this.poles) {
      const fresh = q.top > TALL - 0.02;
      if (q.top < 0.4) continue;
      const dx = q.at.x - p.x;
      const dz = q.at.z - p.z;
      const d = Math.hypot(dx, dz);
      const off = Math.abs(
        Math.atan2(
          Math.sin(Math.atan2(dx, dz) - yaw),
          Math.cos(Math.atan2(dx, dz) - yaw),
        ),
      );
      const s = d + off * 0.55 + (fresh ? 0 : 0.5);
      if (s < score) {
        score = s;
        best = q;
      }
    }
    return best;
  }

  /** Where one may aim at it. */
  near() {
    if (!this.group.visible) return [];
    return this.poles
      .filter((p) => p.top > 0.6)
      .map((p) => ({
        at: new V(p.at.x, p.at.y + FOOT + p.top * 0.68, p.at.z),
        r: 0.1,
      }));
  }

  /** Does a line meet a pole? wide: how thick the line is. */
  meet(p, from, way, far, wide) {
    if (!this.group.visible || p.top < 0.3) return null;
    const m = upright(p.at, R, from, way, far, wide);
    if (!m) return null;
    const { y } = m;
    const h = y - p.at.y - FOOT;
    if (h < 0.05 || h > p.top + wide) return null;
    return {
      key: p,
      far: m.far,
      at: new V(p.at.x, y, p.at.z),
      n: way.clone().negate(),
      what: "bamboo",
      hit: (w, k) => this.burst(p, y, w, k),
    };
  }

  clear() {
    for (const q of this.pieces) this.scrap(q);
    this.pieces = [];
  }

  /**
   * @param edges  what cuts, each from root to tip in the world, or null
   * @param later  what is cut stays as it is until the sword is home: drop()
   * @param him    where he is
   */
  update(dt, edges, later = false, him = null) {
    if (!this.group.visible) return;
    this.later = later;
    if (!later && this.due.length) this.drop();
    const { eve } = this.light;
    if (eve !== this.eve) {
      // without the sun the poles throw no shadow
      this.eve = eve;
      for (const p of this.poles)
        p.shadow.material.uniforms.k.value =
          Math.min(1, p.sun * 1.4) * (1 - eve);
    }
    if (!edges.some(Boolean)) for (const p of this.poles) p.hit = false;
    sweep(this.last, edges, (from, to) => this.pass(from, to));
    this.fall(dt);
    this.regrow(dt, him);
    this.grow(dt);
  }

  // did the edge go through a pole on its way from the last frame to this one?
  pass([a0, b0], [a1, b1]) {
    const way = [];
    for (let i = 0; i <= 8; i++) way.push(between(a0, b0, a1, b1, i / 8));
    for (const p of this.poles) {
      if (p.hit || p.top < 0.3) continue;
      let near = Infinity;
      let y = 0;
      for (const [a, b] of way)
        for (let k = 0; k <= 10; k++) {
          const q = new V().lerpVectors(a, b, k / 10);
          const d = Math.hypot(q.x - p.at.x, q.z - p.at.z);
          if (d < near) {
            near = d;
            y = q.y;
          }
        }
      const h = y - p.at.y - FOOT;
      if (near > R + 0.11 || h < 0.16 || h > p.top + 0.05) continue;
      const along = new V().subVectors(b1, a1).normalize();
      const moved = new V().subVectors(b1, b0).normalize();
      const n = new V().crossVectors(along, moved).normalize();
      if (n.y < 0) n.negate();
      // never flatter or steeper than a cut that looks like one
      n.y = Math.max(n.y, 0.5);
      n.normalize();
      p.hit = true;
      const cut = { p, h: Math.min(h, p.top - 0.1), n, moved, along };
      if (this.later) this.due.push(cut);
      else this.cut(p, cut.h, n, moved);
    }
  }

  /**
   * Cut from afar. high(at): how high the cut goes past there, or null; n: what
   * it lies across, way: where it goes. Returns where it went through.
   */
  cleave(high, n, way) {
    const met = [];
    if (!this.group.visible) return met;
    n = n.clone();
    n.y = Math.max(n.y, 0.5);
    n.normalize();
    for (const p of this.poles) {
      const y = p.top > 0.3 ? high(p.at) : null;
      if (y === null) continue;
      const h = Math.min(y - p.at.y - FOOT, p.top - 0.12);
      if (h < 0.14) continue;
      this.cut(p, h, n, way);
      met.push(new V(p.at.x, p.at.y + FOOT + h, p.at.z));
    }
    return met;
  }

  /** Cut several times at once: see Targets. */
  mince(near, across, some) {
    if (!this.group.visible) return [];
    return this.poles
      .filter((p) => near(p) && p.top > 0.45)
      .flatMap((p) =>
        [0.8, 0.52, 0.27].map((k) => {
          const h = p.top * (k + (Math.random() - 0.5) * 0.12);
          return {
            y: h,
            act: () => h < p.top - 0.06 && this.cut(p, h, across(), some()),
          };
        }),
      );
  }

  /** The sword is home: now everything falls, from the top down. */
  drop() {
    const list = this.due.sort((a, b) => b.h - a.h);
    this.due = [];
    for (const { p, h, n, moved, along } of list) {
      if (h > p.top - 0.06) continue;
      const at = new V(p.at.x, p.at.y + FOOT + h, p.at.z);
      const way = along.clone().addScaledVector(n, -along.dot(n)).normalize();
      this.cut(p, h, n, moved);
      this.tell("gleam", { at, way });
    }
  }

  cut(p, h, normal, moved) {
    p.hit = true;
    const local = normal.clone().applyAxisAngle(new V(0, 1, 0), -p.turn);
    const top = p.top;
    const high = p.high;
    const g = pole(h, top, local, high, p.nodes);
    p.top = h;
    p.high = local;
    this.stand(p);
    p.post.on = h > 0.5;
    // it slides down along the cut, pushed a little by the blade
    const v = new V(normal.x, 0, normal.z)
      .multiplyScalar(0.9)
      .addScaledVector(new V(moved.x, 0, moved.z), 0.5)
      .add(new V(0, 0.15, 0));
    this.piece(p, g, h, top, v, v.clone().multiplyScalar(0.35));
    this.tell("cut", { x: p.at.x, y: p.at.y + FOOT + h, z: p.at.z });
  }

  // what was a pole from one height to another comes off. v, w: how fast its
  // lower and its upper end go
  piece(p, g, from, to, v, w) {
    const a = new V(p.at.x, p.at.y + FOOT + from, p.at.z);
    const b = a.clone().add(new V(0, to - from, 0));
    this.pieces.push({
      mesh: this.mesh(g),
      l: to - from,
      turn: p.turn,
      a,
      b,
      a0: a.clone().addScaledVector(v, -1 / 120),
      b0: b.clone().addScaledVector(w, -1 / 120),
      age: 0,
      still: 0,
      knocks: 0,
    });
    if (this.pieces.length > 24) this.scrap(this.pieces.shift());
  }

  scrap(q) {
    this.group.remove(q.mesh);
    q.mesh.geometry.dispose();
  }

  /**
   * Shot through: its ends are torn, and what was above flies off; hit hard,
   * in several pieces.
   * @param y    how high, in the garden's axes
   * @param way  which way the shot goes
   * @param k    how hard: 1 out of the palm, 2 and more out of the cannon
   */
  burst(p, y, way, k) {
    const { top, high } = p;
    const h = Math.max(0.2, Math.min(top - 0.16, y - p.at.y - FOOT));
    const seed = () => ({ torn: 1 + Math.random() * 9 });
    p.hit = true;
    p.top = h - 0.03;
    p.high = seed();
    this.stand(p);
    p.post.on = p.top > 0.5;
    const from = [h + 0.03];
    if (k > 1.4)
      for (let x = h + 0.3; x < top - 0.2; x += 0.24 + Math.random() * 0.2)
        from.push(x);
    const wild = (x) => (Math.random() * 2 - 1) * x;
    from.forEach((low, i) => {
      const last = i === from.length - 1;
      const to = last ? top : from[i + 1] - 0.02;
      if (to - low < 0.1) return;
      const ends = [seed(), last ? high : seed()];
      const v = way.clone().multiplyScalar(last ? 2.6 * k : 3.1 * k);
      v.add(new V(wild(0.5 * k), 0.5 * k + wild(0.4), wild(0.5 * k)));
      // hit from below the upper end stays behind, and it turns over
      const w = v.clone().multiplyScalar(k > 1.4 ? 0.5 + wild(0.3) : 0.12);
      this.piece(p, pole(low, to, ...ends, p.nodes), low, to, v, w);
    });
    this.tell("burst", { x: p.at.x, y, z: p.at.z, way, k });
  }

  // Bamboo that was cut stands there again after a while, unless he is close by
  // or still at it; what lies about goes with it.
  regrow(dt, him) {
    const cut = this.poles.filter((p) => p.top < TALL - 0.02);
    for (const p of cut) {
      const near = him && Math.hypot(him.x - p.at.x, him.z - p.at.z) < 1.1;
      p.down = near || p.hit ? 0 : (p.down ?? 0) + dt;
    }
    if (!cut.length || cut.some((p) => p.down < AGAIN)) return;
    for (const p of cut) {
      Object.assign(p, { top: TALL, high: null, down: 0, grown: 0 });
      this.stand(p);
      p.mesh.scale.y = 0.01;
    }
    for (const q of this.pieces) q.gone = 0;
    this.tell("fresh");
  }

  // it comes up out of its stand a little too far, and settles
  grow(dt) {
    for (const p of this.poles) {
      if (p.grown === undefined) continue;
      p.grown += dt;
      const x = p.grown / 0.55;
      p.mesh.scale.y =
        x < 1 ? Math.max(0.01, 1 - Math.cos(x * 4.2) * (1 - x) ** 2) : 1;
      if (x < 1) continue;
      p.grown = undefined;
      p.post.on = true;
    }
    if (!this.pieces.some((q) => q.gone !== undefined)) return;
    this.pieces = this.pieces.filter((q) => {
      if (q.gone === undefined) return true;
      q.gone += dt;
      q.mesh.scale.setScalar(Math.max(0.01, 1 - q.gone / 0.4));
      if (q.gone < 0.4) return true;
      this.scrap(q);
      return false;
    });
  }

  // a falling piece is two weighted ends held apart
  fall(dt) {
    const up = new V(0, 1, 0);
    const axis = new V();
    const spin = new THREE.Quaternion();
    for (const q of this.pieces) {
      if (q.still > 0.6 && !this.first) continue;
      const n = Math.max(1, Math.round(Math.min(dt, 0.05) * 120));
      for (let s = 0; s < n; s++) {
        for (const [e, o] of [
          [q.a, q.a0],
          [q.b, q.b0],
        ]) {
          const x = e.x;
          const y = e.y;
          const z = e.z;
          e.x += (e.x - o.x) * 0.998;
          e.y += (e.y - o.y) * 0.998 - 9.8 / 14400;
          e.z += (e.z - o.z) * 0.998;
          o.set(x, y, z);
        }
        for (let k = 0; k < 3; k++) {
          axis.subVectors(q.b, q.a);
          const l = axis.length() || 1e-5;
          axis.multiplyScalar(((l - q.l) / l) * 0.5);
          q.a.add(axis);
          q.b.sub(axis);
          for (const [e, o] of [
            [q.a, q.a0],
            [q.b, q.b0],
          ]) {
            const floor = Math.max(this.ground.height(e.x, e.z), -0.6) + R;
            if (e.y < floor) {
              const hit = o.y - e.y;
              if (hit > 0.006 && q.knocks < 5) {
                q.knocks++;
                this.tell("knock", { hard: Math.min(1, hit * 45) });
              }
              e.y = floor;
              o.y = e.y + Math.max(0, hit) * -0.22;
              o.x += (e.x - o.x) * 0.34;
              o.z += (e.z - o.z) * 0.34;
            }
          }
        }
      }
      const moving = q.a.distanceTo(q.a0) + q.b.distanceTo(q.b0);
      q.age += dt;
      q.still = moving < 0.0006 ? q.still + dt : 0;
      axis.subVectors(q.b, q.a).normalize();
      q.mesh.position.copy(q.a);
      q.mesh.quaternion
        .setFromUnitVectors(up, axis)
        .multiply(spin.setFromAxisAngle(up, q.turn));
    }
    this.first = false;
  }

  dispose() {
    this.world.scene.remove(this.group);
    this.group.traverse((o) => {
      o.geometry?.dispose();
      if (o.material && o.material !== this.material) o.material.dispose();
    });
    this.material.dispose();
    this.shade.dispose();
  }
}
