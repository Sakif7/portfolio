// The drawn machines put together: out of the pieces of one of them, or of
// several, the machine that moves, or the nine parts one finds in a box, as they
// stand on the table.
import * as THREE from "three";
import { inside, SIX } from "./boxes.mjs";
import { fetched, painted, unfold } from "./drawn.mjs";

const { Matrix4: M4, Quaternion: Q, Vector3: V } = THREE;
const RAD = Math.PI / 180;

/** Whose a piece is, when head, chest, arms, legs and weapon come from different ones. */
const SLOT = {
  head: "head",
  body: "chest",
  back: "chest",
  wing: "chest",
  cannon: "chest",
  shoulder: "arms",
  upper: "arms",
  lower: "arms",
  fist: "arms",
  palm: "arms",
  tool: "weapon",
  extra: "weapon",
  round: "weapon",
};
const plain = (id) => id.replace(/[LR2]$/, "");
const slotOf = (id) => SLOT[plain(id)] ?? "legs";
/** And whose way of standing it takes over: how one holds a weapon comes with the weapon. */
const POSE = { arms: "weapon", head: "legs", body: "legs" };
const poseOf = (id) => POSE[plain(id)] ?? POSE[slotOf(id)] ?? slotOf(id);
/** Which measures come from whom. */
const MEASURES = {
  waist: "legs",
  leg: "legs",
  thigh: "legs",
  shin: "legs",
  sole: "legs",
  toe: "legs",
  flap: "legs",
  side: "legs",
  rear: "legs",
  sidek: "legs",
  arm: "chest",
  back: "chest",
  head: "chest",
  wing: "chest",
  cannon: "chest",
  upper: "arms",
  lower: "arms",
  held: "arms",
  belt: "weapon",
};
/** What each of them fights with: see the styles in blows.mjs. */
const STYLE = {
  kite: "rifle",
  bastion: "shield",
  mantis: "blades",
  ronin: "swords",
  barrage: "guns",
  wraith: "daggers",
};

/** The nine parts of a box, and the pieces each is made of. */
const PARTS = {
  hips: ["hips", "skirt", "flapL", "flapR", "sideL", "sideR", "rear"],
  legL: ["thighL", "shinL", "footL", "toesL"],
  legR: ["thighR", "shinR", "footR", "toesR"],
  body: ["body", "jaw"],
  back: ["back", "wingL", "wingR", "cannon"],
  armL: ["shoulderL", "upperL", "lowerL", "fistL"],
  armR: ["shoulderR", "upperR", "lowerR", "fistR"],
  head: ["head"],
  tool: ["tool", "extra"],
  tool2: ["tool2"],
};
/** The big one: its wings are on its shoulders, and its tail goes with its hips. */
const ONI = {
  ...PARTS,
  hips: ["hips", ...Array.from({ length: 9 }, (_, i) => `tail${i + 1}`)],
  back: ["back"].concat(
    ...["engine", "lift", "gun", "shaft"].map((n) => [`${n}L`, `${n}R`]),
  ),
  // its left hand holds nothing: a claw
  armL: ["shoulderL", "wingL", "upperL", "lowerL", "edgeL", "palmL"],
  armR: ["shoulderR", "wingR", "upperR", "lowerR", "edgeR", "fistR"],
  tool: ["tool", "lock", "katana"],
};
const TWINS = {
  legL: "legR",
  legR: "legL",
  armL: "armR",
  armR: "armL",
  tool: "tool2",
  tool2: "tool",
};

