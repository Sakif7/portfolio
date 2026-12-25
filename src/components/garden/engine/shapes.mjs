// Small solid things put together from boxes and turned shapes, with a colour
// on every corner. For what moves; everything that stands still was made in
// Blender. Axes: x right, y up, z towards the viewer.
import * as THREE from "three";

export class Shapes {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.i = [];
    this.m = new THREE.Matrix4();
  }

  at(matrix) {
    this.m.copy(matrix);
    return this;
  }

  put(points, normal, color, faces) {
    const base = this.p.length / 3;
    const turn = new THREE.Matrix3().getNormalMatrix(this.m);
    const v = new THREE.Vector3();
    points.forEach((q, k) => {
      v.set(...q).applyMatrix4(this.m);
      this.p.push(v.x, v.y, v.z);
      v.set(...(Array.isArray(normal[0]) ? normal[k] : normal))
        .applyMatrix3(turn)
        .normalize();
      this.n.push(v.x, v.y, v.z);
      const c = Array.isArray(color[0]) ? color[k] : color;
      this.c.push(c[0], c[1], c[2], c[3] ?? 0);
    });
    for (const f of faces) this.i.push(...f.map((k) => base + k));
  }

  box([x, y, z], [w, h, d], color) {
    const [a, b, c] = [w / 2, h / 2, d / 2];
    for (const [nx, ny, nz] of [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1],
    ]) {
      const u = nx ? [0, 1, 0] : [1, 0, 0];
      const w_ = [
        ny * u[2] - nz * u[1],
        nz * u[0] - nx * u[2],
        nx * u[1] - ny * u[0],
      ];
      const at = (s, t) => [
        x + (nx + u[0] * s + w_[0] * t) * a,
        y + (ny + u[1] * s + w_[1] * t) * b,
        z + (nz + u[2] * s + w_[2] * t) * c,
      ];
      this.put(
        [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)],
        [nx, ny, nz],
        color,
        [
          [0, 1, 2],
          [0, 2, 3],
        ],
      );
    }
  }

  // rings: [radius, height, color?] from the bottom up, turned round y
  turn(rings, sides, color, { closed = false, height = null } = {}) {
    const points = [];
    const normals = [];
    const colors = [];
    const faces = [];
    rings.forEach(([r, y, own], j) => {
      const a = rings[Math.max(0, j - 1)];
      const b = rings[Math.min(rings.length - 1, j + 1)];
      const slope = Math.atan2(a[0] - b[0], b[1] - a[1] || 1e-6);
      for (let k = 0; k <= sides; k++) {
        const t = (k / sides) * Math.PI * 2;
        points.push([
          Math.cos(t) * r,
          height ? height(j, t, y, r) : y,
          Math.sin(t) * r,
        ]);
        normals.push([
          Math.cos(t) * Math.cos(slope),
          Math.sin(slope),
          Math.sin(t) * Math.cos(slope),
        ]);
        colors.push(own ?? color);
      }
    });
    const w = sides + 1;
    for (let j = 0; j < rings.length - 1; j++)
      for (let k = 0; k < sides; k++) {
        const o = j * w + k;
        faces.push([o, o + w, o + w + 1], [o, o + w + 1, o + 1]);
      }
    this.put(points, normals, colors, faces);
    if (closed)
      for (const [j, up] of [
        [0, -1],
        [rings.length - 1, 1],
      ]) {
        const [r, y, own] = rings[j];
        const lid = [[0, y, 0]];
        for (let k = 0; k <= sides; k++) {
          const t = (k / sides) * Math.PI * 2;
          lid.push([Math.cos(t) * r, y, Math.sin(t) * r]);
        }
        this.put(
          lid,
          [0, up, 0],
          own ?? color,
          Array.from({ length: sides }, (_, k) => [0, k + 1, k + 2]),
        );
      }
  }

  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 4));
    g.setIndex(this.i);
    return g;
  }
}

/**
 * The stamp for the book: a brass foot and a turned handle of dark wood, here
 * with z up. The fourth part of a corner's colour says how much is metal.
 */
export function stamp() {
  const BRASS = [0.62, 0.4, 0.15, 1];
  const WOOD = [0.095, 0.036, 0.018, 0];
  // radius, height, colour; the same point twice makes an edge
  const line = [
    [0, 0, BRASS],
    [0.0335, 0, BRASS],
    [0.0335, 0, BRASS],
    [0.0342, 0.0012, BRASS],
    [0.0342, 0.0085, BRASS],
    [0.0325, 0.0104, BRASS],
    [0.024, 0.0128, BRASS],
    [0.0148, 0.0166, BRASS],
    [0.0148, 0.0166, BRASS],
    [0.0162, 0.0182, BRASS],
    [0.0148, 0.0198, BRASS],
    [0.0132, 0.0198, WOOD],
    [0.0112, 0.0235, WOOD],
    [0.0104, 0.029, WOOD],
    [0.0118, 0.035, WOOD],
    [0.0155, 0.0408, WOOD],
    [0.0186, 0.0466, WOOD],
    [0.0194, 0.0528, WOOD],
    [0.0178, 0.0592, WOOD],
    [0.0134, 0.0642, WOOD],
    [0.0068, 0.0668, WOOD],
    [0, 0.0674, WOOD],
  ];
  const n = 48;
  const pos = [];
  const nrm = [];
  const col = [];
  const idx = [];
  const same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1];
  line.forEach(([r, z, color], i) => {
    // the slope between the neighbours, but never across an edge
    const here = line[i];
    const a = same(line[i - 1], here) ? here : (line[i - 1] ?? here);
    const b = same(line[i + 1], here) ? here : (line[i + 1] ?? here);
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const out = (b[1] - a[1]) / l;
    const up = (a[0] - b[0]) / l;
    for (let k = 0; k <= n; k++) {
      const w = (k / n) * Math.PI * 2;
      pos.push(Math.cos(w) * r, Math.sin(w) * r, z);
      nrm.push(Math.cos(w) * out, Math.sin(w) * out, up);
      col.push(...color);
      if (!i || !k) continue;
      const c = i * (n + 1) + k;
      const d = c - n - 1;
      idx.push(d - 1, d, c, d - 1, c, c - 1);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setIndex(idx);
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
  return g;
}
