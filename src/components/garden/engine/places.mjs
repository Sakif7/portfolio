// The seven places, in the order the wind leads through them. Coordinates are
// in Blender axes (x east, y north), headings in degrees clockwise from north.
//
// stand: where the little post with the stamp stands, and which way it looks.
// arrive: where he appears when the map brings him here.

export const PLACES = [
  {
    id: "garden",
    name: "The garden",
    stand: [0.35, -5.02, 160],
    arrive: [0.95, -6.7, 340],
  },
  {
    id: "house",
    name: "The house",
    stand: [-1.72, 5.06, 205],
    arrive: [-0.75, 4.15, 330],
  },
  {
    id: "workshop",
    name: "The workshop",
    stand: [7.98, 1.64, 195],
    arrive: [7.9, -0.4, 12],
  },
  {
    id: "pier",
    name: "The pier",
    stand: [3.72, -0.93, 100],
    arrive: [6.75, -1.35, 275],
  },
  {
    id: "road",
    name: "The road",
    stand: [7.42, -11.25, 60],
    arrive: [7.95, -8.7, 186],
  },
  {
    id: "bamboo",
    name: "The bamboo",
    stand: [-6.15, -6.45, 30],
    arrive: [-5.0, -5.4, 235],
  },
  {
    id: "shrine",
    name: "The shrine",
    stand: [-8.55, 1.72, 110],
    arrive: [-6.7, -0.7, 285],
  },
];
export const PLACE = Object.fromEntries(PLACES.map((p) => [p.id, p]));

/** Where he stands when the garden opens: on the lawn, a few steps from everything one can do. */
export const START = { at: [0.85, -6.85], face: 17 };

/** Degrees clockwise from north, as his heading in the page. */
export const heading = (deg) => Math.PI - (deg * Math.PI) / 180;

/**
 * Which way to walk to a place from anywhere: distances over the ground he can
 * walk on, once per place.
 */
export class Ways {
  constructor(ground, cell = 0.25) {
    this.ground = ground;
    this.cell = cell;
    this.nx = Math.floor((ground.nx * ground.cell) / cell);
    this.ny = Math.floor((ground.ny * ground.cell) / cell);
    this.maps = new Map();
    const n = this.nx * this.ny;
    this.cost = new Float32Array(n);
    this.h = new Float32Array(n);
    for (let j = 0; j < this.ny; j++)
      for (let i = 0; i < this.nx; i++) {
        const [x, y] = this.middle(i, j);
        const room = ground.room(x, -y);
        const kind = ground.kind(x, -y);
        // paths and planks are nicer to walk than grass, edges are avoided
        this.cost[j * this.nx + i] =
          room < 0.2
            ? 0
            : (kind === "grass" ? 1.45 : 1) +
              (room < 0.55 ? (0.55 - room) * 3 : 0);
        this.h[j * this.nx + i] = ground.height(x, -y);
      }
  }

  middle(i, j) {
    const g = this.ground;
    return [g.x0 + (i + 0.5) * this.cell, g.y0 + (j + 0.5) * this.cell];
  }

  /** Distances from everywhere to one spot (Blender axes). */
  to(id, x, y) {
    if (this.maps.has(id)) return this.maps.get(id);
    const { nx, ny, cost, h } = this;
    const d = new Float32Array(nx * ny).fill(Infinity);
    let i0 = Math.round((x - this.ground.x0) / this.cell - 0.5);
    let j0 = Math.round((y - this.ground.y0) / this.cell - 0.5);
    // the nearest square one can stand on
    let best = Infinity;
    for (let j = j0 - 5; j <= j0 + 5; j++)
      for (let i = i0 - 5; i <= i0 + 5; i++) {
        if (i < 0 || j < 0 || i >= nx || j >= ny || !cost[j * nx + i]) continue;
        const [a, b] = this.middle(i, j);
        const q = Math.hypot(a - x, b - y);
        if (q < best) [best, this.i, this.j] = [q, i, j];
      }
    if (best < Infinity) [i0, j0] = [this.i, this.j];
    // squares in rings of growing distance
    const buckets = [[j0 * nx + i0]];
    d[j0 * nx + i0] = 0;
    const step = 0.125;
    for (let k = 0; k < buckets.length; k++) {
      for (const o of buckets[k] ?? []) {
        if (d[o] < k * step - 1e-6) continue;
        const i = o % nx;
        const j = (o - i) / nx;
        for (let a = -1; a < 2; a++)
          for (let b = -1; b < 2; b++) {
            if (!a && !b) continue;
            const u = i + a;
            const v = j + b;
            if (u < 0 || v < 0 || u >= nx || v >= ny) continue;
            const p = v * nx + u;
            if (!cost[p] || Math.abs(h[p] - h[o]) > 0.32) continue;
            const q =
              d[o] + this.cell * Math.hypot(a, b) * 0.5 * (cost[p] + cost[o]);
            if (q < d[p] - 1e-5) {
              d[p] = q;
              const at = Math.max(k, Math.floor(q / step));
              (buckets[at] ??= []).push(p);
            }
          }
      }
    }
    this.maps.set(id, d);
    return d;
  }

  far(map, x, y) {
    const u = (x - this.ground.x0) / this.cell - 0.5;
    const v = (y - this.ground.y0) / this.cell - 0.5;
    const i = Math.max(0, Math.min(this.nx - 2, Math.floor(u)));
    const j = Math.max(0, Math.min(this.ny - 2, Math.floor(v)));
    let s = 0;
    let w = 0;
    for (const [a, b] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ]) {
      const q = map[(j + b) * this.nx + i + a];
      if (q === Infinity) continue;
      const k = Math.max(
        1e-3,
        (a ? u - i : 1 - u + i) * (b ? v - j : 1 - v + j),
      );
      s += q * k;
      w += k;
    }
    return w ? s / w : Infinity;
  }

  /** The direction to walk in, as [x, y], or null when there. */
  way(map, x, y) {
    const here = this.far(map, x, y);
    if (here < 0.4) return null;
    let bx = 0;
    let by = 0;
    let sum = 0;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const d = this.far(map, x + c * 0.45, y + s * 0.45);
      const w = d === Infinity ? 0 : Math.exp((here - d) * 9);
      bx += c * w;
      by += s * w;
      sum += w;
    }
    const l = Math.hypot(bx, by);
    return sum && l > 1e-6 ? [bx / l, by / l] : null;
  }
}
