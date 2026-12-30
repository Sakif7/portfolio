// The range beside the platform: a lane into the rock, and five targets that
// come and go on rails. What hits one swings it back and lights its heart;
// over the lane a board counts for as long as he keeps hitting.
import * as THREE from "three";
import { Glass } from "./screens.mjs";

const { Vector3: V } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/** A round begins with the first hit and lasts so long, in seconds. */
const ROUND = 30;
/** How far a target runs to each side of its place, and how fast. */
const RUNS = [
  [0.9, 0.9],
  [1.5, 0.62],
  [1.1, 1.15],
  [1.7, 0.5],
  [1.2, 0.8],
];
const INK = "#050507";
const RED = "#ff3b30";
const ICE = "#dfe7ef";
const DIM = "#5d6670";

export class Range {
  constructor(vault) {
    this.vault = vault;
    const { hall, m } = vault;
    this.sound = null;
    const [side, high] = m.rail;
    const [, cy] = m.vault;
    this.list = m.targets.map(([x, dy, z, k, s], i) => {
      const paint = vault.stuff(x, cy, 1.6, { gain: 1.7, power: 0.85 });
      const o = new THREE.Group();
      const y = side * s;
      o.position.set(x, high, -(cy + y));
      vault.group.add(o);
      vault.mesh("carrier", paint, o);
      // the rod hangs from its carrier, and at its end the disc
      const swing = new THREE.Group();
      swing.position.y = -0.05;
      o.add(swing);
      const lean = Math.atan2(-(dy - y), high - z);
      swing.rotation.x = -lean;
      const long = Math.hypot(dy - y, high - z) - 0.5 * k;
      const rod = vault.mesh("rod", paint, swing);
      rod.scale.y = long;
      const disc = vault.mesh("disc", paint, swing);
      disc.position.y = -long - 0.5 * k + 0.02;
      disc.scale.setScalar(k);
      disc.rotation.x = lean;
      const [wide, fast] = RUNS[i % RUNS.length];
      return {
        o,
        swing,
        disc,
        paint,
        x,
        k,
        lean,
        wide,
        fast,
        from: i * 1.7,
        tip: 0,
        v: 0,
        roll: 0,
        vr: 0,
        lit: 0,
        out: 0,
        at: new V(),
        was: new V(),
      };
    });
    /** Over the lane: hits, the time that is left, the best round. */
    this.board = new Glass(hall, {
      at: [m.vault[0] - 6.5, cy, 2.9],
      turn: Math.PI,
      lean: -0.1,
      size: [1.62, 0.2113],
      px: [920, 120],
    });
    this.hits = 0;
    this.best = 0;
    this.left = 0;
    this.told = "";
    this.t = 0;
    this.say();
  }

  // ---- what a shot, a cut or a skill asks: see weapon.mjs

  near() {
    return this.list
      .filter((q) => q.out < 0.3)
      .map((q) => ({ at: q.at.clone(), r: 0.42 * q.k }));
  }

  // where a line goes through one of them
  through_(q, from, way, far, wide) {
    if (q.out > 0.5) return null;
    const n = this.vault.hall.place(1, 0).sub(this.vault.hall.place(0, 0));
    const across = way.dot(n);
    if (Math.abs(across) < 0.05) return null;
    const s = q.at.clone().sub(from).dot(n) / across;
    if (s < 0 || s > far + 0.2) return null;
    const at = from.clone().addScaledVector(way, s);
    const off = at.distanceTo(q.at);
    if (off > 0.47 * q.k + wide) return null;
    return {
      key: q,
      far: s - 0.06,
      at: at.addScaledVector(way, -0.06),
      n: n.clone().multiplyScalar(-Math.sign(across)),
      what: "steel",
      hit: (w, k = 1) => this.struck(q, w, k, off / (0.47 * q.k)),
    };
  }

  all(from, way, far, wide) {
    return this.list
      .map((q) => this.through_(q, from, way, far, wide))
      .filter(Boolean);
  }

  meet(from, way, far, wide) {
    const all = this.all(from, way, far, wide);
    return all.length ? all.reduce((a, b) => (b.far < a.far ? b : a)) : null;
  }

