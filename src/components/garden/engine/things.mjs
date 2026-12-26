// What stands about in the garden to be played with, and the light on it.
import * as THREE from "three";
import { haft, Steel } from "./games/blade.mjs";
import { Clay } from "./games/clay.mjs";
import { Facets } from "./games/facets.mjs";
import { SUN_COLOR } from "./him.mjs";
import * as S from "./shaders.mjs";
import { Shapes } from "./shapes.mjs";

const { Vector3: V, Matrix4: M4 } = THREE;

/**
 * A material for something live, in the light of one place.
 * @param p  that place, in the page's axes
 * @param o  gain, glow, shine (0 is dull; how much of a corner is metal is in
 *           its colour), vertex: another vertex shader
 */
export function live(
  world,
  light,
  p,
  { gain = 1, glow = 0, shine = 0, vertex = S.liveV, ...more } = {},
) {
  return world.material(vertex, S.liveF, {
    ...light.still(p.x, p.y, p.z),
    sunC: { value: new V(...SUN_COLOR).multiplyScalar(7.5 / Math.PI) },
    gain: { value: gain },
    glow: { value: glow },
    shine: { value: shine },
    ...more,
  });
}

/** From a place in Blender axes to the page's. */
export const at = (x, y, z) => new V(x, z, -y);

const BAMBOO = [0.36, 0.23, 0.085];
const NODE = [0.2, 0.115, 0.04];
const CORD = [0.035, 0.012, 0.01];
const WOOD = [0.115, 0.07, 0.038];
const DARK = [0.05, 0.03, 0.02];

export const ROD = { long: 2.75, thick: 0.0135, thin: 0.0042 };
/** A bamboo rod as rings along x from its lower end: [x, radius, colour]. */
export function rodLine(parts = 16) {
  const line = [];
  for (let j = 0; j <= parts; j++) {
    const u = j / parts;
    const x = u * ROD.long;
    const r = ROD.thick + (ROD.thin - ROD.thick) * u ** 0.8;
    line.push([x, r, x < 0.36 ? CORD : BAMBOO]);
    if (j > 2 && j < parts && j % 2) {
      line.push([x + 0.004, r * 1.22, NODE], [x + 0.012, r, NODE]);
    }
  }
  return line;
}

/** The rod on its rest and a bucket, where the pond can be fished. */
function pond(world, light, ground) {
  const [x, y] = [2.16, -4.42];
  const h = ground.height(x, -y);
  const place = at(x, y, h);
  const group = new THREE.Group();
  const material = live(world, light, place.clone().setY(h + 0.5), {
    shine: 0.35,
  });
  const add = (g) => {
    const m = new THREE.Mesh(g, material);
    m.layers.set(1);
    group.add(m);
    return m;
  };
  const s = new Shapes();
  // a forked stick
  s.at(new M4().makeTranslation(place.x, place.y - 0.05, place.z));
  s.turn(
    [
      [0.016, 0],
      [0.014, 0.5],
    ],
    7,
    WOOD,
    { closed: true },
  );
  for (const k of [1, -1]) {
    s.at(
      new M4()
        .makeTranslation(place.x, place.y + 0.43, place.z)
        .multiply(new M4().makeRotationZ(0.5 * k)),
    );
    s.turn(
      [
        [0.011, 0],
        [0.008, 0.13],
      ],
      6,
      WOOD,
      { closed: true },
    );
  }
  // the bucket: staves, two hoops, and water in it
  const b = at(x + 0.42, y - 0.12, ground.height(x + 0.42, -(y - 0.12)));
  s.at(new M4().makeTranslation(b.x, b.y, b.z));
  const R = 0.125;
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    s.at(
      new M4()
        .makeTranslation(b.x, b.y + 0.115, b.z)
        .multiply(new M4().makeRotationY(a))
        .multiply(new M4().makeTranslation(0, 0, R))
        .multiply(new M4().makeRotationX(0.07)),
    );
    const tone = 0.8 + ((k * 0.618) % 1) * 0.5;
    s.box(
      [0, 0, 0],
      [0.057, 0.23, 0.014],
      WOOD.map((c) => c * 1.5 * tone),
    );
  }
  s.at(new M4().makeTranslation(b.x, b.y, b.z));
  for (const [r, y0] of [
    [R + 0.006, 0.05],
    [R + 0.016, 0.17],
  ])
    s.turn(
      [
        [r, y0],
        [r + 0.004, y0 + 0.006],
        [r + 0.004, y0 + 0.02],
        [r, y0 + 0.026],
      ],
      20,
      DARK,
    );
  s.turn(
    [
      [0, 0.16],
      [R, 0.16],
    ],
    16,
    [0.012, 0.02, 0.022, 0.9],
  );
  add(s.done());
  // the rod, over the fork and out over the water
  const from = at(
    x + 0.12,
    y - 0.62,
    ground.height(x + 0.12, -(y - 0.62)) + 0.03,
  );
  const over = place.clone().add(new V(0, 0.5, 0));
  const r = new Shapes();
  r.at(
    new M4()
      .makeTranslation(from.x, from.y, from.z)
      .multiply(
        new M4().makeRotationFromQuaternion(
          new THREE.Quaternion().setFromUnitVectors(
            new V(0, 1, 0),
            over.clone().sub(from).normalize(),
          ),
        ),
      ),
  );
  r.turn(
    rodLine().map(([u, w, c]) => [w, u, c]),
    7,
    BAMBOO,
    { closed: true },
  );
  const rod = add(r.done());
  ground.posts.push(
    { x: b.x, z: b.z, r: 0.17, on: true },
    { x: place.x, z: place.z, r: 0.06, on: true },
  );
  return {
    id: "pond",
    group,
    at: place.clone().add(new V(-0.3, 0.55, 0.05)),
    top: place.clone().add(new V(0, 0.98, 0)),
    reach: 1.05,
    /** While he plays, the rod is in his hands. */
    taken: (on) => (rod.visible = !on),
  };
}