/** The pieces of a machine, its measures, and how it stands. */
async function pieces(seed, base) {
  const box = inside(seed);
  if (box.oni) {
    const own = unfold(await fetched("oni", base), painted("oni"));
    return {
      ...own,
      style: "greatsword",
      extra: "none",
      paints: painted("oni"),
    };
  }
  const { from, look } = box;
  const who = SIX.filter((w) => Object.values(from).includes(w));
  const files = await Promise.all(who.map((w) => fetched(w, base)));
  const of = {};
  who.forEach((w, i) => {
    of[w] = unfold(files[i], painted(w, look), (id) => from[slotOf(id)] === w);
  });
  const measures = {};
  for (const [name, slot] of Object.entries(MEASURES)) {
    const m = of[from[slot]].measures[name];
    if (m !== undefined) measures[name] = m;
  }
  const parts = who.flatMap((w) => of[w].parts);
  // where a piece hangs is up to the one it hangs on, how it is turned not
  const rest = {};
  for (const { id } of parts) {
    const turned = of[from[poseOf(id)]].rest[id];
    if (!turned) continue;
    const [on] = turned;
    const [, x, y, z] =
      (on && of[from[slotOf(on)]].rest[id]) ?? of[from[slotOf(id)]].rest[id];
    rest[id] = [on, x, y, z, ...turned.slice(4)];
  }
  const [x, y, z] = measures.held;
  for (const [id, o] of [
    ["tool", -1],
    ["tool2", 1],
  ])
    if (rest[id]) rest[id].splice(1, 3, o * x, y, z);
  return {
    parts,
    measures,
    rest,
    style: STYLE[from.weapon],
    extra: from.weapon === "bastion" ? "shield" : "none",
    paints: painted(from.chest, look),
  };
}

/** Where every piece is, one hanging on the other. */
function stood(rest) {
  const at = {};
  const place = (id) => {
    if (at[id]) return at[id];
    const [on, x, y, z, ...q] = rest[id];
    const m = new M4().compose(new V(x, y, z), new Q(...q), new V(1, 1, 1));
    return (at[id] = on ? place(on).clone().multiply(m) : m);
  };
  for (const id in rest) place(id);
  return at;
}

/**
 * The cartridges of a belt that hangs from its hip to its gun: where each is.
 * @param a, b  its ends; o: 1 on its left, -1 on its right
 */
export function belted({ n, long, fore }, a, b, o) {
  const p = [a, new V(), new V(), b];
  const at = (k) => {
    const u = 1 - k;
    return new V()
      .addScaledVector(p[0], u * u * u)
      .addScaledVector(p[1], 3 * u * u * k)
      .addScaledVector(p[2], 3 * u * k * k)
      .addScaledVector(p[3], k * k * k);
  };
  const way = Array.from({ length: 25 }, () => new V());
  const sums = new Float32Array(25);
  const hang = (sag) => {
    p[1].set(a.x + o * 0.5, a.y - sag, a.z + fore);
    p[2].set(b.x - o * sag * 0.45, b.y - sag * 0.75, b.z + fore);
    way.forEach((v, i) => v.copy(at(i / 24)));
    for (let i = 1; i < 25; i++)
      sums[i] = sums[i - 1] + way[i].distanceTo(way[i - 1]);
    return sums[24];
  };
  // it hangs as low as it is long
  let [low, high] = [0.5, 40];
  for (let i = 0; i < 12; i++) {
    const mid = (low + high) / 2;
    if (hang(mid) < long) low = mid;
    else high = mid;
  }
  const along = (k) => {
    const s = k * sums[24];
    let i = 1;
    while (i < 24 && sums[i] < s) i++;
    const u = (s - sums[i - 1]) / Math.max(1e-6, sums[i] - sums[i - 1]);
    return way[i - 1].clone().lerp(way[i], u);
  };
  return Array.from({ length: n }, (_, i) => {
    const k = (i + 0.5) / n;
    const q = along(Math.min(1, k + 0.02))
      .sub(along(Math.max(0, k - 0.02)))
      .normalize();
    const y = new V()
      .crossVectors(q, new V(0, 0.15, 1))
      .normalize()
      .multiplyScalar(o);
    const z = new V(0, 0, 1).addScaledVector(y, -y.z).normalize();
    return new M4()
      .makeBasis(new V().crossVectors(y, z), y, z)
      .setPosition(along(k));
  });
}
/** Where a belt begins on hips that weren't made for one. */
export const HIP = [9.4, 3.4, 8.6];

