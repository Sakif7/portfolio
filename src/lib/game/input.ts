// The player's input from every device, in one place. DOM listeners and
// gamepad polling write it; the world reads it each frame. There's no
// three.js here, so the page bundle stays free of the 3D code.

type Vector = { x: number; y: number };
export type InputDevice = "keyboard" | "pointer" | "touch" | "gamepad";

export const input = {
  /** Where to move, -1 to 1: x to the right, y away from the camera. */
  move: { x: 0, y: 0 } as Vector,
  sprint: false,
  /** Presses so far; the world compares with the count it last handled. */
  jumps: 0,
  interacts: 0,
  cuts: 0,
  /** Camera orbit and zoom waiting to be applied, then reset by the world. */
  orbit: { x: 0, y: 0 } as Vector,
  zoom: 0,
  /** A click or tap on the ground in device coordinates (-1 to 1). */
  tap: null as Vector | null,
  device: "keyboard" as InputDevice,
  /** Each device writes its own vector; move is the first one in use. */
  sources: {
    keyboard: { x: 0, y: 0 } as Vector,
    stick: { x: 0, y: 0 } as Vector,
    gamepad: { x: 0, y: 0 } as Vector,
  },
  /** Whether the game listens: off while a menu or the page is in front. */
  enabled: false,
};

// Writers for components and the world. React's compiler rightly rejects
// components that assign to module state, so they call these instead.

export function setInputEnabled(enabled: boolean) {
  input.enabled = enabled;
}

export function addOrbit(dx: number, dy: number) {
  input.orbit.x += dx;
  input.orbit.y += dy;
}

export function addZoom(amount: number) {
  input.zoom += amount;
}

/** The camera's pending orbit and zoom, cleared as they're read. */
export function takeCameraInput() {
  const pending = { x: input.orbit.x, y: input.orbit.y, zoom: input.zoom };
  input.orbit.x = 0;
  input.orbit.y = 0;
  input.zoom = 0;
  return pending;
}

/** The touch stick, -1 to 1 with y up the screen; at its edge it sprints. */
export function setStick(x: number, y: number, sprint: boolean) {
  input.sources.stick.x = x;
  input.sources.stick.y = y;
  input.sprint = sprint;
  updateMove("touch");
}

export function requestTap(x: number, y: number, device: InputDevice) {
  input.tap = { x, y };
  input.device = device;
  notifyMoved();
}

/** The waiting tap, if any, cleared as it's read. */
export function takeTap() {
  const tap = input.tap;
  input.tap = null;
  return tap;
}

export function pressInteract() {
  input.interacts++;
}

export function pressCut() {
  input.cuts++;
}

/** Called whenever a device produced movement; the controls hint listens. */
const movedListeners = new Set<() => void>();
export function onFirstMove(listener: () => void) {
  movedListeners.add(listener);
  return () => {
    movedListeners.delete(listener);
  };
}

const OWN_SOURCE = {
  keyboard: "keyboard",
  pointer: "stick",
  touch: "stick",
  gamepad: "gamepad",
} as const;

/** Recombines the devices' vectors after one of them changed. */
export function updateMove(device: InputDevice) {
  const { keyboard, stick, gamepad } = input.sources;
  const source = [keyboard, stick, gamepad].find((v) => v.x !== 0 || v.y !== 0);
  input.move.x = source?.x ?? 0;
  input.move.y = source?.y ?? 0;
  if (!source) return;
  // Gamepads are polled every frame, so only the device moving claims it.
  if (source === input.sources[OWN_SOURCE[device]]) input.device = device;
  notifyMoved();
}

let movedOnce = false;

function notifyMoved() {
  movedOnce = true;
  for (const listener of movedListeners) listener();
}

/** Whether the player has moved at all this visit. */
export function hasMoved() {
  return movedOnce;
}

