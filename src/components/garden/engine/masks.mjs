// A mask of his own, from the festival street: on his face, pushed to the side
// of his head, or put away. He keeps it wherever he goes.
import * as THREE from "three";
import { read, texture } from "./load.mjs";

const { Vector3: V, Matrix4: M4, Quaternion: Q } = THREE;
/** All there are, in the order they have in the picture. */
export const MASKS = [
  "fox",
  "blackfox",
  "oni",
  "ashoni",
  "hannya",
  "crow",
  "noh",
  "machine",
];
/** Where he can have it. */
export const WORN = ["face", "side", "off"];
/** How long the hand needs before the mask moves with it, and until it's there. */
const PULL = [0.4, 0.8];
/** Where the red of its cord is in the picture: the cheek of the red demon. */
export const RED = [(2.5 + 0.497 * 0.62) / 4, 1 - (0.5 - 0.497 * 0.02) / 2];
/** The masks have numbers of their own; this is the way from there to the bone
 * of his head, in metres. */
const HEAD = new M4()
  .makeTranslation(0.0006, -0.6451, -0.0292)
  .scale(new V(1, 1, 1).multiplyScalar(0.92456));
/** Above this are only ears and horns. */
const BROW = 0.895;
/** The middle of a mask on his face. */
export const MIDDLE = new V(0, 0.776, 0.16);
const soft = (x) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
};

/** A shape of the people's, or a mask, as it lies in the file. */
export function shapeOf({ meta, data }, name) {
  const m = meta.mesh[name];
  const g = new THREE.InstancedBufferGeometry();
  const put = (key, Kind, at, size, norm) =>
    g.setAttribute(
      key,
      new THREE.BufferAttribute(new Kind(data, at, m.n * size), size, norm),
    );
  put("aP", Int16Array, m.p, 4, true);
  put("aN", Int8Array, m.nn, 4, true);
  put("aUv", Uint16Array, m.uv, 2, true);
  put("aB", Uint8Array, m.b, 4, false);
  put("aW", Uint8Array, m.w, 4, true);
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(data, m.i, m.ni), 1));
  return g;
}

/**
 * The same as an ordinary geometry: places, normals, where it is in the picture.
 * @param shift  what is added to every place first
 */
export function plainShape(stock, name, shift = new V()) {
  const from = shapeOf(stock, name);
  const { aP, aN, aUv } = from.attributes;
  const n = aP.count;
  const p = new Float32Array(n * 3);
  const f = new Float32Array(n * 3);
  const v = new V();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(aP, i).multiplyScalar(1.6).add(shift);
    v.toArray(p, i * 3);
    v.fromBufferAttribute(aN, i)
      .normalize()
      .toArray(f, i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(f, 3));
  g.setAttribute("uv", aUv);
  g.setIndex(from.index);
  return g;
}

export class Mask {
  /** @param him  who wears it (him.mjs) */
  constructor(him, base, signal) {
    Object.assign(this, { him, base, signal });
    this.kind = null;
    this.how = "off";
    /** 0 on his face, 1 at the side of his head; and where that is going. */
    this.k = 0;
    this.pull = null;
    /** Asked where it is while his hands have it: a matrix of the page, or null. */
    this.follow = null;
    this.middle = MIDDLE;
    this.bind = HEAD;
    this.shapes = {};
  }

  /** Fetches the masks, once. */
  ready() {
    return (this.loading ??= (async () => {
      const from = `${this.base}people/`;
      const [meta, data, picture, moves] = await Promise.all([
        fetch(`${from}worn.json`, { signal: this.signal }).then((r) =>
          r.json(),
        ),
        read(`${from}worn.bin`, undefined, this.signal),
        read(`${from}masks.avif`, undefined, this.signal),
        read(`${this.base}moves/mask.bin`, undefined, this.signal),
      ]);
      await this.him.learn(moves);
      this.stock = { meta, data };
      this.paint = await texture(picture, { mip: true, aniso: 8 });
      this.paint.colorSpace = THREE.SRGBColorSpace;
      this.mesh = new THREE.Mesh(
        new THREE.BufferGeometry(),
        new THREE.MeshStandardMaterial({
          map: this.paint,
          alphaTest: 0.5,
          roughness: 0.36,
          metalness: 0,
        }),
      );
      this.mesh.matrixAutoUpdate = false;
      this.mesh.visible = false;
      this.him.give(this.mesh, "headx");
    })());
  }

  /** Which one, and where he has it. */
  async wear(kind, how = "face") {
    this.kind = kind;
    this.how = kind ? how : "off";
    if (!kind) return this.show();
    await this.ready();
    this.k = this.how === "side" ? 1 : 0;
    this.pull = null;
    this.show();
  }