/** From the workshop's own axes (z from its floor) to the page's. */
export function inShop({ at: [x0, y0, z0], turn, floor }, x, y, z = 0) {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  return new V(x0 + x * c - y * s, z0 + floor + z, -(y0 + x * s + y * c));
}

/** The pegs on the workshop's wall: the last three blades hang there. */
export class Rack {
  constructor(world, light, shop, seeds = []) {
    Object.assign(this, { world, light, shop });
    this.group = new THREE.Group();
    world.scene.add(this.group);
    this.n = 0;
    this.hung = [];
    for (const s of seeds.slice(-3)) this.add(s);
  }

  add(seed) {
    const { world, light, shop } = this;
    const i = this.n++ % 3;
    this.hung[i]?.steel.dispose();
    this.hung[i]?.o.removeFromParent();
    const at = inShop(shop, 3.465, -0.555, 1.27 + 0.2 * i);
    const steel = new Steel(world, light, at);
    steel.set(1);
    steel.u.done.value = 1;
    steel.u.seed.value = (seed % 97) / 7;
    const o = new THREE.Group();
    this.wood ??= live(world, light, at, { shine: 0.12 });
    this.haft ??= haft(Facets);
    const h = new THREE.Mesh(this.haft, this.wood);
    h.layers.set(1);
    o.add(steel.mesh, h);
    o.position.copy(at);
    // along the wall, its edge up
    const x = inShop(shop, 0, 1).sub(inShop(shop, 0, 0));
    const y = new V(0, -1, 0);
    o.quaternion.setFromRotationMatrix(
      new M4().makeBasis(x, y, x.clone().cross(y)),
    );
    this.group.add(o);
    this.hung[i] = { o, steel };
  }

  dispose() {
    for (const h of this.hung) h?.steel.dispose();
    this.haft?.dispose();
    this.wood?.dispose();
    this.group.removeFromParent();
  }
}

/** The top board of the shelf by the wheel: the last six pots stand on it. */
export class Shelf {
  constructor(world, light, shop, pots = []) {
    Object.assign(this, { world, light, shop });
    this.n = 0;
    this.all = [];
    for (const p of pots.slice(-6)) this.add(p);
  }

