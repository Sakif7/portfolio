// What stands about in the garden to be played with, and the light on it.
import * as THREE from "three";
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

/** Everything there is to play with, as it stands. */
export function things(world, light, ground) {
  const list = [pond(world, light, ground)];
  for (const t of list) world.scene.add(t.group);
  return list;
}