const MOVE_KEYS: Record<string, Vector> = {
  KeyW: { x: 0, y: 1 },
  ArrowUp: { x: 0, y: 1 },
  KeyS: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: -1 },
  KeyA: { x: -1, y: 0 },
  ArrowLeft: { x: -1, y: 0 },
  KeyD: { x: 1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

/**
 * Keys that belong to the page: everything while typing in a field, and
 * Space and Enter on a focused control, which they activate. Movement, E and
 * Shift still reach the game from a HUD button.
 */
function isForThePage(event: KeyboardEvent) {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target.closest("input, textarea, select")) {
    return true;
  }
  const activates = event.code === "Space" || event.code === "Enter";
  return activates && target.closest("a, button") !== null;
}

/** Keyboard control: WASD or arrows, Shift, Space, E or Enter, F to cut. */
export function attachKeyboard() {
  const held = new Set<string>();
  const sync = () => {
    let x = 0;
    let y = 0;
    for (const code of held) {
      x += MOVE_KEYS[code].x;
      y += MOVE_KEYS[code].y;
    }
    const length = Math.hypot(x, y) || 1;
    input.sources.keyboard.x = x / length;
    input.sources.keyboard.y = y / length;
    updateMove("keyboard");
  };

  const onDown = (event: KeyboardEvent) => {
    if (!input.enabled || isForThePage(event)) return;
    if (event.code in MOVE_KEYS) {
      held.add(event.code);
      sync();
      event.preventDefault();
    } else if (event.key === "Shift") {
      input.sprint = true;
    } else if (event.code === "Space") {
      if (!event.repeat) input.jumps++;
      event.preventDefault();
    } else if (event.code === "KeyE" || event.code === "Enter") {
      if (!event.repeat) input.interacts++;
    } else if (event.code === "KeyF") {
      if (!event.repeat) input.cuts++;
    }
  };
  const onUp = (event: KeyboardEvent) => {
    if (event.code in MOVE_KEYS) {
      held.delete(event.code);
      sync();
    } else if (event.key === "Shift") {
      input.sprint = false;
    }
  };
  // Keys released while the window was away would otherwise stay held.
  const release = () => {
    held.clear();
    input.sprint = false;
    sync();
  };

  window.addEventListener("keydown", onDown);
  window.addEventListener("keyup", onUp);
  window.addEventListener("blur", release);
  return () => {
    window.removeEventListener("keydown", onDown);
    window.removeEventListener("keyup", onUp);
    window.removeEventListener("blur", release);
  };
}

const DEADZONE = 0.18;
const deadzone = (value: number) =>
  Math.abs(value) < DEADZONE
    ? 0
    : Math.sign(value) * ((Math.abs(value) - DEADZONE) / (1 - DEADZONE));
const pressedBefore = new Map<string, boolean>();

/**
 * Standard-mapping gamepads: left stick moves (pressed to sprint), right stick
 * orbits, A jumps, X cuts, Y interacts. Call once a frame from the world.
 */
export function pollGamepads(delta: number) {
  if (!input.enabled || typeof navigator.getGamepads !== "function") return;
  for (const pad of navigator.getGamepads()) {
    if (!pad?.connected || pad.mapping !== "standard") continue;
    const [lx = 0, ly = 0, rx = 0, ry = 0] = pad.axes;
    input.sources.gamepad.x = deadzone(lx);
    input.sources.gamepad.y = -deadzone(ly);
    updateMove("gamepad");

    const pressed = (index: number) => pad.buttons[index]?.pressed ?? false;
    const edge = (index: number) => {
      const key = `${pad.index}:${index}`;
      const now = pressed(index);
      const was = pressedBefore.get(key) ?? false;
      pressedBefore.set(key, now);
      return now && !was;
    };
    if (edge(0)) input.jumps++;
    if (edge(2)) input.cuts++;
    if (edge(3)) input.interacts++;
    if (pressed(10)) input.sprint = true;
    else if (input.device === "gamepad") input.sprint = false;
    // Stick units per second, scaled to roughly match a mouse drag.
    input.orbit.x += deadzone(rx) * 900 * delta;
    input.orbit.y += deadzone(ry) * 600 * delta;
    return;
  }
}
