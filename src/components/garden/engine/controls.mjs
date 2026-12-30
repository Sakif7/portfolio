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
  KeyK: "dodge",
  KeyX: "dodge",
  KeyH: "cloak",
  KeyG: "mask",
  KeyN: "fang",
  KeyR: "arm",
  KeyV: "blade",
  KeyT: "armour",
  KeyZ: "suit",
  KeyY: "wings",
  Digit1: "skill1",
  Digit2: "skill2",
  Digit3: "skill3",
  Digit4: "skill4",
};
/** What goes on for as long as its key is down. */
const HELD = ["cut", "arm"];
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
// gamepad buttons by number: which letters they are in a game, and which way
// the four arrows point. A push of the stick points too.
const LETTERS = { 12: "w", 14: "a", 13: "s", 15: "d", 2: "q", 3: "e" };
const ARROW = { 12: "high", 13: "low", 14: "left", 15: "right" };
// what they mean while a panel is open
const PANEL = { 0: "enter", 1: "back", 3: "enter", 8: "back", 9: "back" };
const PAD = {
  0: "jump",
  1: "back",
  2: "cut",
  3: "use",
  4: "sword",
  6: "arm",
  8: "map",
  9: "menu",
  11: "armour",
  12: "wind",
  13: "cloak",
  14: "blade",
  15: "fang",
};
// with the right trigger held, the four buttons are the skills of his sword
const TRIGGER = 7;
const SKILLS = { 0: "skill1", 1: "skill2", 2: "skill3", 3: "skill4" };

export class Controls {
  /**
   * @param canvas  what the mouse is caught by
   * @param press   called with the name of a single press; returns true when
   *                it meant something, so that the page does not scroll
   * @param letter  asked first, with "w" or "3": a game may want the key itself
   * @param told    told what he is steered with now: "keys", "pad" or "ps"
   * @param loose   called when the key for his sword or his arm is let go:
   *                with "cut" or "arm"
   */
  constructor(
    canvas,
    press,
    letter = () => false,
    told = () => {},
    loose = () => {},
  ) {
    this.canvas = canvas;
    this.press = press;
    this.loose = loose;
    this.letter = letter;
    this.told = told;
    this.by = "keys";
    this.on = false; // walking and looking count
    this.hold = false; // a click catches the mouse
    this.caught = false; // the mouse is caught: moving it looks around
    this.refused = false; // this browser won't have its mouse caught
    this.keys = new Set();
    this.walk = false;
    this.turn = [0, 0];
    this.wheel = 1;
    this.stick = null; // a thumb on the left half of a touch screen
    this.fingers = new Map();
    this.pads = new Set();
    this.trigger = false; // the right one is held
    this.thumb = { x: 0, y: 0 }; // the left stick
    this.pushed = null; // which way it points, until it comes back
    this.posing = false; // photo mode: the arrows go through the poses
    this.playing = false; // in a game: space, a click or a finger is its hand
    this.flying = false; // then one key goes up and another one down
    this.grip = false;
    this.off = new AbortController();
    const o = { signal: this.off.signal };
    addEventListener("keydown", (e) => this.down(e), o);
    addEventListener(
      "keyup",
      (e) => {
        this.keys.delete(e.code);
        if (e.code === "Space") this.squeeze(false);
        if (HELD.includes(PRESS[e.code])) this.loose(PRESS[e.code]);
      },
      o,
    );
    addEventListener(
      "blur",
      () => {
        this.keys.clear();
        this.squeeze(false);
        for (const name of HELD) this.loose(name);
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
        if (this.caught && !held && this.on && !this.letGo) this.press("menu");
        this.letGo = false;
        this.caught = held;
      },
      o,
    );
  }

