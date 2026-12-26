// What he has brought home from the festival: goldfish in his pond, and what
// he won with the cork gun, on two boards over the shelf with the pots.
import * as THREE from "three";
import { Shoal } from "./goldfish.mjs";
import { PRIZES } from "./prizes.mjs";
import * as S from "./shaders.mjs";
import { Shapes } from "./shapes.mjs";
import { fishV } from "./street-shaders.mjs";
import { inShop, live } from "./things.mjs";

const { Vector3: V, Matrix4: M4 } = THREE;

/** The open water between the lilies: its middle and how far it goes. */
const POND = { x: -0.25, y: -1.95, wide: 1.95, deep: 0.95 };
/** For how many there is room. */
const MOST = 14;
/** The boards on the wall: their height, what stands there and how large. */
const NAMES = Object.keys(PRIZES);
const BOARDS = [
  { z: 1.71, names: NAMES.slice(0, 7), k: 0.88 },
  { z: 2.03, names: NAMES.slice(7), k: 0.66 },
];
/** Along the wall, in the workshop's axes. */
const WALL = { x: 3.45, from: -2.48, to: -1.42, deep: 0.17 };
const WOOD = [0.17, 0.088, 0.042];
const DARK = [0.06, 0.034, 0.02];

/** They have grown since, and the pond makes them slow. */
export class HomeFish extends Shoal {
  constructor(world, kinds = []) {
    super(
      {
        mid: new V(POND.x, 0, -POND.y),
        half: { x: POND.wide, z: POND.deep },
        round: true,
        water: -0.15,
        floor: -0.3,
        size: [0.13, 0.19],
        brisk: 1.7,
      },
      kinds.slice(-MOST),
      MOST * 2,
    );
    const six = Array.from({ length: 6 }, () => new V(1, 1, 1));
    const mesh = this.draw(
      world.material(
        fishV,
        S.homeF,
        {
          six: { value: six },
          // the pond's own water lies over them
          top: { value: -9 },
          gain: { value: world.gain.koi * 0.85 },
        },
        { side: THREE.DoubleSide },
      ),
    );
    mesh.layers.set(1);
    world.scene.add(mesh);
    this.update(0);
  }

  /** Those he has just brought. The oldest make room. */
  add(kinds) {
    this.fish.push(...kinds.map((k) => this.one(k)));
    this.fish.splice(0, this.fish.length - MOST);
    this.shape.instanceCount = this.fish.length;
    this.update(0);
  }
}

/** Two boards on the workshop's wall. Each kind stands there once. */
export class Board {
  constructor(world, light, shop, names = []) {
    Object.assign(this, { world, light, shop });
    this.group = new THREE.Group();
    world.scene.add(this.group);
    this.all = new Map();
    // the wall's own axes: x along it to the south, z out of it, into the room
    const o = inShop(shop, WALL.x, 0, 0);
    const z = inShop(shop, WALL.x - 1, 0, 0).sub(o);
    const y = new V(0, 1, 0);
    this.group.position.copy(o);
    this.group.quaternion.setFromRotationMatrix(
      new M4().makeBasis(y.clone().cross(z), y, z),
    );
    for (const n of names) this.add(n);
  }

  /** The boards themselves; they come with the first thing. */
  build() {
    const s = new Shapes();
    const { from, to, deep } = WALL;
    for (const { z } of BOARDS) {
      s.box(
        [-(from + to) / 2, z - 0.011, deep / 2],
        [to - from, 0.022, deep],
        WOOD,
      );
      for (const x of [-from - 0.12, -to + 0.12]) {
        s.box([x, z - 0.077, 0.011], [0.028, 0.11, 0.022], DARK);
        s.box([x, z - 0.032, deep * 0.42], [0.024, 0.02, deep * 0.8], DARK);
      }
    }
    this.show(s.done(), 0.08, inShop(this.shop, WALL.x - 0.2, -1.95, 1.8));
  }

  show(shape, shine, p) {
    const mesh = new THREE.Mesh(
      shape,
      // it hangs on the wall: it need not make way for the camera
      live(this.world, this.light, p, { shine, close: { value: 1 } }),
    );
    mesh.layers.set(1);
    this.group.add(mesh);
    return mesh;
  }

  add(name) {
    const kind = PRIZES[name];
    if (!kind || this.all.has(name)) return;
    if (!this.all.size) this.build();
    // side by side, each with as much of the board as it is wide
    const { z, names, k } = BOARDS.find((b) => b.names.includes(name));
    const wide = (n) => PRIZES[n].size[0] * k;
    const free =
      WALL.to - WALL.from - names.reduce((sum, n) => sum + wide(n), 0);
    const i = names.indexOf(name);
    const x =
      WALL.from +
      names.slice(0, i).reduce((sum, n) => sum + wide(n), 0) +
      wide(name) / 2 +
      (free * (i + 0.5)) / names.length;
    const s = new Shapes();
    kind.make(s, 0);
    const mesh = this.show(
      s.done(),
      kind.shine ?? 0.12,
      inShop(this.shop, WALL.x - 0.12, x, z + 0.1),
    );
    mesh.position.set(-x, z, WALL.deep * 0.48);
    mesh.rotation.y = 0.16 * Math.sin(i * 2.3);
    mesh.scale.setScalar(k);
    this.all.set(name, mesh);
  }

  dispose() {
    for (const m of this.group.children) {
      m.geometry.dispose();
      m.material.dispose();
    }
    this.group.removeFromParent();
  }
}