  show() {
    if (!this.mesh) return;
    const { kind, mesh } = this;
    mesh.visible = !!kind && this.how !== "off";
    if (!kind) return;
    if (!this.shapes[kind]) {
      const g = plainShape(this.stock, `h_${kind}`);
      const { uv, position } = g.attributes;
      const n = position.count;
      // the cord comes last: it's not drawn while his hands have the mask
      const parts = [[], []];
      for (let i = 0; i < g.index.count; i += 3) {
        const abc = [0, 1, 2].map((x) => g.index.getX(i + x));
        const red = abc.every(
          (v) =>
            Math.abs(uv.getX(v) - RED[0]) + Math.abs(uv.getY(v) - RED[1]) <
            1e-3,
        );
        parts[red ? 1 : 0].push(...abc);
      }
      g.setIndex(parts.flat());
      g.userData.bare = parts[0].length;
      // no folds of his own lie over it
      g.setAttribute(
        "color",
        new THREE.BufferAttribute(new Uint8Array(n * 3).fill(255), 3, true),
      );
      this.shapes[kind] = g;
    }
    mesh.geometry = this.shapes[kind];
    this.update(0);
  }

  /** Under a hood ears and horns lie flat, or they would come out of the cloth. */
  flat(g) {
    if (g.userData.flat) return g.userData.flat;
    const low = g.clone();
    const { position: p } = low.attributes;
    for (let i = 0; i < p.count; i++) {
      const over = p.getY(i) - BROW;
      if (over > 0) p.setXY(i, p.getX(i) * (1 - 2.4 * over), BROW + over * 0.5);
    }
    low.userData = { bare: g.userData.bare };
    return (g.userData.flat = low);
  }

  /**
   * On to his face, to the side, or off, with his left hand where he has it
   * free.
   * @returns how he has it then
   */
  turn(how) {
    if (!this.kind || !this.mesh || this.pull) return this.how;
    const next = how ?? WORN[(WORN.indexOf(this.how) + 1) % WORN.length];
    if (next === this.how) return next;
    const { walker } = this.him;
    if (this.how === "off" || next === "off") {
      this.how = next;
      this.k = next === "side" ? 1 : 0;
      this.show();
      return next;
    }
    const clip = next === "side" ? "mask_side" : "mask_face";
    const hand = walker.has(clip) && walker.arm(clip, /l$/);
    this.pull = { from: this.k, to: next === "side" ? 1 : 0, t: 0, hand };
    this.how = next;
    return next;
  }

  /** How it sits on his head: 0 before his face, 1 at its side. */
  static seat(k, out = new M4()) {
    const turn = new Q()
      .setFromAxisAngle(new V(0, 1, 0), 1.22 * k)
      .multiply(new Q().setFromAxisAngle(new V(0, 0, 1), -0.24 * k))
      .multiply(new Q().setFromAxisAngle(new V(1, 0, 0), -0.12 * k));
    // round the middle of his head, a little away from it in between
    const mid = new V(0, 0.776, 0.03);
    const off = new V(
      0,
      0.03 * k,
      0.016 * k + 0.045 * Math.sin(Math.PI * k),
    ).applyQuaternion(turn);
    return out
      .makeTranslation(mid.x + off.x, mid.y + off.y, mid.z + off.z)
      .multiply(new M4().makeRotationFromQuaternion(turn))
      .multiply(new M4().makeTranslation(-mid.x, -mid.y, -mid.z));
  }

  update(dt) {
    const { mesh, pull } = this;
    if (!mesh?.visible) return;
    if (pull) {
      pull.t += dt * (pull.hand ? 1 : 1.6);
      const [a, b] = PULL;
      const u = soft((pull.t - (pull.hand ? a : 0)) / (b - a));
      this.k = pull.from + (pull.to - pull.from) * u;
      if (u >= 1) this.pull = null;
    }
    const held = this.follow?.();
    const hood = !held && this.him.worn === "hood";
    const own = this.shapes[this.kind];
    const g = (mesh.geometry = hood ? this.flat(own) : own);
    g.setDrawRange(0, held || hood ? g.userData.bare : Infinity);
    // from the page's axes into those of his head
    if (held) mesh.matrix.copy(mesh.parent.matrixWorld).invert().multiply(held);
    else mesh.matrix.multiplyMatrices(this.bind, Mask.seat(this.k));
    mesh.matrixWorldNeedsUpdate = true;
  }

  dispose() {
    for (const g of Object.values(this.shapes)) {
      g.userData.flat?.dispose();
      g.dispose();
    }
    this.paint?.dispose();
    this.mesh?.material.dispose();
  }
}