  add({ r, h, g }) {
    const { world, light, shop } = this;
    const i = this.n++ % 6;
    const was = this.all[i];
    was?.mesh.removeFromParent();
    was?.dispose();
    const at = inShop(shop, 3.43, -2.37 + i * 0.168, 1.3555);
    const pot = new Clay(world, light, at.clone().setY(at.y + 0.1));
    pot.set({ r: r.map((v) => v / 1e4), h: h / 1e4 });
    pot.glaze(g);
    pot.u.fired.value = 1;
    pot.u.wet.value = 0;
    pot.mesh.position.copy(at);
    // as wide as its place allows
    pot.mesh.scale.setScalar(
      Math.min(0.8, 0.078 / Math.max(...r.map((v) => v / 1e4))),
    );
    pot.mesh.rotation.y = i * 2.1;
    world.scene.add(pot.mesh);
    this.all[i] = pot;
  }

  dispose() {
    for (const p of this.all) p?.dispose();
  }
}

const PAULOWNIA = [0.17, 0.088, 0.042];
const KOTO = {
  long: 1.62,
  wide: 0.25,
  foot: 0.045,
  thick: 0.075,
  high: 0.205,
  gap: 0.0195,
};

/** A koto at the edge of the porch, between two of its posts. */
function koto(world, light, ground) {
  // along the porch, and from its edge to the wall
  const [ux, uy] = [Math.cos(-0.349), Math.sin(-0.349)];
  const mid = [-0.35, 5.09];
  const h = ground.height(mid[0], -mid[1]);
  const back = 0.52;
  // his own axes: x to his left, z the way he looks, into the garden
  const place = (x, y, z) =>
    at(
      mid[0] + ux * x - uy * (back - z),
      mid[1] + uy * x + ux * (back - z),
      h + y,
    );
  const o = place(0, 0, 0);
  const ahead = place(0, 0, 1).sub(o);
  const yaw = Math.atan2(ahead.x, ahead.z);
  const group = new THREE.Group();
  group.position.copy(place(0, 0, back));
  group.rotation.y = yaw;
  const material = live(world, light, place(0, 0.3, back), { shine: 0.35 });
  const add = (g, m = material) => {
    const x = new THREE.Mesh(g, m);
    x.layers.set(1);
    x.frustumCulled = false;
    group.add(x);
    return x;
  };
  const f = new Facets();
  const { long, wide, foot, thick, high, gap } = KOTO;
  const L = long / 2;
  // the body: a long shell, its back arched across and a little along
  const ring = (x) => {
    const u = (x / L) * 0.5 + 0.5;
    const up = foot + 0.012 * Math.sin(Math.PI * u);
    return [-1, -0.6, 0, 0.6, 1].map(
      (k) => new V(x, up + thick + 0.022 * (1 - k * k), (k * wide) / 2),
    );
  };
  const parts = 10;
  for (let i = 0; i < parts; i++) {
    const a = ring(-L + (i / parts) * long);
    const b = ring(-L + ((i + 1) / parts) * long);
    const end = i === 0 || i === parts - 1;
    const c = end
      ? [0.24, 0.022, 0.018]
      : PAULOWNIA.map((v) => v * (1 + 0.05 * Math.sin(i * 2.7)));
    for (let k = 0; k < 4; k++) f.quad(a[k], a[k + 1], b[k + 1], b[k], c);
    const low = (p) => p.clone().setY(p.y - thick);
    const edge = [0.075, 0.04, 0.022];
    f.quad(a[4], low(a[4]), low(b[4]), b[4], edge);
    f.quad(low(a[0]), a[0], b[0], low(b[0]), edge);
    if (i === 0) f.quad(a[0], low(a[0]), low(a[4]), a[4], c);
    if (i === parts - 1) f.quad(low(b[0]), b[0], b[4], low(b[4]), c);
  }
  for (const s of [1, -1]) {
    // its feet, and the bars the strings run over
    f.plate(
      [s * (L - 0.17), foot / 2 + 0.002, 0],
      [0.05, foot, wide * 0.82],
      PAULOWNIA,
      { bevel: 0.008 },
    );
    f.plate(
      [s * (L - 0.11), foot + thick + 0.03, 0],
      [0.014, 0.035, wide * 0.98],
      [0.42, 0.33, 0.18],
      { bevel: 0.004 },
    );
  }
  // the bridges: one for each string, in a slanting row
  const line = (s) => -((s - 6) * gap);
  const bridge = (s) => 0.3 - s * 0.052;
  for (let s = 0; s < 13; s++) {
    const [x, z] = [bridge(s), line(s)];
    const y = foot + thick + 0.028;
    f.plate([x, y + 0.021, z], [0.006, 0.052, 0.022], [0.78, 0.74, 0.64], {
      bevel: 0.002,
      taper: [0.7, 0.25],
    });
  }
  add(f.done());
  // thirteen strings, as flat bands that widen while they sound
  const many = 24;
  const pos = [];
  const own = [];
  const index = [];
  const run = L - 0.1;
  for (let s = 0; s < 13; s++)
    for (let i = 0; i <= many; i++) {
      const u = i / many;
      const x = -run + 2 * run * u;
      const top = high - foot * 0;
      const up = top - (0.028 * Math.abs(x - bridge(s))) / run;
      for (const e of [-1, 1]) {
        pos.push(x, up, line(s));
        own.push(s, u, e);
      }
      if (i < many) {
        const o_ = (s * (many + 1) + i) * 2;
        index.push(o_, o_ + 1, o_ + 3, o_, o_ + 3, o_ + 2);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("iS", new THREE.Float32BufferAttribute(own, 3));
  g.setIndex(index);
  const amp = { value: new Array(13).fill(0) };
  const due = { value: -1 };
  add(
    g,
    world.material(S.stringV, S.stringF, {
      amp,
      due,
      lit_: { value: new V(0.85, 0.8, 0.75) },
    }),
  );
  // nobody walks through it
  for (let k = -3; k <= 3; k++) {
    const p = place(k * 0.24, 0, back);
    ground.posts.push({ x: p.x, z: p.z, r: 0.13, on: true });
  }
  return {
    id: "koto",
    group,
    at: place(0, 0.6, 0.1),
    top: place(0, 0.62, back),
    reach: 1.15,
    spot: {
      him: o,
      yaw,
      place,
      /** A point on a string (0 is the furthest from him), so far to his right. */
      string: (s, right) => place(-right - 0.28, high + 0.004, back + line(s)),
      /** The string itself there, so far to his left. */
      at: (s, left) =>
        place(
          left,
          high - (0.028 * Math.abs(left - bridge(s))) / run,
          back + line(s),
        ),
    },
    /** The one that should come next glows; -1 for none. */
    next: (s) => (due.value = s),
    /** One of them sounds. */
    sound: (s) => (amp.value[s] = 1),
    update(dt) {
      for (let s = 0; s < 13; s++) amp.value[s] *= Math.exp(-dt * 3.1);
    },
  };
}

/** The wheel itself is part of the workshop; nobody climbs onto it. */
function wheel(ground, shop) {
  const { x, z } = inShop(shop, 2.6, -1.78);
  ground.posts.push({ x, z, r: 0.48, on: true });
  return {
    id: "pot",
    group: new THREE.Group(),
    at: inShop(shop, 2.5, -1.5, 0.7),
    top: inShop(shop, 2.6, -1.8, 0.95),
    reach: 1.25,
  };
}

/** The fire, the anvil and the tub: all of that is there already. */
function smithy(world, shop) {
  const { x, y, z } = inShop(shop, -2.72, 1.94, 0.84);
  world.u.hearth.value.set(x, y, z, 0);
  world.u.hearthTo.value.set(Math.cos(shop.turn), -Math.sin(shop.turn));
  return {
    id: "forge",
    group: new THREE.Group(),
    at: inShop(shop, -1.85, 0.9, 1),
    top: inShop(shop, -1.85, 0.9, 1.5),
    reach: 1.35,
  };
}

/** Everything there is to play with, as it stands. */
export function things(world, light, ground, shop) {
  const list = [
    pond(world, light, ground),
    smithy(world, shop),
    wheel(ground, shop),
    koto(world, light, ground),
  ];
  for (const t of list) world.scene.add(t.group);
  return list;
}