  /** Catches the mouse, so that moving it looks around. Needs a click or key. */
  async catch() {
    if (
      this.caught ||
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
    if (!this.caught) return;
    this.letGo = true;
    document.exitPointerLock?.();
  }

  use(by) {
    if (this.by === by) return;
    this.by = by;
    this.told(by);
  }

  /** In a game: where the keys, the arrows or the stick push, from -1 to 1. */
  push({ keys = true, arrows = true } = {}) {
    const on = (...codes) => +(keys && codes.some((c) => this.keys.has(c)));
    const pad = (i) => +(arrows && this.pads.has(i));
    const { x, y } = this.thumb;
    const one = (v) => Math.max(-1, Math.min(1, v));
    return {
      x: one(
        x +
          on("KeyD", "ArrowRight") -
          on("KeyA", "ArrowLeft") +
          pad("15") -
          pad("14"),
      ),
      y: one(
        y +
          on("KeyW", "ArrowUp") -
          on("KeyS", "ArrowDown") +
          pad("12") -
          pad("13"),
      ),
    };
  }

  /** Is this key held, or the gamepad's button that stands for it? */
  held(code) {
    return this.keys.has(code) || (code === "Space" && this.pads.has("0"));
  }

  /** The hand closes and opens; a game hears it as " " and "up". */
  squeeze(on) {
    if (this.grip === on) return;
    this.grip = on;
    this.letter(on ? " " : "up");
  }

  down(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    this.use("keys");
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
    if (name === "pace" && this.on && !this.flying) this.walk = !this.walk;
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
    this.use("keys");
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
    if (this.caught) {
      if (e.button === 0) this.press("cut");
      else if (e.button === 1) this.press("arm");
      else if (e.button === 2) this.press("dodge");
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
    if (this.caught) {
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
    this.loose(e.button === 1 ? "arm" : "cut");
    if (this.stick?.id === e.pointerId) this.stick = null;
    const drag = this.drag?.id === e.pointerId ? this.drag : null;
    if (drag) this.drag = null;
    const f = this.fingers.get(e.pointerId) ?? (drag?.cut ? drag : null);
    this.fingers.delete(e.pointerId);
    if (f && f.far < 10 && performance.now() - f.t < 260) {
      this.press("cut");
      this.loose("cut");
    }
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
      up: this.on && (this.keys.has("Space") || this.lone("0")),
      down: this.on && (this.keys.has("KeyC") || this.lone("1")),
    };
    this.turn = [0, 0];
    this.wheel = 1;
    return out;
  }

  /** Is this button of the gamepad held, without the trigger? */
  lone(i) {
    return this.pads.has(i) && !this.trigger;
  }

  pad(dt) {
    const p = navigator
      .getGamepads?.()
      .find((g) => g?.connected && g.mapping === "standard");
    if (!p) return null;
    const soft = (v) => (Math.abs(v) < 0.12 ? 0 : v);
    const [x, y] = [soft(p.axes[0]), -soft(p.axes[1])];
    this.thumb = { x, y };
    if (Math.hypot(x, y) > 0.4 || p.buttons.some((b) => b.pressed))
      this.use(/054c|playstation|dual ?s/i.test(p.id) ? "ps" : "pad");
    this.trigger = !!p.buttons[TRIGGER]?.pressed;
    for (const [i, name] of Object.entries(PAD)) {
      const on = p.buttons[i]?.pressed;
      const was = this.pads.has(i);
      if (on) this.pads.add(i);
      else this.pads.delete(i);
      if (on === was) continue;
      if (!on && HELD.includes(name)) this.loose(name);
      if (this.playing && i === "0") this.squeeze(on);
      else if (on) this.button(i, name);
    }
    // the stick, pushed far, is an arrow; it has to come back before the next
    const far = Math.max(Math.abs(x), Math.abs(y));
    if (far < 0.35) this.pushed = null;
    else if (far > 0.6 && !this.pushed) {
      this.pushed =
        Math.abs(x) > Math.abs(y)
          ? x > 0
            ? "right"
            : "left"
          : y > 0
            ? "high"
            : "low";
      if (this.playing) this.letter(this.pushed);
      else if (!this.on) this.press(this.pushed);
    }
    if (this.posing)
      this.wheel *= Math.exp(
        ((p.buttons[7]?.value ?? 0) - (p.buttons[6]?.value ?? 0)) * -dt * 1.4,
      );
    return {
      x,
      y,
      lx: soft(p.axes[2]) * Math.abs(p.axes[2]),
      ly: soft(p.axes[3]) * Math.abs(p.axes[3]),
      run: p.buttons[5]?.pressed || p.buttons[10]?.pressed,
    };
  }

  /** One button of the gamepad, by its number and what it does on a walk. */
  button(i, name) {
    if (this.playing || !this.on) {
      const way = ARROW[i];
      if (this.playing) {
        if (way && this.letter(way)) return;
        if (LETTERS[i] && this.letter(LETTERS[i])) return;
        this.press(name);
      } else this.press(way ?? PANEL[i] ?? name);
    } else if (this.posing) this.press(ARROW[i] ?? PANEL[i] ?? name);
    else if (this.trigger && SKILLS[i]) this.press(SKILLS[i]);
    // in the air this one goes down, and that one gets him out of the way
    else if (this.flying && i === "1") return;
    else if (this.flying && i === "4") this.press("dodge");
    // on the lake and in the machine he walks and plays at once
    else if (!this.letter(LETTERS[i] ?? ""))
      this.press(name === "back" ? "dodge" : name);
  }

  dispose() {
    this.release();
    this.off.abort();
  }
}
