// What he can stand on and what stops him: a map of the garden from above,
// five centimetres a cell, made from the real geometry.
// Heights and places are in the page's axes: x to the east, y up, z to the south.

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** What the ground is made of, for the sound of his steps. */
export const KINDS = ["", "grass", "gravel", "stone", "wood"];

export class Ground {
  /**
   * @param buffer  heights (16 bit), room to the nearest edge (8 bit), kind
   *                (8 bit), then the coarse blocks that stop the camera
   * @param meta    { nx, ny, x0, y0, cell, base, span, solid: { nx, ny, nz,
   *                z0, cell } }
   */
  constructor(buffer, meta) {
    /** The lowest height in the map, and how far it reaches from there. */
    this.base = -0.5;
    this.span = 2;
    Object.assign(this, meta);
    const n = this.nx * this.ny;
    this.h = new Uint16Array(buffer, 0, n);
    this.d = new Uint8Array(buffer, n * 2, n);
    this.k = new Uint8Array(buffer, n * 3, n);
    this.block = new Uint8Array(buffer, n * 4);
    /** Round things that come and go, such as standing bamboo: { x, z, r, on }. */
    this.posts = [];
    /** What he stands on from above, a roof for one: see above.mjs. Or null. */
    this.perch = null;
    /**
     * He came down where nobody walks, behind a house or among the bushes.
     * Until he has found out of there only what is solid stops him.
     */
    this.astray = false;
    /** What lies round the map is grass. */
    this.meadow = true;
    /** How far a point is beyond the end of the land: (x, z) => metres. */
    this.past = null;
    /** Lines the lens may not cross, and how low it may go: see follow.mjs. */
    this.fence = [];
    this.low = 0;
  }

  /** Becomes the map of another place; everyone who holds it goes along. */
  enter(place) {
    Object.assign(this, place);
    return this;
  }

  sample(map, x, z) {
    const u = clamp((x - this.x0) / this.cell - 0.5, 0, this.nx - 1.001);
    const v = clamp((-z - this.y0) / this.cell - 0.5, 0, this.ny - 1.001);
    const i = Math.floor(u);
    const j = Math.floor(v);
    const a = u - i;
    const b = v - j;
    const o = j * this.nx + i;
    return (
      (map[o] * (1 - a) + map[o + 1] * a) * (1 - b) +
      (map[o + this.nx] * (1 - a) + map[o + this.nx + 1] * a) * b
    );
  }

  height(x, z) {
    const { perch } = this;
    if (!perch) return this.floor(x, z);
    const top = perch.soft(x, z);
    return this.covers(x, z) ? Math.max(this.floor(x, z), top) : top;
  }

  /** The same without what he stands on. */
  floor(x, z) {
    return (this.sample(this.h, x, z) / 65535) * this.span + this.base;
  }

  /** Does the map reach that far? */
  covers(x, z) {
    const u = (x - this.x0) / this.cell;
    const v = (-z - this.y0) / this.cell;
    return u > 1 && v > 1 && u < this.nx - 2 && v < this.ny - 2;
  }

  /** Metres to the nearest edge he cannot cross; below zero he is past it. */
  room(x, z) {
    if (this.perch) return 1;
    let d = this.sample(this.d, x, z) / 100 - 0.55;
    for (const p of this.posts)
      if (p.on) d = Math.min(d, Math.hypot(x - p.x, z - p.z) - p.r);
    return d;
  }

  kind(x, z) {
    if (this.perch) return KINDS[this.meadow && !this.covers(x, z) ? 1 : 3];
    const i = Math.round((x - this.x0) / this.cell - 0.5);
    const j = Math.round((-z - this.y0) / this.cell - 0.5);
    if (i < 0 || j < 0 || i >= this.nx || j >= this.ny) return KINDS[1];
    return KINDS[this.k[j * this.nx + i]] || KINDS[1];
  }

  /**
   * Moves p by (dx, dz), sliding along walls and edges. r: his width; step: what
   * is higher than that is a wall.
   */
  slide(p, dx, dz, r, step = 0.3) {
    const parts = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.03));
    for (let s = 0; s < parts; s++) {
      if (this.astray) {
        if (this.room(p.x, p.z) >= r) this.astray = false;
        else {
          this.stray(p, dx / parts, dz / parts, r);
          continue;
        }
      }
      let x = p.x + dx / parts;
      let z = p.z + dz / parts;
      // on foot as well the land has an end
      if (this.perch && this.past) {
        const far = this.past(x, z);
        if (far > 0 && far > this.past(p.x, p.z)) return;
      }
      // (over a gap between two roofs his feet count, not what lies below)
      const from = Math.max(this.height(p.x, p.z), p.y ?? -99);
      for (let i = 0; i < 4; i++) {
        const d = this.room(x, z);
        if (d >= r) break;
        const e = 0.04;
        let gx = this.room(x + e, z) - this.room(x - e, z);
        let gz = this.room(x, z + e) - this.room(x, z - e);
        const l = Math.hypot(gx, gz);
        if (l < 1e-5) break;
        gx /= l;
        gz /= l;
        x += gx * (r - d);
        z += gz * (r - d);
      }
      // too high a step up counts as a wall
      if (this.height(x, z) - from > step) {
        if (this.height(x, p.z) - from <= step && this.room(x, p.z) >= r * 0.8)
          z = p.z;
        else if (
          this.height(p.x, z) - from <= step &&
          this.room(p.x, z) >= r * 0.8
        )
          x = p.x;
        else return;
      }
      if (this.room(x, z) < Math.min(r * 0.5, this.room(p.x, p.z))) return;
      p.x = x;
      p.z = z;
    }
  }

  // one step where nobody walks: along whatever is in the way
  stray(p, dx, dz, r) {
    const y = this.height(p.x, p.z);
    const l = Math.hypot(dx, dz) || 1;
    const stops = (x, z) =>
      this.height(x, z) - y > 0.3 ||
      [0.45, 1, 1.55].some((h) => this.solidAt(x, y + h, z));
    const caught = stops(p.x, p.z);
    for (const [a, b] of [
      [dx, dz],
      [dx, 0],
      [0, dz],
    ]) {
      if (!a && !b) continue;
      const x = p.x + a;
      const z = p.z + b;
      if (!caught && stops(x + (a / l) * r, z + (b / l) * r)) continue;
      p.x = x;
      p.z = z;
      return;
    }
  }

  /** Something solid here? In the page's axes. */
  solidAt(x, y, z) {
    const s = this.solid;
    const i = Math.floor((x - this.x0) / s.cell);
    const j = Math.floor((-z - this.y0) / s.cell);
    const k = Math.floor((y - s.z0) / s.cell);
    if (i < 0 || j < 0 || k < 0 || i >= s.nx || j >= s.ny || k >= s.nz)
      return false;
    const o = (k * s.ny + j) * s.nx + i;
    return ((this.block[o >> 3] >> (o & 7)) & 1) === 1;
  }

  /** How far one can go from a towards b, in metres, before something solid. */
  clear(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const l = Math.hypot(dx, dy, dz);
    const n = Math.max(1, Math.ceil(l / 0.06));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      if (this.solidAt(a.x + dx * t, a.y + dy * t, a.z + dz * t))
        return Math.max(0, ((i - 1) / n) * l);
    }
    return l;
  }
}
