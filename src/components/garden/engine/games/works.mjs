// By the river: a tube of bamboo that spits fire, held in both arms until it
// is empty, as they do it in the villages. Behind him the great show begins.
// And whoever likes sends up one more, right where he points.
import * as THREE from "three";
import { Hands, turned } from "../../hero/hands.mjs";
import { heading } from "../places.mjs";
import { Shapes } from "../shapes.mjs";
import { sparkF, sparkV } from "../street-shaders.mjs";
import { live } from "../things.mjs";

const { Vector3: V, Matrix4: M4, Quaternion: Q } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};

export const moves = "street";
export { once } from "./masks.mjs";

/** Where he stands by the river, and the way he looks: into the square. */
const STAND = [4.9, -10.95, 328];
/** The tube at his side, seen from himself: its foot, and where it points. */
const FOOT = new V(-0.2, 0.83, 0.25);
const WAY = new V(-0.17, 0.97, 0.12).normalize();
const LONG = 0.72;
const THICK = 0.062;
/** How the fire goes: it catches, it stands, it ends with a bang. */
const FIRE = { from: 0.9, full: 2.6, end: 14.2 };
const SPARKS = 1500;
/** The show over the river: seconds, and what goes up. */
const RED = [
  [1, 0.075, 0.035],
  [1, 0.56, 0.17],
];
const ICE = [
  [0.55, 0.75, 1],
  [0.95, 0.98, 1],
];
const GOLD = [
  [1, 0.62, 0.2],
  [1, 0.4, 0.09],
];
const SHOW = [
  [2.4, "peony", -14, 29, 64, RED],
  [3.3, "peony", 16, 31, 66, ICE],
  [4.6, "mum", 1, 34, 62, GOLD, 1.25],
  [6, "ring", -11, 30, 60, RED],
  [6.35, "ring", 12, 30, 60, ICE],
  [7.6, "willow", -20, 37, 72, GOLD, 1.2],
  [8.1, "willow", 21, 37, 72, GOLD, 1.2],
  [9.6, "twin", 0, 35, 64, RED, 1.2],
  [10.8, "frost", -15, 32, 66, ICE],
  [11.2, "frost", 14, 32, 66, ICE],
  [12.4, "palm", 3, 38, 68, GOLD, 1.35],
  // as the tube bursts, all at once
  [14.2, "mum", 0, 38, 62, RED, 1.6],
  [14.3, "peony", -22, 32, 68, RED],
  [14.3, "peony", 22, 32, 68, RED],
  [15.6, "palm", -12, 39, 70, GOLD, 1.2],
  [15.9, "palm", 13, 39, 70, GOLD, 1.2],
  [17.2, "ring", 0, 33, 58, ICE, 1.2],
  [17.5, "peony", 0, 33, 60, RED, 0.7],
  [18.8, "frost", -18, 34, 70, ICE],
  [19, "frost", 18, 34, 70, ICE],
  [20.4, "willow", -8, 43, 74, GOLD, 1.7],
  [20.9, "willow", 10, 44, 76, GOLD, 1.7],
].map(([t, kind, x, y, z, tones, size = 1]) => [
  t - 1.5,
  { kind, x, y, z, tones, size, rise: 1.5 },
]);
const TONES = [RED, GOLD, ICE];
const KIND = ["peony", "mum", "ring", "palm", "willow", "frost", "twin"];

