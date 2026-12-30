// What is at work in the hall besides him. A table throws his machines and his
// suits into the air, drawn with lines of light: they turn, come apart into
// their pieces and are put together again as the next one. And two robot arms
// build a machine on a turning plate. Each part forms in the grip of one of
// them, is pressed on and welded, and when the last one sits it wakes up.
import * as THREE from "three";
import { called, numberOf, RARE, SIX } from "./games/boxes.mjs";
import { shape } from "./games/kits.mjs";
import { Glass } from "./screens.mjs";
import * as S from "./shaders.mjs";
import { at } from "./vault.mjs";

const { Vector3: V, Quaternion: Q, Matrix4: M4 } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
const mix = (a, b, k) => a + (b - a) * k;
const TAU = Math.PI * 2;
const INK = "#050507";
const ICE = "#dfe7ef";
const DIM = "#66707b";

// ---- lines of light

/** What the table shows, one after the other: machines by number, suits by name. */
const SHOWN = [
  RARE,
  "oni",
  numberOf("kite"),
  "knife",
  numberOf("ronin"),
  "jet",
  numberOf("wraith"),
  "halo",
  numberOf("bastion"),
  numberOf("mantis"),
  numberOf("barrage"),
];
const SUITS = {
  oni: ["Oni suit", "your armour, taken apart"],
  knife: ["Knife wings", "your armour, taken apart"],
  jet: ["Jet suit", "your armour, taken apart"],
  halo: ["Halo of blades", "your armour, taken apart"],
};
/** So many lines at most, the longest first. */
const LINES = 3400;
/** Two faces that meet flatter than that have no line between them. */
const FLAT = 0.82;
/** How high a figure stands over the table, in metres. */
const HIGH = 1.02;
/** How long it takes to fly apart, and to come together again. */
const [OFF, ON] = [0.5, 0.95];

