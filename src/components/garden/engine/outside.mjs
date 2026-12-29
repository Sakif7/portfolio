// What stands outside the fence: the hill with the dojo's gates, the great gate
// in the lake, the first houses of the town and the woods between them. They
// are plain shapes; their colours come from one picture, taken in the middle of
// the garden, so they carry the light and the haze they were rendered with.
import * as THREE from "three";
import * as S from "./shaders.mjs";

const SLICES = 8; // drawn in slices, like a cake: what is behind one isn't drawn
export const [GROUND, THING, BLOOM] = [0, 1, 2];
const MIRROR = 3;
/** The woods: like what was built, but whoever flies sees them from all sides. */
const FIR = 4;
/** In the file: what was built, the ground, the blossoms, what the lake mirrors. */
const ORDER = [THING, GROUND, BLOOM, MIRROR];
const MIDDLE = { x: 0.4, z: 1.4 };

/** Numbers that lie column by column, each written as the step from the one before. */
export class Columns {
  constructor(buffer) {
    this.from = new Uint8Array(buffer);
    this.at = 0;
  }

  next(n, by = 0) {
    const { from, at } = this;
    const to = by ? new Float32Array(n) : new Uint16Array(n);
    let v = 0;
    for (let i = 0; i < n; i++) {
      v = (v + (from[at + i] | (from[at + n + i] << 8))) & 0xffff;
      to[i] = by ? ((v << 16) >> 16) / by : v;
    }
    this.at += 2 * n;
    return to;
  }

  shape([points, faces], by) {
    const p = [0, 1, 2].map(() => this.next(points, by));
    const f = [0, 1, 2].map(() => this.next(faces));
    return { points, faces, p, f };
  }
}

/**
 * Puts every fir in its place and everything together.
 * @param order   what the parts in the file are, one after the other
 * @param middle  { x, z }: where the slices meet
 * @param low     the file says for the ground how low one sees the lake there
 * @param stands  what the firs are: those of the first kind, and of the second
 */