export default class Works {
  constructor(tools) {
    this.k = tools;
    this.at = "street";
    const site = (this.site = tools.here());
    this.hands = new Hands(tools.walker);
    this.fit = { hands: (dt) => this.lead(dt) };
    this.eye = { p: new V(), to: new V(), fov: 50 };
    this.focus = new V();
    this.soft = 1.4;
    this.ray = new THREE.Raycaster();
    const [x, y] = STAND;
    const here = site.place(x, y, 1.1);
    const s = new Shapes();
    const bamboo = [0.36, 0.25, 0.09];
    const node = [0.2, 0.13, 0.05];
    const rope = [0.42, 0.3, 0.14];
    const inside = [0.02, 0.012, 0.008];
    const line = [
      [0.03, 0, node],
      [THICK - 0.004, 0.002, node],
      [THICK, 0.012, bamboo],
    ];
    // wound with straw rope, so that it does not burst
    for (let i = 0; i < 26; i++) {
      const h = 0.03 + (i / 26) * (LONG - 0.07);
      const c = i % 2 ? rope : rope.map((v) => v * 0.72);
      line.push([THICK + 0.001, h, c], [THICK + 0.0105, h + 0.0125, c]);
    }
    line.push(
      [THICK, LONG - 0.03, bamboo],
      [THICK - 0.002, LONG, bamboo],
      [THICK - 0.014, LONG, bamboo],
      [THICK - 0.016, LONG - 0.06, inside],
      [0.001, LONG - 0.06, inside],
    );
    s.turn(line, 20, bamboo);
    // a handle of rope at its side
    for (const h of [0.2, 0.43])
      s.box([0, h, THICK + 0.024], [0.016, 0.018, 0.045], rope);
    s.box([0, 0.315, THICK + 0.045], [0.018, 0.25, 0.018], rope);
    this.tube = new THREE.Mesh(s.done(), live(site, site.light, here));
    this.tube.matrixAutoUpdate = false;
    // the sparks: where each of them goes is worked out by the card
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        [0, -1, 0, 0, 1, 0, 1, 1, 0, 1, -1, 0],
        3,
      ),
    );
    g.setIndex([0, 2, 1, 0, 3, 2]);
    const d = new Float32Array(SPARKS * 4);
    for (let i = 0; i < d.length; i++) d[i] = Math.random();
    g.setAttribute("iR", new THREE.InstancedBufferAttribute(d, 4));
    g.instanceCount = SPARKS;
    this.u = {
      from: { value: new V() },
      way: { value: new V(0, 1, 0) },
      power: { value: 0 },
      since: { value: 0 },
      bang: { value: 0 },
      px: { value: site.px },
    };
    this.sparks = new THREE.Mesh(
      g,
      site.material(sparkV, sparkF, this.u, {
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
      }),
    );
    this.sparks.matrixAutoUpdate = false;
    this.sparks.renderOrder = 7;
    this.sparks.layers.set(1);
    this.glow = { at: new V(), tone: new V(1, 0.5, 0.17), k: 0 };
    for (const o of [this.tube, this.sparks]) {
      o.visible = false;
      o.frustumCulled = false;
      site.live.add(o);
    }
  }

  dispose() {
    for (const o of [this.tube, this.sparks]) {
      o.removeFromParent();
      o.geometry.dispose();
      o.material.dispose();
    }
  }

  tell(news) {
    this.k.tell({ id: "works", ...news });
  }

  start() {
    const { walker, mover, follow, light, face, sound } = this.k;
    walker.show(false);
    const [x, y, deg] = STAND;
    mover.place(x, -y, heading(deg));
    follow.snap(mover);
    walker.first = light.first = true;
    face.base = "focused";
    this.facing = new Q().setFromAxisAngle(new V(0, 1, 0), mover.yaw);
    walker.begin("tube", 0);
    walker.act.fit = this.fit;
    this.hands.swing = { l: null, r: null };
    this.tube.visible = this.sparks.visible = true;
    this.site.idle = false;
    // they keep their distance, and watch
    this.site.people.keep({ x: x - 0.7, z: -y - 1.4, r: 3.6 });
    this.site.light.glows.push(this.glow);
    this.phase = "tube";
    this.gaze = null;
    this.t = 0;
    this.wait = 0;
    this.count = 0;
    this.tone = 0;
    this.up = 0;
    this.put = null;
    this.u.power.value = this.u.bang.value = 0;
    this.u.since.value = 0;
    this.site.works.show(
      this.k.calm ? SHOW.filter((_, i) => i % 3 === 0) : SHOW,
    );
    sound.play("ignite", { loud: -22 });
    this.tell({ phase: "tube", hint: false });
  }

  stop() {
    const { walker, face, sound } = this.k;
    const { glows } = this.site.light;
    glows.splice(glows.indexOf(this.glow), 1);
    this.fires(0);
    this.tube.visible = this.sparks.visible = false;
    sound.spit(0);
    this.site.works.list = [];
    this.site.people.keep(null);
    this.site.idle = true;
    this.phase = null;
    face.base = "serious";
    if (walker.act) walker.begin(null, 0);
  }

  fires(k) {
    const f = this.site.u.fires.value[0];
    f.set(this.glow.at.x, this.glow.at.y, this.glow.at.z, k);
  }

  key(name) {
    if (name === "a" || name === "d") {
      this.tone = (this.tone + (name === "d" ? 1 : 2)) % 3;
      this.k.sound.tick();
      this.tell({ phase: this.phase, tone: this.tone });
    } else if (["e", " ", "enter"].includes(name)) this.send();
    // a push of the stick only points; the arrows come again as letters
    return !["left", "right", "high", "low"].includes(name);
  }

  /** One more, where the pointer is over the river. */
  send() {
    if (this.t < 2 || this.wait > 0) return;
    this.wait = 0.32;
    const { pointer, camera } = this.k;
    this.ray.setFromCamera({ x: pointer.x, y: -pointer.y }, camera);
    const { origin, direction } = this.ray.ray;
    const far = (64 - origin.z) / Math.max(0.2, direction.z);
    const at = origin.clone().addScaledVector(direction, far);
    const sent = this.site.works.fire({
      kind: KIND[(this.count * 3 + this.tone) % KIND.length],
      x: clamp(at.x, -46, 46),
      y: clamp(at.y, 17, 52),
      z: 64 + (this.count % 3) * 4,
      tones: TONES[this.tone],
      size: 0.9 + 0.35 * Math.random(),
      rise: 1.05,
    });
    if (!sent) return;
    this.count++;
    this.tell({ phase: this.phase, count: this.count, hint: false });
  }

  update(dt, real) {
    if (!this.phase) return;
    this.t += dt;
    const { pointer, push } = this.k;
    const by = push({ keys: false, arrows: false });
    if (by.x || by.y) {
      pointer.x = clamp(pointer.x + by.x * real * 1.3, -1, 1);
      pointer.y = clamp(pointer.y - by.y * real * 1.3, -1, 1);
    }
    this.wait -= real;
    const { t } = this;
    const { sound, walker, face, shake } = this.k;
    const on =
      t < FIRE.end
        ? 0.16 * soft((t - 0.2) / 0.5) +
          0.84 * soft((t - FIRE.from) / (FIRE.full - FIRE.from))
        : 0;
    // where it comes out
    const mouth = FOOT.clone()
      .addScaledVector(WAY, LONG)
      .applyQuaternion(this.facing)
      .add(this.k.mover.p);
    this.u.from.value.copy(mouth);
    this.u.way.value.copy(WAY).applyQuaternion(this.facing);
    this.u.power.value = on;
    this.u.since.value = t;
    const flick = 0.86 + 0.1 * Math.sin(t * 31) + 0.08 * Math.sin(t * 47 + 1);
    this.glow.at.copy(mouth).addScaledVector(this.u.way.value, 1.1);
    this.glow.k = on * 1.5 * flick;
    if (this.phase === "tube" && t > FIRE.end) {
      // the bottom of it goes last: that's the bang everybody waits for
      this.phase = "sky";
      this.u.bang.value = t;
      sound.hit("big", 1.6);
      sound.play("burst", { loud: -13, air: 1.2, rate: 1.2 });
      if (!this.k.calm) shake(0.9);
      face.show("surprised", 0.7);
      face.base = "smile";
      this.bang = 1;
      walker.begin(null, 0.9);
      // he stands it on the ground beside him
      const [p, q] = [new V(), new Q()];
      this.tube.matrix.decompose(p, q, new V());
      this.put = { t: 0, p, q };
      this.tell({ phase: "sky", hint: true });
    }
    this.bang = (this.bang ?? 0) * Math.exp(-dt * 5);
    this.fires(on * 1.9 * flick + this.bang * 5);
    if (this.bang > 0.02) this.glow.k += this.bang * 4;
    sound.spit(on);
    // then he turns round to it, and the lens goes up to the sky
    if (this.phase === "sky") {
      const { mover } = this.k;
      const to = -0.35 - mover.yaw;
      const by = to - 2 * Math.PI * Math.round(to / (2 * Math.PI));
      mover.yaw += clamp(by * 2.4, -1.9, 1.9) * dt;
      this.gaze ??= new V();
      this.gaze.set(mover.p.x - 3, 24, mover.p.z + 40);
    }
    if (this.put && this.put.t < 1) {
      this.put.t = Math.min(1, this.put.t + dt / 0.75);
      const k = soft(this.put.t);
      const spot = new V(0.44, 0, 0.3)
        .applyQuaternion(this.facing)
        .add(this.k.mover.p);
      spot.lerpVectors(this.put.p, spot, k);
      spot.y += 0.1 * Math.sin(Math.PI * k);
      this.tube.matrix.compose(
        spot,
        this.put.q.clone().slerp(this.facing, soft(k * 1.25)),
        ONE,
      );
      this.tube.matrixWorldNeedsUpdate = true;
      if (this.put.t === 1) sound.play("wood", { loud: -27, rate: 0.8 });
    }
    this.up +=
      ((this.phase === "sky" ? 1 : 0) - this.up) * (1 - Math.exp(-real * 0.8));
  }

  // both arms round the tube: one hand at its foot, one at its rope
  lead(dt) {
    const { hands, k } = this;
    if (k.walker.act?.name !== "tube") return;
    const kick = this.u.power.value;
    const t = this.t;
    const foot = FOOT.clone();
    foot.x += 0.003 * kick * Math.sin(t * 53);
    foot.y += 0.004 * kick * Math.sin(t * 61 + 1);
    const q = new Q().setFromUnitVectors(new V(0, 1, 0), WAY);
    // its handle looks forward and to his left
    q.multiply(new Q().setFromAxisAngle(new V(0, 1, 0), 0.5));
    this.tube.matrix
      .compose(k.mover.p, this.facing, ONE)
      .multiply(new M4().compose(foot, q, ONE));
    this.tube.matrixWorldNeedsUpdate = true;
    const v = new V();
    const back = q.clone().invert();
    const skin = (p) => {
      v.copy(p).sub(foot).applyQuaternion(back);
      return Math.hypot(v.x, v.z) - THICK - 0.009;
    };
    // his right arm lies round it from outside, the hand low on its front
    const low = new V(-0.008, 0.12, 0.066).applyQuaternion(q).add(foot);
    const right = turned([0.78, -0.1, 0.62], [0.5, 0.02, -0.86]);
    hands.reach(
      "r",
      low.sub(new V(0, 0.07, -0.022).applyQuaternion(right)),
      right,
      dt,
    );
    hands.wrap("r", skin, { least: [4, 8, 4], most: [48, 56, 34] });
    hands.thumb("r", [4, 12, 12, 4, 30]);
    // his left holds it higher up
    const high = new V(0.028, 0.46, 0.066).applyQuaternion(q).add(foot);
    const left = turned([-0.8, 0.12, 0.42], [-0.42, 0.06, -0.9]);
    hands.reach(
      "l",
      high.sub(new V(0, 0.068, -0.022).applyQuaternion(left)),
      left,
      dt,
    );
    hands.wrap("l", skin, { least: [4, 8, 4], most: [52, 60, 36] });
    hands.thumb("l", [4, 14, 12, 4, 28]);
  }

  look() {
    // low on the stones, him before the river; the fire goes out of the picture.
    // Then past him on the other side, where no pole stands before the sky
    const { eye } = this;
    const { p } = this.k.mover;
    const { pointer } = this.k;
    const u = soft(this.up);
    const t = this.k.calm ? 0 : this.t;
    const a = 0.05 * Math.sin(t * 0.17);
    eye.p
      .set(-1.4 + 2.5 * u, 0.8 + 0.15 * u, -2.35)
      .applyAxisAngle(new V(0, 1, 0), a)
      .add(new V(p.x, 0, p.z));
    eye.to.set(
      p.x - 0.12 + 1.08 * u - 0.35 * pointer.x,
      1.62 + 0.95 * u - 0.25 * pointer.y,
      p.z,
    );
    eye.fov = 56;
    this.focus.set(p.x, 1.3, p.z);
    this.soft = 1.6 * (1 - u);
    return eye;
  }

  lay() {}
}
const ONE = new V(1, 1, 1);
