// One of the two arcade machines in the hall. The lens stands before its tube;
// what happens on it is drawn point by point, and has its own little music.
import * as THREE from "three";
import { NightRun, Pond } from "./carts.mjs";
import { Pixels } from "./pixels.mjs";

const { Vector3: V } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * x * (x * (6 * x - 15) + 10);
};
const CARTS = [NightRun, Pond];
const SILENT = { jump() {}, cut() {}, coin() {}, hit() {}, end() {} };

/** Both machines while nobody plays: each shows what it is. */
export class Machines {
  constructor(hall) {
    this.hall = hall;
    this.list = hall.screens.tubes.map((glass, i) => {
      const cart = new CARTS[i](SILENT);
      return {
        glass,
        cart,
        pixels: new Pixels(glass.g, glass.canvas.width, glass.canvas.height),
        wait: 0,
        t: i * 1.7,
      };
    });
    this.busy = -1;
  }

  /** near: how far off he is; from across the hall they need not be drawn often. */
  update(dt, near) {
    this.list.forEach((m, i) => {
      if (i === this.busy) return;
      m.t += dt;
      m.wait -= dt;
      if (m.wait > 0) return;
      const step = near < 5 ? 1 / 24 : 1 / 6;
      m.wait = step;
      idle(m, step);
    });
  }
}

// it plays by itself, badly, under its name
function idle(m, dt) {
  const { cart, pixels: p, glass } = m;
  const { title } = cart.constructor;
  if (cart.over > 1) cart.reset();
  const pad = {
    jump: false,
    held: false,
    cut: false,
    left: false,
    right: false,
  };
  if (cart instanceof NightRun) {
    const me = cart.x + 46;
    const ahead = cart.things.find(
      (o) => !o.gone && o.what !== "lamp" && o.x - me > 6 && o.x - me < 25,
    );
    pad.cut = !!ahead;
    pad.jump = !cart.up && cart.floor(me + 9) > cart.y + 30;
    pad.held = true;
  } else {
    const q = cart.petals[0];
    if (q) {
      const to = Math.atan2(q.y - cart.y, q.x - cart.x) - cart.a;
      const d = Math.atan2(Math.sin(to), Math.cos(to));
      pad.right = d > 0.15;
      pad.left = d < -0.15;
    }
  }
  cart.on = false;
  // small steps, or it falls through the roofs
  for (let k = 0; k < Math.ceil(dt * 60); k++) cart.update(1 / 60, pad);
  cart.draw(p);
  const k = title.length > 1 ? 5 : 7;
  title.forEach((word, i) => {
    const y = (title.length > 1 ? 40 : 52) + i * (k * 5 + 5);
    p.name(word, p.w / 2 + 2, y + 2, "#000000", k);
    p.name(word, p.w / 2, y, i ? "#ff3b30" : "#e9eef3", k);
  });
  if (Math.floor(m.t * 1.6) % 2)
    p.text("PRESS E TO PLAY", p.w / 2, p.h - 14, "#e9eef3", 1, 0);
  glass.done();
}

/** What the machines are called, on the lit sign above. */
export function sign(g, W, H, i) {
  g.fillStyle = i ? "#0b2a33" : "#b3140f";
  g.fillRect(0, 0, W, H);
  g.fillStyle = i ? "#e9eef3" : "#0a0506";
  for (let k = 0; k < 9; k++) {
    if (i) {
      g.globalAlpha = 0.12;
      g.beginPath();
      g.ellipse(90 + k * 62, H / 2 + Math.sin(k * 2.1) * 40, 34, 20, 0, 0, 7);
      g.fill();
    } else {
      g.globalAlpha = 0.5;
      g.beginPath();
      g.moveTo(k * 90 - 60, H);
      g.lineTo(k * 90 + 40, 0);
      g.lineTo(k * 90 + 58, 0);
      g.lineTo(k * 90 - 24, H);
      g.fill();
    }
  }
  g.globalAlpha = 1;
  g.fillStyle = i ? "#bdf0ff" : "#fff1ec";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.save();
  g.translate(W / 2, H / 2 + 6);
  if (!i) g.transform(1, 0, -0.22, 1, 0, 0);
  g.font = "900 104px ui-sans-serif, system-ui, 'Segoe UI', sans-serif";
  g.fillText(i ? "POND" : "NIGHT RUN", 0, 0, W - 70);
  g.restore();
}

