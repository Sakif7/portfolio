// The masks that hang at their stall in the festival street. The one he looks
// at comes forward.
import * as THREE from "three";
import { MASKS, plainShape, RED } from "./masks.mjs";
import { rackF, rackV } from "./street-shaders.mjs";

const { Vector3: V, Matrix4: M4, Euler } = THREE;
/** Which one hangs where: from the left, the lowest row first. */
const ORDER = [0, 2, 5, 4, 7, 1, 6, 3];
/** How many hang in one row; those with a number over a hundred lie before them. */
const ROW = 7;
/** The middle of one, in its own numbers, and how large it is. */
const MID = new V(0, 0.79, 0.085);
const LARGE = 1.22;
const LEAN = 0.17;

export class MaskRack {
  /**
   * @param site   the street
   * @param stock  the people's shapes, with the masks among them
   * @param masks  where they are: [x, y, z, turned by, number]
   */
  constructor(site, stock, masks) {
    this.list = masks.map(([x, y, z, roll, n]) => {
      const flat = n >= 100;
      const [i, j] = flat ? [n - 100, 3] : [n % ROW, Math.floor(n / ROW)];
      return {
        kind: MASKS[ORDER[(i + j * 3) % ORDER.length]],
        at: new V(x, flat ? z - 0.025 : z, -y),
        turn: new Euler(flat ? -1.1 : -LEAN, Math.PI / 2, roll, "YXZ"),
        flat,
        i,
        j,
      };
    });
    let six = null;
    const shapes = {};
    const at = { p: [], n: [], uv: [], l: [], c: [], k: [] };
    const index = [];
    const v = new V();
    const put = (k, p, n, uv) => {
      at.p.push(p.x, p.y, p.z);
      at.n.push(n.x, n.y, n.z);
      at.uv.push(...uv);
      const q = [n.x * n.x, n.y * n.y, n.z * n.z];
      v.set(0, 0, 0);
      [n.x, n.y, n.z].forEach((w, d) =>
        v.addScaledVector(six[d * 2 + (w < 0 ? 1 : 0)], q[d]),
      );
      at.l.push(v.x, v.y, v.z);
      const { at: c } = this.list[k];
      at.c.push(c.x, c.y, c.z);
      at.k.push(k);
      return at.k.length - 1;
    };
    const p = new V();
    const n = new V();
    this.list.forEach((m, k) => {
      // the light at the stall's counter, where its keeper stands
      six = site.sixAt("rack", k, m.at.x + (m.flat ? 0.2 : 0.42), m.at.z);
      const g = (shapes[m.kind] ??= plainShape(stock, `m_${m.kind}`));
      const way = new M4()
        .makeTranslation(m.at)
        .multiply(new M4().makeRotationFromEuler(m.turn))
        .multiply(new M4().makeScale(LARGE, LARGE, LARGE))
        .multiply(new M4().makeTranslation(MID.clone().negate()));
      const { position, normal, uv } = g.attributes;
      const first = at.k.length;
      for (let i = 0; i < position.count; i++)
        put(
          k,
          p.fromBufferAttribute(position, i).applyMatrix4(way),
          n.fromBufferAttribute(normal, i).transformDirection(way),
          [uv.getX(i), uv.getY(i)],
        );
      for (let i = 0; i < g.index.count; i++)
        index.push(first + g.index.getX(i));
      if (m.flat) return;
      // two cords from its sides up to the bar it hangs on
      for (const side of [-1, 1]) {
        const a = new V(side * 0.078, 0.815, 0.055).applyMatrix4(way);
        const b = m.at.clone().add(new V(-0.02, 0.185, -side * 0.012));
        n.set(1, 0, 0);
        const w = 0.0024;
        const four = [
          [a, -w],
          [a, w],
          [b, w],
          [b, -w],
        ].map(([o, d]) => put(k, p.copy(o).setZ(o.z + d), n, RED));
        index.push(four[0], four[1], four[2], four[0], four[2], four[3]);
      }
    });
    for (const g of Object.values(shapes)) g.dispose();
    const g = new THREE.BufferGeometry();
    const set = (key, data, size) =>
      g.setAttribute(key, new THREE.Float32BufferAttribute(data, size));
    set("position", at.p, 3);
    set("normal", at.n, 3);
    set("uv", at.uv, 2);
    set("aL", at.l, 3);
    set("aC", at.c, 3);
    set("aK", at.k, 1);
    g.setIndex(index);
    /** How far each one has come forward, 0 to 1; 2: it's not there. */
    this.out = new Float32Array(this.list.length);
    this.mesh = new THREE.Mesh(
      g,
      site.material(
        rackV,
        rackF,
        { paint: { value: stock.paint }, moved: { value: this.out } },
        {
          side: THREE.DoubleSide,
          defines: { ...site.look.defines, MANY: this.list.length },
        },
      ),
    );
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    site.live.add(this.mesh);
    /** The number of the one that comes forward, and of the one that's gone. */
    this.pick = null;
    this.gone = null;
  }

  update(dt) {
    const k = 1 - Math.exp(-dt * 11);
    this.out.forEach((o, i) => {
      if (i === this.gone) this.out[i] = 2;
      else {
        const from = o > 1 ? 0 : o;
        this.out[i] = from + ((i === this.pick ? 1 : 0) - from) * k;
      }
    });
  }
}
