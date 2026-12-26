// The wall of the dojo: every machine he has beaten leaves its name there, on
// a small wooden plate that hangs from a nail.
import * as THREE from "three";
import { chosen, NAMES } from "./games/mech.mjs";
import * as S from "./shaders.mjs";

const W = 0.166;
const H = 0.272;
const DEEP = 0.013;
/** Which row is filled first: counted from below. */
const ROWS = [1, 2, 0, 3];

/** The front, the back and four edges of a plate; its nail is at 0. */
function board() {
  const g = new THREE.BoxGeometry(W, H, DEEP);
  g.translate(0, 0.022 - H / 2, 0);
  return g;
}

export class Plates {
  /**
   * @param site   the place
   * @param map    the names, white on black, in two columns of eight
   * @param board  where the first nail is, how far the others are, how many
   */
  constructor(site, map, { at: [x, y, z], dx, dz, n }) {
    this.many = n[0] * n[1];
    this.names = [];
    const g = new THREE.InstancedBufferGeometry();
    const one = board();
    g.index = one.index;
    for (const k in one.attributes) g.setAttribute(k, one.attributes[k]);
    this.a = new THREE.InstancedBufferAttribute(
      new Float32Array(this.many * 4),
      4,
    );
    this.b = new THREE.InstancedBufferAttribute(
      new Float32Array(this.many * 2),
      2,
    );
    g.setAttribute("iA", this.a);
    g.setAttribute("iB", this.b);
    g.instanceCount = 0;
    const mid = site.place(x, y - 0.35, z + 0.6);
    this.mesh = site.add(
      g,
      site.material(S.plateV, S.plateF, {
        ...site.light.still(mid.x, mid.y, mid.z, 0),
        map: { value: map },
        gain: { value: 2.1 },
      }),
      { layer: 1 },
    );
    // the first row hangs where he looks, and each begins on the left
    this.spot = (i) =>
      site.place(
        x - ((n[0] - 1) / 2) * dx + (i % n[0]) * dx,
        y + 0.011,
        z + ROWS[Math.floor(i / n[0])] * dz + 0.235,
      );
  }

  /** One more name. When the wall is full, the oldest makes room. */
  hang(seed) {
    const { name } = chosen(seed);
    this.names.push(NAMES.findIndex(([n]) => n === name));
    const all = this.names.slice(-this.many);
    all.forEach((k, i) => {
      const p = this.spot(i);
      const own = Math.sin((i + 1) * 12.9898 + k * 4.1) * 43758.5453;
      const r = own - Math.floor(own);
      // none hangs quite straight
      this.a.setXYZW(i, p.x, p.y, p.z, (r - 0.5) * 0.07);
      this.b.setXY(i, k, r);
    });
    this.a.needsUpdate = this.b.needsUpdate = true;
    this.mesh.geometry.instanceCount = all.length;
  }
}
