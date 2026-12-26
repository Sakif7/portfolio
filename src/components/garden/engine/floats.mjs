// Paper lanterns that swim on the lake: a little frame on a board, a flame in
// it, and a few words on the paper. They drift, give way to whatever comes, and
// are still there the next time. One of them may be in his hands.
import * as THREE from "three";
import * as L from "./lake-shaders.mjs";
import { Shapes } from "./shapes.mjs";

const { Vector3: V, Vector4: V4 } = THREE;
/** How wide the paper is, how high, and how far it starts above the board. */
export const PAPER = { wide: 0.17, high: 0.2, foot: 0.032 };
/** How many there can be, and how their papers lie in one picture. */
const MOST = 40;
const CELL = 256;
const COLS = 8;
const ROWS = 4;
/** The first ones hold small signs, the rest words. */
const SIGNS = 8;
/** What swims there already, before anybody has written anything: x, z, sign. */
const FIRST = [
  [7.5, 10.5, 0],
  [10.8, 3.2, 1],
  [16.5, 7.5, 2],
  [19.8, -8.4, 3],
  [25.5, 11.2, 4],
  [31.0, 20.5, 5],
  [-7.4, 9.0, 6],
  [-11.5, -5.5, 1],
  [22.5, 26.5, 0],
];
const roll = (i, k) => {
  const x = Math.sin(i * 12.9898 + k * 78.233 + 1.7) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * Writes words onto a paper, as large as they fit.
 * @param c     the canvas's context
 * @param box   x, y, how wide, how high
 * @param font  families, as CSS has them
 * @param wet   how full the brush is
 */
export function write(c, text, [x, y, w, h], font, wet = 0.022) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return;
  c.textAlign = "center";
  c.textBaseline = "middle";
  let lines = [];
  let size = h * 0.42;
  for (; size > h * 0.09; size *= 0.93) {
    c.font = `${size}px ${font}`;
    lines = [];
    let line = "";
    let fits = true;
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (c.measureText(next).width <= w) line = next;
      else {
        if (line) lines.push(line);
        line = word;
        if (c.measureText(word).width > w) fits = false;
      }
    }
    lines.push(line);
    if (fits && lines.length * size * 0.98 <= h) break;
  }
  const step = size * 0.98;
  const top = y + h / 2 - ((lines.length - 1) * step) / 2;
  // a full brush: a little thicker than the letters are cut
  c.strokeStyle = c.fillStyle;
  c.lineWidth = size * wet;
  lines.forEach((l, i) => {
    c.fillText(l, x + w / 2, top + i * step, w);
    c.strokeText(l, x + w / 2, top + i * step, w);
  });
}

// a brush: a line that is thick where it starts and dry where it ends
function brush(c, points, from, to) {
  for (let i = 1; i < points.length; i++) {
    const k = i / (points.length - 1);
    c.lineWidth = from + (to - from) * k;
    c.beginPath();
    c.moveTo(...points[i - 1]);
    c.lineTo(...points[i]);
    c.stroke();
  }
}
const arc = (x, y, r, a, b, n = 40) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = a + ((b - a) * i) / n;
    return [x + Math.cos(t) * r, y + Math.sin(t) * r];
  });
