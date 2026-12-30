// The one red cut, as numbers. Where it stands is a single x: its distance
// from the left edge at half the screen's height. It leans the same way
// everywhere (--slant in site.css), so x is all that ever changes.

/** Fractions of the width where the cut rests: on the front, and beside a project. */
export const REST = { front: 0.58, project: 0.76 } as const;

/**
 * Off the screen to either side, resting at a fraction of the width, or at
 * rest on the front, where it goes by the picture.
 */
export type Place = "left" | "right" | "front" | number;

/** A screen the cut moves over. */
export interface Screen {
  width: number;
  height: number;
  slant: number;
  /**
   * How wide the front's picture stands on it: less than the screen when
   * that is wider than the picture (.front-picture in site.css).
   */
  picture: number;
}

/** How far under the middle the grip sits, as a part of the height. */
export const GRIP_DOWN = 0.4;

const CLEAR = 6; // px past the edge, so not even the red shows

export function measure(element: Element): Screen {
  const slant = parseFloat(
    getComputedStyle(element).getPropertyValue("--slant") || "0.445",
  );
  const width = element.clientWidth;
  const picture = element.querySelector(".front-picture")?.clientWidth || width;
  return { width, height: element.clientHeight, slant, picture };
}

export function toX(
  place: Place,
  { width, height, slant, picture }: Screen,
): number {
  const reach = (slant * height) / 2 + CLEAR;
  if (place === "left") return -reach;
  if (place === "right") return width + reach;
  if (place === "front") return REST.front * picture;
  return place * width;
}

/** One place on the way: from `at` screens of scrolling, the cut is at `x`. */
export interface Key {
  at: number;
  x: Place;
  /** Which scene stands on each side from here on. */
  day: number;
  night: number;
}

/**
 * The strokes for a front and its projects. The cut starts at rest on the
 * front. For each scene it sweeps left, opening the night side; then the
 * next scene's day side is behind it, and it sweeps back to the right and
 * settles beside the next project. A side only changes while it's covered.
 */
export function strokes(scenes: number): Key[] {
  const keys: Key[] = [{ at: 0, x: "front", day: 0, night: 0 }];
  let at = 0;
  const add = (screens: number, x: Place, day: number, night: number) =>
    keys.push({ at: (at += screens), x, day, night });
  for (let i = 0; i < scenes; i++) {
    const rest = i === 0 ? "front" : REST.project;
    const last = i === scenes - 1;
    add(i === 0 ? 0.08 : 0.32, rest, i, i);
    add(0.72, "left", last ? i : i + 1, i);
    if (last) break;
    add(0.34, "left", i + 1, i);
    add(0.78, "right", i + 1, i + 1);
    add(0.26, REST.project, i + 1, i + 1);
  }
  return keys;
}

/** The night is up, a slit in it opens on the garden; then the day sweeps in. */
export const GARDEN: Key[] = [
  { at: 0, x: "left", day: 0, night: 0 },
  { at: 1.75, x: "left", day: 0, night: 0 },
  { at: 2.6, x: "right", day: 0, night: 0 },
  { at: 2.75, x: "right", day: 0, night: 0 },
];

/** The way out: the cut comes back to the middle, with a side for each of him. */
export const FAREWELL: Key[] = [
  { at: 0, x: "right", day: 0, night: 0 },
  { at: 0.12, x: "right", day: 0, night: 0 },
  { at: 0.95, x: REST.front, day: 0, night: 0 },
  { at: 1.05, x: REST.front, day: 0, night: 0 },
];

/** Two sides that simply stand there: the contact page. */
export const STILL: Key[] = [{ at: 0, x: REST.front, day: 0, night: 0 }];

/** Where scene `i` stands complete: for links that lead to it. */
export function restOf(keys: Key[], i: number): number {
  return (
    keys.find((key) => key.day === i && typeof key.x === "number")?.at ?? 0
  );
}

const inOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const out = (t: number) => 1 - Math.pow(1 - t, 3);

/** How far a stretch of the scrolling has gone, eased, 0 to 1. */
export const through = (at: number, from: number, to: number) =>
  inOut(Math.min(1, Math.max(0, (at - from) / (to - from))));

