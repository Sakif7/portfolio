// Hard-edged things put together from facets: plates with their edges taken
// off, turned pieces, bars. Every facet has one colour and one direction.
// The fourth part of a colour: 0 to 1 is how much of it is metal, 2 glows.
import * as THREE from "three";

const { Vector3: V, Matrix4: M4, Quaternion: Q } = THREE;

export class Facets {
  constructor() {
    this.list = [];
    this.m = new M4();
    this.flip = false;
  }

  /** Where the next pieces go; a mirroring matrix is fine. */
  at(m) {
    this.m.copy(m);
    this.flip = m.determinant() < 0;
    return this;
  }

  tri(a, b, c, color) {
    let [p, q, r] = [a, b, c].map((v) => v.clone().applyMatrix4(this.m));
    if (this.flip) [q, r] = [r, q];
    const n = new V().subVectors(q, p).cross(new V().subVectors(r, p));
    if (n.lengthSq() < 1e-16) return;
    this.list.push({ p: [p, q, r], n: n.normalize(), c: color });
  }

  quad(a, b, c, d, color) {
    this.tri(a, b, c, color);
    this.tri(a, c, d, color);
  }

  /**
   * A box with its edges taken off.
   * taper: how wide it is at the top against the bottom, [x, z]; shift: how
   * far the top has moved, [x, z].
   */
  plate(
    [x, y, z],
    [w, h, d],
    color,
    { bevel = 0.012, taper = [1, 1], shift = [0, 0], edge } = {},
  ) {
    const half = [w / 2, h / 2, d / 2];
    const b = Math.min(bevel, half[0] * 0.8, half[1] * 0.8, half[2] * 0.8);
    const rim = edge ?? color.map((v, i) => (i < 3 ? v * 1.18 + 0.012 : v));
    // a corner seen along one axis: full there, set back in the other two
    const at = (s, axis) => {
      const p = [0, 1, 2].map((k) => s[k] * (half[k] - (k === axis ? 0 : b)));
      const u = (p[1] / half[1] + 1) / 2;
      return new V(
        x + p[0] * (1 + (taper[0] - 1) * u) + shift[0] * u,
        y + p[1],
        z + p[2] * (1 + (taper[1] - 1) * u) + shift[1] * u,
      );
    };
    const S = [1, -1];
    for (const axis of [0, 1, 2]) {
      const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
      for (const s of S) {
        const c = (a, e) => {
          const q = [0, 0, 0];
          q[axis] = s;
          q[u] = a;
          q[v] = e;
          return at(q, axis);
        };
        const f = [c(-1, -1), c(1, -1), c(1, 1), c(-1, 1)];
        if (s < 0) f.reverse();
        this.quad(...f, color);
      }
      // the edges along this axis
      for (const a of S)
        for (const e of S) {
          const c = (t, on) => {
            const q = [0, 0, 0];
            q[axis] = t;
            q[u] = a;
            q[v] = e;
            return at(q, on);
          };
          const f = [c(-1, u), c(-1, v), c(1, v), c(1, u)];
          if (a * e < 0) f.reverse();
          this.quad(...f, rim);
        }
    }
    for (const a of S)
      for (const e of S)
        for (const i of S) {
          const f = [0, 1, 2].map((k) => at([a, e, i], k));
          if (a * e * i < 0) f.reverse();
          this.tri(...f, rim);
        }
    return this;
  }

  /** Turned round y: rings of [radius, height, colour?] from the bottom up. */
  turn(rings, sides, color, { closed = true, from = 0 } = {}) {
    const at = (r, y, k) => {
      const a = from + (k / sides) * Math.PI * 2;
      return new V(Math.sin(a) * r, y, Math.cos(a) * r);
    };
    for (let j = 0; j < rings.length - 1; j++) {
      const [r, y] = rings[j];
      const [s, z, own] = rings[j + 1];
      for (let k = 0; k < sides; k++)
        this.quad(
          at(r, y, k),
          at(r, y, k + 1),
          at(s, z, k + 1),
          at(s, z, k),
          own ?? color,
        );
    }
    if (closed)
      for (const [j, up] of [
        [0, false],
        [rings.length - 1, true],
      ]) {
        const [r, y, own] = rings[j];
        if (r < 1e-4) continue;
        const mid = new V(0, y, 0);
        for (let k = 0; k < sides; k++) {
          const [a, b] = [at(r, y, k), at(r, y, k + 1)];
          if (up) this.tri(mid, a, b, own ?? color);
          else this.tri(mid, b, a, own ?? color);
        }
      }
    return this;
  }

  /** The same, along any line. rings: [radius, share of the way, colour?] */
  bar(a, b, rings, sides, color, o) {
    const from = new V(...a);
    const way = new V(...b).sub(from);
    const l = way.length();
    const keep = this.m.clone();
    const { flip } = this;
    this.m.multiply(
      new M4().compose(
        from,
        new Q().setFromUnitVectors(new V(0, 1, 0), way.divideScalar(l)),
        new V(1, 1, 1),
      ),
    );
    this.turn(
      rings.map(([r, u, c]) => [r, u * l, c]),
      sides,
      color,
      o,
    );
    this.m.copy(keep);
    this.flip = flip;
    return this;
  }

  /** How big it all is. */
  get box() {
    const b = new THREE.Box3();
    for (const { p } of this.list) for (const q of p) b.expandByPoint(q);
    return b;
  }

  done() {
    return solid(this.list);
  }
}

/** Triangles { p: [three corners], n, c } as a geometry. */
export function solid(list, scale = 1) {
  const g = new THREE.BufferGeometry();
  const put = (name, size, f) =>
    g.setAttribute(
      name,
      new THREE.Float32BufferAttribute(list.flatMap(f), size),
    );
  put("position", 3, ({ p }) =>
    p.flatMap((q) => [q.x * scale, q.y * scale, q.z * scale]),
  );
  put("normal", 3, ({ n }) => [0, 1, 2].flatMap(() => [n.x, n.y, n.z]));
  put("color", 4, ({ c }) =>
    [0, 1, 2].flatMap(() => [c[0], c[1], c[2], c[3] ?? 0]),
  );
  return g;
}
