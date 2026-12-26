// The rowing boat at the jetty: how it swims and what it runs into, and the
// long oar he moves it with. One stands at its stern and lets the oar wander
// from side to side, so that its blade pushes the water back both ways.
//
// Its own axes: to the bow, to its left, up; the water is at 0. A heading is
// one as he has it: see mover.mjs.
import * as THREE from "three";
import * as L from "./lake-shaders.mjs";
import { wrap } from "./mover.mjs";

const { Vector3: V, Quaternion: Q } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const D2R = Math.PI / 180;
const UP = new V(0, 1, 0);

/** Where the oar lies on its peg, and the boards he stands on. */
export const PEG = [-2.68, 0.3, 0.575];
export const FLOOR = -0.034;
/** Its lantern. */
const LAMP = [2.27, 0, 1.18];
/** What it touches things with: how far to the bow, how thick. */
const HULL = [
  [1.95, 0.32],
  [0.9, 0.52],
  [-0.4, 0.62],
  [-1.7, 0.58],
];
/** How little it takes to turn it, against pushing it away: in square metres. */
const TURNS = 2.2;
/** The rope that holds its handle down: from there to the boards. */
const ROPE = { on: 1.3, to: [-1.32, 0.12, -0.03] };
/** The oar: how steep it lies, where its handle rests, how far it swings. */
const OAR = { el: 19, mid: -7, wide: 8.5, twist: 26 };
/** Seconds from side to side and back, and metres a second. */
const PACE = { run: [2.4, 2.3], sprint: [1.75, 3.4] };

export class Boat {
  /**
   * @param site   the lake
   * @param picture its colours
   * @param berth  where it lies when nobody rows: x, z, heading
   */
  constructor(site, picture, berth) {
    Object.assign(this, { site, berth });
    this.u = {
      amb: { value: Array.from({ length: 6 }, () => new V()) },
      sunK: { value: 1 },
      map: { value: picture },
      gain: { value: 1.7 },
      /** How bright its lantern is. */
      glow: { value: 1 },
    };
    const m = site.material(L.boatV, L.boatF, this.u);
    this.material = m;
    this.o = new THREE.Group();
    this.o.rotation.order = "YXZ";
    this.o.userData.casts = true;
    const part = (name, on) => {
      const mesh = new THREE.Mesh(site.shape(name), m);
      // from Blender's axes to the page's
      mesh.rotation.x = -Math.PI / 2;
      mesh.frustumCulled = false;
      mesh.layers.enable(1);
      on.add(mesh);
      return mesh;
    };
    this.hull = part("boat", this.o);
    this.glim = part("glim", this.o);
    this.oar = new THREE.Group();
    this.oar.position.set(PEG[0], PEG[2], -PEG[1]);
    const oar = part("oar", this.oar);
    this.o.add(this.oar);
    this.rope = this.cord(oar.geometry);
    this.o.add(this.rope);
    // beside the place's own shapes, so that it can throw a shadow like him
    this.o.visible = false;
    site.world.scene.add(this.o);

    this.p = new V();
    this.clock = Math.random() * 9;
    this.moor();
    this.update(0);
  }

  // a thin line as long as 1, in the colours of the straw round the oar
  cord(from) {
    const { nrm, uv } = from.attributes;
    let i = 0;
    while (i < nrm.count - 1 && Math.round(nrm.getW(i) * 127) !== 9) i++;
    const g = new THREE.CylinderGeometry(0.0055, 0.0055, 1, 6, 1, true);
    const n = g.attributes.position.count;
    const [a, b] = [new Float32Array(n * 4), g.attributes.uv];
    for (let k = 0; k < n; k++) {
      const v = new V().fromBufferAttribute(g.attributes.normal, k);
      a.set([v.x, v.y, v.z, 9 / 127], k * 4);
      b.setXY(k, uv.getX(i), uv.getY(i));
    }
    g.setAttribute("nrm", new THREE.BufferAttribute(a, 4));
    const m = new THREE.Mesh(g, this.material);
    m.frustumCulled = false;
    m.layers.enable(1);
    return m;
  }

  /** Back to where it lies. */
  moor() {
    const { x, z, yaw } = this.berth;
    this.place(x, z, yaw);
    this.moored = true;
    // its oar out of the way of the jetty
    this.angle = -24;
  }

