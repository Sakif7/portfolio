// One of the two arcade machines in the hall. The lens stands before its tube;
// what happens on it is drawn point by point, and has its own little music.
import * as THREE from "three";
import { Hands, turned } from "../../hero/hands.mjs";
import { NightRun, Pond } from "./carts.mjs";
import { Pixels } from "./pixels.mjs";

const { Vector3: V } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * x * (x * (6 * x - 15) + 10);
};
const CARTS = [NightRun, Pond];
// The machine's stick and its row of buttons, from the middle of its tube: into
// the hall, to the player's left, up. The board they are on leans towards him.
const STICK = [-0.145, 0.17, -0.193];
const BUTTON = [-0.158, -0.074, -0.274];
const LEAN = 0.26;
/** Where he stands, and where his eyes are: from the tube, and up. */
const STAND = 0.75;
const EYE = [-0.57, 0.19];
/** His right hand over the buttons, thumb to little finger (hands.mjs). */
const OVER = [
  [4, 12, 10, 10, 14],
  [26, 34, 14],
  [28, 36, 16],
  [30, 38, 18],
  [32, 42, 20],
];
/** What one presses for one more round, and what the machine says until then. */
const MORE = { keys: "SPACE", pad: "A", ps: "X" };
const COME = {
  keys: "PRESS E TO PLAY",
  pad: "PRESS Y TO PLAY",
  ps: "YOUR TURN",
};
const SILENT = { jump() {}, cut() {}, coin() {}, hit() {}, end() {} };

/** Both machines while nobody plays: each shows what it is. */
export class Machines {
  constructor(hall) {
    this.hall = hall;
    /** What he is steered with: the machines name the button. */
    this.by = "keys";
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
      idle(m, step, COME[this.by]);
    });
  }
}

// it plays by itself, badly, under its name
function idle(m, dt, come) {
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
    p.text(come, p.w / 2, p.h - 14, "#e9eef3", 1, 0);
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
    this.eye = { p: new V(), to: new V(), fov: 54 };
    this.soft = 2.5;
    this.held = new Set();
    /** One sees with his eyes: his hands, and nothing else of him. */
    this.inside = true;
    this.hands = new Hands(tools.walker);
    this.over = this.hands.aside(() => ({
      shape: this.hands.bent("r", OVER),
      tip: this.hands.pad("r", "index").p,
    }));
    this.fit = {
      body: () => this.hands.bend(13, 0, 0),
      hands: (dt) => this.lead(dt),
    };
    this.push = { x: 0, one: 0, two: 0 };
  }

  // his metal hand on the stick, the other one over the buttons
  lead(dt) {
    const { hands, push, over } = this;
    const { hall, mover } = this.k;
    const [x, y, z] = hall.meta.arcades[this.i];
    const own = ([a, left, up]) =>
      Hands.own(mover, hall.place(x + a, y + left, z + up));
    const to = -this.k.push().x;
    push.x += (to - push.x) * (1 - Math.exp(-dt * 22));
    push.one *= Math.exp(-dt * 16);
    push.two *= Math.exp(-dt * 16);

    const ball = own(STICK);
    ball.x += 0.011 * push.x;
    const q = turned([-0.1 - 0.14 * push.x, -0.5, 0.86], [-0.15, -0.88, -0.45]);
    const palm = new V(0.004, 0.088, -0.047);
    hands.reach("l", ball.clone().sub(palm.applyQuaternion(q)), q, dt);
    hands.wrap("l", (p) => p.distanceTo(ball) - 0.024, {
      least: [16, 24, 10],
      most: [62, 74, 44],
    });
    hands.thumb("l", [10, 26, 22, 26, 2]);

    // the board: a point on it, and which way is up from it
    const on = own(BUTTON);
    const up = new V(0, Math.cos(LEAN), -Math.sin(LEAN));
    const spot = on.clone().addScaledVector(up, 0.004 - 0.009 * push.one);
    const r = turned([0.12, -0.34, 0.93], [0.08, -0.96, -0.25]);
    hands.reach("r", spot.sub(over.tip.clone().applyQuaternion(r)), r, dt);
    hands.fingers("r", over.shape);
    // the other fingers lie on it, and one of them hits
    hands.wrap("r", (p) => p.clone().sub(on).dot(up) + 0.004, {
      least: [22, 28, 10],
      most: [52, 60, 34],
    });
    hands.P.curl("ring1r", 34 + 13 * push.two);
  }

  start() {
    const { hall, mover, follow, walker } = this.k;
    const [x, y] = hall.meta.arcades[this.i];
    const p = hall.place(x - STAND, y);
    mover.place(p.x, p.z, hall.heading(-90));
    follow.snap(mover);
    walker.show(false);
    walker.first = hall.light.first = true;
    this.hands.swing = { l: null, r: null };
    walker.begin("arms_crossed", 0);
    walker.act.fit = this.fit;
    hall.machines.busy = this.i;
    this.cart.best = this.k.best(this.cart.constructor.id);
    this.cart.on = true;
    this.t = 0;
    this.again();
  }

  again() {
    const { sound } = this.k;
    this.cart.reset();
    sound.bleep("start");
    void sound.tune(this.i);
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
    void this.k.sound.tune(null);
    this.phase = null;
    this.held.clear();
    const { walker } = this.k;
    walker.show(false);
    if (walker.act) walker.begin(null, 0);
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
    if ([" ", "w", "e", "d", "enter", "k", "q"].includes(name))
      this.k.sound.button();
    if (name === " " || name === "w") {
      this.pad.jump = true;
      this.push.one = 1;
    }
    if (name === " ") this.held.add(" ");
    if (["e", "d", "enter", "k", "q"].includes(name)) {
      this.pad.cut = true;
      this.push.two = 1;
    }
    return [" ", "w", "a", "s", "d", "e", "enter", "k", "q"].includes(name);
  }

  update(_, real) {
    if (!this.phase) return;
    this.t += real;
    const { cart, pad } = this;
    const go = this.k.push();
    const held = this.held.has(" ") || go.y > 0.5;
    const full = {
      ...pad,
      held,
      left: go.x < -0.4,
      right: go.x > 0.4,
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
      void this.k.sound.tune(null);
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
        cart.over > 0.7 ? `${MORE[this.k.by()]} FOR ONE MORE` : "",
        p.w / 2,
        88,
        "#8a94a3",
        1,
        0,
      );
    }
    this.glass.done();
    // the tune gets a little faster as he does
    if (this.phase === "play" && cart instanceof NightRun)
      this.k.sound.tempo(0.97 + cart.speed * 0.0005);
  }

  look() {
    const { hall } = this.k;
    const [x, y, z] = hall.meta.arcades[this.i];
    // with his eyes, and a little closer in the first second
    const k = soft(this.t / 1.3);
    this.eye.p.copy(
      hall.place(x + EYE[0] - 0.09 * (1 - k), y, z + EYE[1] + 0.03 * (1 - k)),
    );
    this.eye.to.copy(hall.place(x, y, z - 0.075));
    return this.eye;
  }

  lay() {}
}