/** Pieces put together into one part, seen from its joint. */
function joined(id, many, at, inner) {
  const n = many.reduce((s, { piece }) => s + piece.p.length / 3, 0);
  const out = {
    p: new Float32Array(n * 3),
    n: new Int8Array(n * 4),
    c: new Uint8Array(n * 4),
  };
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  const v = new V();
  let o = 0;
  for (const { piece, m } of many) {
    const k = inner.clone().multiply(m);
    const turn = new M4().extractRotation(k);
    for (let i = 0; i < piece.p.length / 3; i++, o++) {
      v.fromArray(piece.p, i * 3).applyMatrix4(k);
      out.p.set([v.x, v.y, v.z], o * 3);
      [v.x, v.y, v.z].forEach((x, a) => {
        box[a] = Math.min(box[a], x);
        box[a + 3] = Math.max(box[a + 3], x);
      });
      v.fromArray(piece.n, i * 4).applyMatrix4(turn);
      out.n.set([v.x, v.y, v.z, 0], o * 4);
      out.c.set(piece.c.subarray(i * 4, i * 4 + 4), o * 4);
    }
  }
  const back = inner.clone().invert();
  const quat = new Q().setFromRotationMatrix(back);
  return {
    id,
    twin: null,
    at: new V().setFromMatrixPosition(back).toArray(),
    quat: quat.toArray(),
    box,
    ...out,
  };
}

/** The same machine in the parts of a box, and how wide it stands. */
function boxed({ parts, rest, measures }, oni) {
  const at = stood(rest);
  const by = Object.fromEntries(parts.map((p) => [p.id, p]));
  if (oni) at.palmL = at.fistL;
  const { belt } = measures;
  const list = [];
  for (const [id, ids] of Object.entries(oni ? ONI : PARTS)) {
    const many = ids
      .filter((n) => by[n] && at[n])
      .map((n) => ({ piece: by[n], m: at[n] }));
    if (!many.length) continue;
    const [first] = many;
    const tool = id.startsWith("tool");
    if (tool && belt) {
      const o = id === "tool" ? -1 : 1;
      const [x, y, z] = belt.hip ?? HIP;
      const a = new V(o * x, y, z).applyMatrix4(at.hips);
      const b = new V(...belt.feed[o < 0 ? 0 : 1]).applyMatrix4(first.m);
      for (const m of belted(belt, a, b, o)) many.push({ piece: by.round, m });
    }
    // a tool lies in its own axes, everything else as it stands
    const inner = tool
      ? first.m.clone().invert()
      : new M4().makeTranslation(
          ...new V().setFromMatrixPosition(first.m).negate().toArray(),
        );
    // a shield shows its front
    if (first.piece.id === "extra")
      inner.premultiply(new M4().makeRotationY(-90 * RAD));
    list.push({ part: joined(id, many, first.m, inner), many });
  }
  const names = list.map(({ part }) => part.id);
  for (const { part } of list)
    if (names.includes(TWINS[part.id]) && !(oni && part.id.startsWith("arm")))
      part.twin = TWINS[part.id];
  // with a weapon in each hand its pack comes with its chest: nine parts are nine
  let out = list;
  if (names.includes("tool2") && names.includes("back")) {
    const body = list.find(({ part }) => part.id === "body");
    const back = list.find(({ part }) => part.id === "back");
    const inner = new M4().makeTranslation(
      ...new V(...body.part.at).negate().toArray(),
    );
    body.part = joined("body", [...body.many, ...back.many], null, inner);
    out = list.filter((x) => x !== back);
  }
  // how far from its middle it touches the stand
  const v = new V();
  let wide = 0;
  for (const { id, p } of parts) {
    if (!/^(foot|toes|tool)/.test(id)) continue;
    for (let i = 0; i < p.length; i += 3) {
      v.fromArray(p, i).applyMatrix4(at[id]);
      if (v.y < 2) wide = Math.max(wide, Math.hypot(v.x, v.z));
    }
  }
  return { parts: out.map(({ part }) => part), wide };
}

/**
 * The machine of a number that was drawn. moving: in the pieces it moves with,
 * otherwise in the parts of a box.
 */
export async function join(seed, moving, base) {
  const { oni } = inside(seed);
  const all = await pieces(seed, base);
  const { style, extra, paints, measures } = all;
  return {
    pick: { tool: style, extra },
    glows: paints.g.slice(0, 3),
    ...(moving ? { parts: all.parts, measures } : boxed(all, oni)),
  };
}
