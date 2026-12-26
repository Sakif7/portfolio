// The screens in the hall: three on the desk and one in each arcade machine.
// They are drawn like any page, on small canvases, and glow like glass.
import * as THREE from "three";
import { sign } from "./games/arcade.mjs";

const INK = "#050507";
const ICE = "#dfe7ef";
const DIM = "#7d8894";
const RED = "#ff3b30";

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
          turn: -s * 0.42,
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
      if (say.length === 0) {
        g.fillStyle = ICE;
        g.font = `64px ${this.font}`;
        g.fillText("Tell the garden", 80, 300);
        g.fillStyle = RED;
        g.fillText("what to do", 80, 378);
        const w = g.measureText("what to do").width;
        g.fillRect(80 + w + 14, 336, 5, 50);
      }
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

  left() {
    const { g, canvas } = this.sides[0];
    const [W, H] = [canvas.width, canvas.height];
    g.fillStyle = INK;
    g.fillRect(0, 0, W, H);
    g.font = "25px ui-monospace, Menlo, Consolas, monospace";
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

  // the garden from above, in thin lines
  right() {
    const { g, canvas } = this.sides[1];
    const [W, H] = [canvas.width, canvas.height];
    g.fillStyle = INK;
    g.fillRect(0, 0, W, H);
    g.save();
    g.translate(W / 2, H / 2 + 6);
    g.scale(23, -23);
    g.lineWidth = 0.07;
    g.strokeStyle = "#2b333c";
    for (let i = -14; i <= 14; i += 2) {
      g.beginPath();
      g.moveTo(i, -13);
      g.lineTo(i, 13);
      g.moveTo(-14, Math.max(-13, Math.min(13, i)));
      g.lineTo(14, Math.max(-13, Math.min(13, i)));
      g.stroke();
    }
    g.strokeStyle = ICE;
    g.lineWidth = 0.09;
    const box = (x, y, w, d, turn = 0) => {
      g.save();
      g.translate(x, y);
      g.rotate(turn);
      g.strokeRect(-w, -d, w * 2, d * 2);
      g.beginPath();
      g.moveTo(-w, 0);
      g.lineTo(w, 0);
      g.stroke();
      g.restore();
    };
    const { shop, yard, shrine } = this.hall.world.meta.places;
    box(-2.6, 8.4, 4.2, 2.4);
    box(shop.at[0], shop.at[1], shop.W, shop.D, shop.turn);
    if (shrine) box(shrine.at[0], shrine.at[1], 0.9, 0.8, shrine.turn);
    g.beginPath();
    g.ellipse(0.2, -0.6, 5, 3.2, 0, 0, 7);
    g.stroke();
    g.beginPath();
    g.arc(yard.at[0], yard.at[1], yard.r, 0, 7);
    g.stroke();
    g.fillStyle = RED;
    g.beginPath();
    g.arc(shop.lift.at[0], shop.lift.at[1], 0.34, 0, 7);
    g.fill();
    g.restore();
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
