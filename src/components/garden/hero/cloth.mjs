// Cloth on him: a net of points held together by lengths. What is held moves
// with his bones; the rest falls, swings behind his steps, catches the wind
// and slides off his body. No library, so that it also runs outside a browser.

const STEP = 1 / 150;
const key = (a, b) => (a < b ? a * 65536 + b : b * 65536 + a);

export class Cloth {
  /**
   * @param {object} d
   *  rest: places in the neutral stance in metres, three numbers a point
   *  tri: triangles, outside facing out
   *  pin: how firmly each point is held, 1 held to 0 free
   *  bone: the two bones a point follows, share: how much the first one counts
   *  uv: places on the pattern
   * @param {object} o how it behaves: see below
   */
  constructor(d, o = {}) {
    Object.assign(
      this,
      {
        weight: 9.8, // gravity
        calm: 1.1, // how fast movement dies down
        catch: 5.5, // how much the wind pushes on its face
        keep: 12, // how firmly it wants its cut shape
        loose: 0.35, // the share of that at the hem
        shape: 0, // extra firmness near the top, so that it stays on his shoulders
        until: 0.3, // how far down that reaches, as a share of its length
        wide: 0.1, // extra width towards the hem, for folds
        bend: 0.1, // stiffness of folds
        skew: 0.4, // stiffness along the diagonals
        rub: 0.35, // friction on his body
        gap: 0.012, // distance kept from his body
        swing: 0, // how far it may fly from its cut shape, as a share of the way to where it is held; 0: as it likes
        passes: 2,
        thick: 0.0022,
      },
      o,
    );
    const { rest, tri, pin } = d;
    const n = (this.n = rest.length / 3);
    this.d = d;
    this.p = new Float64Array(rest);
    this.v = new Float64Array(n * 3);
    this.goal = new Float64Array(rest);
    this.from = new Float64Array(rest);
    this.now = new Float64Array(rest);
    this.o = new Float64Array(n * 3);
    this.nrm = new Float32Array(n * 3);
    this.free = Float64Array.from(pin, (x) => (x >= 1 ? 0 : 1));
    this.net(rest, tri, pin);
    this.skin(tri, d.uv);
    this.fresh = true;
    this.time = 0;
  }

  // the lengths that hold it together: threads, diagonals, folds, and a leash
  // from every point to where its column is held
  net(rest, tri, pin) {
    const n = this.n;
    const dist = (a, b) =>
      Math.hypot(
        rest[a * 3] - rest[b * 3],
        rest[a * 3 + 1] - rest[b * 3 + 1],
        rest[a * 3 + 2] - rest[b * 3 + 2],
      );
    const edges = new Map();
    for (let t = 0; t < tri.length; t += 3) {
      const f = [tri[t], tri[t + 1], tri[t + 2]];
      const l = [0, 1, 2].map((k) => dist(f[k], f[(k + 1) % 3]));
      const long = l.indexOf(Math.max(...l));
      for (let k = 0; k < 3; k++) {
        const id = key(f[k], f[(k + 1) % 3]);
        const e = edges.get(id) ?? {
          a: f[k],
          b: f[(k + 1) % 3],
          far: [],
          long: 0,
        };
        e.far.push(f[(k + 2) % 3]);
        if (k === long) e.long++;
        edges.set(id, e);
      }
    }
    // how far each point hangs below what is held
    const near = Array.from({ length: n }, () => []);
    for (const e of edges.values()) {
      const l = dist(e.a, e.b);
      near[e.a].push([e.b, l]);
      near[e.b].push([e.a, l]);
    }
    const far = new Float64Array(n).fill(Infinity);
    const held = new Int32Array(n).fill(-1);
    const list = [];
    for (let i = 0; i < n; i++)
      if (pin[i] >= 1) {
        far[i] = 0;
        held[i] = i;
        list.push(i);
      }
    while (list.length) {
      let k = 0;
      for (let i = 1; i < list.length; i++)
        if (far[list[i]] < far[list[k]]) k = i;
      const i = list.splice(k, 1)[0];
      for (const [j, l] of near[i])
        if (far[i] + l < far[j] - 1e-9) {
          far[j] = far[i] + l;
          held[j] = held[i];
          if (!list.includes(j)) list.push(j);
        }
    }
    this.far = far;
    const most = Math.max(...far) || 1;
    this.down = Float32Array.from(far, (x) => x / most);
    const wide = (a, b, l) => {
      const level = 1 - Math.abs(rest[a * 3 + 1] - rest[b * 3 + 1]) / l;
      return (
        l *
        (1 +
          this.wide * Math.max(0, level) * (this.down[a] + this.down[b]) * 0.5)
      );
    };
    const A = [];
    const L = [];
    const K = [];
    const add = (a, b, k, l = wide(a, b, dist(a, b))) => {
      if (!this.free[a] && !this.free[b]) return;
      A.push(a, b);
      L.push(l);
      K.push(k);
    };
    for (const e of edges.values()) add(e.a, e.b, e.long > 1 ? this.skew : 1);
    this.firm = L.length; // from here on they only push apart
    for (const e of edges.values())
      if (e.far.length === 2) add(e.far[0], e.far[1], this.bend);
    this.pair = Uint16Array.from(A);
    this.len = Float64Array.from(L);
    this.stiff = Float64Array.from(K);
    this.leash = [];
    for (let i = 0; i < n; i++)
      if (this.free[i] && held[i] >= 0)
        this.leash.push([i, held[i], far[i] * 1.015]);
  }

