// What is in a box: every number is a machine. Below a million it is one of
// the old ones, rolled like dice: see mech.mjs. From there on they are put
// together from those that were drawn: one of the six as it was drawn, the same
// in other colours, or one with parts of several. The first number of all is the
// big one from the hall, and that box is rare.
import { DRAWN, LOOKS } from "./drawn.mjs";
import { chosen, NAMES } from "./mech.mjs";

export const SIX = ["kite", "bastion", "mantis", "ronin", "barrage", "wraith"];
/** What can come from one machine or from another. */
export const SLOTS = ["head", "chest", "arms", "legs", "weapon"];
/** How many other colours there are. */
export const LOOKED = LOOKS.length;
const FIRST = 1e6;
export const RARE = FIRST;

/** The number of a machine. from: whose head, chest, arms, legs and weapon it has; or one name for all. */
export function numberOf(from, look = 0) {
  const of = (slot) => SIX.indexOf(from[slot] ?? from);
  const parts = SLOTS.reduce((n, slot) => n * SIX.length + of(slot), 0);
  return FIRST + 1 + parts * (LOOKS.length + 1) + look;
}

/** What a number stands for; null for the old ones. */
export function inside(seed) {
  if (seed === "oni" || seed === RARE) return { oni: true };
  if (!(seed > FIRST)) return null;
  let n = seed - FIRST - 1;
  const look = n % (LOOKS.length + 1);
  n = Math.floor(n / (LOOKS.length + 1));
  const from = {};
  for (const slot of [...SLOTS].reverse()) {
    from[slot] = SIX[n % SIX.length];
    n = Math.floor(n / SIX.length);
  }
  return { look, from, many: new Set(Object.values(from)).size };
}

/** The names on the wall of the dojo, in the order of their picture. */
export const PLATES = [
  ...NAMES.map(([name]) => name),
  ...SIX.map((which) => DRAWN[which].name),
  DRAWN.oni.name,
];

const list = (a) => [a.slice(0, -1).join(", "), a.at(-1)].join(" and ");

/** What a machine is called. plate: which name that is on the wall of the dojo. */
export function called(seed) {
  const box = inside(seed);
  if (!box) {
    const { name, meaning, code } = chosen(seed);
    return { name, meaning, code, plate: name };
  }
  if (box.oni) return { ...pick(DRAWN.oni), code: "00", plate: DRAWN.oni.name };
  const { look, from, many } = box;
  const which = from.head;
  if (many === 1) {
    const { name, meaning } = DRAWN[which];
    return {
      name: look ? `${LOOKS[look - 1].name} ${name}` : name,
      meaning,
      code: `${look}${SIX.indexOf(which) + 1}`,
      plate: name,
    };
  }
  const [name, meaning] = NAMES[(seed * 7) % NAMES.length];
  const whose = new Set(SLOTS.map((slot) => from[slot]));
  return {
    name,
    meaning: `${meaning}: ${list([...whose].map((w) => DRAWN[w].name))} in one`,
    code: String(seed % 100).padStart(2, "0"),
    plate: name,
  };
}
const pick = ({ name, meaning }) => ({ name, meaning });

/**
 * Which box he takes from the pile: first of all the six, those he hasn't
 * built yet before the others, and then whatever comes.
 * @param built  the numbers of what he has built already
 */
export function deal(built, roll = Math.random) {
  const one = (a) => a[Math.floor(roll() * a.length)];
  const own = SIX.map((w) => numberOf(w));
  const left = own.filter((n) => !built.includes(n));
  const some = left.length < SIX.length;
  if (left.length && roll() < (some ? 0.6 : 1)) return one(left);
  const kind = roll();
  if (kind < 0.08) return RARE;
  if (kind < 0.26) return Math.floor(roll() * FIRST);
  if (kind < 0.34) return one(own);
  const look = 1 + Math.floor(roll() * LOOKS.length);
  if (kind < 0.62) return numberOf(one(SIX), look);
  // parts of two, three or more
  const from = {};
  const few = [one(SIX), one(SIX), one(SIX)];
  for (const slot of SLOTS) from[slot] = one(few);
  const same = SLOTS.every((slot) => from[slot] === from.head);
  if (same) from.weapon = one(SIX.filter((w) => w !== from.head));
  return numberOf(from, look);
}