export interface Moment {
  x: number;
  day: number;
  night: number;
  /** How far the night has opened, 0 to 1, and how far it is at rest. */
  opened: number;
  rest: number;
}

/** Where the cut is after `at` screens of scrolling. */
export function momentAt(keys: Key[], at: number, screen: Screen): Moment {
  let i = keys.length - 1;
  while (i > 0 && keys[i].at > at) i--;
  const from = keys[i];
  const to = keys[i + 1] ?? from;
  const span = to.at - from.at;
  const t = span > 0 ? Math.min(1, Math.max(0, (at - from.at) / span)) : 1;
  const a = toX(from.x, screen);
  const b = toX(to.x, screen);
  const x = a + (b - a) * (typeof to.x === "number" ? out(t) : inOut(t));
  const left = toX("left", screen);
  const right = toX("right", screen);
  return {
    x,
    day: from.day,
    night: from.night,
    opened: (right - x) / (right - left),
    rest: (right - toX(REST.project, screen)) / (right - left),
  };
}

// The header's night copy is clipped to the night, whatever its shape: beside
// the cut, or around the slit. Each stage reports the shape its night has;
// the header goes by the last stage the page has reached, whose last shape
// is also the side the page is on after it.
type Follower = (clip: string) => void;
const followers = new Set<Follower>();
const stages = new Map<HTMLElement, string>();

function current(): string | undefined {
  const inOrder = [...stages.keys()].sort((a, b) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  );
  const reached = inOrder.filter(
    (stage) => stage.getBoundingClientRect().top <= 1,
  );
  const stage = reached.at(-1) ?? inOrder[0];
  return stage && stages.get(stage);
}

export function followNight(follower: Follower) {
  followers.add(follower);
  const clip = current();
  if (clip) follower(clip);
  return () => {
    followers.delete(follower);
  };
}

export function reportNight(stage: HTMLElement, clip: string) {
  stages.set(stage, clip);
  const now = current();
  if (!now) return;
  for (const follower of followers) follower(now);
}

export function forgetNight(stage: HTMLElement) {
  stages.delete(stage);
  const now = current();
  if (now) for (const follower of followers) follower(now);
}

export const hasStage = () => stages.size > 0;

/** Whether a stage has the top of the screen now. */
export function onStage() {
  for (const stage of stages.keys()) {
    const { top, bottom } = stage.getBoundingClientRect();
    if (top <= 1 && bottom > 1) return true;
  }
  return false;
}

export const NO_NIGHT = "polygon(0 0, 0 0, 0 0)";

/** The night side of the cut at x, as a clip-path. */
export function nightOf(x: number, { height, slant }: Screen) {
  const half = (slant * height) / 2;
  return `polygon(${(x + half).toFixed(1)}px 0, 300% 0, 300% 100%, ${(x - half).toFixed(1)}px 100%)`;
}

/**
 * Moves the windows and the line to x. A window is clipped, not transformed,
 * so the words in it stay on their own pixels, sharp at every step.
 */
export function place(
  x: number,
  screen: Screen,
  windows: Iterable<HTMLElement>,
  lines: Iterable<HTMLElement> = [],
) {
  const clip = nightOf(x, screen);
  for (const element of windows) element.style.clipPath = clip;
  for (const element of lines)
    element.style.transform = `translate3d(${x.toFixed(1)}px,0,0) skewX(calc(var(--lean) * -1))`;
}

/**
 * A slit in the night, `open` from 0 (as thin as the cut) to 1 (all of the
 * screen): its corners, for the picture in it and for the night around it.
 */
export function slitOf(open: number, { width, height, slant }: Screen) {
  const half = (slant * height) / 2;
  const mid = width / 2;
  const reach = 2 + open * (mid + half + 4);
  const at = (x: number) => `${x.toFixed(1)}px`;
  const corners = [
    `${at(mid - reach + half)} 0`,
    `${at(mid + reach + half)} 0`,
    `${at(mid + reach - half)} 100%`,
    `${at(mid - reach - half)} 100%`,
  ];
  return {
    inside: `polygon(${corners.join(", ")})`,
    around:
      open >= 1
        ? NO_NIGHT
        : `polygon(evenodd, -300% 0, 300% 0, 300% 100%, -300% 100%, -300% 0, ${[...corners, corners[0]].join(", ")})`,
  };
}
