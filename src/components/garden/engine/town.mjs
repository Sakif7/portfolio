// The town round the festival street, for someone who flies over it. From the
// lane one sees only the fronts of two rows of houses; from above there are
// roofs, alleys, gardens, a bath house, a watch tower and the red bridge. They
// are plain shapes: their colours come from pictures taken straight down, and
// one of every wall.
import * as THREE from "three";
import { Columns } from "./outside.mjs";
import * as P from "./street-shaders.mjs";

const { Vector3: V, Matrix4: M4 } = THREE;
/** The brightest there is in each picture: see pack in the workshop. */
export const BRIGHT = { ground: 0.5, walls: 3, far: 2 };
const WALL = 2;
/** The cherry tree in the corner of the square stands in the town again and again; there it stands here. */
const TREE = [-14.9, -9.6, -0.2];
/** So many of its blossoms are enough from afar. */
const BLOSSOMS = 3400;
/** The light on them. */
const DUSK = [0.034, 0.023, 0.03];

/** Reads the shapes: columns of numbers, each the step from the one before. */
export function read(buffer) {
  const [n, faces, lamps, trees] = new Uint32Array(buffer, 0, 4);
  const c = new Columns(buffer.slice(16));
  const [x, y, z] = [0, 1, 2].map(() => c.next(n, 100));
  const kind = c.next(n);
  const [u, v] = [0, 1].map(() => c.next(n, 1));
  const f = [0, 1, 2].map(() => c.next(faces));
  const at = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    at[i * 3] = x[i];
    at[i * 3 + 1] = z[i];
    at[i * 3 + 2] = -y[i];
    const by = kind[i] === WALL ? 32000 : 100;
    uv[i * 2] = u[i] / by;
    uv[i * 2 + 1] = v[i] / by;
  }
  const index = new Uint16Array(faces * 3);
  for (let i = 0; i < faces; i++)
    for (let k = 0; k < 3; k++) index[i * 3 + k] = f[k][i];
  const rows = (many, by) => {
    const list = by.map((s) => c.next(many, s));
    return Array.from({ length: many }, (_, i) => list.map((l) => l[i]));
  };
  return {
    at,
    uv,
    kind: Uint8Array.from(kind),
    index,
    lamps: rows(lamps, [100, 100, 100, 1000, 1000, 1]),
    trees: rows(trees, [100, 100, 100, 10, 1000]),
  };
}

export class Town {
  /**
   * @param street    the place it belongs to
   * @param buffer    its shapes
   * @param pictures  { near, top, walls, far }
   */
  constructor(street, buffer, pictures) {
    this.street = street;
    this.pictures = pictures;
    const shapes = read(buffer);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(shapes.at, 3));
    g.setAttribute("kind", new THREE.BufferAttribute(shapes.kind, 1));
    g.setAttribute("uv", new THREE.BufferAttribute(shapes.uv, 2));
    g.setIndex(new THREE.BufferAttribute(shapes.index, 1));
    this.mesh = new THREE.Mesh(
      g,
      street.material(
        P.overV,
        P.overF,
        {
          near: { value: pictures.near },
          top: { value: pictures.top },
          walls: { value: pictures.walls },
          // for the river
          overMap: { value: pictures.far },
          air: { value: street.pictures.sky },
          airM: { value: street.meta.air },
          view: { value: new THREE.Vector2(...street.meta.pano) },
        },
        { side: THREE.FrontSide },
      ),
    );
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    // drawn after the street, most of which stands before it; and not in its wet stones
    this.mesh.renderOrder = 3;
    this.mesh.layers.set(1);
    street.live.add(this.mesh);
    this.parts = [
      this.mesh,
      this.lights(shapes.lamps),
      ...this.grow(shapes.trees),
    ];
    // the picture of what lies beyond, taken from up there
    const { uniforms } = street.dome.material;
    uniforms.overMap.value = pictures.far;
    this.see(0);
  }

  /** Paper lanterns along the ways and before the doors. */
  lights(lamps) {
    const { shape, material } = this.street.lantern;
    const iP = lamps.flatMap(([x, y, z, r]) => [x, z, -y, r]);
    const iK = lamps.flatMap(([, , , , h, kind], i) => [
      h,
      kind,
      (i * 0.618) % 1,
      0,
    ]);
    return this.street.many(
      shape,
      material,
      { iP: [iP, 4], iK: [iK, 4] },
      lamps.length,
      1,
    );
  }

  /** The same tree in many gardens, turned and larger or smaller. */
  grow(trees) {
    const { street } = this;
    const crown = street.crowns?.far0;
    if (!crown) return [];
    const g = new THREE.InstancedBufferGeometry();
    g.index = crown.geometry.index;
    for (const key in crown.geometry.attributes)
      g.setAttribute(key, crown.geometry.attributes[key]);
    g.instanceCount = Math.min(BLOSSOMS, crown.geometry.instanceCount);
    // that one stands beside a lantern, these don't: only a little of its light
    const { array } = crown.geometry.attributes.iC;
    const pale = array.map(
      (v, i) => DUSK[i % 3] * (0.7 + 0.6 * ((i * 0.0381966) % 1)) + 0.22 * v,
    );
    g.setAttribute("iC", new THREE.InstancedBufferAttribute(pale, 3));
    this.crown = g;
    return trees.map(([x, y, z, deg, s]) => {
      const o = new THREE.Mesh(g, crown.material);
      o.matrixAutoUpdate = false;
      o.matrix
        .makeTranslation(x, y, z)
        .multiply(new M4().makeRotationZ((deg * Math.PI) / 180))
        .multiply(new M4().makeScale(s, s, s))
        .multiply(new M4().makeTranslation(...new V(...TREE).negate()));
      o.frustumCulled = false;
      o.layers.set(1);
      street.group.add(o);
      return o;
    });
  }

  /** How far the lens is out of the lane, in the alleys behind its houses. */
  beside({ x, z }) {
    return Math.max(Math.abs(x) - 11, z - 14, -55 - z);
  }

  /** high: how far one is up there, 0 to 1. */
  see(high) {
    for (const o of this.parts) o.visible = high > 0;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.crown?.dispose();
    for (const t of Object.values(this.pictures)) t.dispose();
  }
}
