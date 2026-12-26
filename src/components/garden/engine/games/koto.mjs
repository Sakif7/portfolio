// The koto on the porch. Nine of its strings have a key; every note draws a
// ring on the pond. Whoever follows the string that glows plays an old song.
import * as THREE from "three";
import { Hands, turned } from "../../hero/hands.mjs";

const { Vector3: V } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export const moves = "koto";
const HAND = ["koto_near_up", "koto_near_down", "koto_far_up", "koto_far_down"];
export const KEYS = "asdfghjkl";
/** Half tones from the lowest of the nine, G below middle C. */
const TONES = [0, 2, 3, 7, 8, 12, 14, 15, 19];
const LOWEST = 196;

/**
 * "Sakura", a song so old that nobody knows who made it. Each note: which
 * string, and how many beats.
 */
const LINE = [
  "5 5 6:2 5 5 6:2",
  "5 6 7 6 5 6:.5 5:.5 4:2",
  "3 2 3 4 3 3:.5 2:.5 1:2",
  "5 6 7 6 5 6:.5 5:.5 4:2",
  "3 2 3 4 3 3:.5 2:.5 1:2",
  "5 5 6:2 5 5 6:2",
  "3 4 6:.5 5:.5 4 3:4",
];
const SONG = LINE.join(" ")
  .split(" ")
  .map((x) => {
    const [n, beats = "1"] = x.split(":");
    return { n: +n, beats: +beats };
  });

/** Where along the strings his right hand plucks and his left one lies. */
const [PLUCK, REST] = [-0.3, 0.28];
/** How his hands hang over them, thumb to little finger (hands.mjs). */
const CLAW = [
  [8, 16, 14, 16, 8],
  [40, 46, 20],
  [46, 48, 22],
  [52, 50, 24],
  [56, 52, 26],
];
const LIES = [
  [6, 12, 10, 8, 10],
  [30, 34, 16],
  [32, 36, 18],
  [34, 38, 18],
  [36, 40, 20],
];

export default class Playing {
  constructor(tools) {
    this.k = tools;
    this.eye = { p: new V(), to: new V(), fov: 46 };
    this.focus = new V();
    this.soft = 2.5;
    const { spot } = tools.thing;
    this.spot = spot;
    this.hands = new Hands(tools.walker);
    this.fit = {
      // he leans over it, further for the strings on the other side
      body: () => this.hands.bend(20 + 1.2 * (8 - (this.n ?? 4)), -3, 0),
      hands: (dt) => this.lead(dt),
    };
    this.tips = this.hands.aside(() => {
      const of = (s, numbers) => ({
        shape: this.hands.bent(s, numbers),
        tip: this.hands.pad(s, "index").p,
      });
      return { r: of("r", CLAW), l: of("l", LIES) };
    });
  }

  // His hands on the strings, once a frame, in his own axes: the right one over
  // the string that comes next, down on it as it sounds; the left one lies on
  // the other side of the bridges.
  lead(dt) {
    const { hands, tips, spot, over } = this;
    const { mover } = this.k;
    const on = (n, x) => Hands.own(mover, spot.at(n + 1, x));
    const next = this.due() ?? this.last ?? 4;
    const n = this.since < 0.16 ? this.last : next;
    const quick = this.since < 0.16 ? 34 : 9;
    this.n =
      this.n === undefined
        ? n
        : this.n + (n - this.n) * (1 - Math.exp(-dt * quick));
    const down = Math.max(0, 1 - this.since / 0.07);
    const off = clamp((this.since - 0.05) / 0.2, 0, 1);
    const to = on(this.n, PLUCK);
    // it hooks the string towards him and comes up
    to.y +=
      0.004 +
      0.03 * off * (1 - down) +
      (over === null ? 0 : 0.05 * clamp(over, 0, 1));
    to.z -= 0.022 * Math.sin(Math.PI * clamp(this.since / 0.3, 0, 1));
    const q = turned([0.3, -0.42, 0.86], [0.3, -0.92, -0.2]);
    hands.reach("r", to.sub(tips.r.tip.clone().applyQuaternion(q)), q, dt);
    hands.fingers("r", tips.r.shape);

    // the left one goes along slowly
    this.m =
      this.m === undefined
        ? 4
        : this.m + (n - this.m) * (1 - Math.exp(-dt * 2.4));
    const rest = on(3.4 + 0.35 * this.m, REST);
    rest.y += 0.004;
    const p = turned([-0.3, -0.36, 0.88], [-0.25, -0.95, -0.1]);
    hands.reach(
      "l",
      rest.clone().sub(tips.l.tip.clone().applyQuaternion(p)),
      p,
      dt,
    );
    hands.fingers("l", tips.l.shape);
    hands.wrap("l", (v) => v.y - rest.y, {
      least: [18, 14, 6],
      most: [60, 70, 40],
    });
  }