  place(x, z, yaw) {
    this.p.set(x, 0, z);
    Object.assign(this, { yaw, v: 0, side: 0, spin: 0, pull: 0, beat: 0 });
    this.lean = this.lean ?? { roll: 0, pitch: 0, h: 0 };
    this.angle = OAR.mid;
    this.moored = false;
  }

  /** A point of the boat on the page: to the bow, to its left, up. */
  at(a, b, c, out = new V()) {
    return out.set(a, c, -b).applyMatrix4(this.o.matrixWorld);
  }

  /** The way it points, on the page. */
  ahead(out = new V()) {
    return out.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
  }

  /** A place on the oar, so far from the peg to its handle. */
  on(r, out = new V()) {
    return out.set(r, 0, 0).applyMatrix4(this.oar.matrixWorld);
  }

  /** The way the oar points, from the peg to its handle. */
  shaft(out = new V()) {
    return out.set(1, 0, 0).transformDirection(this.oar.matrixWorld);
  }

  /**
   * @param ask  { x, z: where to, in the world, 0 to 1 long; fast }, or
   *             nothing: then it only drifts
   */
  update(dt, ask = null) {
    const { p, site } = this;
    this.clock += dt;
    const size = ask ? Math.min(1, Math.hypot(ask.x, ask.z)) : 0;
    const rows = size > 0.12;
    const [beat, most] = PACE[ask?.fast ? "sprint" : "run"];
    this.pull += (Number(rows) - this.pull) * (1 - Math.exp(-dt * 2.6));
    // it comes to rest with the oar in the middle
    if (rows || this.pull > 0.02) this.beat = (this.beat + dt / beat) % 1;
    const w = this.beat * 2 * Math.PI;

    // where he looks it goes: first round, then ahead
    let turn = 0;
    let go = 0;
    if (rows) {
      const off = wrap(Math.atan2(ask.x, ask.z) - this.yaw);
      turn = clamp(off * 1.5, -1, 1);
      // what lies behind it, it backs towards while it comes round
      go = clamp(0.25 + 0.95 * Math.cos(off), -0.3, 1) * size;
      // with its bow against something it goes back a little first
      if (this.held > 0 && Math.abs(off) > 0.45) go = -0.42 * size;
    }
    this.held = Math.max(0, (this.held ?? 0) - dt);
    const grip = 0.7 + 0.3 * Math.min(1, Math.abs(this.v) / 1.3);
    this.spin += (turn * 0.62 * grip - this.spin) * (1 - Math.exp(-dt * 1.7));
    this.yaw = wrap(this.yaw + this.spin * dt);
    // every stroke gives it a push, once to each side
    const push =
      go * most * 0.62 * (0.72 + 0.56 * Math.cos(w) ** 2) * this.pull;
    this.v += (push - this.v * (0.5 + 0.055 * Math.abs(this.v))) * dt;
    this.side *= Math.exp(-dt * 2.2);
    const s = Math.sin(this.yaw);
    const c = Math.cos(this.yaw);
    p.x += (s * this.v + c * this.side) * dt;
    p.z += (c * this.v - s * this.side) * dt;
    if (!this.moored) this.touch();

    // it rides the small waves, and gives way under his strokes
    const t = this.clock;
    const { lean } = this;
    const ease = 1 - Math.exp(-dt * 3);
    const sway = Math.sin(w) * this.pull;
    lean.roll +=
      (0.011 * Math.sin(t * 1.13) +
        0.006 * Math.sin(t * 1.91 + 1) -
        0.022 * sway -
        0.05 * this.spin * Math.min(1, this.v) -
        lean.roll) *
      ease;
    lean.pitch +=
      (0.006 * Math.sin(t * 0.87 + 2) + 0.012 * Math.min(1, this.v / 3)) *
        ease -
      lean.pitch * ease;
    lean.h = 0.011 * Math.sin(t * 0.97) + 0.006 * Math.sin(t * 1.71 + 2);

    const { o, oar } = this;
    o.position.set(p.x, lean.h, p.z);
    // its bow swings a little against every stroke
    o.rotation.set(
      lean.roll,
      this.yaw - Math.PI / 2 - 0.012 * sway,
      lean.pitch,
      "YXZ",
    );
    if (!this.moored) this.angle = OAR.mid + OAR.wide * sway - 3.5 * this.spin;
    const deep = OAR.el + 1.2 * Math.cos(2 * w) * this.pull;
    oar.rotation.set(0, this.angle * D2R, deep * D2R, "YXZ");
    // the blade is turned so that it pushes back whichever way it goes
    oar.quaternion.multiply(
      (this.q1 ??= new Q()).setFromAxisAngle(
        (this.v1 ??= new V(1, 0, 0)),
        -OAR.twist * D2R * Math.cos(w) * this.pull,
      ),
    );
    // the rope goes from the handle to the boards
    oar.updateMatrix();
    const top = (this.v5 ??= new V()).set(ROPE.on, 0, 0);
    top.applyMatrix4(oar.matrix);
    const [ra, rb, rc] = ROPE.to;
    const way = (this.v6 ??= new V()).set(ra, rc, -rb).sub(top);
    this.rope.position.copy(top).addScaledVector(way, 0.5);
    this.rope.scale.y = way.length();
    this.rope.quaternion.setFromUnitVectors(UP, way.normalize());
    o.updateMatrixWorld(true);

    if (dt > 0) this.stirs(dt, s, c);
    const flick =
      0.92 + 0.05 * Math.sin(t * 9.1) + 0.03 * Math.sin(t * 23.7 + 1);
    this.u.glow.value = flick;
    const lamp = this.at(...LAMP, (this.v2 ??= new V()));
    site.glim?.(lamp, 0.62 * flick);
    site.light.sides(p.x, p.z, this.u.amb.value);
    this.u.sunK.value = site.sunny(p.x, 0.9, p.z) * 0.6 + 0.4;
    site.water.u.hull.value.set(p.x, p.z, s, c);
  }

