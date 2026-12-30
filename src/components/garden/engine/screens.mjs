// The screens in the hall: three on the desk and one in each arcade machine.
// They are drawn like any page, on small canvases, and glow like glass.
import * as THREE from "three";
import { sign } from "./games/arcade.mjs";

const INK = "#050507";
const ICE = "#dfe7ef";
const DIM = "#7d8894";
const RED = "#ff3b30";
const MONO = "ui-monospace, Menlo, Consolas, monospace";
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/** What lies on his desk while nobody writes a program of their own. */
const FILES = [
  "garden",
  "  forge.mjs",
  "  pond.mjs",
  "lab",
  "  dock.mjs",
  "  reactor.mjs",
  "  range.mjs",
  "machines",
  "  kuro-oni.mjs",
  "  kite.mjs",
  "suits",
  "  wings.mjs",
  "  jet.mjs",
  "  halo.mjs",
];
const CODE = [
  "// he stands in the middle, the rest comes by itself",
  "export async function rise(him, suit, blade) {",
  "  await him.stance('iai');",
  "  crane.reach(him);",
  "  await him.scabbard.grow(blade);     // nanites",
  "  await suit.form(him, { from: 'heart' });",
  "  reactor.pulse(1.0);",
  "}",
  "",
  "export function launch(him) {",
  "  shaft.open();",
  "  him.fly({ up: 9.2, burst: true });",
  "}",
];
/** How the heart of the lab beats when nobody asks anything of it. */
const beat = (t) =>
  0.52 + 0.1 * Math.sin(t * 1.7) + 0.05 * (Math.random() - 0.5);