  start() {
    const { walker, mover, follow, light, face } = this.k;
    walker.show(false);
    const { him, yaw } = this.spot;
    mover.place(him.x, him.z, yaw);
    follow.snap(mover);
    walker.first = light.first = true;
    face.base = "easy";
    walker.begin(HAND[0], 0);
    this.reach = 0.5;
    this.want = 0.5;
    this.dip = 0;
    walker.act.of = () => {
      const [f, d] = [this.reach, this.dip];
      return [
        [HAND[0], (1 - f) * (1 - d)],
        [HAND[1], (1 - f) * d],
        [HAND[2], f * (1 - d)],
        [HAND[3], f * d],
      ];
    };
    walker.act.fit = this.fit;
    this.hands.swing = { l: null, r: null };
    this.since = 9;
    this.last = this.n = this.m = undefined;
    this.t = 0;
    this.at = 0;
    this.over = null;
    this.phase = "play";
    this.k.tell({ id: "koto", phase: "play", next: SONG[0].n, share: 0 });
  }

  stop() {
    const { walker, wishes, thing } = this.k;
    this.phase = null;
    thing.next(-1);
    if (this.over !== null) wishes.on.petals.left = 1;
    if (walker.act) walker.begin(null, 0);
  }

  dispose() {}

  key(name) {
    const n =
      name === " " && this.over === null
        ? (this.due() ?? 0) // space finds the string that comes next
        : KEYS.indexOf(name);
    const digit = "123456789".indexOf(name);
    if (n < 0 && digit < 0) {
      if (
        this.over !== null &&
        ["enter", "e", " "].includes(name) &&
        this.t > 2
      ) {
        this.over = null;
        this.at = 0;
        this.t = 0;
        this.k.tell({ id: "koto", phase: "play", next: SONG[0].n, share: 0 });
        return true;
      }
      return false;
    }
    this.pluck(n >= 0 ? n : digit);
    return true;
  }

  /** The string that comes next in the song. */
  due() {
    return this.over === null ? SONG[this.at]?.n : undefined;
  }

  pluck(n) {
    const { sound, thing, world } = this.k;
    const f = LOWEST * 2 ** (TONES[n] / 12);
    sound.koto(f, 0.5);
    thing.sound(n + 1);
    // his hand goes to it and falls
    this.want = 1 - n / 8;
    this.fall = 1;
    this.since = 0;
    this.last = n;
    world.ripple(-2.9 + n * 0.75, -0.1 - 1.5 * Math.sin(n * 1.7), 0.9);
    this.k.light.more(0);
    if (this.due() !== n) return;
    this.at++;
    const next = SONG[this.at];
    if (next)
      this.k.tell({
        id: "koto",
        phase: "play",
        next: next.n,
        share: this.at / SONG.length,
      });
    else {
      // the last note: the wind takes the song along
      this.over = 0;
      this.t = 0;
      this.k.face.base = "smile";
      this.k.wishes.make("petals");
      this.k.wishes.make("koi");
      this.k.tell({ id: "koto", phase: "done", next: -1, share: 1 });
    }
  }

  update(dt, real) {
    if (!this.phase) return;
    this.t += real;
    this.since += dt;
    const k = 1 - Math.exp(-real * 22);
    this.reach += (this.want - this.reach) * k;
    this.fall = (this.fall ?? 0) * Math.exp(-real * 9);
    // down at once, up again slowly
    this.dip +=
      (clamp(this.fall * 1.6, 0, 1) - this.dip) * (1 - Math.exp(-real * 34));
    if (this.over !== null) this.over += real;
    const due = this.t > 0.8 ? this.due() : undefined;
    this.k.thing.next(due === undefined ? -1 : due + 1);
  }

  look() {
    const { place } = this.spot;
    const t = this.k.world.u.time.value;
    if (this.over !== null) {
      // from the garden, while the petals fly
      const u = 1 - Math.exp(-this.over * 0.5);
      this.eye.p.copy(place(0.7 - 0.5 * u, 1.05, 3.4 - 0.35 * u));
      this.eye.to.copy(place(0.05, 0.72, 0));
      this.eye.fov = 36;
      return this.eye;
    }
    this.eye.p.copy(place(-0.72 + 0.01 * Math.sin(t * 0.4), 1.3, -0.2));
    this.eye.to.copy(place(0.02, 0.02, 0.86));
    this.eye.fov = 52;
    return this.eye;
  }

  /** The letters lie on their strings. */
  lay(el, camera, W, H) {
    for (const child of el.children) {
      const n = +child.dataset.key;
      const v = this.spot.string(n + 1, 0.16 + 0.034 * n).project(camera);
      child.style.transform = `translate3d(${((v.x * 0.5 + 0.5) * W).toFixed(1)}px, ${((-v.y * 0.5 + 0.5) * H).toFixed(1)}px, 0)`;
    }
  }
}