export function build(
  { fir, firs, rest },
  buffer,
  { order, middle, low, stands = [THING] },
) {
  const slice = (x, z) =>
    Math.min(
      SLICES - 1,
      Math.floor(
        (Math.atan2(x - middle.x, middle.z - z) / (2 * Math.PI) + 0.5) * SLICES,
      ),
    );
  const c = new Columns(buffer);
  const trees = fir.map((n) => c.shape(n, 16384));
  const kind = c.next(firs, 1);
  const [x, y, z] = [96, 96, 96].map((by) => c.next(firs, by));
  const size = c.next(firs, 2048);
  const [a, b] = [8192, 8192].map((by) => c.next(firs, by));
  const turn = c.next(firs);
  const parts = rest.map((n, i) => {
    const part = c.shape(n, 128);
    if (low && order[i] === GROUND) part.rise = c.next(n[0]);
    return part;
  });

  const tree = (i) => trees[kind[i] % trees.length];
  let n = parts.reduce((k, p) => k + p.points, 0);
  const faces = new Uint32Array(SLICES);
  for (let i = 0; i < firs; i++) {
    n += tree(i).points;
    faces[slice(x[i], z[i])] += tree(i).faces;
  }
  const homes = parts.map(({ p, f, faces: many }) => {
    const to = new Uint8Array(many);
    for (let i = 0; i < many; i++) {
      const m = (k) => (p[k][f[0][i]] + p[k][f[1][i]] + p[k][f[2][i]]) / 3;
      to[i] = slice(m(0), m(2));
      faces[to[i]]++;
    }
    return to;
  });

  const at = new Float32Array(n * 3);
  const what = new Uint8Array(n);
  // how low one sees the lake from the middle, in 64ths of a degree
  const rise = low ? new Int16Array(n).fill(94 * 64) : null;
  const index = Array.from(faces, (k) => new Uint32Array(k * 3));
  const full = new Uint32Array(SLICES);
  let first = 0;
  const face = (s, i, j, k) => {
    const to = index[s];
    to[full[s]++] = first + i;
    to[full[s]++] = first + j;
    to[full[s]++] = first + k;
  };
  parts.forEach(({ points, p, f, faces: many }, k) => {
    for (let i = 0; i < points; i++)
      for (let j = 0; j < 3; j++) at[(first + i) * 3 + j] = p[j][i];
    what.fill(order[k], first, first + points);
    if (parts[k].rise) rise.set(parts[k].rise, first);
    for (let i = 0; i < many; i++) face(homes[k][i], f[0][i], f[1][i], f[2][i]);
    first += points;
  });
  for (let i = 0; i < firs; i++) {
    const { points, p, f, faces: many } = tree(i);
    const s = slice(x[i], z[i]);
    const [sa, ca] = [Math.sin(a[i]), Math.cos(a[i])];
    const [sb, cb] = [Math.sin(b[i]), Math.cos(b[i])];
    const [sc, cc] = [Math.sin(turn[i] / 8192), Math.cos(turn[i] / 8192)];
    for (let j = 0; j < points; j++) {
      // turned as Blender turns: about x, then y, then z, and there z is up
      const u = p[0][j] * size[i];
      const v = -p[2][j] * size[i];
      const w = p[1][j] * size[i];
      const v1 = ca * v - sa * w;
      const w1 = sa * v + ca * w;
      const u2 = cb * u + sb * w1;
      const o = (first + j) * 3;
      at[o] = x[i] + cc * u2 - sc * v1;
      at[o + 1] = y[i] + cb * w1 - sb * u;
      at[o + 2] = z[i] - (sc * u2 + cc * v1);
    }
    const stand = stands[Math.floor(kind[i] / trees.length)];
    what.fill(stand, first, first + points);
    for (let j = 0; j < many; j++) face(s, f[0][j], f[1][j], f[2][j]);
    first += points;
  }
  return { at, what, rise, index };
}

/**
 * The slices as meshes, of which only those are drawn that lie before the lens.
 * @param reach  how far off the nearest and the farthest things in them are
 */
