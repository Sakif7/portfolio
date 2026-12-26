// A stool at the noodle stall: he picks a broth and what goes on top, says
// thanks, eats, and drinks the bowl empty. Nothing here can go wrong.
import * as THREE from "three";
import { Hands, THIN, turned } from "../../hero/hands.mjs";
import { heading } from "../places.mjs";
import { Shapes } from "../shapes.mjs";
import { live } from "../things.mjs";

const { Vector3: V, Matrix4: M4, Quaternion: Q } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
const mix = (a, b, k) => a + (b - a) * k;

export const moves = "street";
export { once } from "./masks.mjs";

/** Which of the four stools is his. */
const STOOL = 2;
/** The bowl before him, seen from himself: the middle of its foot. */
const BOWL = new V(0, 0.827, 0.405);
const RIM = 0.104;
const HIGH = 0.088;
/** So many bites; then there's only soup left. */
const BITES = 5;
/** Moments of his move: into the bowl, up, at his mouth, down again. */
const EAT = { from: 4.25, up: [0.72, 1.5], slurp: [1.45, 2.75], down: 3.05 };
const LENGTH = 0.225;
const GRASP = 0.15;
const UP = new V(0, 1, 0);

/** The broths: what one sees of them, and the fat on them. */
const BROTH = [
  [0.105, 0.036, 0.009],
  [0.36, 0.165, 0.045],
  [0.42, 0.29, 0.11],
  [0.34, 0.045, 0.012],
];
const NOODLE = [0.74, 0.5, 0.18];

/** Its outside in red lacquer with a pale band, its inside white. */
function bowl() {
  const s = new Shapes();
  const red = [0.32, 0.014, 0.012];
  const pale = [0.74, 0.66, 0.52];
  const white = [0.72, 0.69, 0.63];
  s.turn(
    [
      [0.044, 0, red],
      [0.046, 0.002, red],
      [0.048, 0.012, red],
      [0.071, 0.03, red],
      [0.0895, 0.054, red],
      [0.0965, 0.067, red],
      [0.0965, 0.067, pale],
      [0.1, 0.0745, pale],
      [0.1, 0.0745, red],
      [RIM, HIGH, red],
      [RIM - 0.002, HIGH + 0.0015, pale],
      [RIM - 0.005, HIGH, white],
      [0.0905, 0.062, white],
      [0.075, 0.041, white],
      [0.044, 0.019, white],
      [0.001, 0.015, white],
    ],
    40,
    red,
  );
  return s.done();
}