  // what is drawn: the outside, the lining, and the edge between them
  skin(tri, uv) {
    const n = this.n;
    const count = new Map();
    for (let t = 0; t < tri.length; t += 3)
      for (let k = 0; k < 3; k++) {
        const a = tri[t + k];
        const b = tri[t + ((k + 1) % 3)];
        const id = key(a, b);
        if (count.has(id)) count.set(id, null);
        else count.set(id, [a, b]);
      }
    this.rim = [...count.values()].filter(Boolean);
    const m = n * 2 + this.rim.length * 4;
    this.place = new Float32Array(m * 3);
    this.facing = new Float32Array(m * 3);
    this.shade = new Uint8Array(m * 4).fill(255);
    this.uvs = new Float32Array(m * 2);
    const index = [];
    for (let i = 0; i < n; i++)
      for (let k = 0; k < 2; k++)
        this.uvs[i * 2 + k] = this.uvs[(n + i) * 2 + k] = uv[i * 2 + k];
    for (let t = 0; t < tri.length; t += 3)
      index.push(tri[t], tri[t + 1], tri[t + 2]);
    this.outside = index.length;
    for (let t = 0; t < tri.length; t += 3)
      index.push(n + tri[t], n + tri[t + 2], n + tri[t + 1]);
    this.inside = index.length - this.outside;
    this.rim.forEach(([a, b], r) => {
      const at = n * 2 + r * 4;
      [a, b, b, a].forEach((i, c) => {
        this.uvs[(at + c) * 2] = uv[i * 2];
        this.uvs[(at + c) * 2 + 1] = uv[i * 2 + 1];
      });
      index.push(at, at + 3, at + 2, at, at + 2, at + 1);
    });
    this.index = Uint16Array.from(index);
  }

  /** Where the cut shape would be now. mats: 16 numbers a bone, bone place times inverse neutral place. */
  pose(mats) {
    const { rest, bone, share } = this.d;
    const g = this.goal;
    this.from.set(g);
    for (let i = 0; i < this.n; i++) {
      const x = rest[i * 3];
      const y = rest[i * 3 + 1];
      const z = rest[i * 3 + 2];
      let X = 0;
      let Y = 0;
      let Z = 0;
      for (let k = 0; k < 2; k++) {
        const w = k ? 1 - share[i] : share[i];
        if (!w) continue;
        const m = bone[i * 2 + k] * 16;
        X +=
          w * (mats[m] * x + mats[m + 4] * y + mats[m + 8] * z + mats[m + 12]);
        Y +=
          w *
          (mats[m + 1] * x + mats[m + 5] * y + mats[m + 9] * z + mats[m + 13]);
        Z +=
          w *
          (mats[m + 2] * x + mats[m + 6] * y + mats[m + 10] * z + mats[m + 14]);
      }
      g[i * 3] = X;
      g[i * 3 + 1] = Y;
      g[i * 3 + 2] = Z;
    }
    if (this.fresh) this.reset();
    else {
      // he was put somewhere else: come along
      const j = this.leash.length ? this.leash[0][1] * 3 : 0;
      const dx = g[j] - this.from[j];
      const dy = g[j + 1] - this.from[j + 1];
      const dz = g[j + 2] - this.from[j + 2];
      if (dx * dx + dy * dy + dz * dz > 0.16) {
        for (const a of [this.p, this.from])
          for (let i = 0; i < a.length; i += 3) {
            a[i] += dx;
            a[i + 1] += dy;
            a[i + 2] += dz;
          }
        this.v.fill(0);
      }
    }
  }