export function slices({ at, what, rise, index }, material, middle, reach) {
  const position = new THREE.BufferAttribute(at, 3);
  const kind = new THREE.BufferAttribute(what, 1);
  const low = rise && new THREE.BufferAttribute(rise, 1);
  const group = new THREE.Group();
  index.forEach((list, i) => {
    if (!list.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", position);
    g.setAttribute("kind", kind);
    if (low) g.setAttribute("low", low);
    g.setIndex(new THREE.BufferAttribute(list, 1));
    const mesh = new THREE.Mesh(g, material);
    mesh.frustumCulled = false;
    // a few points all over the slice: is one of them before the lens?
    mesh.userData.points = [0, 0.25, 0.5, 0.75, 1].flatMap((k) => {
      const a = ((i + k) / SLICES - 0.5) * 2 * Math.PI;
      return reach.map((r) => [
        middle.x + r * Math.sin(a),
        middle.z - r * Math.cos(a),
      ]);
    });
    mesh.matrixAutoUpdate = false;
    mesh.renderOrder = 3; // after the place itself: most of it hides behind that
    group.add(mesh);
  });
  const ahead = new THREE.Vector3();
  return {
    group,
    /** Only the slices that lie before the lens are drawn. */
    see(camera) {
      camera.getWorldDirection(ahead);
      const { x, z } = camera.position;
      const l = Math.hypot(ahead.x, ahead.z);
      // looking far down or up one sees all round
      const all = l < 0.6;
      const wide =
        Math.atan(
          Math.tan((camera.fov * Math.PI) / 360) * Math.max(1, camera.aspect),
        ) + 0.3;
      const least = Math.cos(Math.min(Math.PI, wide / Math.max(0.6, l)));
      for (const o of group.children)
        o.visible =
          all ||
          o.userData.points.some(([a, b]) => {
            const [u, v] = [a - x, b - z];
            return (u * ahead.x + v * ahead.z) / (Math.hypot(u, v) * l) > least;
          });
    },
  };
}

/** As far as the garden's own ground goes; in the south, to the fence. See rim. */
const HOME = { x0: -13.6, x1: 14.55, y0: -13.1, y1: 14.2 };

/**
 * The strip of land right round the fence. Only who flies sees it so near:
 * it joins the lawn on this side of the fence to the meadow on the other.
 * @param buffer    how high it is, corner by corner of a grid, in millimetres
 * @param material  what the rest of the land is drawn with
 */
export function rim(buffer, material) {
  const [nx, ny] = new Int16Array(buffer, 0, 2);
  const x = new Int16Array(buffer, 4, nx);
  const y = new Int16Array(buffer, 4 + nx * 2, ny); // to the north
  const h = new Int16Array(buffer, 4 + (nx + ny) * 2, nx * ny);
  const NONE = 32767;
  const off = (i, j) =>
    Math.max(
      HOME.x0 - x[i] / 1000,
      x[i] / 1000 - HOME.x1,
      HOME.y0 - y[j] / 1000,
      y[j] / 1000 - HOME.y1,
    );
  const at = new Float32Array(h.length * 3);
  for (let j = 0, o = 0; j < ny; j++)
    for (let i = 0; i < nx; i++, o += 3) {
      const z = h[j * nx + i];
      at.set([x[i] / 1000, z === NONE ? -9 : z / 1000, y[j] / -1000], o);
    }
  const index = [];
  for (let j = 0; j + 1 < ny; j++)
    for (let i = 0; i + 1 < nx; i++) {
      const a = j * nx + i;
      const four = [a, a + 1, a + nx + 1, a + nx];
      if (four.some((k) => h[k] === NONE)) continue;
      const out = Math.max(
        off(i, j),
        off(i + 1, j),
        off(i, j + 1),
        off(i + 1, j + 1),
      );
      // further in below the lawn nobody sees it
      if (out < -1.25) continue;
      index.push(four[0], four[1], four[2], four[0], four[2], four[3]);
    }
  const g = new THREE.BufferGeometry();
  const one = (v) =>
    new THREE.BufferAttribute(new Float32Array(h.length).fill(v), 1);
  g.setAttribute("position", new THREE.BufferAttribute(at, 3));
  // ground, but not the kind that makes room
  g.setAttribute("kind", one(-1));
  g.setAttribute("low", one(94 * 64));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 3;
  mesh.visible = false;
  return mesh;
}

/** @param world  the garden: its files, its picture of the distance, its light */
export function outside(world) {
  const { meta, numbers, pictures } = world;
  const material = world.material(
    S.outsideV,
    S.outsideF,
    {
      map: { value: pictures.pano },
      things: { value: pictures.near },
      M: { value: new THREE.Vector2(meta.M.pano, meta.M.near) },
      eveMap: { value: pictures.pano },
      eveThings: { value: pictures.near },
      eveM: { value: new THREE.Vector2(1, 1) },
      skyMap: { value: world.airs },
      highTop: { value: null },
      highTopEve: { value: null },
      rimTop: { value: null },
      rimTopEve: { value: null },
    },
    { alphaToCoverage: true },
  );
  pictures.near.wrapS = THREE.RepeatWrapping;
  const shapes = build(meta.near, numbers.near, {
    order: ORDER,
    middle: MIDDLE,
    low: true,
    stands: [FIR],
  });
  return {
    ...slices(shapes, material, MIDDLE, [13.5, 17, 22, 30, 45, 80, 165]),
    /** The evening's pictures. */
    dusk(evening, M) {
      const { uniforms: u } = material;
      evening.near.wrapS = THREE.RepeatWrapping;
      u.eveMap.value = evening.pano;
      u.eveThings.value = evening.near;
      u.eveM.value.set(M.pano, M.near);
    },
  };
}