/** What can lie on top. Each is built round its own middle, a little sunk in. */
const TOPS = [
  // half an egg, twice
  (s) => {
    for (const [x, z, a] of [
      [-0.018, 0.004, 0.3],
      [0.02, -0.006, -0.5],
    ]) {
      s.at(
        new M4()
          .makeRotationY(a)
          .premultiply(new M4().makeRotationX(0.32))
          .setPosition(x, 0.006, z),
      );
      s.turn(
        [
          [0.001, -0.014, [0.62, 0.42, 0.24]],
          [0.013, -0.011, [0.62, 0.42, 0.24]],
          [0.0205, 0, [0.62, 0.42, 0.24]],
          [0.0205, 0.0005, [0.82, 0.78, 0.68]],
          [0.0125, 0.001, [0.82, 0.78, 0.68]],
          [0.0125, 0.0012, [0.85, 0.32, 0.025]],
          [0.001, 0.0022, [0.9, 0.36, 0.03]],
        ],
        18,
        [0.8, 0.8, 0.7],
        { height: (_, t, y, r) => y - 0.0001 * r },
      );
    }
    s.at(new M4());
  },
  // slices of roast chicken, one over the other
  (s) => {
    for (let i = 0; i < 4; i++) {
      s.at(
        new M4()
          .makeRotationX(0.5)
          .setPosition(-0.03 + i * 0.019, 0.008 + i * 0.0016, 0.002 * i),
      );
      s.box([0, 0, 0], [0.016, 0.0055, 0.05], [0.56, 0.34, 0.17]);
      s.box([0, 0.0034, 0], [0.0166, 0.0014, 0.051], [0.3, 0.1, 0.022]);
    }
    s.at(new M4());
  },
  // three sheets of seaweed that stand at the rim
  (s) => {
    for (let i = 0; i < 3; i++) {
      s.at(
        new M4()
          .makeRotationY(0.16 * (i - 1))
          .setPosition(-0.014 + i * 0.013, 0.026, 0.016 - i * 0.004),
      );
      s.box([0, 0, 0], [0.042, 0.066, 0.0009], [0.012, 0.022, 0.012]);
    }
    s.at(new M4());
  },
  // two slices of fish cake with a pink swirl
  (s) => {
    for (const [x, z, a] of [
      [-0.016, 0, 0.2],
      [0.017, 0.006, -0.3],
    ]) {
      s.at(
        new M4()
          .makeRotationY(a)
          .premultiply(new M4().makeRotationX(0.42))
          .setPosition(x, 0.009, z),
      );
      const n = 20;
      const edge = Array.from({ length: n }, (_, k) => {
        const t = (k / n) * Math.PI * 2;
        const r = 0.0195 + 0.0017 * Math.cos(t * 10);
        return [Math.cos(t) * r, 0.0028, Math.sin(t) * r];
      });
      s.put(
        edge,
        [0, 1, 0],
        [0.8, 0.77, 0.72],
        edge.slice(2).map((_, k) => [0, k + 2, k + 1]),
      );
      for (let k = 0; k < n; k++) {
        const [p, q] = [edge[k], edge[(k + 1) % n]];
        s.put(
          [p, q, [q[0], -0.0028, q[2]], [p[0], -0.0028, p[2]]],
          [p[0], 0, p[2]],
          [0.74, 0.7, 0.64],
          [
            [0, 1, 2],
            [0, 2, 3],
          ],
        );
      }
      for (let k = 0; k < 30; k++) {
        const at = (u) => {
          const t = u * Math.PI * 3.4;
          return [t, 0.0025 + 0.0118 * u];
        };
        const [[a0, r0], [a1, r1]] = [at(k / 30), at((k + 1) / 30)];
        const c = (t, r, d) => [
          Math.cos(t) * (r + d),
          0.0031,
          Math.sin(t) * (r + d),
        ];
        s.put(
          [
            c(a0, r0, -0.0011),
            c(a1, r1, -0.0011),
            c(a1, r1, 0.0011),
            c(a0, r0, 0.0011),
          ],
          [0, 1, 0],
          [0.72, 0.11, 0.2],
          [
            [0, 1, 2],
            [0, 2, 3],
          ],
        );
      }
    }
    s.at(new M4());
  },
  // rings of spring onion, scattered
  (s) => {
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const r = 0.0045 * Math.sqrt(i) + 0.003;
      s.at(
        new M4()
          .makeRotationX(0.5 * Math.sin(i * 5))
          .setPosition(
            Math.cos(a) * r * 1.5,
            0.005 + 0.004 * Math.cos(i),
            Math.sin(a) * r,
          ),
      );
      const green = i % 3 ? [0.1, 0.34, 0.05] : [0.42, 0.56, 0.24];
      s.turn(
        [
          [0.0024, -0.0014, green],
          [0.0044, -0.0014, green],
          [0.0044, 0.0014, green],
          [0.0024, 0.0014, green],
        ],
        8,
        green,
      );
    }
    s.at(new M4());
  },
  // corn
  (s) => {
    for (let i = 0; i < 34; i++) {
      const a = i * 2.4;
      const r = 0.0048 * Math.sqrt(i);
      s.at(
        new M4()
          .makeRotationY(i)
          .setPosition(
            Math.cos(a) * r,
            0.0085 - r * 0.16 + 0.002 * Math.sin(i * 3),
            Math.sin(a) * r,
          ),
      );
      s.box([0, 0, 0], [0.0062, 0.0052, 0.0072], [0.82, 0.48, 0.04]);
    }
    s.at(new M4());
  },
];
/** Where on the bowl each of them lies, and how it's turned. */
const LIE = [
  [0.036, 0.03, 0.4],
  [-0.036, 0.028, -0.5],
  [0.045, -0.062, 0.5],
  [-0.044, -0.03, 0.3],
  [0.004, -0.012, 0],
  [0.05, -0.012, 0],
];

