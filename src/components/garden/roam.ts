/** What can be chosen in a panel. */
const CHOICES =
  'button:not([tabindex="-1"]):not(:disabled), a[href], input:not(:disabled)';
const WAYS: Record<string, [number, number]> = {
  left: [-1, 0],
  right: [1, 0],
  high: [0, -1],
  low: [0, 1],
};

export const isWay = (key: string) => key in WAYS;

/** Moves a slider, so that React hears of it. */
function slide(input: HTMLInputElement, by: number) {
  const [min, max] = [Number(input.min || 0), Number(input.max || 100)];
  const to = Math.min(
    max,
    Math.max(min, Number(input.value) + (by * (max - min)) / 12),
  );
  Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set?.call(input, String(to));
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

/** With a gamepad: from what is marked now to the next thing that way. */
export function roam(root: HTMLElement, key: string) {
  const [dx, dy] = WAYS[key];
  const now = document.activeElement;
  if (now instanceof HTMLInputElement && now.type === "range" && dx)
    return slide(now, dx);
  const all = [...root.querySelectorAll<HTMLElement>(CHOICES)].filter(
    (e) => e.offsetParent !== null,
  );
  let best: HTMLElement | undefined;
  if (now instanceof HTMLElement && all.includes(now)) {
    const a = now.getBoundingClientRect();
    let least = Infinity;
    for (const e of all) {
      const b = e.getBoundingClientRect();
      const x = b.left + b.width / 2 - a.left - a.width / 2;
      const y = b.top + b.height / 2 - a.top - a.height / 2;
      const along = dx * x + dy * y;
      if (e === now || along < 2) continue;
      // how far it is that way, and how far beside it
      const beside = dx
        ? Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom)
        : Math.max(a.left, b.left) - Math.min(a.right, b.right);
      const far = along + 3 * Math.max(0, beside);
      if (far < least) [least, best] = [far, e];
    }
  } else best = all.find((e) => e.matches("[data-enter]")) ?? all[0];
  best?.focus({ focusVisible: true } as FocusOptions);
  best?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

/** Presses what is marked. False if nothing is. */
export function choose(root: HTMLElement) {
  const now = document.activeElement;
  if (!(now instanceof HTMLElement) || !root.contains(now)) return false;
  if (!now.matches(CHOICES) || now instanceof HTMLInputElement) return false;
  now.click();
  return true;
}