const LINE_V = /* glsl */ `
attribute vec3 iA, iB, iC; attribute float iD; uniform float open, wide; uniform vec2 res; varying vec2 vS; varying float vH;
void main() {
  float o = open * (.7 + .6 * iD); vec3 off = iC * o; vS = position.xy; vH = mix(iA.y, iB.y, position.x);
  vec4 a = modelViewMatrix * vec4(iA + off, 1.), b = modelViewMatrix * vec4(iB + off, 1.);
  if (a.z > -.06 || b.z > -.06) { gl_Position = vec4(2., 2., 2., 1.); return; } // nothing behind the lens
  a = projectionMatrix * a; b = projectionMatrix * b;
  vec2 d = (b.xy / b.w - a.xy / a.w) * res; d /= max(length(d), 1e-4); vec4 p = mix(a, b, position.x);
  float w = max(wide * res.y * .25 * projectionMatrix[1][1] / p.w, .75); // half of it, in points of the picture
  p.xy += vec2(-d.y, d.x) * position.y * w * 2. / res * p.w; gl_Position = p;
}`;
const LINE_F = /* glsl */ `
uniform float k, rise, time; varying vec2 vS; varying float vH;
void main() {
  if (vH > rise) discard;
  float e = 1. - abs(vS.y), run = .78 + .22 * sin(vH * 90. - time * 7.), front = smoothstep(.05, .0, rise - vH);
  gl_FragColor = vec4((vec3(.95, .010, .016) * smoothstep(0., .7, e) + vec3(.22, .05, .045) * pow(e, 4.)) * run * k * (1. + 2.5 * front), 1.);
}`;
const BEAM_V = `varying vec2 vUv; varying vec3 vW, vN; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`;
const BEAM_F = `uniform float k; varying vec2 vUv; varying vec3 vW, vN; void main() { float f = abs(dot(normalize(vN), normalize(cameraPosition - vW))); gl_FragColor = vec4(vec3(1., .02, .026) * pow(f, 1.6) * pow(max(1. - vUv.y, 0.), 1.5) * k, 1.); }`;
const FLAT_V = `varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const RING_F = `uniform float k; varying vec2 vP; void main() { float r = length(vP), e = smoothstep(1., .985, r) * smoothstep(.90, .985, r); gl_FragColor = vec4(vec3(1.5, .03, .04) * e * k, 1.); }`;
const STAR_V = `uniform float size; varying vec2 vP; void main() { vP = position.xy; vec4 v = modelViewMatrix * vec4(0., 0., 0., 1.); v.xy += position.xy * size; v.z += .26; gl_Position = projectionMatrix * v; }`;
const STAR_F = `uniform float k; varying vec2 vP; void main() { float r = length(vP); if (r > 1.) discard; float a = pow(1. - r, 3.); gl_FragColor = vec4((vec3(1.7, .10, .09) * a + vec3(5.5, 4.6, 4.4) * smoothstep(.15, .0, r)) * k, 1.); }`;
const adds = {
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  toneMapped: false,
};

/**
 * The edges of a figure, and where every piece of it flies when it comes
 * apart: pieces are what hangs together.
 * @param parts  as in a kit: at, quat, p (three corners each) and n
 */
async function lines(parts, pause) {
  const list = [];
  const mids = [];
  const v = new V();
  let high = 0;
  for (const { at: from = [0, 0, 0], quat = [0, 0, 0, 1], p, n } of parts) {
    if (pause) await pause();
    const q = new Q(...quat);
    const many = p.length / 3;
    // every corner once
    const known = new Map();
    const id = new Int32Array(many);
    const place = [];
    const grid = 20 / (parts.length > 1 ? 1 : 0.01);
    for (let i = 0; i < many; i++) {
      const o = i * 3;
      const key =
        ((Math.round(p[o] * grid) + 4096) * 8192 +
          Math.round(p[o + 1] * grid) +
          4096) *
          8192 +
        Math.round(p[o + 2] * grid) +
        4096;
      let k = known.get(key);
      if (k === undefined) {
        k = place.length;
        known.set(key, k);
        v.fromArray(p, o).applyQuaternion(q);
        place.push([v.x + from[0], v.y + from[1], v.z + from[2]]);
        high = Math.max(high, v.y + from[1]);
      }
      id[i] = k;
    }
    // what hangs together
    const up = place.map((_, i) => i);
    const root = (i) => {
      while (up[i] !== i) i = up[i] = up[up[i]];
      return i;
    };
    const edges = new Map();
    for (let t = 0; t < many; t += 3) {
      up[root(id[t + 1])] = root(id[t]);
      up[root(id[t + 2])] = root(id[t]);
      for (let j = 0; j < 3; j++) {
        const [a, b] = [id[t + j], id[t + ((j + 1) % 3)]];
        if (a === b) continue;
        const key = a < b ? a * 1e6 + b : b * 1e6 + a;
        const other = edges.get(key);
        if (other === undefined) edges.set(key, t);
        else if (other >= 0) {
          const [m, w] = [other * 4, t * 4];
          const dot =
            (n[m] * n[w] + n[m + 1] * n[w + 1] + n[m + 2] * n[w + 2]) / 16129;
          if (dot > FLAT) edges.set(key, -1);
        }
      }
    }
    const piece = new Map();
    place.forEach((c, i) => {
      const r = root(i);
      let m = piece.get(r);
      if (!m) {
        m = { c: [0, 0, 0], n: 0, dice: (mids.length * 0.61803) % 1 };
        piece.set(r, m);
        mids.push(m);
      }
      m.n++;
      c.forEach((x, k) => (m.c[k] += x));
    });
    for (const [key, t] of edges) {
      if (t < 0) continue;
      const a = Math.floor(key / 1e6);
      const b = key % 1e6;
      const [A, B] = [place[a], place[b]];
      list.push({
        A,
        B,
        long: Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]),
        m: piece.get(root(a)),
      });
    }
  }
  list.sort((a, b) => b.long - a.long);
  const some = list.slice(0, LINES);
  const s = HIGH / high;
  // away from its middle, those further out go further
  for (const m of mids) {
    const c = m.c.map((x) => (x / m.n) * s);
    const d = [c[0], (c[1] - HIGH * 0.52) * 0.8, c[2]];
    const l = Math.hypot(...d) || 1;
    m.way = d.map((x) => x * 0.62 + (x / l) * 0.07 * (0.4 + m.dice));
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute(
    "position",
    new THREE.BufferAttribute(
      new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]),
      3,
    ),
  );
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const put = (name, wide, of) =>
    g.setAttribute(
      name,
      new THREE.InstancedBufferAttribute(
        new Float32Array(some.flatMap(of)),
        wide,
      ),
    );
  put("iA", 3, (e) => e.A.map((x) => x * s));
  put("iB", 3, (e) => e.B.map((x) => x * s));
  put("iC", 3, (e) => e.m.way);
  put("iD", 1, (e) => [e.m.dice]);
  g.instanceCount = some.length;
  return g;
}

/** The table of light. */
class Table {
  constructor(lab) {
    this.lab = lab;
    const { hall } = lab;
    const [x, y, z] = lab.m.table;
    this.group = new THREE.Group();
    this.group.position.copy(at(x, y, z));
    lab.group.add(this.group);
    const { u } = hall.world;
    this.u = {
      open: { value: 1 },
      wide: { value: 0.0036 },
      res: u.res,
      k: { value: 0 },
      rise: { value: 0 },
      time: u.time,
    };
    const add = (g, m, order = 7) => {
      const o = new THREE.Mesh(g, m);
      o.layers.set(1);
      o.frustumCulled = false;
      o.renderOrder = order;
      this.group.add(o);
      return o;
    };
    this.pen = new THREE.ShaderMaterial({
      vertexShader: LINE_V,
      fragmentShader: LINE_F,
      uniforms: this.u,
      ...adds,
    });
    this.figure = add(new THREE.BufferGeometry(), this.pen);
    this.figure.visible = false;
    const cone = new THREE.CylinderGeometry(0.62, 0.42, 1.3, 40, 1, true);
    this.beam = add(
      cone.translate(0, 0.65, 0),
      new THREE.ShaderMaterial({
        vertexShader: BEAM_V,
        fragmentShader: BEAM_F,
        uniforms: { k: { value: 0.1 } },
        ...adds,
      }),
      6,
    );
    // a ring that goes up and down at it
    this.scan = add(
      new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        vertexShader: FLAT_V,
        fragmentShader: RING_F,
        uniforms: { k: { value: 1 } },
        ...adds,
      }),
    );
    this.glow = {
      at: hall.place(x, y, 1.5),
      tone: new V(1, 0.03, 0.035),
      k: 0,
    };
    hall.light.glows.push(this.glow);
    /** Its desk says what it shows. */
    this.desk = new Glass(hall, {
      at: [x + 0.929, y, z + 0.0525],
      turn: Math.PI,
      lean: Math.PI / 2 - 0.45,
      size: [0.32, 0.15],
      px: [640, 300],
    });
    this.i = 0;
    this.t = 0;
    /** What it is doing: { t, off }, or null. */
    this.turns = null;
    this.say("", "");
  }

  say(name, more) {
    const { g, canvas } = this.desk;
    const { width: w, height: h } = canvas;
    g.fillStyle = INK;
    g.fillRect(0, 0, w, h);
    g.textBaseline = "alphabetic";
    g.textAlign = "left";
    const { font } = this.lab;
    let size = 82;
    g.font = `${size}px ${font}`;
    size *= Math.min(1, (w - 80) / Math.max(1, g.measureText(name).width));
    g.font = `${size}px ${font}`;
    g.fillStyle = ICE;
    g.fillText(name, 40, 142);
    g.font = `36px ${font}`;
    g.fillStyle = DIM;
    g.fillText(more, 42, 214);
    this.desk.done();
  }

  /** Fetches a figure and draws it. */
  async load(i) {
    const what = SHOWN[i];
    const { hall, vault, kits, pause } = this.lab;
    const suit = SUITS[what];
    if (suit) {
      const { attributes: a } = vault.suits[what].mesh.geometry;
      const parts = [{ p: a.position.array, n: a.normal.array }];
      return { g: await lines(parts, pause), name: suit[0], more: suit[1] };
    }
    const kit = await kits.get(what);
    const g = await lines(kit.parts, pause);
    kits.drop(what);
    // the big machine is on one of his screens as well
    if (what === RARE)
      hall.screens.wire ??= {
        a: g.attributes.iA.array,
        b: g.attributes.iB.array,
      };
    const { name, meaning } = called(what);
    return { g, name, more: meaning };
  }

  /** The next one, please. */
  next(first = false) {
    if (this.turns) return false;
    if (!first) this.i = (this.i + 1) % SHOWN.length;
    const turns = (this.turns = { t: first ? OFF : 0, off: true, got: null });
    const ready = this.ready ?? this.load(this.i);
    this.ready = null;
    ready.then(
      (got) => {
        if (this.gone) got.g.dispose();
        else turns.got = got;
      },
      () => (this.turns = null),
    );
    return true;
  }

  update(dt, near) {
    this.t += dt;
    const { u, turns, figure } = this;
    if (!figure.visible && !turns && near < 14) this.next(true);
    // whoever stands before it sees how it is made
    const close = soft((3.4 - near) / 1.2);
    this.close = mix(this.close ?? 0, close, 1 - Math.exp(-dt * 3));
    let open = 0.1 + 0.42 * this.close * (0.8 + 0.2 * Math.sin(this.t * 0.6));
    let k = 0.55 + 0.3 * this.close;
    if (turns) {
      turns.t += dt;
      if (turns.off) {
        const x = clamp(turns.t / OFF, 0, 1);
        open = mix(open, 1.5, x * x);
        k *= 1 - soft((x - 0.35) / 0.65);
        if (x >= 1 && turns.got) {
          const { g, name, more } = turns.got;
          figure.geometry.dispose();
          figure.geometry = g;
          figure.visible = true;
          this.say(name, more);
          Object.assign(turns, { off: false, t: 0 });
          k = 0;
        }
      } else {
        const x = clamp(turns.t / ON, 0, 1);
        open = mix(1.5, open, 1 - (1 - x) ** 4);
        k *= soft(x / 0.45);
        if (x >= 1) {
          this.turns = null;
          // the one after it is drawn ahead of time
          this.ready = this.load((this.i + 1) % SHOWN.length);
          this.ready.catch(() => (this.ready = null));
        }
      }
    }
    u.open.value = open;
    u.k.value =
      k * (0.94 + 0.06 * Math.sin(this.t * 31) * Math.sin(this.t * 7.3));
    u.rise.value = 9;
    figure.rotation.y += dt * (0.34 + (turns ? 1.6 : 0));
    figure.position.y = 0.09 + 0.015 * Math.sin(this.t * 0.9);
    const s = 0.5 - 0.5 * Math.cos(this.t * 0.8);
    this.scan.position.y = 0.05 + 1.1 * s;
    this.scan.scale.setScalar(0.43 + 0.17 * s);
    this.scan.material.uniforms.k.value = (0.25 + 0.4 * this.close) * k;
    this.beam.material.uniforms.k.value = 0.045 + 0.05 * this.close;
    this.glow.k = 0.1 + 0.16 * k;
  }

  dispose() {
    this.gone = true;
    void this.ready?.then(({ g }) => g.dispose()).catch(() => {});
    this.desk.dispose();
    this.figure.geometry.dispose();
    this.pen.dispose();
  }
}

// ---- the robot arms

/** How long each step of its work takes, in seconds. */
const STEP = { form: 0.75, carry: 0.8, press: 0.2, weld: 1.75, back: 0.45 };
const STEPS = Object.keys(STEP);
/** In which order the parts of a machine come. */
const ORDER = [
  "hips",
  "legL",
  "legR",
  "body",
  "back",
  "armL",
  "armR",
  "head",
  "tool",
  "tool2",
];
/** How high it stands on the plate, in metres. */
const TALL = 1.04;
/** How long it is shown when it's done, and how long it takes to go. */
const [SHOW, GOES] = [5.2, 1.3];

/** One of the two arms. All its numbers are the hall's: x, y along it, z up. */
class Smith {
  constructor(smithy, [x, y], side) {
    Object.assign(this, { smithy, x, y, side });
    const { vault, m, group } = smithy.lab;
    const { high, long } = m.robot;
    this.high = high;
    this.long = long;
    const paint = vault.stuff(x, y, 1.2, { gain: 1.7, power: 0.9 });
    this.o = new THREE.Group();
    this.o.position.copy(at(x, y, high));
    group.add(this.o);
    const joint = (to, along) => {
      const g = new THREE.Group();
      g.position.x = along;
      to.add(g);
      return g;
    };
    vault.mesh("rturn", paint, this.o);
    this.a = joint(this.o, 0);
    vault.mesh("rupper", paint, this.a);
    this.b = joint(this.a, long[0]);
    vault.mesh("rfore", paint, this.b);
    this.c = joint(this.b, long[1]);
    vault.mesh("rtool", paint, this.c);
    this.star = vault.mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        vertexShader: STAR_V,
        fragmentShader: STAR_F,
        uniforms: { k: { value: 0 }, size: { value: 0.3 } },
        ...adds,
      }),
      group,
    );
    this.star.renderOrder = 7;
    this.star.visible = false;
    /** Where its tip is, and how steeply it looks down. */
    this.tip = [x - 0.5, y - side * 0.25, 1.2];
    this.pitch = -0.7;
    /** What it is at: { part, step, t }, or null. */
    this.job = null;
    this.wait = side > 0 ? 0 : 1.6;
    this.bend();
  }

  /** Where a part forms: beside the plate, towards who looks on. */
  get tray() {
    return [this.x - 0.62, this.y + this.side * 0.12, 1.12];
  }
  get rest() {
    return [this.x - 0.42, this.y + this.side * 0.3, 1.42];
  }

  // the joints follow the tip
  bend() {
    const [x, y, z] = this.tip;
    const [l1, l2, l3] = this.long;
    const [dx, dy] = [x - this.x, y - this.y];
    const far = Math.max(0.2, Math.hypot(dx, dy));
    const r = far - l3 * Math.cos(this.pitch);
    const h = z - this.high - l3 * Math.sin(this.pitch);
    const d = clamp(
      Math.hypot(r, h),
      Math.abs(l1 - l2) + 0.04,
      l1 + l2 - 0.004,
    );
    const a =
      Math.atan2(h, r) +
      Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    const inner = Math.acos(
      clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1),
    );
    const b = a - (Math.PI - inner);
    this.o.rotation.y = Math.atan2(dy, dx);
    this.a.rotation.z = a;
    this.b.rotation.z = b - a;
    this.c.rotation.z = this.pitch - b;
  }

  // the tip goes there, round its own foot rather than through it
  go(to, k) {
    const { tip } = this;
    const polar = ([x, y]) => [
      Math.hypot(x - this.x, y - this.y),
      Math.atan2(y - this.y, x - this.x),
    ];
    const [r0, a0] = polar(tip);
    const [r1, a1] = polar(to);
    const turn = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0));
    const r = mix(r0, r1, k);
    const a = a0 + turn * k;
    tip[0] = this.x + Math.cos(a) * r;
    tip[1] = this.y + Math.sin(a) * r;
    tip[2] = mix(tip[2], to[2], k);
  }

  update(dt) {
    const { smithy, job, star } = this;
    let to = this.rest;
    let pitch = -0.55;
    let fast = 5;
    star.visible = false;
    if (!job) {
      this.wait -= dt;
      if (this.wait <= 0) smithy.give(this);
    } else {
      job.t += dt;
      const x = job.t / STEP[job.step];
      const { part } = job;
      if (job.step === "form") {
        to = this.tray;
        pitch = -0.35;
        fast = 7;
        part.u.fade.value = 1 - soft((x - 0.25) / 0.7);
      } else {
        const end = smithy.grip(part, this);
        if (job.step === "carry") {
          // in an arc, from outside
          const k = soft(x);
          const from = this.tray;
          to = from.map((v, i) => mix(v, end[i], k));
          to[2] += 0.22 * Math.sin(Math.PI * k);
          const out = 0.16 * Math.sin(Math.PI * Math.min(1, k * 1.05));
          to[0] -= out;
          pitch = mix(-0.35, -0.3, k);
          fast = 22;
        } else if (job.step === "press") {
          to = end;
          pitch = -0.3;
          fast = 30;
        } else if (job.step === "weld") {
          // along the seam: here, there, and there
          const seam = part.seam[Math.min(2, Math.floor(x * 3))];
          const k = (x * 3) % 1;
          to = end.map(
            (v, i) => v + seam[i] + 0.012 * Math.sin(job.t * 23 + i),
          );
          pitch = -0.3 + 0.2 * seam[2];
          fast = 16;
          this.burns = k > 0.16 && k < 0.95 && x < 0.97;
          if (this.burns) this.flash(dt);
        } else {
          to = end.map((v, i) => mix(v, this.rest[i], 0.6));
          fast = 6;
        }
      }
      if (x >= 1) {
        const next = STEPS[STEPS.indexOf(job.step) + 1];
        if (job.step === "press") smithy.sits(part);
        if (next === "carry" || next === "back") smithy.lab.tell?.("servo");
        if (next) Object.assign(job, { step: next, t: 0 });
        else {
          this.job = null;
          this.wait = 0.15;
        }
      }
    }
    const k = 1 - Math.exp(-dt * fast);
    this.go(to, k);
    this.pitch = mix(this.pitch, pitch, k);
    this.bend();
    if (this.job && !this.job.part.sits) smithy.hold(this.job.part, this);
  }

  // it welds: a star at its tip, sparks, and light on what it builds
  flash(dt) {
    const { star, smithy, tip } = this;
    const { lab } = smithy;
    const k = 0.45 + 0.55 * Math.random();
    star.visible = true;
    star.position.copy(at(...tip));
    star.material.uniforms.k.value = k;
    star.material.uniforms.size.value = 0.2 + 0.14 * k;
    smithy.light = Math.max(smithy.light, k);
    this.owed = (this.owed ?? 0) + dt * 70;
    const sparks = lab.sparks?.();
    if (!sparks || lab.near > 11) return;
    const from = lab.hall.place(...tip);
    const way = lab.hall.place(this.x, this.y, 1.3).sub(from).normalize();
    while (this.owed > 1) {
      this.owed--;
      sparks.floor = 0.22;
      sparks.throw(from, 1, 2.1, way);
    }
  }
}

/** The plate between them, and the machine on it. */
class Smithy {
  constructor(lab) {
    this.lab = lab;
    const { m, hall, group } = lab;
    const [x, y, z] = m.plate;
    this.mid = [x, y, z];
    this.plate = new THREE.Group();
    this.plate.position.copy(at(x, y, z + 0.008));
    group.add(this.plate);
    // it looks at who comes along the hall
    this.front = -Math.PI / 2;
    this.plate.rotation.y = this.front;
    this.arms = m.robot.at.map((p, i) => new Smith(this, p, i ? 1 : -1));
    const p = hall.place(x, y, 0.9);
    const still = hall.light.still(p.x, p.y, p.z);
    const amb = still.amb.value.map((v) => v.clone());
    amb[2].add(new V(0.55, 0.6, 0.66));
    for (const i of [0, 1, 4, 5]) amb[i].add(new V(0.26, 0.28, 0.32));
    this.amb = { value: amb };
    this.base = amb.map((v) => v.clone());
    this.still = still;
    this.power = { value: 0.1 };
    /** All that sits already shares one paint; what is in a grip has its own. */
    this.gone = { value: 0 };
    this.paint = this.stuff(this.gone);
    this.i = Math.floor(Math.random() * SIX.length);
    this.light = 0;
    this.t = 0;
    this.parts = null;
  }

  stuff(fade) {
    const { hall } = this.lab;
    const { still, amb, power } = this;
    return hall.material(S.foeV, S.foeF, {
      ...still,
      amb,
      slide: { value: new M4() },
      cut: { value: new THREE.Vector4(0, 1, 0, 0) },
      side: { value: 0 },
      heat: { value: 0 },
      hurt: { value: 0 },
      fade,
      tone: { value: new V(1, 0.02, 0.03) },
      gain: { value: 1.45 },
      power,
    });
  }

  /** Another machine: its parts, in the order in which they come. */
  async begin() {
    if (this.loading) return;
    this.loading = true;
    const seed = numberOf(SIX[this.i++ % SIX.length]);
    const { kits, pause } = this.lab;
    try {
      const kit = await kits.get(seed);
      kits.drop(seed);
      const high = Math.max(...kit.parts.map((p) => p.at[1] + p.box[4]));
      const s = TALL / high;
      this.plate.scale.setScalar(s);
      this.clear();
      const parts = [];
      for (const p of kit.parts) {
        if (pause) await pause();
        const u = { fade: { value: 1 } };
        const mesh = new THREE.Mesh(shape(p), this.stuff(u.fade));
        mesh.layers.set(1);
        mesh.frustumCulled = false;
        mesh.quaternion.set(...p.quat);
        mesh.visible = false;
        this.plate.add(mesh);
        const box = p.box;
        const mid = new V(
          (box[0] + box[3]) / 2,
          (box[1] + box[4]) / 2,
          (box[2] + box[5]) / 2,
        )
          .applyQuaternion(mesh.quaternion)
          .add(new V(...p.at));
        const half = new V(
          (box[3] - box[0]) / 2,
          (box[4] - box[1]) / 2,
          (box[5] - box[2]) / 2,
        );
        const dice = () => Math.random() - 0.5;
        parts.push({
          id: p.id,
          at: new V(...p.at),
          mesh,
          u,
          mid,
          half,
          s,
          sits: false,
          taken: false,
          seam: [0, 1, 2].map((k) => [
            dice() * 0.03,
            dice() * half.x * s * 1.1,
            (k - 1) * half.y * s * 0.55 + dice() * 0.05,
          ]),
        });
      }
      if (this.over) return;
      parts.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
      this.parts = parts;
      this.done = 0;
      this.gone.value = 0;
      this.power.value = 0.1;
    } catch {
      this.parts = null;
    } finally {
      this.loading = false;
    }
  }

  clear() {
    for (const p of this.parts ?? []) {
      p.mesh.removeFromParent();
      p.mesh.geometry.dispose();
      if (p.mesh.material !== this.paint) p.mesh.material.dispose();
    }
    this.parts = null;
  }

  /** Something to do for an arm: the next part on its side, or any. */
  give(arm) {
    const { parts } = this;
    if (!parts || this.done) return;
    const open = parts.filter((p) => !p.taken);
    if (!open.length) return;
    // from the front its left is the arm further along the hall
    const mine = (p) => Math.abs(p.mid.x) < 4 || p.mid.x * arm.side > 0;
    const first = open.slice(0, 2);
    const part = first.find(mine) ?? first[0];
    part.taken = true;
    part.mesh.visible = true;
    part.u.fade.value = 1;
    arm.job = { part, step: "form", t: 0 };
  }

  /** Where the tip of an arm is when a part sits, in the hall's axes. */
  grip(part, arm) {
    const { plate } = this;
    const out = new V(arm.x - this.mid[0], 0, -(arm.y - this.mid[1]))
      .normalize()
      .applyAxisAngle(new V(0, 1, 0), -plate.rotation.y);
    const { half, mid } = part;
    const wide = Math.abs(out.x) * half.x + Math.abs(out.z) * half.z;
    const p = mid
      .clone()
      .addScaledVector(out, wide * 0.82)
      .multiplyScalar(part.s)
      .applyAxisAngle(new V(0, 1, 0), plate.rotation.y)
      .add(plate.position);
    return [p.x, -p.z, p.y];
  }

  /** A part in a grip goes where the tip goes. */
  hold(part, arm) {
    const end = this.grip(part, arm);
    const off = at(...arm.tip)
      .sub(at(...end))
      .applyAxisAngle(new V(0, 1, 0), -this.plate.rotation.y)
      .divideScalar(part.s);
    part.mesh.position.copy(part.at).add(off);
  }

  sits(part) {
    part.sits = true;
    part.mesh.position.copy(part.at);
    part.mesh.material.dispose();
    part.mesh.material = this.paint;
    this.light = 1;
    this.lab.tell?.("sits");
  }

  update(dt) {
    this.t += dt;
    const { parts, plate, arms, amb, base } = this;
    if (!parts) {
      if (this.lab.near < 15) void this.begin();
    } else if (
      !this.done &&
      parts.every((p) => p.sits) &&
      !arms.some((a) => a.job)
    )
      this.done = 1e-4;
    this.light *= Math.exp(-dt * 16);
    for (const a of arms) a.update(dt);
    let turn = this.front + 0.42 * Math.sin(this.t * 0.31);
    if (this.done) {
      // it wakes up, turns once round, and goes
      this.done += dt;
      const x = this.done / SHOW;
      this.power.value =
        0.1 + 1.1 * soft(x * 5) * (x < 0.12 && Math.random() < 0.4 ? 0.3 : 1);
      turn += TAU * soft(clamp((x - 0.12) / 0.8, 0, 1));
      this.gone.value = clamp((this.done - SHOW) / GOES, 0, 1);
      if (this.done > SHOW + GOES + 0.4) {
        this.clear();
        this.done = 0;
      }
    }
    plate.rotation.y = turn;
    // the light of the torch on it
    const k = this.light * 0.9;
    amb.value.forEach((v, i) => {
      v.copy(base[i]);
      if (i !== 3) v.add(LIT.clone().multiplyScalar(k * (i === 2 ? 0.5 : 1)));
    });
  }

  dispose() {
    this.over = true;
    this.clear();
    this.paint.dispose();
  }
}
const LIT = new V(1.5, 1.05, 1.0);

export class Lab {
  /**
   * @param hall  the hall it stands in
   * @param kits  where the machines come from: see kits.mjs
   * @param o     { font, pause, sparks(): what throws sparks, tell(what) }
   */
  constructor(hall, kits, o) {
    Object.assign(this, { hall, kits, vault: hall.vault, m: hall.vault.m }, o);
    this.group = new THREE.Group();
    hall.own.add(this.group);
    this.table = new Table(this);
    this.smithy = new Smithy(this);
    /** How far he is from the robots, in metres. */
    this.near = 99;
  }

  /** How loud the torches are where he is, 0 to 1. */
  get welds() {
    const on = this.smithy.arms.some((a) => a.star.visible);
    return on ? 1 / (1 + (this.near / 3.2) ** 2) : 0;
  }

  spots() {
    const { hall, m } = this;
    const [x, y] = m.table;
    return [
      {
        id: "holo",
        where: "hall",
        at: hall.place(x + 0.8, y, 1.1),
        top: hall.place(x + 0.95, y, 1.32),
        reach: 1.35,
      },
    ];
  }

  /** The next figure over the table. */
  next() {
    return this.table.next();
  }

  update(dt, p) {
    const { hall, m } = this;
    const far = ([x, y]) => {
      const q = hall.place(x, y);
      return Math.hypot(p.x - q.x, p.z - q.z);
    };
    this.near = far(m.plate);
    this.table.update(dt, far(m.table));
    this.smithy.update(dt);
  }

  dispose() {
    this.table.dispose();
    this.smithy.dispose();
    this.group.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      o.material.dispose();
    });
  }
}