  // off the shore, the stones, the pillars and the jetty; what it runs into
  // with its bow turns it
  touch() {
    const { p, site } = this;
    /** How hard it ran into something just now, in metres a second. */
    this.bump = 0;
    for (let round = 0; round < 6; round++) {
      let free = true;
      for (const [along, r] of HULL) {
        const s = Math.sin(this.yaw);
        const c = Math.cos(this.yaw);
        const x = p.x + s * along;
        const z = p.z + c * along;
        const [nx, nz, deep] = site.nudge(x, z, r);
        if (deep <= 0.002) continue;
        free = false;
        // part of it gives way, part of it turns
        const ahead = nx * s + nz * c;
        const beside = nx * c - nz * s;
        const arm = along * beside;
        if (ahead < -0.2) this.held = 0.9;
        else if (ahead > 0.2) this.held = 0;
        const k = deep / (1 + (arm * arm) / TURNS);
        p.x += nx * k;
        p.z += nz * k;
        this.yaw = wrap(this.yaw + (k * arm) / TURNS);
        const into = this.v * ahead + this.side * beside;
        if (into >= 0) continue;
        this.bump = Math.max(this.bump, -into);
        // what is left of its way goes along the thing
        this.v -= into * ahead * 1.05;
        this.side -= into * beside * 0.8;
        this.spin += clamp(arm * -into * 0.35, -0.25, 0.25);
      }
      if (free) return;
    }
  }

  // what it leaves behind it in the water
  stirs(dt, s, c) {
    const { site, p } = this;
    const { water } = site;
    const fast = Math.abs(this.v);
    if (fast > 0.25) {
      const k = Math.min(1, fast / 3);
      for (const side of [-1, 1]) {
        const x = p.x + s * 1.75 + c * side * 0.3;
        const z = p.z + c * 1.75 - s * side * 0.3;
        water.stir(
          x,
          z,
          0.34,
          (s * 0.55 + c * side * 0.7) * this.v * 0.75,
          (c * 0.55 - s * side * 0.7) * this.v * 0.75,
          0.16 * k * k,
        );
      }
      water.stir(
        p.x - s * 2.3,
        p.z - c * 2.3,
        0.45,
        -s * this.v * 0.4,
        -c * this.v * 0.4,
        0.1 * k * k,
      );
    }
    if (this.pull < 0.1) {
      this.was = null;
      return;
    }
    // the oar's blade
    const a = this.on(-1.9, (this.v3 ??= new V()));
    if (this.was) {
      const vx = (a.x - this.was.x) / dt - s * this.v;
      const vz = (a.z - this.was.z) / dt - c * this.v;
      water.stir(a.x, a.z, 0.3, vx * 0.9, vz * 0.9, 0.12 * this.pull);
    }
    (this.was ??= new V()).copy(a);
  }

  show(on) {
    this.o.visible = on;
  }

  dispose() {
    this.o.removeFromParent();
    this.o.traverse((m) => m.geometry?.dispose());
    this.material.dispose();
  }
}
