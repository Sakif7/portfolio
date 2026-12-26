// Keyboard, mouse, trackpad, touch and gamepad, all turned into the same few
// wishes: where to go, where to look, and single presses with a name.

const PRESS = {
  Space: "jump",
  KeyE: "use",
  Enter: "enter",
  KeyF: "sword",
  KeyC: "pace",
  KeyQ: "wind",
  KeyM: "map",
  KeyB: "book",
  KeyP: "photo",
  Escape: "back",
  KeyJ: "cut",
  KeyH: "cloak",
  KeyG: "mask",
};
const GO = {
  KeyW: [0, 1],
  ArrowUp: [0, 1],
  KeyS: [0, -1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};
const ARROWS = {
  ArrowUp: ["", "w"],
  ArrowLeft: ["", "a"],
  ArrowDown: ["", "s"],
  ArrowRight: ["", "d"],
};
// gamepad buttons by number, and which letters they are in a game
const LETTERS = { 12: "w", 14: "a", 13: "s", 15: "d", 2: "q", 3: "e" };
const PAD = {
  0: "jump",
  1: "back",
  2: "cut",
  3: "use",
  4: "sword",
  8: "map",
  9: "menu",
  12: "wind",
  13: "cloak",
  14: "none",
  15: "mask",
};

export class Controls {
  /**
   * @param canvas  what the mouse is caught by
   * @param press   called with the name of a single press; returns true when
   *                it meant something, so that the page does not scroll
   * @param letter  asked first, with "w" or "3": a game may want the key itself
   */
  constructor(canvas, press, letter = () => false) {
    this.canvas = canvas;
    this.press = press;
    this.letter = letter;
    this.on = false; // walking and looking count
    this.hold = false; // a click catches the mouse
    this.refused = false; // this browser won't have its mouse caught
    this.keys = new Set();
    this.walk = false;
    this.turn = [0, 0];
    this.wheel = 1;
    this.stick = null; // a thumb on the left half of a touch screen
    this.fingers = new Map();
    this.pads = new Set();
    this.playing = false; // in a game: space, a click or a finger is its hand
    this.grip = false;
    this.off = new AbortController();
    const o = { signal: this.off.signal };
    addEventListener("keydown", (e) => this.down(e), o);
    addEventListener(
      "keyup",
      (e) => {
        this.keys.delete(e.code);
        if (e.code === "Space") this.squeeze(false);
      },
      o,
    );
    addEventListener(
      "blur",
      () => {
        this.keys.clear();
        this.squeeze(false);
      },
      o,
    );
    canvas.addEventListener("pointerdown", (e) => this.touch(e), o);
    addEventListener("pointermove", (e) => this.move(e), o);
    for (const n of ["pointerup", "pointercancel"])
      addEventListener(n, (e) => this.lift(e), o);
    canvas.addEventListener(
      "wheel",
      (e) => {
        if (!this.on) return;
        e.preventDefault();
        this.wheel *= Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.0012);
      },
      { ...o, passive: false },
    );
    canvas.addEventListener("contextmenu", (e) => e.preventDefault(), o);
    document.addEventListener(
      "pointerlockchange",
      () => {
        const held = document.pointerLockElement === canvas;
        if (this.held && !held && this.on && !this.letGo) this.press("menu");
        this.letGo = false;
        this.held = held;
      },
      o,
    );
  }

  /** Catches the mouse, so that moving it looks around. Needs a click or key. */
  async catch() {
    if (
      this.held ||
      !this.canvas.requestPointerLock ||
      matchMedia("(pointer: coarse)").matches
    )
      return;
    try {
      await this.canvas.requestPointerLock({ unadjustedMovement: true });
    } catch {
      try {
        await this.canvas.requestPointerLock();
      } catch {
        // then dragging looks around instead, and a short click cuts
        this.refused = true;
      }
    }
  }

  release() {
    if (!this.held) return;
    this.letGo = true;
    document.exitPointerLock?.();
  }

  /** The hand closes and opens; a game hears it as " " and "up". */
  squeeze(on) {
    if (this.grip === on) return;
    this.grip = on;
    this.letter(on ? " " : "up");
  }

  down(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (
      t instanceof Element &&
      t.closest("input, textarea, select, [contenteditable]")
    )
      return;
    // a game may ask which keys are down
    if (this.playing) this.keys.add(e.code);
    const plain = /^(?:Key|Digit)(.)$/.exec(e.code) ?? ARROWS[e.code];
    if (plain && !e.repeat && this.letter(plain[1].toLowerCase())) {
      e.preventDefault();
      return;
    }
    if (this.playing && e.code === "Space") {
      e.preventDefault();
      if (!e.repeat) this.squeeze(true);
      return;
    }
    this.keys.add(e.code);
    if (this.on && e.code in GO) {
      e.preventDefault();
      return;
    }
    const name = PRESS[e.code];
    if (!name || e.repeat) {
      if (this.on && e.code === "Space") e.preventDefault();
      return;
    }
    if (name === "pace" && this.on) this.walk = !this.walk;
    // a button in focus keeps its own Enter and space
    if (
      t instanceof Element &&
      t.closest("button, a, [role=button]") &&
      (name === "enter" || name === "jump")
    )
      return;
    if (this.press(name)) e.preventDefault();
  }

  touch(e) {
    if (this.playing) {
      if (e.button === 0) this.squeeze(true);
      else if (e.button === 2) this.letter("click2");
      return;
    }
    if (e.pointerType === "touch") {
      if (!this.on) return;
      const left = e.clientX < innerWidth * 0.42;
      if (left && !this.stick)
        this.stick = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          dx: 0,
          dy: 0,
        };
      else
        this.fingers.set(e.pointerId, {
          x: e.clientX,
          y: e.clientY,
          far: 0,
          t: performance.now(),
        });
      return;
    }
    if (!this.on) return;
    if (this.held) {
      if (e.button === 0) this.press("cut");
      return;
    }
    this.drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      far: 0,
      t: performance.now(),
      cut: this.refused && e.button === 0,
    };
    this.canvas.setPointerCapture?.(e.pointerId);
    if (this.hold) void this.catch();
  }

  move(e) {
    if (this.held) {
      if (!this.on) return;
      // some browsers send one wild jump now and then
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      this.turn[0] += e.movementX * 0.0021;
      this.turn[1] += e.movementY * 0.0019;
      return;
    }
    if (this.stick?.id === e.pointerId) {
      this.stick.dx = Math.max(
        -1,
        Math.min(1, (e.clientX - this.stick.x) / 56),
      );
      this.stick.dy = Math.max(
        -1,
        Math.min(1, (this.stick.y - e.clientY) / 56),
      );
      return;
    }
    const f =
      this.fingers.get(e.pointerId) ??
      (this.drag?.id === e.pointerId ? this.drag : null);
    if (!f) return;
    const dx = e.clientX - f.x;
    const dy = e.clientY - f.y;
    f.x = e.clientX;
    f.y = e.clientY;
    f.far += Math.hypot(dx, dy);
    if (!this.on) return;
    this.turn[0] += dx * 0.0046;
    this.turn[1] += dy * 0.004;
  }

  lift(e) {
    this.squeeze(false);
    if (this.stick?.id === e.pointerId) this.stick = null;
    const drag = this.drag?.id === e.pointerId ? this.drag : null;
    if (drag) this.drag = null;
    const f = this.fingers.get(e.pointerId) ?? (drag?.cut ? drag : null);
    this.fingers.delete(e.pointerId);
    if (f && f.far < 10 && performance.now() - f.t < 260) this.press("cut");
  }

  /** Once a frame: { x, y, pace, turn: [dx, dy], zoom } */
  read(dt) {
    let x = 0;
    let y = 0;
    let run = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight");
    if (this.on) {
      for (const k of this.keys)
        if (GO[k]) {
          x += GO[k][0];
          y += GO[k][1];
        }
      x = Math.sign(x);
      y = Math.sign(y);
      if (this.stick) {
        x = this.stick.dx;
        y = this.stick.dy;
        run ||= Math.hypot(x, y) > 1.15;
      }
    }
    const pad = this.pad(dt);
    if (pad && this.on) {
      if (Math.hypot(pad.x, pad.y) > 0.14) [x, y] = [pad.x, pad.y];
      this.turn[0] += pad.lx * dt * 2.7;
      this.turn[1] += pad.ly * dt * 1.9;
      run ||= pad.run;
    }
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    const out = {
      x,
      y,
      pace: run ? "sprint" : this.walk ? "walk" : "run",
      turn: this.turn,
      zoom: this.wheel,
    };
    this.turn = [0, 0];
    this.wheel = 1;
    return out;
  }

  pad() {
    const p = navigator
      .getGamepads?.()
      .find((g) => g?.connected && g.mapping === "standard");
    if (!p) return null;
    for (const [i, name] of Object.entries(PAD)) {
      const on = p.buttons[i]?.pressed;
      if (this.playing && i === "0") {
        if (on !== this.pads.has(i)) this.squeeze(on);
        if (on) this.pads.add(i);
        else this.pads.delete(i);
        continue;
      }
      if (on && !this.pads.has(i) && !this.letter(LETTERS[i] ?? ""))
        this.press(name === "use" && !this.on ? "enter" : name);
      if (on) this.pads.add(i);
      else this.pads.delete(i);
    }
    const soft = (v) => (Math.abs(v) < 0.12 ? 0 : v);
    return {
      x: soft(p.axes[0]),
      y: -soft(p.axes[1]),
      lx: soft(p.axes[2]) * Math.abs(p.axes[2]),
      ly: soft(p.axes[3]) * Math.abs(p.axes[3]),
      run:
        p.buttons[5]?.pressed ||
        p.buttons[7]?.pressed ||
        p.buttons[10]?.pressed,
    };
  }

  dispose() {
    this.release();
    this.off.abort();
  }
}
