// The glass cabinet in the hall: whatever has been built stands in it, the
// last dozen. The first three were there before.
import * as THREE from "three";
import * as S from "../shaders.mjs";
import { numberOf } from "./boxes.mjs";
import { FOOT, stand } from "./kit.mjs";
import { SIZE, whole } from "./kits.mjs";

const HOUSE = ["ronin", "kite", "barrage"].map((w) => numberOf(w));
/** Which place is filled first: the board at the height of his eyes. */
const ORDER = [5, 6, 4, 7, 9, 10, 8, 11, 1, 2, 0, 3];
const UP = 0.03;

export class Cabinet {
  constructor(hall, kits, seeds = []) {
    Object.assign(this, { hall, kits });
    this.group = new THREE.Group();
    hall.own.add(this.group);
    this.foot = stand();
    this.places = hall.meta.shelves.map(([x, y, z]) => {
      const spot = hall.place(x + 0.1, y, z + 0.3);
      const still = hall.light.still(spot.x, spot.y, spot.z);
      // the strips of light over them
      const amb = still.amb.value.map((v) => v.clone());
      amb[2].add(new THREE.Vector3(1.7, 1.85, 2.0));
      for (const i of [0, 1, 4, 5])
        amb[i].add(new THREE.Vector3(0.2, 0.22, 0.24));
      const material = hall.world.material(S.kitV, S.kitF, {
        ...hall.u,
        ...still,
        amb: { value: amb },
        gain: { value: 1.2 },
        power: { value: 0.55 },
      });
      const o = new THREE.Group();
      o.position.set(x + 0.03, z + UP, -y);
      o.rotation.y = Math.PI / 2;
      this.group.add(o);
      return { o, material, seed: null };
    });
    this.seeds = [];
    for (const s of [...HOUSE, ...seeds].slice(-ORDER.length))
      this.add(s, true);
  }

  /** One more; the oldest makes room. */
  add(seed, quiet = false) {
    const n = this.seeds.length;
    const place = this.places[ORDER[n % ORDER.length]];
    this.seeds.push(seed);
    place.seed = seed;
    const turn = quiet ? 0.32 * Math.sin(seed) : 0.2;
    void this.kits.get(seed).then((kit) => {
      if (place.seed !== seed || this.gone) return;
      place.o.traverse(
        (m) => m.isMesh && m.geometry !== this.foot && m.geometry.dispose(),
      );
      place.o.clear();
      const wide = Math.max(1, (((kit.wide ?? 0) + 3) * SIZE) / FOOT);
      for (const [g, ...k] of [
        [whole(kit), SIZE, SIZE, SIZE],
        [this.foot, wide, 1, wide],
      ]) {
        const m = new THREE.Mesh(g, place.material);
        m.scale.set(...k);
        m.layers.set(1);
        m.rotation.y = turn;
        place.o.add(m);
      }
      this.kits.drop(seed);
    });
  }

  dispose() {
    this.gone = true;
    this.foot.dispose();
    for (const p of this.places) {
      p.o.traverse((m) => m.isMesh && m.geometry.dispose());
      p.material.dispose();
    }
    this.group.removeFromParent();
  }
}