const V_ = `varying vec2 vUv; varying vec3 vW; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const F_ = /* glsl */ `
uniform sampler2D map; uniform float on, tube, time, clip, low; uniform vec2 lines; varying vec2 vUv; varying vec3 vW;
void main() {
  if (clip > .5 && vW.y < low) discard;
  vec2 u = vUv;
  if (tube > .5) { vec2 q = u * 2. - 1.; q *= 1. + .035 * q.yx * q.yx; u = q * .5 + .5; if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) { gl_FragColor = vec4(vec3(.004), 1.); return; } }
  vec3 c = pow(texture2D(map, u).rgb, vec3(2.2));
  if (tube > .5) c *= (.72 + .28 * sin(u.y * lines.y * 6.2832)) * (.97 + .03 * sin(time * 90.)) * 1.5;
  vec2 e = min(vUv, 1. - vUv); c *= smoothstep(0., .02, min(e.x, e.y)) * .4 + .6;
  gl_FragColor = vec4((c * 1.55 + vec3(.0035, .004, .005)) * on, 1.);
}`;

/** One screen: a canvas on a piece of glass. */
export class Glass {
  /**
   * @param at    its middle in the hall's axes; turn: about the upright, lean:
   *              its top away from who looks at it (radians)
   * @param size  metres; px: its points
   */
  constructor(
    hall,
    { at: [x, y, z], turn = 0, lean = 0, size, px, tube = false },
  ) {
    this.canvas = document.createElement("canvas");
    [this.canvas.width, this.canvas.height] = px;
    this.g = this.canvas.getContext("2d");
    const t = (this.map = new THREE.CanvasTexture(this.canvas));
    t.colorSpace = THREE.NoColorSpace;
    t.generateMipmaps = !tube;
    t.minFilter = tube ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
    t.magFilter = tube ? THREE.NearestFilter : THREE.LinearFilter;
    t.anisotropy = 8;
    this.on = { value: 1 };
    const { world } = hall;
    const m = new THREE.ShaderMaterial({
      vertexShader: V_,
      fragmentShader: F_,
      uniforms: {
        map: { value: t },
        on: this.on,
        tube: { value: tube ? 1 : 0 },
        lines: { value: new THREE.Vector2(...px) },
        time: world.u.time,
        clip: world.u.clip,
        low: hall.u.low,
      },
      toneMapped: false,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(...size), m);
    this.mesh.position.set(x, z, -y);
    // it looks to the lift's left, towards who stands before it
    this.mesh.rotation.set(0, -Math.PI / 2 + turn, 0);
    this.mesh.rotateX(-lean);
    hall.own.add(this.mesh);
    this.mesh.updateMatrixWorld(true);
    this.size = size;
  }

  /** Its corners in the page: from the top left, clockwise. */
  corners() {
    const [w, h] = this.size;
    return [
      [-w, h],
      [w, h],
      [w, -h],
      [-w, -h],
    ].map(([x, y]) =>
      new THREE.Vector3(x / 2, y / 2, 0).applyMatrix4(this.mesh.matrixWorld),
    );
  }

  done() {
    this.map.needsUpdate = true;
  }

  dispose() {
    this.map.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.removeFromParent();
  }
}

export class Screens {
  /**
   * @param words  (lines) => { say: [[when, then], ...], code: [line, ...] }:
   *               the visitor's program, in words
   */
  constructor(hall, font, words) {
    Object.assign(this, { hall, font, words });
    const [x, y, z] = hall.meta.screen.local;
    const { w, h } = hall.meta.screen;
    this.mid = new Glass(hall, {
      at: [x - 0.006, y, z],
      size: [w, h],
      px: [1200, 672],
    });
    // the outer two are turned towards him; seen from him the first is on the left
    this.sides = [1, -1].map(
      (s) =>
        new Glass(hall, {
          at: [x - 0.135 - 0.0055, y + s * (0.845 - 0.0025), z],
          turn: s * 0.42,
          size: [0.62, h],
          px: [744, 672],
        }),
    );
    this.tubes = hall.meta.arcade.map((_, i) => {
      const [ax, ay, az] = hall.meta.arcades[i];
      return new Glass(hall, {
        at: [ax - 0.004, ay, az + 0.001],
        lean: 0.18,
        size: [0.52, 0.4],
        px: [208, 160],
        tube: true,
      });
    });
    // their names, lit from behind
    this.signs = hall.meta.arcades.map(([ax, ay], i) => {
      const s = new Glass(hall, {
        at: [ax - 0.232, ay, 1.655],
        size: [0.615, 0.165],
        px: [992, 266],
      });
      sign(s.g, 992, 266, i);
      s.done();
      return s;
    });
    /** The big machine in lines, { a, b }, once somebody has drawn it: see lab.mjs. */
    this.wire = null;
    /** What the dock says: see show(). */
    this.lab = { power: 0.6, open: 0, reach: 0, suit: "", sword: "" };
    this.beats = Array.from({ length: 300 }, (_, i) => beat(i / 10));
    this.t = 0;
    this.due = 0;
    this.program([]);
  }

  /** Shows a program: its words in the middle, on the left the same in code. */
  program(lines) {
    this.lines = lines;
    this.front();
    this.left();
    this.right();
  }

  /** Empty while the page writes on it itself. */
  open(on) {
    this.free = on;
    this.front();
  }

  front() {
    const { g, canvas } = this.mid;
    const [W, H] = [canvas.width, canvas.height];
    g.fillStyle = INK;
    g.fillRect(0, 0, W, H);
    if (!this.free) {
      const { say } = this.words(this.lines);
      g.textBaseline = "alphabetic";
      if (say.length === 0) this.desk(g, W, H);
      const size = Math.min(58, 250 / Math.max(1, say.length));
      say.forEach(([when, then], i) => {
        const y = (H / (say.length + 1)) * (i + 1);
        g.font = `${size}px ${this.font}`;
        g.fillStyle = ICE;
        g.fillText(when, 80, y - size * 0.1);
        g.fillStyle = RED;
        g.fillText(then, 80, y + size * 1.05);
      });
    }
    this.mid.done();
  }

  // nobody has told the garden anything yet: what runs the dock is open
  desk(g, W, H) {
    const { suit, sword } = this.lab;
    const mono = (n) => (g.font = `${n}px ${MONO}`);
    g.fillStyle = "#0e0e13";
    g.fillRect(0, 0, W, 36);
    [RED, "#3c3e46", "#3c3e46"].forEach((c, i) => {
      g.fillStyle = c;
      g.beginPath();
      g.arc(24 + i * 24, 18, 6, 0, 7);
      g.fill();
    });
    mono(17);
    g.fillStyle = DIM;
    g.fillText("dock.mjs", W / 2 - 40, 24);
    g.fillStyle = "#0a0a0e";
    g.fillRect(0, 36, 186, H - 36);
    FILES.forEach((name, i) => {
      g.fillStyle = name === "  dock.mjs" ? RED : name[0] === " " ? DIM : ICE;
      g.fillText(name, 16, 70 + i * 28);
    });
    mono(18);
    CODE.forEach((line, i) => {
      const y = 70 + i * 28;
      g.fillStyle = "#42464f";
      g.fillText(String(i + 1).padStart(2), 204, y);
      let x = 246;
      for (const w of line.match(/\s+|\/\/.*|'[^']*'|[\w.]+|[^\w\s]/g) ?? []) {
        g.fillStyle = w.startsWith("//")
          ? DIM
          : /^(export|async|function|await|for|const|of)$/.test(w)
            ? RED
            : /^('|[\d.]+$)/.test(w)
              ? "#ffb296"
              : ICE;
        g.fillText(w, x, y);
        x += g.measureText(w).width;
      }
    });
    g.fillStyle = "#09090d";
    g.strokeStyle = "#22242c";
    g.lineWidth = 1.5;
    g.fillRect(200, 486, W - 220, H - 502);
    g.strokeRect(200, 486, W - 220, H - 502);
    const name = (n) => n.toLowerCase().replaceAll(" ", "-");
    [
      [`> run rise --suit ${name(suit)} --blade ${name(sword)}`, ICE],
      ["  crane    6 arms ready", DIM],
      ["  reactor  steady", DIM],
      ["  shaft    clear", DIM],
      ["  ready.", RED],
    ].forEach(([text, tone], i) => {
      g.fillStyle = tone;
      g.fillText(text, 216, 516 + i * 28);
    });
  }

  left() {
    const { g, canvas } = this.sides[0];
    const [W, H] = [canvas.width, canvas.height];
    g.fillStyle = INK;
    g.fillRect(0, 0, W, H);
    if (!this.free && !this.lines.length) return this.machine(g, W, H);
    g.font = `25px ${MONO}`;
    const { code } = this.words(this.lines);
    const list = [
      "// garden.js",
      "",
      ...code.flatMap((c) => [...wrap(c, 38), ""]),
    ];
    list.slice(0, 17).forEach((line, i) => {
      const y = 62 + i * 36;
      g.fillStyle = "#3a424b";
      g.fillText(String(i + 1).padStart(2), 28, y);
      let x = 84;
      for (const part of line.split(/("[^"]*"|\/\/.*$|=>|\b\d+\b)/)) {
        g.fillStyle = part.startsWith("//")
          ? "#5b6672"
          : /^("|\d)/.test(part)
            ? RED
            : part === "=>"
              ? DIM
              : ICE;
        g.fillText(part, x, y);
        x += g.measureText(part).width;
      }
    });
    this.sides[0].done();
  }

  // the big machine as it turns, drawn with lines
  machine(g, W, H) {
    const { wire } = this;
    g.fillStyle = ICE;
    g.font = `36px ${this.font}`;
    g.fillText("Kuro-Oni", 26, 52);
    g.fillStyle = DIM;
    g.font = `20px ${this.font}`;
    g.fillText("all parts sound", 27, 82);
    g.fillStyle = "#3c4048";
    for (let i = 0; i < 34; i++)
      g.fillRect(24, H - 14 - i * 16, i % 5 ? 20 : 34, 1.5);
    if (wire) {
      const [s, c] = [Math.sin(this.t * 0.5), Math.cos(this.t * 0.5)];
      const at = (v, o) => [
        W / 2 + 20 + (v[o] * c + v[o + 2] * s) * 540,
        H - 40 - v[o + 1] * 540,
      ];
      g.strokeStyle = "rgba(255, 44, 36, .42)";
      g.lineWidth = 1.25;
      g.beginPath();
      for (let i = 0; i < wire.a.length; i += 3) {
        g.moveTo(...at(wire.a, i));
        g.lineTo(...at(wire.b, i));
      }
      g.stroke();
    }
    this.sides[0].done();
  }

  /**
   * The state of the lab, from the dock.
   * @param lab  { power: of the reactor, open: the shaft, reach: the crane, 0 to
   *             1 each; suit, sword: what those he has chosen are called }
   */
  show(dt, lab, near) {
    this.t += dt;
    this.due -= dt;
    const other = lab.suit !== this.lab.suit || lab.sword !== this.lab.sword;
    this.lab = lab;
    if (other) this.front();
    // nobody is near enough to see it: ten pictures a second are plenty
    if (this.due > 0 || near > 6.5) return;
    this.due = 0.1;
    this.beats.shift();
    this.beats.push(lab.power + 0.06 * (Math.random() - 0.5));
    this.right();
    if (!this.free && !this.lines.length) this.left();
  }

  // three dials, and how the heart of the lab beats
  right() {
    const { g, canvas } = this.sides[1];
    const [W, H] = [canvas.width, canvas.height];
    const { power, open, reach } = this.lab;
    g.fillStyle = INK;
    g.fillRect(0, 0, W, H);
    g.textAlign = "left";
    g.fillStyle = ICE;
    g.font = `36px ${this.font}`;
    g.fillText("Lab", 26, 52);
    [
      ["reactor", clamp(0.4 + 0.6 * power, 0, 1)],
      ["shaft", 1 - open],
      ["crane", 0.64 + 0.36 * reach],
    ].forEach(([name, v], i) => {
      const [x, y, r] = [136 + i * 236, 186, 82];
      g.lineWidth = 13;
      for (const [tone, to] of [
        ["#282a32", 1],
        [RED, v],
      ]) {
        g.strokeStyle = tone;
        g.beginPath();
        g.arc(x, y, r, 0.75 * Math.PI, (0.75 + 1.5 * to) * Math.PI);
        g.stroke();
      }
      g.textAlign = "center";
      g.fillStyle = ICE;
      g.font = `44px ${this.font}`;
      g.fillText(String(Math.round(v * 100)), x, y + 10);
      g.fillStyle = DIM;
      g.font = `21px ${this.font}`;
      g.fillText(name, x, y + 78);
    });
    g.textAlign = "left";
    g.fillText("power of the core", 26, 346);
    g.fillStyle = "#1a1c22";
    for (let i = 0; i < 6; i++) g.fillRect(26, 372 + i * 50, W - 52, 1.5);
    g.strokeStyle = RED;
    g.lineWidth = 2.5;
    g.beginPath();
    this.beats.forEach((v, i) =>
      g.lineTo(
        26 + (i * (W - 52)) / (this.beats.length - 1),
        clamp(H - 50 - (v - 0.3) * 330, 366, H - 20),
      ),
    );
    g.stroke();
    this.sides[1].done();
  }

  /** How far the lamps are on, so far are they. */
  update(bays) {
    this.mid.on.value =
      this.sides[0].on.value =
      this.sides[1].on.value =
        bays[1];
    for (const t of [...this.tubes, ...this.signs]) t.on.value = bays[2];
  }

  dispose() {
    for (const s of [this.mid, ...this.sides, ...this.tubes, ...this.signs])
      s.dispose();
  }
}

function wrap(text, many) {
  if (text.length <= many) return [text];
  const cut = text.lastIndexOf("=> ", many);
  const at = cut > 0 ? cut + 3 : many;
  return [text.slice(0, at).trimEnd(), `  ${text.slice(at)}`];
}