  /**
   * He has moved on since the last picture: turned by so much round the
   * vertical, and from there to here, in his own axes. share: how much of that
   * the cloth feels, 1 as in life, 0 as if he had not moved at all.
   */
  carry(turned, x, y, z, share) {
    if (this.fresh) return;
    const a = -turned * share;
    const c = Math.cos(a);
    const s = Math.sin(a);
    for (const [list, on] of [
      [this.p, 1],
      [this.goal, 1],
      [this.v, 0],
    ])
      for (let i = 0; i < list.length; i += 3) {
        const px = list[i];
        const pz = list[i + 2];
        list[i] = px * c + pz * s - x * share * on;
        list[i + 1] -= y * share * on;
        list[i + 2] = pz * c - px * s - z * share * on;
      }
  }

  /**
   * His hips have whipped round by themselves: they take the cloth along.
   * @param q     the turn, as a quaternion, from the last picture to this one
   * @param from  where they were, to: where they are; three numbers each
   */
  whirl(q, from, to) {
    if (this.fresh) return;
    const { p, v, n, free } = this;
    const [qx, qy, qz, qw] = q;
    const turn = (list, i, a, b) => {
      const x = list[i] - a[0];
      const y = list[i + 1] - a[1];
      const z = list[i + 2] - a[2];
      const tx = 2 * (qy * z - qz * y);
      const ty = 2 * (qz * x - qx * z);
      const tz = 2 * (qx * y - qy * x);
      list[i] = x + qw * tx + qy * tz - qz * ty + b[0];
      list[i + 1] = y + qw * ty + qz * tx - qx * tz + b[1];
      list[i + 2] = z + qw * tz + qx * ty - qy * tx + b[2];
    };
    const none = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      if (!free[i]) continue;
      turn(p, i * 3, from, to);
      turn(v, i * 3, none, none);
    }
  }

  // hangs it as it is cut. thrown: lifted and spread, as if he had just swung
  // it round his shoulders; from there it falls
  reset() {
    const { p, goal, far, free, n } = this;
    p.set(goal);
    this.from.set(goal);
    this.v.fill(0);
    this.fresh = false;
    this.settle = !this.thrown;
    if (!this.thrown) return;
    this.thrown = false;
    let x = 0;
    let z = 0;
    let held = 0;
    for (let i = 0; i < n; i++)
      if (!free[i]) {
        x += goal[i * 3];
        z += goal[i * 3 + 2];
        held++;
      }
    x /= held || 1;
    z /= held || 1;
    for (let i = 0, j = 0; i < n; i++, j += 3) {
      if (!free[i]) continue;
      const dx = goal[j] - x;
      const dz = goal[j + 2] - z;
      const out = (0.2 * far[i]) / (Math.hypot(dx, dz) || 1);
      p[j] += dx * out;
      p[j + 1] += 0.4 * far[i];
      p[j + 2] += dz * out - 0.12 * far[i];
    }
  }

  /**
   * @param dt seconds
   * @param caps his body: x y z, then dx dy dz to the other end, radius there and there, 8 numbers each
   * @param wind metres a second
   * @param floor a height, or a function of x and z
   * @param under another cloth below this one
   * @param over things that lie on it, like the scabbard: x y z, the way to the
   *  other end, radius, and which way is out, 10 numbers each. A radius below
   *  zero: this cloth lies over it instead, the firmer the longer that way is
   */
  step(dt, around = {}) {
    // hung anew he has worn it for a while: let it settle before anyone looks
    if (this.settle) {
      this.settle = false;
      for (let i = 0; i < 70; i++) {
        this.normals();
        this.once(1 / 90, 1, around, true);
        for (let k = 0; k < this.v.length; k++) this.v[k] *= 0.94;
      }
    }
    const n = Math.max(1, Math.min(8, Math.round(dt / STEP)));
    const h = Math.min(dt / n, 1 / 90);
    this.normals();
    for (let s = 1; s <= n; s++) this.once(h, s / n, around, s === n);
  }

  once(
    h,
    share,
    { caps = [], over = [], wind = [0, 0, 0], floor = null, under = null },
    last,
  ) {
    this.time += h;
    this.move(h, share, wind);
    for (let q = 0; q < this.passes; q++) this.hold();
    if (this.swing) this.stay();
    if (over.length) this.below(over);
    this.press(caps, floor);
    if (under && last) this.above(under);
    const { p, o, v, free } = this;
    const k = 1 / h;
    for (let i = 0; i < p.length; i++)
      v[i] = free[(i / 3) | 0] ? (p[i] - o[i]) * k : 0;
  }

  move(h, s, wind) {
    const { p, o, v, goal, from, now, free, nrm, down, d } = this;
    const still = Math.exp(-this.calm * h);
    const t = this.time;
    for (let i = 0, j = 0; i < this.n; i++, j += 3) {
      o[j] = p[j];
      o[j + 1] = p[j + 1];
      o[j + 2] = p[j + 2];
      const gx = from[j] + (goal[j] - from[j]) * s;
      const gy = from[j + 1] + (goal[j + 1] - from[j + 1]) * s;
      const gz = from[j + 2] + (goal[j + 2] - from[j + 2]) * s;
      now[j] = gx;
      now[j + 1] = gy;
      now[j + 2] = gz;
      if (!free[i]) {
        p[j] = gx;
        p[j + 1] = gy;
        p[j + 2] = gz;
        continue;
      }
      // gusts travel through the cloth, they do not push all of it at once
      const gust =
        1 +
        0.45 * Math.sin(t * 1.7 + p[j] * 2.3 + p[j + 2] * 1.7) +
        0.3 * Math.sin(t * 4.1 - p[j] * 5.1 + p[j + 1] * 3.3 + p[j + 2] * 4.3);
      const wx = wind[0] * gust - v[j];
      const wy = wind[1] * gust - v[j + 1];
      const wz = wind[2] * gust - v[j + 2];
      const f = (wx * nrm[j] + wy * nrm[j + 1] + wz * nrm[j + 2]) * this.catch;
      const cap = Math.max(-60, Math.min(60, f));
      const high = Math.max(0, 1 - down[i] / this.until);
      const pull = d.pin[i] * 160 + this.shape * high * high * (3 - 2 * high);
      const k = this.keep * (1 - (1 - this.loose) * down[i]) + pull;
      v[j] = (v[j] + h * (cap * nrm[j] + k * (gx - p[j]))) * still;
      v[j + 1] =
        (v[j + 1] +
          h * (cap * nrm[j + 1] + k * 0.35 * (gy - p[j + 1]) - this.weight)) *
        still;
      v[j + 2] =
        (v[j + 2] + h * (cap * nrm[j + 2] + k * (gz - p[j + 2]))) * still;
      p[j] += v[j] * h;
      p[j + 1] += v[j + 1] * h;
      p[j + 2] += v[j + 2] * h;
    }
  }

  hold() {
    const { p, pair, len, stiff, free, firm } = this;
    for (let i = 0; i < len.length; i++) {
      const a = pair[i * 2];
      const b = pair[i * 2 + 1];
      const j = a * 3;
      const k = b * 3;
      const x = p[k] - p[j];
      const y = p[k + 1] - p[j + 1];
      const z = p[k + 2] - p[j + 2];
      const l = Math.sqrt(x * x + y * y + z * z) + 1e-9;
      if (i >= firm && l > len[i]) continue;
      const w = free[a] + free[b];
      const m = (stiff[i] * (l - len[i])) / l / w;
      if (free[a]) {
        p[j] += x * m;
        p[j + 1] += y * m;
        p[j + 2] += z * m;
      }
      if (free[b]) {
        p[k] -= x * m;
        p[k + 1] -= y * m;
        p[k + 2] -= z * m;
      }
    }
    for (const [i, h, most] of this.leash) {
      const j = i * 3;
      const k = h * 3;
      const x = p[j] - p[k];
      const y = p[j + 1] - p[k + 1];
      const z = p[j + 2] - p[k + 2];
      const l = Math.sqrt(x * x + y * y + z * z);
      if (l <= most) continue;
      const m = most / l;
      p[j] = p[k] + x * m;
      p[j + 1] = p[k + 1] + y * m;
      p[j + 2] = p[k + 2] + z * m;
    }
  }

  // no farther from its cut shape than it may: a short piece never flips over
  stay() {
    const { p, now, far, free, swing } = this;
    for (let i = 0, j = 0; i < this.n; i++, j += 3) {
      if (!free[i]) continue;
      const x = p[j] - now[j];
      const y = p[j + 1] - now[j + 1];
      const z = p[j + 2] - now[j + 2];
      const l = Math.sqrt(x * x + y * y + z * z);
      const most = 0.01 + far[i] * swing;
      if (l <= most) continue;
      const m = most / l;
      p[j] = now[j] + x * m;
      p[j + 1] = now[j + 1] + y * m;
      p[j + 2] = now[j + 2] + z * m;
    }
  }

  press(caps, floor) {
    const { p, o, free, gap, rub } = this;
    const at = typeof floor === "function" ? floor : null;
    for (let i = 0, j = 0; i < this.n; i++, j += 3) {
      if (!free[i]) continue;
      for (let c = 0; c < caps.length; c += 8) {
        const x = p[j] - caps[c];
        const y = p[j + 1] - caps[c + 1];
        const z = p[j + 2] - caps[c + 2];
        const ax = caps[c + 3];
        const ay = caps[c + 4];
        const az = caps[c + 5];
        const q = ax * ax + ay * ay + az * az;
        let t = q ? (x * ax + y * ay + z * az) / q : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const nx = x - ax * t;
        const ny = y - ay * t;
        const nz = z - az * t;
        const r = caps[c + 6] + (caps[c + 7] - caps[c + 6]) * t + gap;
        const l2 = nx * nx + ny * ny + nz * nz;
        if (l2 >= r * r) continue;
        const l = Math.sqrt(l2) + 1e-9;
        const m = (r - l) / l;
        p[j] += nx * m;
        p[j + 1] += ny * m;
        p[j + 2] += nz * m;
        o[j] += (p[j] - o[j]) * rub;
        o[j + 1] += (p[j + 1] - o[j + 1]) * rub;
        o[j + 2] += (p[j + 2] - o[j + 2]) * rub;
      }
      if (floor == null) continue;
      const f = (at ? at(p[j], p[j + 2]) : floor) + 0.012;
      if (p[j + 1] < f) {
        p[j + 1] = f;
        o[j] += (p[j] - o[j]) * 0.6;
        o[j + 2] += (p[j + 2] - o[j + 2]) * 0.6;
      }
    }
  }

  // put aside without a push: it does not fly on from there
  shift(j, x, y, z) {
    const { p, o } = this;
    p[j] += x;
    p[j + 1] += y;
    p[j + 2] += z;
    o[j] += x;
    o[j + 1] += y;
    o[j + 2] += z;
  }

  // a scabbard on top of it presses it in; what it lies over holds it out,
  // slowly enough that it slides and does not jump
  below(over) {
    const { p, free, gap } = this;
    for (let c = 0; c < over.length; c += 10) {
      const ax = over[c + 3];
      const ay = over[c + 4];
      const az = over[c + 5];
      const q = ax * ax + ay * ay + az * az;
      const firm = Math.hypot(over[c + 7], over[c + 8], over[c + 9]);
      if (firm < 0.05) continue;
      const nx = over[c + 7] / firm;
      const ny = over[c + 8] / firm;
      const nz = over[c + 9] / firm;
      const r = Math.abs(over[c + 6]);
      const reach = r + 0.045;
      const lies = over[c + 6] < 0;
      for (let i = 0, j = 0; i < this.n; i++, j += 3) {
        if (!free[i]) continue;
        let x = p[j] - over[c];
        let y = p[j + 1] - over[c + 1];
        let z = p[j + 2] - over[c + 2];
        const t = (x * ax + y * ay + z * az) / q;
        if (t < -0.05 || t > 1.05) continue;
        x -= ax * t;
        y -= ay * t;
        z -= az * t;
        const out = x * nx + y * ny + z * nz;
        if (lies ? out < -0.2 : out > 0.2) continue;
        const side = Math.sqrt(Math.max(0, x * x + y * y + z * z - out * out));
        if (side > reach) continue;
        const top = r * (1 - (side / reach) ** 2) + gap * 0.5;
        let m = lies ? top - out : -out - top;
        if (lies ? m <= 0 : m >= 0) continue;
        m = Math.max(-0.05, Math.min(0.011 * firm, m));
        this.shift(j, nx * m, ny * m, nz * m);
      }
    }
  }

  // stays outside another cloth: away from its points, the way they face
  above({ p: q, nrm: m, n: count }, off = 0.05) {
    const { p, free } = this;
    const r2 = off * off * 1.9;
    for (let i = 0, j = 0; i < this.n; i++, j += 3) {
      if (!free[i]) continue;
      for (let k = 0; k < count * 3; k += 3) {
        const x = p[j] - q[k];
        if (x > off * 1.4 || x < -off * 1.4) continue;
        const z = p[j + 2] - q[k + 2];
        if (z > off * 1.4 || z < -off * 1.4) continue;
        const y = p[j + 1] - q[k + 1];
        if (x * x + y * y + z * z > r2) continue;
        const h = x * m[k] + y * m[k + 1] + z * m[k + 2];
        const want = 0.016;
        if (h > want) continue;
        const e = (want - h) * 0.5;
        this.shift(j, m[k] * e, m[k + 1] * e, m[k + 2] * e);
      }
    }
  }

  normals() {
    const { p, nrm } = this;
    const { tri } = this.d;
    nrm.fill(0);
    for (let t = 0; t < tri.length; t += 3) {
      const a = tri[t] * 3;
      const b = tri[t + 1] * 3;
      const c = tri[t + 2] * 3;
      const ux = p[b] - p[a];
      const uy = p[b + 1] - p[a + 1];
      const uz = p[b + 2] - p[a + 2];
      const vx = p[c] - p[a];
      const vy = p[c + 1] - p[a + 1];
      const vz = p[c + 2] - p[a + 2];
      const x = uy * vz - uz * vy;
      const y = uz * vx - ux * vz;
      const z = ux * vy - uy * vx;
      for (const k of [a, b, c]) {
        nrm[k] += x;
        nrm[k + 1] += y;
        nrm[k + 2] += z;
      }
    }
    for (let i = 0; i < nrm.length; i += 3) {
      const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1;
      nrm[i] /= l;
      nrm[i + 1] /= l;
      nrm[i + 2] /= l;
    }
  }

  /**
   * Writes what is drawn into this.place, which way it faces into this.facing,
   * and into this.shade how dark it is where folds take the light.
   * @param under how dark the lining is where it lies on him, 0 to 1
   */
  draw(under = 0.42) {
    this.normals();
    const { p, nrm, place, facing, shade, n, thick, down } = this;
    for (let i = 0; i < n * 3; i++) {
      place[i] = p[i] + nrm[i] * thick;
      place[n * 3 + i] = p[i] - nrm[i] * thick;
      facing[i] = nrm[i];
      facing[n * 3 + i] = -nrm[i];
    }
    // a point deeper than its neighbours lies in a fold
    const deep = (this.deep ??= new Float32Array(n));
    const many = (this.many ??= new Float32Array(n));
    deep.fill(0);
    many.fill(0);
    const { pair, firm } = this;
    for (let i = 0; i < firm; i++) {
      const a = pair[i * 2];
      const b = pair[i * 2 + 1];
      const j = a * 3;
      const k = b * 3;
      const x = p[k] - p[j];
      const y = p[k + 1] - p[j + 1];
      const z = p[k + 2] - p[j + 2];
      const l = 1 / (Math.sqrt(x * x + y * y + z * z) + 1e-9);
      deep[a] += (x * nrm[j] + y * nrm[j + 1] + z * nrm[j + 2]) * l;
      deep[b] -= (x * nrm[k] + y * nrm[k + 1] + z * nrm[k + 2]) * l;
      many[a]++;
      many[b]++;
    }
    for (let i = 0; i < n; i++) {
      const d = many[i] ? deep[i] / many[i] : 0;
      const out = 1 - Math.max(0, Math.min(0.55, d * 1.9 + 0.04));
      const free = down[i] * down[i];
      const inn =
        (1 - Math.max(0, Math.min(0.45, 0.04 - d * 1.9))) *
        (under + (0.86 - under) * free);
      for (let k = 0; k < 3; k++) {
        shade[i * 4 + k] = out * 255;
        shade[(n + i) * 4 + k] = inn * 255;
      }
    }
    let at = n * 2;
    for (const [a, b] of this.rim) {
      for (const i of [a, b, n + b, n + a]) {
        for (let k = 0; k < 3; k++) {
          place[at * 3 + k] = place[i * 3 + k];
          facing[at * 3 + k] = nrm[(i % n) * 3 + k];
          shade[at * 4 + k] = shade[(i % n) * 4 + k];
        }
        at++;
      }
    }
    return place;
  }
}
