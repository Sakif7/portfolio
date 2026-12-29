// The people of the festival. All of them wear masks and none of them says a
// word: some keep a stall, some eat, some walk about, some dance round the
// drum tower. One body for all of them: what each one does, wears and looks at
// stands in a row of a small picture the card reads (`who`).
//
// Theirs is his skeleton, so their moves are made like his; a move is rows of
// bones in another picture (`bones`).
import * as THREE from "three";
import { read, texture } from "./load.mjs";
import { MASKS, shapeOf } from "./masks.mjs";
import { heading } from "./places.mjs";
import * as P from "./street-shaders.mjs";

const { Vector3: V } = THREE;
const WIDE = 14; // what is known of one of them, in fours
const ROBES = [
  [0.02, 0.031, 0.08],
  [0.018, 0.017, 0.02],
  [0.075, 0.08, 0.09],
  [0.17, 0.011, 0.012],
  [0.4, 0.39, 0.4],
  [0.016, 0.05, 0.06],
  [0.055, 0.026, 0.07],
  [0.13, 0.075, 0.026],
];
const INKS = [
  [0.5, 0.48, 0.45],
  [0.42, 0.018, 0.012],
  [0.4, 0.26, 0.075],
  [0.16, 0.19, 0.26],
  [0.012, 0.012, 0.014],
];
const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const wrap = (a) => a - TAU * Math.round(a / TAU);
const mod = (a, n) => ((a % n) + n) % n;

/** Fetches them. */
export async function loadPeople({ base, signal, get = read }) {
  const from = `${base}people/`;
  const [meta, data, picture] = await Promise.all([
    fetch(`${from}people.json`, { signal }).then((r) => r.json()),
    get(`${from}people.bin`, undefined, signal),
    get(`${from}masks.avif`, undefined, signal),
  ]);
  return { meta, data, paint: await texture(picture, { mip: true, aniso: 4 }) };
}