  round(at, wide) {
    const out = [];
    for (const q of this.list) {
      const way = q.at.clone().sub(at).setY(0);
      const far = way.length();
      if (far > wide) continue;
      out.push({
        at: q.at.clone(),
        n: way.normalize().clone().negate(),
        far,
        way,
        what: "steel",
        hit: (w, k = 1) => this.struck(q, w, k, 0.5),
      });
    }
    return out;
  }

  /** A cut that flies: see Targets. */
  cleave(from, way, side, a, b, wide) {
    const l = Math.hypot(side.x, side.z) || 1;
    const met = [];
    for (const q of this.list) {
      const [x, z] = [q.at.x - from.x, q.at.z - from.z];
      const s = x * way.x + z * way.z;
      const off = (x * side.x + z * side.z) / l;
      if (s < a || s >= b || Math.abs(off) > wide + 0.4) continue;
      this.struck(q, way, 1.6, 0.4);
      met.push(q.at.clone());
    }
    return met;
  }

  mince() {
    return [];
  }

  // ---- and what it gets

  struck(q, way, k, off) {
    q.v += (way ? 1 : 0.6) * (5 + 5 * k);
    q.vr += (off - 0.4) * 5 * (q.from % 2 > 1 ? 1 : -1);
    q.lit = 1;
    if (k > 1.25) q.out = 1.6;
    this.sound?.struck(1.1 + 0.5 * k, 6);
    if (!this.left) {
      this.hits = 0;
      this.left = ROUND;
    }
    // right into its heart counts twice
    this.hits += off < 0.26 ? 2 : 1;
    this.best = Math.max(this.best, this.hits);
  }

  say() {
    const { g, canvas, map } = this.board;
    const time = Math.ceil(this.left);
    const now = `${this.hits} ${time} ${this.best}`;
    if (now === this.told) return;
    this.told = now;
    const { width: w, height: h } = canvas;
    g.fillStyle = INK;
    g.fillRect(0, 0, w, h);
    g.textBaseline = "middle";
    const put = (label, value, x, tone) => {
      g.textAlign = "left";
      g.font = "500 30px system-ui, sans-serif";
      g.fillStyle = DIM;
      g.fillText(label, x, h / 2 + 3);
      const wide = g.measureText(label).width;
      g.font = "700 72px system-ui, sans-serif";
      g.fillStyle = tone;
      g.fillText(value, x + wide + 18, h / 2 + 4);
    };
    put("Hits", String(this.hits), 34, this.left ? RED : ICE);
    put("Time", String(time || ROUND), 370, this.left ? ICE : DIM);
    put("Best", String(this.best), 680, ICE);
    map.needsUpdate = true;
  }

  update(t, dt, p) {
    this.t += dt;
    if (this.left) this.left = Math.max(0, this.left - dt);
    this.say();
    // nobody at the range: they stand still
    const near = p && p.distanceTo(this.vault.stand) < 9;
    this.go = clamp((this.go ?? 0) + (near ? dt : -dt) / 1.2, 0, 1);
    for (const q of this.list) {
      q.from += dt * q.fast * this.go * (this.left ? 1.35 : 1);
      q.o.position.x = q.x + q.wide * Math.sin(q.from);
      q.v += (-46 * q.tip - 3.4 * q.v) * dt;
      q.tip += q.v * dt;
      q.vr += (-20 * q.roll - 2.6 * q.vr) * dt;
      q.roll += q.vr * dt;
      q.out = Math.max(0, q.out - dt);
      // a hard hit throws it up under the rail, and it comes down again
      const up =
        q.out > 0
          ? clamp((1.6 - q.out) / 0.16, 0, 1) * clamp(q.out / 0.5, 0, 1)
          : 0;
      q.swing.rotation.z = -(q.tip + 1.75 * up);
      q.disc.rotation.y = q.roll;
      q.lit = Math.max(0, q.lit - dt / 0.8);
      q.paint.uniforms.power.value = 0.7 + 2.2 * q.lit * q.lit;
      q.disc.getWorldPosition(q.at);
    }
  }

  dispose() {
    this.board.map.dispose();
  }
}
