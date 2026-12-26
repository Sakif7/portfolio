// Drops, sheets of water, mist and embers over the lake. Each is told once where it begins and
// which way it goes; the card works out the rest of its short life.
import * as THREE from "three";
import * as S from "./lake-shaders.mjs";

const { Vector3: V } = THREE;
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
const DROP = 0;
const MIST = 1;
const EMBER = 2;
const SHEET = 3;

export class Spray {
  constructor(site, many = 3000) {
    this.many = many;
    this.next = 0;
    this.clock = 0;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0],
        3,
      ),
    );
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const live = (name, size) => {
      const a = new THREE.InstancedBufferAttribute(
        new Float32Array(many * size),
        size,
      );
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    };
    this.p = live("iP", 4);
    this.v = live("iV", 4);
    this.s = live("iS", 3);
    for (let i = 0; i < many; i++) this.p.setW(i, -99);
    g.instanceCount = many;
    this.u = { now: { value: 0 }, cold: { value: new V(0.42, 0.52, 0.7) } };
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        vertexShader: S.sprayV,
        fragmentShader: S.sprayF,
        uniforms: this.u,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        toneMapped: false,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(1);
    this.mesh.renderOrder = 7;
    site.live.add(this.mesh);
  }

  one(x, y, z, vx, vy, vz, life, size, kind) {
    const i = this.next;
    this.next = (i + 1) % this.many;
    this.p.setXYZW(i, x, y, z, this.clock);
    this.v.setXYZW(i, vx, vy, vz, life);
    this.s.setXYZ(i, size, kind, Math.random());
    this.new_ = true;
  }

  /**
   * Water thrown up from its surface.
   * @param r     how wide the place is it comes from
   * @param hard  how high it goes, roughly metres
   * @param n     how many drops
   * @param way   which way more of it goes: [vx, vz]
   */
  splash(x, z, r, hard, n, way = [0, 0]) {
    const up = Math.sqrt(2 * 9.8 * hard);
    // round its rim, outwards; sheets of water first, and what they lose
    const out = (kind, k, size, life = 1) => {
      const a = rnd(6.28);
      const q = r * (0.7 + 0.5 * Math.random());
      const away = up * k * rnd(0.5, 0.16);
      this.one(
        x + Math.cos(a) * q,
        0.02,
        z + Math.sin(a) * q,
        Math.cos(a) * away + way[0] * k,
        up * k,
        Math.sin(a) * away + way[1] * k,
        ((2.1 * up * k) / 9.8 + 0.12) * life,
        size,
        kind,
      );
    };
    for (let i = 0; i < n * 0.55; i++)
      out(SHEET, rnd(0.95, 0.3), rnd(0.42, 0.16) * (0.55 + 0.3 * hard));
    for (let i = 0; i < n * 1.4; i++)
      out(DROP, rnd(1.12, 0.3), rnd(0.026, 0.009) * (0.8 + 0.12 * hard));
    for (let i = 0; i < n / 7; i++) {
      const a = rnd(6.28);
      this.one(
        x + Math.cos(a) * r,
        0.15,
        z + Math.sin(a) * r,
        Math.cos(a) * up * 0.2 + way[0] * 0.6,
        up * rnd(0.42, 0.12),
        Math.sin(a) * up * 0.2 + way[1] * 0.6,
        rnd(1.7, 0.8),
        rnd(0.62, 0.28) * (0.5 + 0.5 * hard),
        MIST,
      );
    }
  }

  /** What something throws up behind it as it goes over the water. */
  fan(x, z, vx, vy, vz) {
    this.one(x, 0.04, z, vx, vy, vz, 1, rnd(0.4, 0.16), SHEET);
    for (let i = 0; i < 3; i++)
      this.one(
        x,
        0.04,
        z,
        vx * rnd(1.25, 0.7),
        vy * rnd(1.25, 0.6),
        vz * rnd(1.25, 0.7),
        1.2,
        rnd(0.026, 0.009),
        DROP,
      );
  }

  /** Water that runs off something and falls. at: a point; push: how it leaves. */
  drip(at, push = 0.4) {
    this.one(
      at.x,
      at.y,
      at.z,
      rnd(push, -push),
      rnd(0.2, -0.5),
      rnd(push, -push),
      Math.sqrt((2 * Math.max(0.05, at.y)) / 9.8) + 0.05,
      rnd(0.022, 0.009),
      DROP,
    );
  }

  mist(x, y, z, vx, vy, vz, life, size) {
    this.one(x, y, z, vx, vy, vz, life, size, MIST);
  }

  embers(at, n, wide = 0.4, up = 2) {
    for (let i = 0; i < n; i++)
      this.one(
        at.x + rnd(wide, -wide),
        at.y + rnd(wide, -wide),
        at.z + rnd(wide, -wide),
        rnd(1.4, -1.4),
        rnd(up, up * 0.2),
        rnd(1.4, -1.4),
        rnd(3.4, 1.1),
        rnd(0.036, 0.014),
        EMBER,
      );
  }

  update(dt) {
    this.clock += dt;
    this.u.now.value = this.clock;
    if (!this.new_) return;
    this.new_ = false;
    for (const a of [this.p, this.v, this.s]) a.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