export class People {
  /**
   * @param site  the place they are in
   * @param stock from loadPeople()
   * @param list  who is there, see street.mjs
   * @param route the way the walkers go round: [[x, y], ...]
   */
  constructor(site, stock, list, route) {
    Object.assign(this, { site, stock, moves: stock.meta.moves });
    let seed = 5;
    this.roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    this.way(route);
    this.all = list.map((o, i) => this.person(o, i));
    const n = this.all.length;
    this.rows = new Float32Array(n * WIDE * 4);
    const pic = (data, w, h, type) => {
      const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, type);
      t.needsUpdate = true;
      return t;
    };
    this.who = pic(this.rows, WIDE, n, THREE.FloatType);
    const { meta, data } = stock;
    this.bones = pic(
      new Uint16Array(data, meta.at, meta.rows * 240),
      60,
      meta.rows,
      THREE.HalfFloatType,
    );
    this.u = {
      who: { value: this.who },
      bones: { value: this.bones },
      paint: { value: stock.paint },
      clip: site.u.clip,
      low: site.u.low,
      time: site.u.time,
      flash: site.u.flash,
    };
    this.group = new THREE.Group();
    site.live.add(this.group);
    this.material = new THREE.ShaderMaterial({
      vertexShader: P.peopleV,
      fragmentShader: P.peopleF,
      uniforms: this.u,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const worn = new Map();
    const wear = (name, i) => {
      if (!worn.has(name)) worn.set(name, []);
      worn.get(name).push(i);
    };
    this.all.forEach((p, i) => {
      wear("body", i);
      wear(p.hair, i);
      if (p.hat) wear("hat", i);
      if (p.mask) wear(`m_${p.mask}`, i);
      if (p.holds) wear(p.holds, i);
    });
    const add = (g, m, rows, order = 0) => {
      g.setAttribute(
        "iWho",
        new THREE.InstancedBufferAttribute(new Float32Array(rows), 1),
      );
      g.instanceCount = rows.length;
      const mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      mesh.renderOrder = order;
      this.group.add(mesh);
      return mesh;
    };
    for (const [name, rows] of worn)
      add(shapeOf(stock, name), this.material, rows);
    // the dark under them
    const flat = new THREE.InstancedBufferGeometry().copy(
      new THREE.PlaneGeometry(2, 2),
    );
    const feet = add(
      flat,
      new THREE.ShaderMaterial({
        vertexShader: P.feetV,
        fragmentShader: P.feetF,
        uniforms: this.u,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
      this.all.map((_, i) => i),
      1,
    );
    feet.layers.set(1);
    this.all.forEach((p, i) => this.dress(p, i));
    /** Where nobody walks just now: { x, z, r }, or null. They stop and look. */
    this.shy = null;
    /** Beats since the music began; the dancers go by it. */
    this.beat = 0;
    this.turn = 0;
    this.update(0, null);
  }

  // one of them: what is asked for, and chance for the rest
  person(o, i) {
    const { roll } = this;
    const pick = (a) => a[Math.floor(roll() * a.length)];
    const p = {
      role: "stands",
      move: "idle",
      size: 0.93 + 0.12 * roll(),
      hair: pick(["bun", "tail", "short", "bun"]),
      mask: pick(MASKS),
      robe: pick(ROBES),
      ink: pick(INKS),
      belt: pick([
        [0.36, 0.016, 0.012],
        [0.02, 0.019, 0.021],
        [0.34, 0.22, 0.07],
        [0.45, 0.42, 0.38],
      ]),
      print: Math.floor(roll() * 8),
      skin: 0.6 + 0.75 * roll(),
      eyes: roll() < 0.5 ? 0.5 + roll() : 0,
      hat: false,
      holds: null,
      y: 0,
      ...o,
      seed: roll(),
      i,
      f: roll() * 100,
      two: null,
      blend: 0,
      look: [0, 0],
      wait: 2 + roll() * 9,
      glance: roll() * 5,
      goal: [0, 0],
      lit: -1,
      speed: 0,
    };
    p.at = new V(o.x ?? 0, p.y, -(o.z ?? 0));
    p.yaw = heading(o.deg ?? 0);
    if (p.hat) p.hair = pick(["tail", "short"]);
    if (p.move === "fan") p.holds = "fan";
    if (p.move === "eat") p.holds = "bowl";
    if (p.role === "walks") {
      p.side = (roll() - 0.5) * 0.9;
      p.pace = 0.82 + 0.32 * roll();
      this.on(p, 0);
      p.at.set(p.to[0], p.y, p.to[1]);
      p.yaw = p.to[2];
    }
    return p;
  }

  // what stays as it is
  dress(p, i) {
    const { rows } = this;
    const at = i * WIDE * 4;
    rows.set([...p.robe, p.eyes], at + 16);
    rows.set([...p.ink, p.skin], at + 20);
    rows.set([...p.belt, 0], at + 48);
    rows[at + 15] = p.print;
    rows[at + 14] = p.seed;
    rows[at + 7] = p.size;
    rows[at + 52] = 0.62;
    rows[at + 53] = p.move === "sit" || p.move === "eat" ? 1.25 : 1;
  }

  // the way round: how far along each of its corners is
  way(points) {
    const c = new THREE.CatmullRomCurve3(
      points.map(([x, y]) => new V(x, 0, -y)),
      true,
      "catmullrom",
      0.4,
    );
    const n = 600;
    this.path = c.getSpacedPoints(n);
    this.long = c.getLength();
  }

  // where on it a walker is, moved on by so many metres
  on(p, by) {
    p.s = mod((p.s ?? 0) + by * p.dir, this.long);
    const n = this.path.length - 1;
    const u = (p.s / this.long) * n;
    const i = Math.floor(u) % n;
    const a = this.path[i];
    const b = this.path[(i + 1) % n];
    const e = this.path[(i + 6) % n];
    const k = u - Math.floor(u);
    const dx = (e.x - a.x) * p.dir;
    const dz = (e.z - a.z) * p.dir;
    const l = Math.hypot(dx, dz) || 1;
    const off = p.side;
    p.to = [
      a.x + (b.x - a.x) * k + (dz / l) * off,
      a.z + (b.z - a.z) * k - (dx / l) * off,
      Math.atan2(dx, dz),
    ];
  }

  /** Nobody walks there from now on, and whoever is there already is gone. */
  keep(shy) {
    this.shy = shy;
    if (!shy) return;
    for (const p of this.all) {
      if (p.role !== "walks") continue;
      const near = () =>
        Math.hypot(p.at.x - shy.x, p.at.z - shy.z) < shy.r + 0.4;
      for (let i = 0; i < 40 && near(); i++) {
        this.on(p, 0.4);
        [p.at.x, p.at.z, p.yaw] = p.to;
      }
    }
  }

  /** From what one does to something else, without a jerk. */
  begin(p, move) {
    if (p.move === move) return;
    p.two = { move: p.move, f: p.f };
    p.blend = 1;
    p.move = move;
    p.f = move === "walk" ? 0 : p.seed * this.moves[move].n;
  }

  /**
   * @param him where he is, or null: { x, y, z }
   * @param near how near he may come before they look at him
   */
  update(dt, him) {
    const { all, rows, moves, stock } = this;
    const { fps } = stock.meta;
    this.turn = (this.turn + 1) % 8;
    for (const p of all) {
      const m = moves[p.move];
      if (p.role === "dances") this.dance(p, m);
      else p.f = mod(p.f + dt * fps * (p.move === "walk" ? p.gait : 1), m.n);
      if (p.role === "walks") this.walk(p, dt, him);
      if (p.two) {
        p.two.f = mod(p.two.f + dt * fps, moves[p.two.move].n);
        p.blend = Math.max(0, p.blend - dt / 0.38);
        if (!p.blend) p.two = null;
      }
      this.see(p, dt, him);

      const o = p.i * WIDE * 4;
      rows[o] = p.at.x;
      rows[o + 1] = p.at.y;
      rows[o + 2] = p.at.z;
      rows[o + 3] = p.yaw;
      rows[o + 4] = m.at;
      rows[o + 5] = m.n;
      rows[o + 6] = p.f;
      const { two } = p;
      const w = two ? moves[two.move] : m;
      rows[o + 8] = w.at;
      rows[o + 9] = w.n;
      rows[o + 10] = two ? two.f : 0;
      rows[o + 11] = two ? p.blend * p.blend * (3 - 2 * p.blend) : 0;
      rows[o + 12] = p.look[0];
      rows[o + 13] = p.look[1];
      // the light where he is: those who walk ask now and then
      if (p.lit < 0 || (p.role === "walks" && p.i % 8 === this.turn)) {
        this.six ??= Array.from({ length: 6 }, () => new V());
        this.site.light.sides(p.at.x, p.at.z, this.six);
        const k = p.lit < 0 ? 1 : 0.3;
        this.six.forEach((v, c) => {
          const at = o + 24 + c * 4;
          rows[at] += (v.x - rows[at]) * k;
          rows[at + 1] += (v.y - rows[at + 1]) * k;
          rows[at + 2] += (v.z - rows[at + 2]) * k;
        });
        p.lit = 1;
      }
    }
    this.who.needsUpdate = true;
  }

  // round the tower, by the music
  dance(p, m) {
    const eight = (this.beat + p.late) / 8;
    const part = mod(eight, 1);
    const f = part * m.n;
    const i = Math.floor(f) % m.n;
    const next = i + 1 < m.n ? m.adv[i + 1] : m.all;
    const gone = m.adv[i] + (next - m.adv[i]) * (f - Math.floor(f));
    p.f = f;
    const a = p.angle - ((Math.floor(eight) * m.all + gone) * p.size) / p.r;
    p.at.x = Math.cos(a) * p.r;
    p.at.z = Math.sin(a) * p.r;
    p.yaw = Math.atan2(Math.sin(a), -Math.cos(a)) - 0.12;
  }

  walk(p, dt, him) {
    const v = this.moves.walk.v * p.size * p.pace;
    p.wait -= dt;
    if (p.rest) {
      p.rest -= dt;
      p.yaw += wrap(p.face - p.yaw) * (1 - Math.exp(-dt * 2.2));
      if (p.rest > 0) return;
      p.rest = 0;
      p.wait = 9 + this.roll() * 16;
      this.begin(p, "walk");
      return;
    }
    // somebody in front: he waits a moment, then goes past
    const fx = Math.sin(p.yaw);
    const fz = Math.cos(p.yaw);
    const { shy } = this;
    if (shy) {
      const dx = shy.x - p.at.x;
      const dz = shy.z - p.at.z;
      if (Math.hypot(dx, dz) < shy.r + 0.7 && dx * fx + dz * fz > 0.3) {
        p.rest = 1.5 + this.roll();
        p.face = Math.atan2(dx, dz);
        this.begin(p, "watch");
        return;
      }
    }
    let block = 0;
    const meet = (x, z, wide) => {
      const dx = x - p.at.x;
      const dz = z - p.at.z;
      const d = Math.hypot(dx, dz);
      if (d > 1.5 || d < 0.01) return;
      const ahead = (dx * fx + dz * fz) / d;
      if (ahead < 0.35) return;
      block = Math.max(block, 1 - (d - wide) / 0.8);
      const left = dx * fz - dz * fx;
      p.dodge = (p.dodge ?? 0) + (left > 0 ? -1 : 1) * dt * 1.5 * p.dir * -1;
    };
    if (him) meet(him.x, him.z, 0.62);
    for (const q of this.all)
      if (q !== p && q.role !== "dances" && q.role !== "keeps")
        meet(q.at.x, q.at.z, 0.5);
    p.dodge = clamp((p.dodge ?? 0) * Math.exp(-dt * 0.5), -0.75, 0.75);
    const want = v * clamp(1 - block, 0, 1);
    p.speed += (want - p.speed) * (1 - Math.exp(-dt * 5));
    const side = p.side;
    p.side = clamp(side + p.dodge, -0.95, 0.95);
    this.on(p, p.speed * dt);
    p.side = side;
    const [x, z, yaw] = p.to;
    const k = 1 - Math.exp(-dt * 3.2);
    p.at.x += (x - p.at.x) * k;
    p.at.z += (z - p.at.z) * k;
    p.yaw += wrap(yaw - p.yaw) * (1 - Math.exp(-dt * 3));
    p.gait = Math.max(0.12, p.speed / v) * p.pace;
    if (p.speed < 0.12 && block > 0.8 && p.move === "walk") {
      p.rest = 1.2 + this.roll();
      p.face = p.yaw;
      this.begin(p, "idle");
    } else if (p.wait < 0) {
      // he stops at something and looks at it
      p.rest = 4 + this.roll() * 6;
      const lane = p.at.z < -13;
      p.face = lane
        ? heading(p.at.x > 0 ? 90 : 270) + (this.roll() - 0.5)
        : Math.atan2(-p.at.x, -p.at.z);
      const list = p.holds === "fan" ? ["fan"] : ["idle", "talk", "watch"];
      this.begin(p, list[Math.floor(this.roll() * list.length)]);
    }
  }

  // where they look: at him if he comes near, else here and there
  see(p, dt, him) {
    p.glance -= dt;
    let [a, b] = p.goal;
    if (p.glance < 0) {
      p.glance = 2 + this.roll() * 5;
      p.goal = [(this.roll() - 0.5) * 0.7, (this.roll() - 0.5) * 0.16];
      p.cares = this.roll() < 0.8;
    }
    if (him && p.cares && p.role !== "dances") {
      const dx = him.x - p.at.x;
      const dz = him.z - p.at.z;
      const d = Math.hypot(dx, dz);
      const to = wrap(Math.atan2(dx, dz) - p.yaw);
      // someone who flies over their heads is seen from further off
      const high = him.y - p.at.y > 1.5;
      if (d < (high ? 15 : 3.4) && Math.abs(to) < 1.75) {
        a = clamp(to, -1.05, 1.05);
        b = clamp(
          (1.5 * p.size - 1.5 + p.at.y - him.y) / Math.max(d, 0.5),
          high ? -0.62 : -0.3,
          0.3,
        );
      }
    }
    const k = 1 - Math.exp(-dt * 3.4);
    p.look[0] += (a - p.look[0]) * k;
    p.look[1] += (b - p.look[1]) * k;
  }

  /** How he has to give way to them: which way, how far. */
  nudge(x, z, wide = 0.3) {
    let [nx, nz] = [0, 0];
    for (const p of this.all) {
      const dx = x - p.at.x;
      const dz = z - p.at.z;
      const d = Math.hypot(dx, dz);
      const r = 0.24 + wide;
      if (d > r || d < 0.001) continue;
      nx += (dx / d) * (r - d);
      nz += (dz / d) * (r - d);
    }
    return [nx, nz];
  }

  dispose() {
    for (const m of this.group.children) {
      m.geometry.dispose();
      m.material.dispose();
    }
    this.who.dispose();
    this.bones.dispose();
    this.stock.paint.dispose();
  }
}
