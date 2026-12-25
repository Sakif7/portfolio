// The cutting yard: eight poles of fresh bamboo in a ring. The sword cuts them
// where it really passes, at the angle it really has, and the pieces fall.
import * as THREE from "three";
import * as S from "./shaders.mjs";
import { Shapes } from "./shapes.mjs";
import { SUN, SUN_COLOR } from "./him.mjs";

const { Vector3: V } = THREE;
const R = 0.04;
const TALL = 1.42;
const FOOT = 0.09; // the pole stands on a peg this high
const SIDES = 12;
const GREEN = [0.085, 0.15, 0.03];
const RING = [0.27, 0.3, 0.13];
const INSIDE = [0.46, 0.42, 0.22];

/** A length of bamboo between two slanted cuts, standing at its own foot. */
function pole(from, to, low, high, nodes) {
  const s = new Shapes();
  const tilt = (cut, t) =>
    cut
      ? (-(cut.x * Math.cos(t) + cut.z * Math.sin(t)) /
          Math.max(0.35, Math.abs(cut.y))) *
        Math.sign(cut.y || 1) *
        R
      : 0;
  const rings = [[R, 0]];
  for (const n of nodes) {
    const y = n - from;
    if (y < 0.05 || y > to - from - 0.05) continue;
    rings.push(
      [R, y - 0.016],
      [R * 1.13, y - 0.004, RING],
      [R * 1.13, y + 0.003, RING],
      [R * 0.985, y + 0.014, [0.13, 0.19, 0.06]],
    );
  }
  rings.push([R, to - from]);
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
      points.map((_, i) => (i % 3 === 2 ? [0.05, 0.045, 0.02] : INSIDE)),
      faces,
    );
  }
  return s.done();
}

export class Cutting {
  /**
   * @param spots  where the stands are, in Blender axes
   * @param tell   called with "cut", "knock" and when a round starts and ends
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
    this.round = null;
    this.last = [new V(), new V()];
    this.held = false;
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
    // laid out on the ground, away from the sun
    const far = (p.top + FOOT) / Math.tan(Math.asin(SUN.y));
    const flat = Math.hypot(SUN.x, SUN.z);
    const dx = -SUN.x / flat;
    const dz = -SUN.z / flat;
    const g = p.shadow.geometry;
    const pos = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const s = (uv.getX(i) - 0.5) * 0.17;
      const l = uv.getY(i) * far;
      const x = p.at.x + dx * l - dz * s;
      const z = p.at.z + dz * l + dx * s;
      pos.setXYZ(i, x, Math.max(this.ground.height(x, z), -0.1) + 0.012, z);
    }
    pos.needsUpdate = true;
  }

  /** Fresh poles on every stand. */
  renew() {
    for (const p of this.poles) {
      p.top = TALL;
      p.high = null;
      p.post.on = true;
      this.stand(p);
    }
  }

  get left() {
    return this.poles.filter((p) => p.top > TALL - 0.02).length;
  }

  /** The pole a cut should go to: near, and roughly where he looks. */
  aim(p, yaw) {
    let best = null;
    let score = 2.35;
    for (const q of this.poles) {
      const fresh = q.top > TALL - 0.02;
      if (q.top < 0.4 || (this.round && !fresh)) continue;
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

  start() {
    this.renew();
    this.clear();
    this.round = { t: -2.6, count: 3 };
    this.tell("cutting", { phase: "ready", left: 8 });
  }

  stop() {
    if (!this.round) return;
    this.round = null;
    this.tell("cutting", { phase: "off" });
  }

  clear() {
    for (const q of this.pieces) {
      this.group.remove(q.mesh);
      q.mesh.geometry.dispose();
    }
    this.pieces = [];
  }

  /** @param blade  from guard to tip in the world while the edge cuts, or null */
  update(dt, blade) {
    this.run(dt);
    const { eve } = this.light;
    if (eve !== this.eve) {
      // without the sun the poles throw no shadow
      this.eve = eve;
      for (const p of this.poles)
        p.shadow.material.uniforms.k.value =
          Math.min(1, p.sun * 1.4) * (1 - eve);
    }
    if (blade) {
      if (this.held) this.pass(this.last, blade);
      this.last[0].copy(blade[0]);
      this.last[1].copy(blade[1]);
    } else for (const p of this.poles) p.hit = false;
    this.held = !!blade;
    this.fall(dt);
  }

  run(dt) {
    const r = this.round;
    if (!r) return;
    r.t += dt;
    if (r.t < 0) {
      const n = Math.ceil(-r.t / 0.85);
      if (n < r.count) {
        r.count = n;
        this.tell("cutting", { phase: "count", n, left: 8 });
      }
      return;
    }
    if (r.count >= 0) {
      r.count = -1;
      this.tell("cutting", { phase: "go", left: 8 });
    }
    const left = this.left;
    if (left !== r.left) {
      r.left = left;
      if (left === 0) {
        const time = Math.round(r.t * 100) / 100;
        this.round = null;
        this.tell("cutting", { phase: "done", time });
        return;
      }
      this.tell("cutting", { phase: "run", left, t: r.t });
    }
    if (r.t > 60) this.stop();
  }

  /** Counting down: he waits in the middle until it is over. */
  get waiting() {
    return !!this.round && this.round.t < 0;
  }

  // did the edge go through a pole on its way from the last frame to this one?
  pass([a0, b0], [a1, b1]) {
    for (const p of this.poles) {
      if (p.hit || p.top < 0.3) continue;
      let near = Infinity;
      let y = 0;
      for (let s = 0; s <= 6; s++)
        for (let k = 0; k <= 10; k++) {
          const u = s / 6;
          const w = k / 10;
          const q = new V()
            .lerpVectors(a0, b0, w)
            .lerp(new V().lerpVectors(a1, b1, w), u);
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
      this.cut(p, Math.min(h, p.top - 0.1), n, moved);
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
    const mesh = this.mesh(g);
    const foot = new V(p.at.x, p.at.y + FOOT + h, p.at.z);
    // it slides down along the cut, pushed a little by the blade
    const slide = new V(normal.x, 0, normal.z).multiplyScalar(0.9);
    const v = slide
      .addScaledVector(new V(moved.x, 0, moved.z), 0.5)
      .add(new V(0, 0.15, 0));
    const a = foot.clone();
    const b = foot.clone().add(new V(0, top - h, 0));
    this.pieces.push({
      mesh,
      l: top - h,
      turn: p.turn,
      a,
      b,
      a0: a.clone().addScaledVector(v, -1 / 120),
      b0: b.clone().addScaledVector(v, -0.35 / 120),
      age: 0,
      still: 0,
      knocks: 0,
    });
    if (this.pieces.length > 24) {
      const old = this.pieces.shift();
      this.group.remove(old.mesh);
      old.mesh.geometry.dispose();
    }
    this.tell("cut", { x: p.at.x, y: foot.y, z: p.at.z });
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
