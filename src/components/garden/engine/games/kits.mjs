// The model kits as numbers the card can draw: put together in a worker, so
// that nothing stands still meanwhile, and kept while they are wanted.
import * as THREE from "three";
import { make } from "./lay.mjs";

/** How large they are on the table: metres for one of a hundred. */
export const SIZE = 0.0046;

/** One of its parts as a geometry. */
export function shape({ p, n, c }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(n, 4, true));
  g.setAttribute("color", new THREE.BufferAttribute(c, 4, true));
  return g;
}

/** All of it in one geometry, as it stands when it's done. */
export function whole({ parts }) {
  const many = parts.reduce((s, x) => s + x.p.length / 3, 0);
  const all = {
    p: new Float32Array(many * 3),
    n: new Int8Array(many * 4),
    c: new Uint8Array(many * 4),
  };
  const v = new THREE.Vector3();
  let o = 0;
  for (const { at, quat, p, n, c } of parts) {
    const q = new THREE.Quaternion(...quat);
    for (let i = 0; i < p.length / 3; i++) {
      v.fromArray(p, i * 3).applyQuaternion(q);
      all.p.set([v.x + at[0], v.y + at[1], v.z + at[2]], (o + i) * 3);
      v.fromArray(n, i * 4).applyQuaternion(q);
      all.n.set([v.x, v.y, v.z, 0], (o + i) * 4);
    }
    all.c.set(c, o * 4);
    o += p.length / 3;
  }
  return shape(all);
}

/** Where they are ordered. */
export class Kits {
  /** @param base  where the garden's files are */
  constructor(base = "/garden/") {
    /** The worker has an address of its own. */
    this.base = new URL(base, document.baseURI).href;
    this.waits = new Map();
    this.kept = new Map();
    this.n = 0;
    try {
      this.hand = new Worker(new URL("./kits.worker.mjs", import.meta.url), {
        type: "module",
      });
      this.hand.onmessage = ({ data: { id, kit } }) => {
        const wait = this.waits.get(id);
        this.waits.delete(id);
        if (kit) wait?.done(kit);
        else wait?.fail(new Error(`no machine ${wait.seed}`));
      };
      // without the worker it goes slower, but it goes
      this.hand.onerror = () => {
        this.hand = null;
        for (const { seed, moving, done, fail } of this.waits.values())
          make(seed, moving, this.base).then(done, fail);
        this.waits.clear();
      };
    } catch {
      this.hand = null;
    }
  }

  /** The machine of a number, sooner or later. */
  get(seed) {
    if (!this.kept.has(seed)) {
      const kit = this.ask(seed, false);
      kit.catch(() => this.kept.delete(seed));
      this.kept.set(seed, kit);
    }
    return this.kept.get(seed);
  }

  /** The same machine in the pieces it moves with. */
  limbs(seed) {
    return this.ask(seed, true);
  }

  ask(seed, moving) {
    const { base } = this;
    if (!this.hand) return make(seed, moving, base);
    return new Promise((done, fail) => {
      const id = this.n++;
      this.waits.set(id, { seed, moving, done, fail });
      this.hand.postMessage({ id, seed, moving, base });
    });
  }

  /** Not needed any more. */
  drop(seed) {
    this.kept.delete(seed);
  }

  dispose() {
    this.hand?.terminate();
    this.kept.clear();
  }
}