/** Eight small signs: a ring, waves, a blossom, the moon, a hill, bamboo, a fish, rain. */
const SIGN = [
  (c) => brush(c, arc(128, 128, 52, -1.9, 4.05), 17, 5),
  (c) => {
    for (const [y, k] of [
      [98, 1],
      [130, 0.85],
      [162, 0.7],
    ])
      brush(
        c,
        Array.from({ length: 41 }, (_, i) => [
          66 + i * 3.1,
          y + Math.sin(i * 0.47) * 9,
        ]),
        12 * k,
        4,
      );
  },
  (c) => {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 6.283 - 1.57;
      const [x, y] = [128 + Math.cos(a) * 32, 128 + Math.sin(a) * 32];
      c.beginPath();
      c.ellipse(x, y, 25, 18, a, 0, 6.3);
      c.fill();
    }
    c.globalCompositeOperation = "destination-out";
    c.beginPath();
    c.arc(128, 128, 9, 0, 6.3);
    c.fill();
    c.globalCompositeOperation = "source-over";
  },
  (c) => {
    c.beginPath();
    c.arc(128, 128, 50, 0.5, 5.4);
    c.arc(150, 118, 40, 5.1, 0.95, true);
    c.fill();
  },
  (c) => {
    brush(
      c,
      [
        [62, 168],
        [96, 118],
        [112, 96],
        [126, 112],
        [150, 84],
        [196, 166],
      ],
      13,
      6,
    );
  },
  (c) => {
    for (const x of [108, 146]) {
      brush(
        c,
        [
          [x, 186],
          [x + 2, 128],
          [x + 5, 70],
        ],
        10,
        6,
      );
      for (const y of [96, 140]) {
        c.clearRect(x - 8, y, 24, 4);
      }
    }
    for (const [x, y, a] of [
      [150, 88, 0.5],
      [104, 110, 2.5],
      [152, 128, 0.7],
    ]) {
      c.beginPath();
      c.ellipse(x + Math.cos(a) * 20, y + Math.sin(a) * 20, 21, 5.5, a, 0, 6.3);
      c.fill();
    }
  },
  (c) => {
    brush(c, arc(128, 172, 66, 3.95, 5.4), 9, 9);
    brush(c, arc(128, 84, 66, 2.33, 0.88), 9, 9);
    brush(
      c,
      [
        [170, 125],
        [196, 106],
        [190, 128],
        [197, 150],
        [170, 131],
      ],
      8,
      8,
    );
    c.beginPath();
    c.arc(100, 122, 5, 0, 6.3);
    c.fill();
  },
  (c) => {
    for (let i = 0; i < 7; i++)
      brush(
        c,
        [
          [84 + i * 15, 84 + (i % 3) * 14],
          [76 + i * 15, 130 + (i % 2) * 20],
        ],
        8,
        3,
      );
  },
];

// the lantern itself: its board, its frame, and four papers
function shape() {
  const s = new Shapes();
  const { wide: w, high: h, foot } = PAPER;
  const m = new THREE.Matrix4();
  s.at(m);
  const wood = [0.2, 0.12, 0.062, 0];
  s.box([0, foot / 2, 0], [0.236, foot, 0.236], wood);
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      s.box(
        [(x * w) / 2, foot + h / 2, (z * w) / 2],
        [0.011, h + 0.012, 0.011],
        wood,
      );
  for (const y of [foot + 0.006, foot + h])
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      s.box(
        [(a * w) / 2, y, (b * w) / 2],
        [b ? w : 0.009, 0.009, a ? w : 0.009],
        wood,
      );
  s.box([0, foot + 0.022, 0], [0.036, 0.044, 0.036], [0.75, 0.7, 0.6, 0]);
  const g = new THREE.BufferGeometry();
  const n = s.p.length / 3;
  const uv = new Float32Array(n * 2 + 32);
  const part = new Float32Array(n + 16);
  const p = [...s.p];
  const no = [...s.n];
  const co = [...s.c];
  const ix = [...s.i];
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    const [c, d] = [Math.cos(a), Math.sin(a)];
    const base = n + k * 4;
    [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 1],
    ].forEach(([u, v], i) => {
      const [x, z] = [(u * w) / 2, w / 2 + 0.001];
      p.push(x * c + z * d, foot + 0.004 + v * h, z * c - x * d);
      no.push(d, 0, c);
      co.push(1, 1, 1, 0);
      uv.set([(u + 1) / 2, v], (base + i) * 2);
      // which side it is: the words are in front and behind
      part[base + i] = 1 + (k % 2);
    });
    ix.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const set = (name, array, size) =>
    g.setAttribute(name, new THREE.Float32BufferAttribute(array, size));
  set("position", p, 3);
  set("normal", no, 3);
  set("color", co, 4);
  set("uv", uv, 2);
  set("part", part, 1);
  g.setIndex(ix);
  return g;
}

function sheet(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d");
  c.lineCap = c.lineJoin = "round";
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  return { canvas, c, t };
}