export default class Arcade {
  constructor(tools) {
    this.k = tools;
    this.i = tools.id === "pond-game" ? 1 : 0;
    const { sound } = tools;
    this.cart = new CARTS[this.i]({
      jump: () => sound.bleep("jump"),
      cut: () => sound.bleep("cut"),
      coin: (n) => sound.bleep("coin", n),
      hit: () => sound.bleep("hit"),
      end: () => sound.bleep("end"),
    });
    this.glass = tools.hall.screens.tubes[this.i];
    this.pixels = new Pixels(
      this.glass.g,
      this.glass.canvas.width,
      this.glass.canvas.height,
    );
    this.eye = { p: new V(), to: new V(), fov: 42 };
    this.soft = 2.5;
    this.held = new Set();
  }

  start() {
    const { hall, mover, follow, walker } = this.k;
    const [x, y] = hall.meta.arcades[this.i];
    const p = hall.place(x - 0.72, y);
    mover.place(p.x, p.z, hall.heading(-90));
    follow.snap(mover);
    walker.first = hall.light.first = true;
    hall.machines.busy = this.i;
    this.cart.best = this.k.best(this.cart.constructor.id);
    this.cart.on = true;
    this.t = 0;
    this.beat = 0;
    this.again();
  }

  again() {
    this.cart.reset();
    this.pad = { jump: false, cut: false };
    this.phase = "play";
    this.k.tell({
      id: "arcade",
      phase: "play",
      game: this.cart.constructor.id,
    });
  }

  stop() {
    this.k.hall.machines.busy = -1;
    this.phase = null;
    this.held.clear();
  }

  dispose() {}

  key(name) {
    if (name === "up") {
      this.held.delete(" ");
      return true;
    }
    if (this.phase === "over") {
      if ([" ", "enter", "e"].includes(name) && this.cart.over > 0.7)
        this.again();
      return true;
    }
    if (name === " " || name === "w") this.pad.jump = true;
    if (name === " ") this.held.add(" ");
    if (["e", "d", "enter", "k"].includes(name)) this.pad.cut = true;
    return [" ", "w", "a", "s", "d", "e", "enter", "k"].includes(name);
  }

  update(_, real) {
    if (!this.phase) return;
    this.t += real;
    const { cart, pad } = this;
    const { down } = this.k;
    const held = this.held.has(" ") || down("KeyW") || down("ArrowUp");
    const full = {
      ...pad,
      held,
      left: down("KeyA") || down("ArrowLeft"),
      right: down("KeyD") || down("ArrowRight"),
    };
    // it steps evenly, however fast the picture comes
    this.rest = Math.min(0.1, (this.rest ?? 0) + real);
    while (this.rest >= 1 / 60) {
      this.rest -= 1 / 60;
      cart.update(1 / 60, full);
      full.jump = full.cut = false;
      pad.jump = pad.cut = false;
    }
    if (cart.over && this.phase === "play") {
      this.phase = "over";
      this.k.tell({
        id: "arcade",
        phase: "over",
        game: cart.constructor.id,
        score: cart.score,
        fresh: cart.fresh,
      });
    }
    cart.draw(this.pixels);
    if (cart.over > 0.35) {
      const p = this.pixels;
      p.box(0, 58, p.w, 44, "#050507");
      p.text(
        cart.fresh ? "YOUR BEST" : "AGAIN",
        p.w / 2,
        64,
        cart.fresh ? "#ff3b30" : "#e9eef3",
        3,
        0,
      );
      p.text(
        cart.over > 0.7 ? "SPACE FOR ONE MORE" : "",
        p.w / 2,
        88,
        "#8a94a3",
        1,
        0,
      );
    }
    this.glass.done();
    // the tune: sixteenths, a little faster as it goes
    if (this.phase === "play") {
      const every =
        60 / (cart instanceof NightRun ? 132 + cart.speed * 0.12 : 84) / 4;
      this.beat += real;
      while (this.beat > every) {
        this.beat -= every;
        this.k.sound.chip(this.i, (this.note = ((this.note ?? -1) + 1) % 64));
      }
    }
  }

  look() {
    const { hall } = this.k;
    const [x, y, z] = hall.meta.arcades[this.i];
    const k = soft(this.t / 1.1);
    this.eye.p.copy(
      hall.place(x - 1.35 + 0.55 * k, y + 0.3 * (1 - k), z + 0.3 - 0.18 * k),
    );
    this.eye.to.copy(hall.place(x, y, z - 0.045));
    return this.eye;
  }

  lay() {}
}
