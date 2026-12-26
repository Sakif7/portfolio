// The koto on the porch. Nine of its strings have a key; every note draws a
// ring on the pond. Whoever follows the string that glows plays an old song.
import * as THREE from "three";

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

export default class Playing {
  constructor(tools) {
    this.k = tools;
    this.eye = { p: new V(), to: new V(), fov: 46 };
    this.focus = new V();
    this.soft = 2.5;
    const { spot } = tools.thing;
    this.spot = spot;
  }

  start() {
    const { walker, mover, follow, light, face } = this.k;
    walker.show(false);
    const { him, yaw } = this.spot;
    mover.place(him.x, him.z, yaw);
    follow.snap(mover);
    walker.first = light.first = true;
    face.base = "calm";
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
    const n = KEYS.indexOf(name);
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
