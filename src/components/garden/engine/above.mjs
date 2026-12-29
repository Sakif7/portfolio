// How high everything solid reaches, seen from above: drawn once and read
// back. On that he can land, and against that he flies. Blossoms are air.
import * as THREE from "three";

const VERTEX = /* glsl */ `
attribute float kind; uniform float low, high; varying float vH;
void main() {
  vec4 p = modelMatrix * vec4(position, 1.);
  vH = clamp((p.y - low) / (high - low), 0., 1.);
  gl_Position = projectionMatrix * viewMatrix * p;
  // blossoms, and what the lake mirrors
  if (kind > 1.5 && kind < 3.5) gl_Position = vec4(9., 9., 9., 1.);
}`;
const FRAGMENT = /* glsl */ `
varying float vH;
void main() { float v = vH * 65535.; float a = floor(v / 256.); gl_FragColor = vec4(a / 255., (v - a * 256.) / 255., 1., 1.); }`;

/** So many of its points make one of the coarse map, and so many of those are a tree's width. */
const COARSE = 4;
const NARROW = 5;
/** Half as wide is a gap he steps over, in points: 40 centimetres. */
const GAP = 4;

// for every point of a square map the highest (low: the lowest) not more than r
// points away, first along the rows, then along the columns. A line is cut into
// pieces as long as the window: the highest so far from the left and from the
// right of each piece is all one needs, whatever r is
function spread(map, n, r, low = false) {
  const w = 2 * r + 1;
  const flip = low ? 65535 : 0;
  const size = n + 2 * w;
  const [line, a, b] = [0, 1, 2].map(() => new Uint16Array(size));
  for (const [step, next] of [
    [1, n],
    [n, 1],
  ]) {
    const to = new Uint16Array(map.length);
    for (let j = 0; j < n; j++) {
      const o = j * next;
      for (let i = 0; i < n; i++) line[i + r] = map[o + i * step] ^ flip;
      for (let i = 0; i < size; i++) {
        const v = line[i];
        a[i] = i % w && a[i - 1] > v ? a[i - 1] : v;
      }
      for (let i = size - 1; i >= 0; i--) {
        const v = line[i];
        b[i] = (i + 1) % w && i < size - 1 && b[i + 1] > v ? b[i + 1] : v;
      }
      for (let i = 0; i < n; i++) {
        const [u, v] = [b[i], a[i + 2 * r]];
        to[o + i * step] = (u > v ? u : v) ^ flip;
      }
    }
    map = to;
  }
  return map;
}

export class Above {
  /**
   * @param R       the renderer
   * @param meshes  all that is solid
   * @param o       { x, z, half, low, high }: the middle of a square, half its
   *                side, and between which heights it looks
   */
  constructor(R, meshes, { x, z, half, low, high, n = 1024 }) {
    Object.assign(this, { x, z, half, low, high, n });
    const eye = new THREE.OrthographicCamera(
      -half,
      half,
      half,
      -half,
      1,
      high - low + 3,
    );
    eye.position.set(x, high + 2, z);
    // north is up in it
    eye.up.set(0, 0, -1);
    eye.lookAt(x, low, z);
    eye.updateMatrixWorld(true);
    const map = new THREE.WebGLRenderTarget(n, n, {
      type: THREE.UnsignedByteType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
    });
    const flat = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: { low: { value: low }, high: { value: high } },
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const scene = new THREE.Scene();
    for (const o of meshes) {
      // (what was never drawn yet doesn't know which way it is turned)
      o.updateWorldMatrix(true, false, true);
      const m = new THREE.Mesh(o.geometry, flat);
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      m.matrix.copy(o.matrixWorld);
      scene.add(m);
    }
    const clear = R.getClearColor(new THREE.Color());
    const alpha = R.getClearAlpha();
    const pixels = new Uint8Array(n * n * 4);
    R.setRenderTarget(map);
    R.setClearColor(0, 1);
    R.clear();
    R.render(scene, eye);
    R.readRenderTargetPixels(map, 0, 0, n, n, pixels);
    R.setRenderTarget(null);
    R.setClearColor(clear, alpha);
    map.dispose();
    flat.dispose();
    const h = new Uint16Array(n * n);
    for (let i = 0; i < h.length; i++)
      h[i] = pixels[i * 4] * 256 + pixels[i * 4 + 1];
    // gaps too narrow for him are closed: nobody falls between two houses
    this.h = spread(spread(h, n, GAP), n, GAP, true);
    this.big = this.broad();
  }

  // the same coarser, and without what is narrow: no trees, no poles, only
  // hills and houses
  broad() {
    const { n, h } = this;
    const m = n / COARSE;
    const map = new Uint16Array(m * m).fill(65535);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const o = Math.floor(j / COARSE) * m + Math.floor(i / COARSE);
        if (h[j * n + i] < map[o]) map[o] = h[j * n + i];
      }
    // the lowest close by, then the highest of those
    return spread(spread(map, m, NARROW, true), m, NARROW);
  }

  /** How high the hill or the house there is. */
  wide(x, z) {
    const m = this.n / COARSE;
    const at = (v) =>
      Math.max(0, Math.min(m - 1.001, (v / (2 * this.half)) * m - 0.5));
    const u = at(x - this.x + this.half);
    const v = at(this.z - z + this.half);
    const i = Math.floor(u);
    const j = Math.floor(v);
    const [a, b, o, q] = [u - i, v - j, j * m + i, this.big];
    const h =
      (q[o] * (1 - a) + q[o + 1] * a) * (1 - b) +
      (q[o + m] * (1 - a) + q[o + m + 1] * a) * b;
    return this.low + (h / 65535) * (this.high - this.low);
  }

  /** The highest solid thing there; the lowest there is where there is none. */
  at(x, z) {
    const { n, half } = this;
    const i = Math.floor(((x - this.x + half) / (2 * half)) * n);
    const j = Math.floor(((this.z - z + half) / (2 * half)) * n);
    if (i < 0 || j < 0 || i >= n || j >= n) return this.low;
    return this.low + (this.h[j * n + i] / 65535) * (this.high - this.low);
  }

  /** The same without steps, as soles feel it. */
  soft(x, z) {
    const c = (2 * this.half) / this.n;
    const u = x / c - Math.floor(x / c);
    const v = z / c - Math.floor(z / c);
    const [a, b] = [x - u * c, z - v * c];
    const p = [
      this.at(a, b),
      this.at(a + c, b),
      this.at(a, b + c),
      this.at(a + c, b + c),
    ];
    // not halfway down an edge
    if (Math.max(...p) - Math.min(...p) > 0.4) return this.at(x, z);
    return (
      (p[0] * (1 - u) + p[1] * u) * (1 - v) + (p[2] * (1 - u) + p[3] * u) * v
    );
  }

  /**
   * How far a line goes from p along d, at most far, before a hill or a house
   * stands in its way, higher over it than `most`. What is over p itself
   * doesn't count.
   */
  clear(p, d, far, most) {
    const step = 0.12;
    let open = false;
    for (let s = 0; s < far; s += step) {
      const y = p.y + d.y * s;
      const over = this.wide(p.x + d.x * s, p.z + d.z * s) - y;
      if (over < 0) open = true;
      if (open && over > most) return Math.max(0, s - step);
    }
    return far;
  }
}