/** Noodles that lie in the soup, in loose loops. */
function heap() {
  const s = new Shapes();
  let seed = 9;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 24; i++) {
    const a = rnd() * 6.28;
    const off = [Math.cos(a) * 0.03 * rnd(), Math.sin(a) * 0.03 * rnd()];
    const r = 0.018 + 0.038 * rnd();
    const from = rnd() * 6.28;
    const long = 1.6 + 2.2 * rnd();
    const n = 14;
    const w = 0.0021;
    const at = (u) => {
      const t = from + long * u;
      return new V(
        off[0] + Math.cos(t) * r,
        0.001 + 0.0085 * Math.sin(u * Math.PI) * (0.5 + 0.5 * rnd0(i)),
        off[1] + Math.sin(t) * r,
      );
    };
    for (let k = 0; k < n; k++) {
      const [p, q] = [at(k / n), at((k + 1) / n)];
      const d = q.clone().sub(p).normalize();
      const side = new V(-d.z, 0, d.x).multiplyScalar(w);
      const c = NOODLE.map((v) => v * (0.8 + 0.3 * rnd0(i + 0.5)));
      s.put(
        [
          p
            .clone()
            .sub(side)
            .setY(p.y - 0.001)
            .toArray(),
          p
            .clone()
            .setY(p.y + 0.0016)
            .toArray(),
          p
            .clone()
            .add(side)
            .setY(p.y - 0.001)
            .toArray(),
          q
            .clone()
            .sub(side)
            .setY(q.y - 0.001)
            .toArray(),
          q
            .clone()
            .setY(q.y + 0.0016)
            .toArray(),
          q
            .clone()
            .add(side)
            .setY(q.y - 0.001)
            .toArray(),
        ],
        [
          [-side.x * 300, 0.6, -side.z * 300],
          [0, 1, 0],
          [side.x * 300, 0.6, side.z * 300],
          [-side.x * 300, 0.6, -side.z * 300],
          [0, 1, 0],
          [side.x * 300, 0.6, side.z * 300],
        ],
        c,
        [
          [0, 1, 4],
          [0, 4, 3],
          [1, 2, 5],
          [1, 5, 4],
        ],
      );
    }
  }
  return s.done();
}
const rnd0 = (x) => {
  const v = Math.sin(x * 91.7) * 4375.5;
  return v - Math.floor(v);
};