export class Floats {
  /**
   * @param site  the lake
   * @param list  those that swim there: { t: words, x, z }, the oldest first
   */
  constructor(site, list = []) {
    this.site = site;
    this.clock = 0;
    this.all = [];
    this.shape = shape();
    this.font = "serif";
    this.paper = sheet(CELL * COLS, CELL * ROWS);
    this.page = sheet(512, 512);
    this.blank(this.page);
    for (let i = 0; i < SIGNS; i++)
      this.cell(i, (c) => {
        c.strokeStyle = c.fillStyle = "#000";
        SIGN[i](c);
      });

    const g = new THREE.InstancedBufferGeometry();
    g.index = this.shape.index;
    for (const key in this.shape.attributes)
      g.setAttribute(key, this.shape.attributes[key]);
    const lots = () =>
      new THREE.InstancedBufferAttribute(
        new Float32Array(MOST * 4),
        4,
      ).setUsage(THREE.DynamicDrawUsage);
    this.a = lots();
    this.b = lots();
    g.setAttribute("iA", this.a);
    g.setAttribute("iB", this.b);
    g.instanceCount = 0;
    const { u } = site.water;
    const own = {
      amb: { value: Array.from({ length: 6 }, () => new V(0.05, 0.06, 0.09)) },
      sunK: { value: 0.6 },
      papers: { value: this.paper.t },
      page: { value: this.page.t },
      sim: u.sim,
      mid: u.mid,
      /** The one in his hands: how bright it burns, and its sign. */
      alone: { value: new V4(1, 0, 0, 0) },
    };
    this.u = own;
    this.mesh = new THREE.Mesh(g, site.material(L.paperV, L.paperF, own));
    const halo = new THREE.InstancedBufferGeometry();
    const quad = new THREE.PlaneGeometry(2, 2);
    halo.index = quad.index;
    halo.setAttribute("position", quad.attributes.position);
    halo.setAttribute("iA", this.a);
    halo.setAttribute("iB", this.b);
    this.halo = new THREE.Mesh(
      halo,
      new THREE.ShaderMaterial({
        vertexShader: L.gleamV,
        fragmentShader: L.gleamF,
        uniforms: { time: site.world.u.time, sim: u.sim, mid: u.mid },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    );
    this.halo.renderOrder = 6;
    this.held = new THREE.Mesh(
      this.shape,
      site.material(L.paperV, L.paperF, own, {
        defines: { SITE: 1, ...site.look.defines, HELD: 1 },
      }),
    );
    this.held.visible = false;
    for (const m of [this.mesh, this.halo, this.held]) {
      m.frustumCulled = false;
      site.live.add(m);
    }

    FIRST.forEach(([x, z, sign], i) =>
      this.add({ x, z, sign, seed: i + 1, own: false }),
    );
    // they went on swimming while nobody was here
    list.forEach((f, i) =>
      this.add({
        t: f.t,
        x: f.x + (roll(i, 3) - 0.5) * 5,
        z: f.z + (roll(i, 4) - 0.5) * 5,
        sign: i % SIGNS,
        seed: 20 + i,
      }),
    );
    this.update(0);
  }

  blank({ canvas, c, t }) {
    c.fillStyle = "#fff";
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.fillStyle = "#000";
    t.needsUpdate = true;
  }

  // one paper in the picture they share
  cell(i, draw) {
    const { c, t } = this.paper;
    // drawn on its own first: some of it is wiped out again
    this.scrap ??= sheet(CELL, CELL);
    const s = this.scrap.c;
    s.clearRect(0, 0, CELL, CELL);
    draw(s);
    const [x, y] = [(i % COLS) * CELL, Math.floor(i / COLS) * CELL];
    c.fillStyle = "#fff";
    c.fillRect(x, y, CELL, CELL);
    c.drawImage(this.scrap.canvas, x, y);
    t.needsUpdate = true;
  }

  /** The typefaces for the words, once they are there. */
  async brush(load) {
    if (this.inked) return;
    this.inked = true;
    this.font = await load();
    for (const f of this.all) if (f.t) this.letter(f);
    if (this.words) this.say(this.words);
  }

  letter(f) {
    this.cell(f.cell, (c) => {
      c.fillStyle = "#000";
      const m = CELL * 0.1;
      // seen from further off, so with more ink
      write(c, f.t, [m, m, CELL - 2 * m, CELL - 2 * m], this.font, 0.05);
    });
  }

  /** What stands on the one in his hands. */
  say(text) {
    this.words = text;
    this.blank(this.page);
    const m = 46;
    write(this.page.c, text, [m, m, 512 - 2 * m, 512 - 2 * m], this.font);
  }

  /** One more on the water. */
  add({ t = "", x, z, yaw, sign = 0, seed, own = true }) {
    const n = this.all.filter((f) => f.t).length;
    const f = {
      t,
      x,
      z,
      sign,
      own,
      seed: seed ?? 60 + Math.random() * 40,
      yaw: yaw ?? roll(seed ?? n, 5) * 6.28,
      vx: 0,
      vz: 0,
      cell: SIGNS + (n % (COLS * ROWS - SIGNS)),
      age: seed === undefined ? 0 : 99,
    };
    this.all.push(f);
    if (this.all.length > MOST) this.all.shift();
    if (t) this.letter(f);
    this.mesh.geometry.instanceCount = this.all.length;
    this.halo.geometry.instanceCount = this.all.length;
    return f;
  }

  /** Those with his or the visitor's words, to be remembered. */
  list() {
    return this.all
      .filter((f) => f.own && f.t)
      .map(({ t, x, z }) => ({
        t,
        x: Math.round(x * 10) / 10,
        z: Math.round(z * 10) / 10,
      }));
  }

  /** Something large comes: they give way. vx, vz: how fast it is. */
  part(x, z, r, vx = 0, vz = 0) {
    for (const f of this.all) {
      const [a, b] = [f.x - x, f.z - z];
      const d = Math.hypot(a, b);
      if (d > r || d < 0.01) continue;
      const k = 1 - d / r;
      f.vx += ((a / d) * 0.9 + vx * 0.35) * k;
      f.vz += ((b / d) * 0.9 + vz * 0.35) * k;
      f.x += (a / d) * k * r * 0.12;
      f.z += (b / d) * k * r * 0.12;
    }
  }

  /** The nearest one to a point, and how far that is. */
  near(x, z) {
    let best = null;
    let far = Infinity;
    for (const f of this.all) {
      const d = Math.hypot(f.x - x, f.z - z);
      if (d < far) [best, far] = [f, d];
    }
    return { f: best, far };
  }

  update(dt) {
    const { a, b, all, site } = this;
    this.clock += dt;
    const t = this.clock;
    all.forEach((f, i) => {
      f.age += dt;
      // a slow wind that turns over the lake
      const wx = 0.055 * Math.sin(f.z * 0.11 + t * 0.05) + 0.02;
      const wz = 0.055 * Math.cos(f.x * 0.09 - t * 0.043);
      const k = 1 - Math.exp(-dt * 0.6);
      f.vx += (wx - f.vx) * k;
      f.vz += (wz - f.vz) * k;
      f.x += f.vx * dt;
      f.z += f.vz * dt;
      f.yaw += (0.05 * Math.sin(t * 0.13 + f.seed) + f.vx * 0.4) * dt;
      // now and then: is there something in its way?
      if (dt > 0 && (i + this.turn) % 5 === 0) {
        const [nx, nz, deep] = site.nudge(f.x, f.z, 0.3);
        if (deep > 0) {
          f.x += nx * deep;
          f.z += nz * deep;
          const into = f.vx * nx + f.vz * nz;
          if (into < 0) {
            f.vx -= nx * into * 1.4;
            f.vz -= nz * into * 1.4;
          }
        }
      }
      const flame =
        Math.min(1, 0.25 + f.age) *
        (0.9 +
          0.07 * Math.sin(t * 8.3 + f.seed * 3) +
          0.05 * Math.sin(t * 19.1 + f.seed));
      a.setXYZW(i, f.x, f.z, f.yaw, f.seed);
      b.setXYZW(i, f.t ? f.cell : f.sign, f.sign, flame, 0);
    });
    this.turn = (this.turn ?? 0) + 1;
    a.needsUpdate = b.needsUpdate = true;
    this.u.alone.value.x =
      0.92 + 0.06 * Math.sin(t * 8.9) + 0.05 * Math.sin(t * 21.3);
  }

  dispose() {
    for (const m of [this.mesh, this.halo, this.held]) {
      m.removeFromParent();
      m.geometry.dispose();
      m.material.dispose();
    }
    this.paper.t.dispose();
    this.page.t.dispose();
  }
}
