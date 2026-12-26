// At the computer in the hall. The page writes on its middle screen; when the
// program runs, the lens goes through the glass and up into the garden, and
// one line after the other comes true there.
import * as THREE from "three";

const { Vector3: V } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * x * (x * (6 * x - 15) + 10);
};
/** Seconds for each line, and some more after the last. */
const EACH = 4.6;
const MORE = 2.6;

export default class Writing {
  constructor(tools) {
    this.k = tools;
    this.eye = { p: new V(), to: new V(), fov: 40 };
    this.soft = 0;
    this.t = 0;
  }

  start() {
    const { hall, mover, follow, walker, wishes } = this.k;
    const [x, y] = hall.meta.screen.local;
    const p = hall.place(x - 0.86, y);
    mover.place(p.x, p.z, hall.heading(-90));
    follow.snap(mover);
    walker.first = hall.light.first = true;
    wishes.quiet = true;
    hall.screens.open(true);
    this.phase = "write";
    this.t = 0;
    this.hides = false;
    this.k.tell({ id: "code", phase: "write", line: -1 });
  }

  stop() {
    const { hall, wishes, enter } = this.k;
    if (this.phase === "show") enter("hall");
    wishes.still();
    wishes.quiet = false;
    hall.screens.open(false);
    this.hides = false;
    this.phase = null;
  }

  dispose() {}

  key(name) {
    if (this.phase === "show") {
      if ([" ", "e", "enter", "back"].includes(name)) this.home();
      return true;
    }
    return false;
  }

  /** The program has been changed: it shows on the screens, and holds from now on. */
  write(lines) {
    const { wishes, hall, sound } = this.k;
    if (this.lines) sound.type();
    this.lines = lines;
    wishes.write(lines);
    hall.screens.program(lines);
  }

  /** Up into the garden, to see it happen. */
  run() {
    if (this.phase !== "write") return;
    const lines = this.k.wishes.lines;
    if (!lines.length) return;
    this.phase = "dive";
    this.t = 0;
    this.k.sound.type(true);
    this.k.veil(() => {
      const { enter, wishes, mover } = this.k;
      this.hides = true;
      this.at = mover.p.clone();
      this.turned = mover.yaw;
      enter("garden");
      wishes.still();
      this.phase = "show";
      this.t = 0;
      this.line = -1;
    });
  }

  /** Back down to the desk. */
  home() {
    if (this.phase !== "show") return;
    this.phase = "rise";
    this.k.veil(() => {
      const { enter, wishes, mover, follow, hall, walker } = this.k;
      enter("hall");
      wishes.still();
      this.hides = false;
      mover.place(this.at.x, this.at.z, this.turned);
      follow.snap(mover);
      walker.first = hall.light.first = true;
      this.phase = "write";
      this.t = 9;
      this.k.tell({ id: "code", phase: "write", line: -1, ran: true });
    });
  }

  update(dt, real) {
    this.t += real;
    if (this.phase !== "show") return;
    const { wishes } = this.k;
    const { lines } = wishes;
    const at = Math.floor((this.t - 0.7) / EACH);
    if (at > this.line && at < lines.length) {
      this.line = at;
      wishes.make(lines[at].then);
      this.k.tell({ id: "code", phase: "show", line: at });
    }
    if (this.t > 0.7 + lines.length * EACH + MORE) this.home();
  }

  look() {
    const { hall, title } = this.k;
    if (this.hides) {
      // the opening picture of the garden, a step back
      const t = this.t;
      this.eye.p
        .copy(title.from)
        .add(new V(0.12 * Math.sin(t * 0.4), 0.12, 0.35));
      this.eye.to.copy(title.to).add(new V(0, 0.75, 0));
      this.eye.fov = 50;
      return this.eye;
    }
    const [x, y, z] = hall.meta.screen.local;
    // from behind his shoulder to where his eyes are; and through the glass
    const { calm } = this.k;
    const k = calm ? 1 : soft(this.t / 1.15);
    const dive = this.phase === "dive" && !calm ? this.t * this.t * 1.6 : 0;
    this.eye.p.copy(
      hall.place(
        x - 1.72 + 0.76 * k + dive,
        y + 0.42 * (1 - k),
        z + 0.24 * (1 - k) + 0.01,
      ),
    );
    this.eye.to.copy(hall.place(x, y, z));
    this.eye.fov = 40;
    return this.eye;
  }

  /** The page's words go exactly onto the glass. */
  lay(el, camera, W, H) {
    const child = el.firstElementChild;
    if (!child || this.hides) return;
    const [a, , c] = this.k.hall.screens.mid.corners().map((v) => {
      v.project(camera);
      return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H];
    });
    child.style.transform = `translate3d(${a[0].toFixed(1)}px, ${a[1].toFixed(1)}px, 0)`;
    child.style.width = `${(c[0] - a[0]).toFixed(1)}px`;
    child.style.height = `${(c[1] - a[1]).toFixed(1)}px`;
    child.style.opacity = String(
      clamp((this.phase === "write" ? this.t : 0) * 3 - 2.6, 0, 1),
    );
  }
}
