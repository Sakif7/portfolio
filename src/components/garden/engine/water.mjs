// The water of the lake. Small waves run over it by themselves; whatever moves
// in it makes real ones: round it, on a square that goes with it, the card
// works out sixty times a second how the water swings, and where it foams.
import * as THREE from "three";
import * as L from "./lake-shaders.mjs";
import { fsV } from "./shaders.mjs";

const { Vector2: V2, Vector3: V, Vector4: V4 } = THREE;
const MANY = 16;
const STEP = 1 / 60;

export class Water {
  /**
   * @param site   the place it belongs to
   * @param rim    how far it reaches from `mid`, all round, clockwise from north
   * @param mid    x, y in the place's own axes
   * @param size   metres of the square that swings
   * @param cells  how fine it is
   */
  constructor(R, site, { rim, mid, size = 56, cells = 256, tone }) {
    Object.assign(this, { R, site, size, cells });
    const target = () =>
      new THREE.WebGLRenderTarget(cells, cells, {
        type: THREE.HalfFloatType,
        depthBuffer: false,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
      });
    this.now = target();
    this.was = target();
    for (const t of [this.now, this.was]) {
      R.setRenderTarget(t);
      R.clear();
    }
    R.setRenderTarget(null);
    this.push = [];
    const four = () => Array.from({ length: MANY }, () => new V4());
    this.sim = {
      was: { value: null },
      px: { value: new V2(1 / cells, 1 / cells) },
      shift: { value: new V2() },
      k: { value: 0.045 },
      damp: { value: 0.994 },
      fade: { value: 0.989 },
      a: { value: four() },
      b: { value: four() },
      many: { value: 0 },
    };
    this.pass = new THREE.ShaderMaterial({
      vertexShader: fsV,
      fragmentShader: L.rippleF.replaceAll("MANY", String(MANY)),
      uniforms: this.sim,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.pass);
    this.quad.frustumCulled = false;
    this.flat = new THREE.Scene();
    this.flat.add(this.quad);
    this.eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.u = {
      sim: { value: null },
      px: this.sim.px,
      /** The middle of the square, and how wide it is. */
      mid: { value: new V(0, 0, size) },
      refl: { value: null },
      deep: { value: new V(...tone.deep) },
      crest: { value: new V(...tone.crest) },
      foamC: { value: new V(...tone.foam) },
      /** Where the boat is, and the way it points: there's no water in it. */
      hull: { value: new V4(999, 999, 0, 1) },
      /** Something of light that swims under it: x, z and its way; how bright. */
      koi: { value: new V4(0, 0, 1, 0) },
      koiK: { value: new V2(0, 0) },
    };
    const material = (lift) =>
      site.material(L.lakeV, L.lakeF, { ...this.u, lift: { value: lift } });
    // close to what makes the waves it has corners enough to rise and fall
    const n = 190;
    const near = new THREE.PlaneGeometry(size, size, n, n).rotateX(
      -Math.PI / 2,
    );
    this.near = new THREE.Mesh(near, material(1));
    // and further off it is flat, as far as the shore
    const [x, y] = mid;
    const p = [x, 0, -y];
    const index = [];
    rim.forEach((r, i) => {
      const a = (i / rim.length) * 2 * Math.PI;
      p.push(x + Math.sin(a) * r, 0, -y - Math.cos(a) * r);
      index.push(0, 1 + ((i + 1) % rim.length), 1 + i);
    });
    const wide = new THREE.BufferGeometry();
    wide.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    wide.setIndex(index);
    this.wide = new THREE.Mesh(wide, material(0));
    for (const m of [this.near, this.wide]) {
      m.frustumCulled = false;
      // what is on this layer isn't in its own mirror
      m.layers.set(1);
      m.renderOrder = 3;
      site.live.add(m);
    }
    this.left = 0;
    this.at = new V2();
    this.goal = new V2();
  }

  /**
   * Something moves in it. r: how thick, vx vz: metres a second, foam: 0 to 1,
   * lift: how hard it pushes it up, in metres a second every second.
   */
  stir(x, z, r, vx, vz, foam = 0, lift = 0) {
    if (this.push.length < MANY) this.push.push([x, z, r, vx, vz, foam, lift]);
  }

  /** The square goes where the waves are made, in whole cells. */
  move(x, z) {
    const c = this.size / this.cells;
    this.goal.set(Math.round(x / c) * c, Math.round(z / c) * c);
  }

  update(dt) {
    this.left = Math.min(this.left + dt, 0.1);
    if (this.left < STEP) return;
    const { R, sim, size, at, goal, u } = this;
    const steps = Math.floor(this.left / STEP);
    this.left -= steps * STEP;
    const shift = [(goal.x - at.x) / size, (goal.y - at.y) / size];
    at.copy(goal);
    this.near.position.set(at.x, 0, at.y);
    this.near.updateMatrixWorld();
    u.mid.value.set(at.x, at.y, size);
    const many = this.push.length;
    this.push.forEach(([x, z, r, vx, vz, foam, lift], i) => {
      sim.a.value[i].set(
        (x - at.x) / size + 0.5,
        (z - at.y) / size + 0.5,
        r / size,
        lift * STEP * STEP,
      );
      const fast = Math.hypot(vx, vz);
      sim.b.value[i].set(
        vx * 0.0011,
        vz * 0.0011,
        foam * (0.018 + 0.011 * fast),
        0,
      );
    });
    sim.many.value = many;
    const before = R.getRenderTarget();
    for (let i = 0; i < steps; i++) {
      [this.now, this.was] = [this.was, this.now];
      sim.was.value = this.was.texture;
      if (i === 0) {
        sim.shift.value.set(...shift);
      } else sim.shift.value.set(0, 0);
      R.setRenderTarget(this.now);
      R.render(this.flat, this.eye);
    }
    R.setRenderTarget(before);
    this.push = [];
    u.sim.value = this.now.texture;
  }

  dispose() {
    this.now.dispose();
    this.was.dispose();
    this.pass.dispose();
    this.quad.geometry.dispose();
    for (const m of [this.near, this.wide]) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }
}