export default class Ramen {
  constructor(tools) {
    this.k = tools;
    this.at = "street";
    const site = (this.site = tools.here());
    const [x, y] = site.places.stools[STOOL];
    this.seat = [x, y];
    this.hands = new Hands(tools.walker);
    this.edge = this.hands.pinch("r", THIN);
    this.fit = { hands: (dt) => this.lead(dt) };
    this.eye = { p: new V(), to: new V(), fov: 40 };
    this.focus = new V();
    this.soft = 3.4;
    const here = site.place(x + 0.4, y, 1);
    const mat = (o) => live(site, site.light, here, o);
    const mesh = (g, m) => {
      const o = new THREE.Mesh(g, m);
      o.frustumCulled = false;
      o.layers.set(1);
      return o;
    };
    // all of it stands in the bowl; the bowl stands on the counter, or is held
    this.dish = new THREE.Group();
    this.dish.matrixAutoUpdate = false;
    this.dish.add(mesh(bowl(), mat({ shine: 0.35, gain: 0.7 })));
    const flat = new Shapes();
    flat.turn(
      [
        [0.0975, 0, [1, 1, 1]],
        [0.0955, -0.0004, [1, 1, 1]],
        [0.001, -0.0004, [1, 1, 1]],
      ],
      36,
      [1, 1, 1],
    );
    const soup = flat.done();
    // it's seen from above
    soup.attributes.normal.array.forEach((_, i, n) => {
      n[i] = i % 3 === 1 ? 1 : 0;
    });
    this.soup = mesh(soup, mat({ shine: 0.7 }));
    this.heap = mesh(heap(), mat({ shine: 0.25 }));
    this.tops = TOPS.map((make, i) => {
      const s = new Shapes();
      make(s);
      const o = mesh(s.done(), mat({ shine: 0.2 }));
      const [px, pz, a] = LIE[i];
      o.position.set(px, 0.07, pz);
      o.rotation.y = a;
      o.material.side = THREE.DoubleSide;
      return o;
    });
    this.dish.add(this.soup, this.heap, ...this.tops);
    const stick = new THREE.CylinderGeometry(0.0031, 0.0016, LENGTH, 6)
      .rotateX(-Math.PI / 2)
      .translate(0, 0, -LENGTH / 2);
    const n = stick.attributes.position.count;
    const color = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) color.set([0.2, 0.012, 0.01, 0.1], i * 4);
    stick.setAttribute("color", new THREE.BufferAttribute(color, 4));
    const wood = mat({ shine: 0.3 });
    this.sticks = [0, 1].map(() => mesh(stick, wood));
    for (const o of this.sticks) o.matrixAutoUpdate = false;
    // the noodles between bowl, sticks and mouth
    this.count = 8;
    this.parts = 10;
    const g = new THREE.BufferGeometry();
    const verts = this.count * (this.parts + 1) * 2;
    const make = (size) =>
      new THREE.BufferAttribute(new Float32Array(verts * size), size);
    for (const [key, size] of [
      ["position", 3],
      ["normal", 3],
      ["color", 4],
    ])
      g.setAttribute(key, make(size));
    const index = [];
    for (let i = 0; i < this.count; i++)
      for (let k = 0; k < this.parts; k++) {
        const o = (i * (this.parts + 1) + k) * 2;
        index.push(o, o + 1, o + 3, o, o + 3, o + 2);
        const c = NOODLE.map((v) => v * (0.82 + 0.3 * rnd0(i)));
        for (const j of [0, 1, 2, 3])
          g.attributes.color.setXYZW(o + j, ...c, 0.1);
      }
    g.setIndex(index);
    this.strands = mesh(g, mat({ shine: 0.2 }));
    this.strands.material.side = THREE.DoubleSide;
    for (const o of [this.dish, ...this.sticks, this.strands]) {
      o.visible = false;
      site.live.add(o);
    }
    /** What he had the last time. */
    this.wish = { broth: 0, tops: [0, 2, 4] };
  }

  dispose() {
    for (const o of [this.dish, ...this.sticks, this.strands]) {
      o.removeFromParent();
      o.traverse((x) => {
        x.geometry?.dispose();
        x.material?.dispose();
      });
    }
  }

  tell(news) {
    this.k.tell({ id: "ramen", ...news });
  }

  start() {
    const { walker, mover, follow, light, face, mask } = this.k;
    walker.show(false);
    const [x, y] = this.seat;
    mover.place(x, -y, heading(90));
    // his feet are on the stones, not on the stool
    mover.lift = mover.p.y = 0;
    follow.snap(mover);
    walker.first = light.first = true;
    face.base = "easy";
    light.more(0.45);
    this.facing = new Q().setFromAxisAngle(UP, mover.yaw);
    this.hands.swing = { l: null, r: null };
    this.easy = null;
    // nobody eats through a mask
    this.masked = mask.kind && mask.how === "face";
    if (this.masked) mask.turn("side");
    walker.begin("ramen_wait", 0);
    this.order();
  }

  stop() {
    const { walker, face, light, mask, mover } = this.k;
    light.more(0);
    // up from the stool, a step back
    mover.lift = null;
    mover.place(this.seat[0] - 0.55, -this.seat[1], heading(90));
    for (const o of [this.dish, ...this.sticks, this.strands])
      o.visible = false;
    this.phase = null;
    if (this.masked && mask.how === "side") mask.turn("face");
    face.base = "serious";
    if (walker.act) walker.begin(null, 0);
  }

  order() {
    this.phase = "order";
    this.t = 0;
    this.bites = BITES;
    this.full = 1;
    this.near = 0;
    this.dish.visible = this.strands.visible = false;
    for (const o of this.sticks) o.visible = false;
    this.tell({ phase: "order", ...this.wish });
  }

  key(name) {
    const { sound } = this.k;
    if (this.phase === "order") {
      const n = "1234".indexOf(name);
      // the arrows go along the toppings, and space lays the marked one on
      const { mark = -1 } = this.wish;
      const top = name === " " ? mark : "567890".indexOf(name);
      const side = { a: 3, left: 3, d: 1, right: 1 }[name];
      const along = { w: -1, high: -1, s: 1, low: 1 }[name];
      if (n >= 0) this.wish.broth = n;
      else if (side) this.wish.broth = (this.wish.broth + side) % 4;
      else if (along) this.wish.mark = clamp(mark + along, 0, 5);
      else if (top >= 0) {
        const { tops } = this.wish;
        this.wish.tops = tops.includes(top)
          ? tops.filter((i) => i !== top)
          : [...tops, top];
      } else if ((name === "e" || name === "enter") && this.t > 0.3) {
        this.serve();
        return true;
      } else return true;
      sound.tick();
      this.tell({ phase: "order", ...this.wish });
      return true;
    }
    if (this.phase === "eat" && ["e", " ", "enter"].includes(name)) this.bite();
    if (this.phase === "soup" && ["e", " ", "enter"].includes(name))
      this.drink();
    if (this.phase === "done" && this.t > 0.8) {
      if (name === "e") this.k.leave();
      else if (name === "enter" || name === " ") {
        this.phase = "wait";
        this.k.veil(() => {
          this.k.walker.begin("ramen_wait", 0);
          this.order();
        });
      }
    }
    return true;
  }

  /** The cook is quick: a moment in the dark, and the bowl steams before him. */
  serve() {
    const { sound, walker, veil } = this.k;
    this.phase = "wait";
    sound.play("bowl", { loud: -24 });
    veil(() => {
      const { broth, tops } = this.wish;
      const c = this.soup.geometry.attributes.color;
      for (let i = 0; i < c.count; i++) c.setXYZW(i, ...BROTH[broth], 0.05);
      c.needsUpdate = true;
      this.tops.forEach((o, i) => (o.visible = tops.includes(i)));
      this.plate = [...tops];
      this.dish.visible = this.heap.visible = this.soup.visible = true;
      this.set();
      sound.play("bowl", { loud: -21, rate: 0.9 });
      this.phase = "thanks";
      this.t = 0;
      walker.begin("ramen_thanks", 0);
      this.k.face.show("calm", 1.5);
      this.tell({ phase: "thanks" });
    });
  }

  // how full it still is
  set() {
    const high = 0.047 + 0.019 * this.full;
    this.soup.position.y = high;
    const r = 0.72 + 0.21 * this.full;
    this.soup.scale.set(r, 1, r);
    const k = this.bites / BITES;
    this.heap.position.y = high - 0.004 - 0.012 * (1 - k);
    this.heap.scale.setScalar(0.6 + 0.4 * k);
    this.heap.visible = k > 0;
    for (const o of this.tops) o.position.y = high + 0.002;
  }

  bite() {
    if (this.eats) return;
    this.eats = { t: 0 };
    this.k.walker.begin("ramen_eat", 0.45, EAT.from);
    this.k.walker.act.fit = this.fit;
    this.tell({ phase: "eat", busy: true, tried: true });
  }

  drink() {
    if (this.drinks) return;
    this.drinks = { t: 0 };
    this.easy = null;
    this.k.walker.begin("ramen_drink", 0.4);
    this.k.walker.act.fit = this.fit;
    this.tell({ phase: "soup", busy: true });
  }

  /** So long into a bite, in the time of his move: from the bowl to his mouth. */
  get u() {
    const t = this.k.walker.act?.t ?? 0;
    return t % 5;
  }

  update(dt, real) {
    if (!this.phase || this.phase === "wait") return;
    this.t += real;
    const { walker, sound, face } = this.k;
    const goal = this.phase === "order" ? 0 : 1;
    this.near += (goal - this.near) * (1 - Math.exp(-real * 2.2));
    if (this.phase === "thanks" && walker.act?.name !== "ramen_thanks") {
      this.phase = "eat";
      this.easy = null;
      walker.begin("ramen_eat", 0.5, 3.9);
      walker.act.fit = this.fit;
      walker.act.k = 0;
      this.rest = true;
      for (const o of this.sticks) o.visible = true;
      sound.play("tick", { loud: -30 });
      this.tell({ phase: "eat", busy: false, left: this.bites, tried: false });
    }
    // between two bites the sticks rest in the noodles
    if (this.phase === "eat" && !this.eats && walker.act && this.u > 4.55)
      walker.act.t = 4.3 + (walker.act.t - 4.55);
    if (this.eats) {
      this.eats.t += dt;
      const { u, eats } = this;
      if (!eats.up && u > EAT.up[0] && u < 3) {
        eats.up = true;
        sound.plop(0.22);
      }
      if (!eats.in && u > EAT.slurp[0] && u < 3) {
        eats.in = true;
        face.show("easy", 1.2);
        sound.play("splash", { loud: -38, rate: 2.1, air: 0.1 });
        this.bites--;
        this.full = 0.45 + 0.55 * (this.bites / BITES);
        // something from the top goes with it
        const o = this.plate.shift();
        if (o !== undefined) eats.takes = o;
      }
      if (eats.takes !== undefined && u > EAT.slurp[0] + 0.4) {
        this.tops[eats.takes].visible = false;
        eats.takes = undefined;
      }
      if (eats.in && u > 3.75) {
        this.eats = null;
        face.show("smile", 1.3);
        if (this.bites > 0)
          this.tell({ phase: "eat", busy: false, left: this.bites });
        else {
          this.phase = "soup";
          for (const i of this.plate) this.tops[i].visible = false;
          this.easy = null;
          for (const o of this.sticks) o.visible = false;
          walker.begin("ramen_wait", 0.6);
          walker.act.fit = this.fit;
          this.tell({ phase: "soup", busy: false, left: 0 });
        }
      }
      this.set();
    }
    if (this.drinks) {
      this.drinks.t += dt;
      const { t } = this.drinks;
      if (t > 1.2 && t < 2.6) {
        this.full = Math.max(0, 0.45 * (1 - (t - 1.2) / 1.2));
        if (!this.drinks.heard && t > 1.35) {
          this.drinks.heard = true;
          sound.play("splash", { loud: -39, rate: 1.7, air: 0.1 });
        }
      }
      this.soup.visible = this.full > 0.02;
      this.set();
      if (walker.act?.name !== "ramen_drink") {
        this.drinks = null;
        this.phase = "done";
        this.t = 0;
        sound.play("bowl", { loud: -22 });
        walker.begin("ramen_wait", 0.5);
        walker.act.fit = this.fit;
        face.base = "smile";
        this.tell({ phase: "done", ...this.wish });
      }
    }
    this.lay3();
  }

  /** His mouth, seen from himself. */
  mouth() {
    const { P } = this.hands;
    const q = P.quat("headx").multiply(P.B.headx.q.clone().invert());
    return new V(0, 0.012, 0.142).applyQuaternion(q).add(P.pos("headx"));
  }

  // ---- his hands: sticks in the right, the left at the bowl; or both at it

  lead(dt) {
    const { hands } = this;
    const name = this.k.walker.act?.name;
    if (name === "ramen_drink") return this.lift(dt);
    if (name === "ramen_wait") {
      // with nothing to do they lie around the warm bowl
      this.atBowl("l", 1, dt);
      this.atBowl("r", -1, dt);
      return;
    }
    if (name !== "ramen_eat") return;
    const { u } = this;
    // 0: in the bowl, 1: at his mouth
    const q =
      u < 3 || this.eats?.in
        ? soft((u - EAT.up[0]) / (EAT.up[1] - EAT.up[0])) *
          (1 - soft((u - EAT.down) / 0.7))
        : 0;
    this.q = this.eats ? q : 0;
    const high = this.soup.position.y;
    const stir = (1 - this.q) * (this.eats ? 1 : 0.35);
    const dip = new V(
      0.012 + 0.012 * stir * Math.sin(this.t * 3.1),
      BOWL.y + high - 0.008 + 0.01 * stir * Math.sin(this.t * 4.3),
      BOWL.z - 0.008 + 0.01 * stir * Math.cos(this.t * 3.1),
    );
    const mouth = this.mouth().add(new V(-0.004, 0.002, 0.014));
    const tips = dip.lerp(mouth, this.q);
    tips.y += 0.035 * Math.sin(Math.PI * this.q);
    tips.z += 0.03 * Math.sin(Math.PI * this.q);
    this.tips = tips;
    const way = new V(
      mix(0.4, 0.8, this.q),
      mix(-0.8, 0.16, this.q),
      mix(0.26, -0.46, this.q),
    ).normalize();
    const turn = new Q().setFromUnitVectors(new V(0, 0, 1), way);
    const spot = tips.clone().addScaledVector(way, -GRASP);
    const { at, shape } = this.edge;
    const wish = turned(
      [mix(0.5, 0.86, this.q), mix(-0.5, 0.12, this.q), mix(0.7, -0.1, this.q)],
      [
        mix(0.6, 0.2, this.q),
        mix(-0.76, -0.55, this.q),
        mix(-0.2, -0.8, this.q),
      ],
    );
    const from = hands.P.pos("arm_stretchr");
    const best = hands.eased("r", from, spot, at, wish, 38);
    this.easy ??= best;
    this.easy.slerp(best, 1 - Math.exp(-dt * 9));
    hands.reach(
      "r",
      spot.clone().sub(at.clone().applyQuaternion(this.easy)),
      this.easy,
      dt,
    );
    hands.fingers("r", shape);
    // two sticks that meet at their tips when they hold something
    const gap = this.eats && (u < 3 || this.eats.in) ? 0.0035 : 0.011;
    const across = new V(0, 1, 0).cross(way).normalize();
    this.sticks.forEach((o, i) => {
      const s = i ? 1 : -1;
      const tip = tips
        .clone()
        .addScaledVector(across, s * gap * 0.5)
        .addScaledVector(way, 0.012);
      const end = spot.clone().addScaledVector(across, s * 0.0045);
      const w = tip.clone().sub(end).normalize();
      this.put(o, tip, turn.clone().setFromUnitVectors(new V(0, 0, 1), w));
    });
    this.atBowl("l", 1, dt);
    this.put(this.dish, BOWL, ID);
  }

  // a hand at the side of the bowl on the counter
  atBowl(s, o, dt, c = BOWL, tilt = ID) {
    const { hands } = this;
    // tipped, it turns a little between his palms
    const held = new Q().slerp(tilt, 0.45);
    const low = 0.05 - 0.016 * Math.abs(tilt.x);
    const side = new V(o * 0.098, low, 0.004).applyQuaternion(tilt).add(c);
    const q = turned(
      new V(-o * 0.42, -0.02, 0.9).applyQuaternion(held).toArray(),
      new V(-o * 0.9, 0.1, -0.4).applyQuaternion(held).toArray(),
    );
    const palm = new V(0, 0.07, -0.02).applyQuaternion(q);
    hands.reach(s, side.sub(palm), q, dt);
    const back = tilt.clone().invert();
    const v = new V();
    hands.wrap(
      s,
      (p) => {
        v.copy(p).sub(c).applyQuaternion(back);
        const r = clamp(0.05 + (v.y - 0.012) * 0.72, 0.05, 0.106);
        return Math.hypot(v.x, v.z) - r;
      },
      { least: [4, 6, 4], most: [50, 58, 34] },
    );
    hands.thumb(s, [6, 16, 12, 4, 24]);
  }

  // the bowl goes to his mouth, and is tipped
  lift(dt) {
    const { t } = this.drinks ?? { t: 9 };
    const k = soft((t - 0.3) / 0.85) * (1 - soft((t - 2.65) / 0.8));
    const tip = soft((t - 1.05) / 0.45) * (1 - soft((t - 2.45) / 0.3));
    const mouth = this.mouth();
    const tilt = new Q().setFromAxisAngle(new V(1, 0, 0), -0.95 * tip * k);
    // its near rim lies on his lip
    const rim = new V(0, HIGH, -RIM).applyQuaternion(tilt);
    const up = mouth
      .clone()
      .sub(rim)
      .add(new V(0, -0.006, 0.006));
    const c = BOWL.clone().lerp(up, k);
    c.z += 0.03 * Math.sin(Math.PI * k) * (1 - tip);
    this.put(this.dish, c, tilt);
    this.atBowl("l", 1, dt, c, tilt);
    this.atBowl("r", -1, dt, c, tilt);
  }

  put(o, p, q) {
    o.matrix
      .compose(this.k.mover.p, this.facing, ONE)
      .multiply(new M4().compose(p, q, ONE));
    o.matrixWorldNeedsUpdate = true;
  }

  // the noodles he has between his sticks
  lay3() {
    const { eats } = this;
    const { u } = this;
    const on =
      !!eats && (u < 3 || eats.in) && u > 0.35 && u < EAT.slurp[1] + 0.1;
    this.strands.visible = on;
    if (!this.dish.visible) return;
    if (this.phase !== "eat" && !this.drinks) this.put(this.dish, BOWL, ID);
    if (!on || !this.tips) return;
    const { position, normal } = this.strands.geometry.attributes;
    const { camera, mover } = this.k;
    const cam = Hands.own(mover, camera.position);
    const page = (v) => v.applyQuaternion(this.facing).add(mover.p);
    const s = clamp((u - EAT.slurp[0]) / (EAT.slurp[1] - EAT.slurp[0]), 0, 1);
    const grown = soft((u - 0.35) / 0.5);
    const mouth = this.mouth();
    const deep = BOWL.y + this.soup.position.y - 0.012;
    let i = 0;
    for (let n = 0; n < this.count; n++) {
      const a = n * 2.4;
      const spread = 0.0065;
      const top = this.tips
        .clone()
        .add(new V(Math.cos(a) * spread, 0, Math.sin(a) * spread * 0.7));
      if (s > 0) top.lerp(mouth, Math.min(1, s * 3));
      // they hang into the bowl first, then they end in the air, shorter and shorter
      const long = mix(0.2, 0.0, s) * (0.8 + 0.4 * rnd0(n));
      const low = Math.max(deep, top.y - long * grown - 0.004);
      const swing = 0.012 * Math.sin(this.t * 7 + n) * (0.3 + s);
      const foot = new V(
        mix(top.x + swing, BOWL.x + Math.cos(a) * 0.022, low <= deep ? 0.8 : 0),
        low,
        mix(top.z + 0.012, BOWL.z + Math.sin(a) * 0.022, low <= deep ? 0.8 : 0),
      );
      for (let k = 0; k <= this.parts; k++) {
        const w = k / this.parts;
        const p = top.clone().lerp(foot, w);
        p.x += 0.006 * Math.sin(w * 5 + n * 1.7 + this.t * 3) * w;
        p.z += 0.006 * Math.cos(w * 4 + n * 2.3 + this.t * 3.4) * w;
        const to = cam.clone().sub(p).normalize();
        const side = new V(0, 1, 0)
          .cross(to)
          .normalize()
          .multiplyScalar(0.0019);
        for (const o of [-1, 1]) {
          const v = page(p.clone().addScaledVector(side, o));
          position.setXYZ(i, v.x, v.y, v.z);
          const m = to
            .clone()
            .addScaledVector(side, o * 300)
            .applyQuaternion(this.facing)
            .normalize();
          normal.setXYZ(i++, m.x, m.y, m.z);
        }
      }
    }
    position.needsUpdate = normal.needsUpdate = true;
  }

  look() {
    // from behind the counter, over the steam at him; the lane lies behind
    const { eye } = this;
    const { pointer, mover } = this.k;
    const own = (v) => v.applyQuaternion(this.facing).add(mover.p);
    const k = soft(this.near ?? 0);
    const a = -0.36 + 0.42 * (pointer.sx ?? 0);
    pointer.sx += (pointer.x - pointer.sx) * 0.05;
    const far = mix(1.32, 1.12, k);
    eye.p.copy(
      own(
        new V(
          Math.sin(a) * far,
          mix(1.46, 1.42, k) - 0.05 * pointer.y,
          0.1 + Math.cos(a) * far,
        ),
      ),
    );
    eye.to.copy(own(new V(0, mix(1.14, 1.03, k), 0.16)));
    eye.fov = 44;
    this.focus.copy(own(new V(0, 1.12, 0.2)));
    return eye;
  }

  lay() {}
}
const ID = new Q();
const ONE = new V(1, 1, 1);
