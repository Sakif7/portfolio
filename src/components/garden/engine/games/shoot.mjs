// The shooting stall: an old air rifle, six corks, and three shelves full of
// things. What goes over the edge is his. High on a thing a cork tips it, low
// down it only slides back a little.
import * as THREE from "three";
import { aimed, Hands, turned } from "../../hero/hands.mjs";
import { heading } from "../places.mjs";
import { Shapes } from "../shapes.mjs";
import { live } from "../things.mjs";

const { Vector3: V, Matrix4: M4, Quaternion: Q } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};

export const moves = "street";
export { once } from "./masks.mjs";

/** Where he stands: before the counter, in the middle of it. */
const STAND = [2.02, 26.1, 90];
const CORKS = 6;
/** Seconds from one shot to the next: the lever, a new cork, up again. */
const LOAD = 1.15;
/** How fast a cork flies, and how much it drops. */
const FLIGHT = 21;
const DROP = 5.2;
/** The rifle lies against this point, seen from himself. */
const SHOULDER = new V(-0.125, 1.338, 0.12);
/** From its butt: the middle of each hand, the rear sight, the muzzle. */
const GRIP = 0.205;
const FORE = 0.47;
const SIGHT = 0.36;
const LONG = 0.93;
const UP = new V(0, 1, 0);

/** The rifle: butt at the middle, barrel along z, its top along y. */
function rifle() {
  const s = new Shapes();
  const wood = [0.16, 0.062, 0.024];
  const dark = [0.07, 0.028, 0.013];
  const steel = [0.2, 0.21, 0.23, 1];
  const brass = [0.6, 0.38, 0.12, 1];
  // boxes end to end, each with its own height: a stock bends down to the butt
  const line = [
    [0, -0.052, 0.062, 0.03],
    [0.05, -0.048, 0.056, 0.032],
    [0.12, -0.036, 0.042, 0.03],
    [0.18, -0.022, 0.03, 0.028],
    [0.24, -0.012, 0.034, 0.032],
    [0.34, -0.014, 0.034, 0.034],
    [0.6, -0.014, 0.03, 0.032],
    [0.63, -0.008, 0.02, 0.026],
  ];
  for (let i = 0; i < line.length - 1; i++) {
    const [z0, y0, h0, w0] = line[i];
    const [z1, y1, h1, w1] = line[i + 1];
    const ring = (z, y, h, w) =>
      Array.from({ length: 10 }, (_, k) => {
        const a = (k / 10) * Math.PI * 2 + 0.314;
        return [Math.cos(a) * w * 0.55, y + Math.sin(a) * h * 0.62, z];
      });
    const [a, b] = [ring(z0, y0, h0, w0), ring(z1, y1, h1, w1)];
    for (let k = 0; k < 10; k++) {
      const m = (k + 1) % 10;
      const n = (q, y) => [q[0], q[1] - y, 0];
      s.put(
        [a[k], b[k], b[m], a[m]],
        [n(a[k], y0), n(b[k], y1), n(b[m], y1), n(a[m], y0)],
        wood,
        [
          [0, 2, 1],
          [0, 3, 2],
        ],
      );
    }
  }
  s.box([0, -0.052, -0.006], [0.031, 0.076, 0.012], dark);
  // barrel, its rings, the block, the lever at its side
  s.at(new M4().makeRotationX(Math.PI / 2));
  s.turn(
    [
      [0.0145, 0.28, steel],
      [0.0145, 0.29, steel],
      [0.0105, 0.292, steel],
      [0.0098, 0.86, steel],
      [0.0145, 0.862, steel],
      [0.0148, LONG - 0.004, steel],
      [0.0125, LONG, steel],
      [0.0072, LONG, steel],
      [0.0072, LONG - 0.03, dark],
    ],
    14,
    steel,
  );
  s.at(new M4());
  s.box([0, 0.004, 0.27], [0.03, 0.034, 0.12], steel);
  s.box([0, -0.032, 0.262], [0.008, 0.004, 0.066], brass);
  s.box([0, -0.052, 0.262], [0.008, 0.004, 0.05], brass);
  s.box([0, -0.042, 0.232], [0.008, 0.022, 0.004], brass);
  s.box([0, -0.042, 0.292], [0.008, 0.022, 0.004], brass);
  s.box([0, -0.042, 0.26], [0.005, 0.018, 0.005], steel);
  for (const z of [0.42, 0.585])
    s.box([0, -0.001, z], [0.037, 0.04, 0.012], brass);
  // the sights: a notch, and a bead on its post
  for (const x of [-1, 1])
    s.box([x * 0.0062, 0.0225, SIGHT], [0.0062, 0.011, 0.003], dark);
  s.box([0, 0.0165, SIGHT], [0.019, 0.004, 0.006], dark);
  s.box([0, 0.0195, LONG - 0.02], [0.002, 0.012, 0.004], dark);
  s.box([0, 0.0265, LONG - 0.02], [0.0036, 0.0036, 0.0036], [0.85, 0.5, 0.12]);
  return s.done();
}
function lever() {
  const s = new Shapes();
  const steel = [0.24, 0.25, 0.27, 1];
  s.box([-0.021, 0.004, -0.02], [0.006, 0.007, 0.075], steel);
  s.box([-0.03, 0.004, -0.058], [0.016, 0.014, 0.014], steel);
  return s.done();
}
function cork() {
  const s = new Shapes();
  const c = [0.5, 0.29, 0.12];
  s.at(new M4().makeRotationX(Math.PI / 2));
  s.turn(
    [
      [0.0072, -0.012, c],
      [0.0098, 0.012, c],
    ],
    10,
    c,
    { closed: true },
  );
  return s.done();
}

export default class Shooting {
  constructor(tools) {
    this.k = tools;
    this.at = "street";
    this.site = tools.here();
    this.prizes = this.site.prizes;
    this.hands = new Hands(tools.walker);
    this.fit = { hands: (dt) => this.lead(dt) };
    this.eye = { p: new V(), to: new V(), fov: 46 };
    this.focus = new V();
    this.soft = 1.2;
    this.ray = new THREE.Raycaster();
    const { site } = this;
    const here = site.place(STAND[0] + 0.4, STAND[1], 1.3);
    const m = live(site, site.light, here, { shine: 0.45 });
    this.gun = new THREE.Group();
    this.gun.matrixAutoUpdate = false;
    this.body = new THREE.Mesh(rifle(), m);
    this.bolt = new THREE.Mesh(lever(), m);
    this.bolt.position.z = 0.26;
    this.gun.add(this.body, this.bolt);
    const c = live(site, site.light, here);
    // those that wait on the counter, the one that flies
    this.corks = Array.from({ length: CORKS + 1 }, () => {
      const o = new THREE.Mesh(cork(), c);
      o.visible = false;
      return o;
    });
    this.shot = this.corks.at(-1);
    for (const o of [this.gun, ...this.corks]) {
      o.traverse((x) => {
        x.layers.set(1);
        x.frustumCulled = false;
      });
      site.live.add(o);
    }
    this.gun.visible = false;
  }

  dispose() {
    for (const o of [this.gun, ...this.corks]) {
      o.removeFromParent();
      o.traverse((x) => {
        x.geometry?.dispose();
        x.material?.dispose();
      });
    }
  }

  tell(news) {
    this.k.tell({ id: "shoot", ...news });
  }

  start() {
    const { walker, mover, follow, light, face } = this.k;
    walker.show(false);
    const [x, y, deg] = STAND;
    mover.place(x, -y, heading(deg));
    follow.snap(mover);
    walker.first = light.first = true;
    face.base = "focused";
    walker.begin("aim", 0);
    walker.act.fit = this.fit;
    this.hands.swing = { l: null, r: null };
    this.facing = new Q().setFromAxisAngle(UP, mover.yaw);
    this.gun.visible = true;
    // nobody walks between him and the lens
    this.site.people.keep({ x: x - 0.45, z: -y + 0.5, r: 1.6 });
    light.more(0.4);
    this.begin();
  }

  stop() {
    const { walker, face, light } = this.k;
    light.more(0);
    this.site.people.keep(null);
    this.gun.visible = false;
    for (const c of this.corks) c.visible = false;
    this.phase = null;
    this.prizes.again();
    face.base = "serious";
    if (walker.act) walker.begin(null, 0);
  }

  begin() {
    this.phase = "play";
    this.left = CORKS;
    this.t = 0;
    this.wait = 0.4;
    this.kick = 0;
    this.away = null;
    this.won = [];
    this.goal = this.prizes.list[8].home.clone();
    this.look_ = this.goal.clone();
    this.moved = undefined;
    this.prizes.again();
    this.corks.forEach((c, i) => {
      c.visible = i < CORKS;
      // in a small row on the counter, to his left
      c.position.copy(this.site.place(2.86, STAND[1] + 0.34 + i * 0.045, 0.99));
      c.rotation.set(Math.PI / 2, 0, i * 1.7);
    });
    this.tell({
      phase: "play",
      left: CORKS,
      won: [],
      ready: true,
      tried: false,
    });
  }

  key(name) {
    if (this.phase === "done") {
      if (["enter", "e", " "].includes(name) && this.t > 0.9) {
        this.phase = "wait";
        this.k.veil(() => this.begin());
      }
      return true;
    }
    if (name === " " || name === "e") this.fire();
    return true;
  }

  /** How far back the things stand that he sees at this height. */
  far(y) {
    const { rows } = this.prizes;
    let x = rows[0].x;
    for (const r of rows) if (y > r.y - 0.02) x = r.x;
    return x;
  }

  // where he aims: at the shelf that is in front of the pointer
  aim(real) {
    const { pointer, camera, down } = this.k;
    const g = this.goal;
    const dy =
      (down("KeyW") || down("ArrowUp") ? 1 : 0) -
      (down("KeyS") || down("ArrowDown") ? 1 : 0);
    const dz =
      (down("KeyD") || down("ArrowRight") ? 1 : 0) -
      (down("KeyA") || down("ArrowLeft") ? 1 : 0);
    if (dy || dz) {
      g.y += dy * 0.75 * real;
      g.z += dz * 0.95 * real;
      this.byKey = true;
    } else if (pointer.moved !== this.moved) {
      this.moved = pointer.moved;
      this.byKey = false;
    }
    if (!this.byKey) {
      this.ray.setFromCamera({ x: pointer.x, y: -pointer.y }, camera);
      const { origin, direction } = this.ray.ray;
      for (const { x, y } of this.prizes.rows) {
        const t = (x - origin.x) / direction.x;
        if (t < 0) continue;
        g.copy(origin).addScaledVector(direction, t);
        // over this shelf he looks at the next one
        if (g.y < y + 0.34) break;
      }
    }
    g.y = clamp(g.y, 0.85, 2.15);
    g.x = this.far(g.y);
    g.z = clamp(g.z, -28.3, -23.8);
  }

  /** The line of the barrel in the page's axes: from where, which way. */
  get line() {
    const from = new V(0, 0.004, LONG).applyMatrix4(this.gun.matrixWorld);
    const way = new V(0, 0, 1).transformDirection(this.gun.matrixWorld);
    return { from, way };
  }

  fire() {
    if (this.phase !== "play" || this.wait > 0 || this.away || !this.left)
      return;
    const { sound } = this.k;
    this.gun.updateMatrixWorld(true);
    const { from, way } = this.line;
    this.left--;
    this.wait = LOAD;
    this.kick = 1;
    this.corks[this.left].visible = false;
    sound.play("cork", { loud: -15, air: 0.6 });
    this.k.shake(0.22);
    // it drops a little on its way: what it will strike is known at once
    const mid = way.clone().multiplyScalar(FLIGHT);
    const hit = this.meet(from, mid);
    this.away = { from, v: mid, t: 0, hit };
    this.shot.visible = true;
    this.tell({ phase: "play", left: this.left, ready: false, tried: true });
  }

  // the first thing on its curve
  meet(from, v) {
    let best = null;
    const at = from.clone();
    const now = v.clone();
    for (let t = 0; t < 0.22; t += 0.01) {
      const to = at.clone().addScaledVector(now, 0.01);
      now.y -= DROP * 0.01;
      const way = to.clone().sub(at);
      const far = way.length();
      const h = this.prizes.hit(at, way.divideScalar(far));
      if (h && h.far * 1 <= far + 0.02) {
        best = { ...h, t: t + h.far / FLIGHT };
        break;
      }
      at.copy(to);
    }
    return best;
  }

  update(dt, real) {
    if (!this.phase || this.phase === "wait") return;
    this.t += real;
    const { sound, face } = this.k;
    if (this.phase === "play") this.aim(real);
    // the sights follow with the weight of the thing, and never stand quite still
    const t = this.k.calm ? 0 : this.t;
    const shake = this.phase === "play" ? 1 : 0;
    const g = this.goal
      .clone()
      .add(
        new V(
          0,
          shake * (0.011 * Math.sin(t * 1.7) + 0.005 * Math.sin(t * 5.1 + 1)),
          shake * (0.014 * Math.sin(t * 1.23 + 2) + 0.004 * Math.sin(t * 6.3)),
        ),
      );
    this.look_.lerp(g, 1 - Math.exp(-real * 9));
    this.kick *= Math.exp(-real * 9);
    const was = this.wait;
    this.wait = Math.max(0, this.wait - real);
    if (was > 0.8 && this.wait <= 0.8)
      sound.play("clank", { loud: -31, rate: 1.7, air: 0.3 });
    if (was > 0.42 && this.wait <= 0.42)
      sound.play("clank", { loud: -34, rate: 2.1, air: 0.3 });
    if (was > 0 && !this.wait && this.phase === "play" && this.left)
      this.tell({ phase: "play", ready: true });

    const a = this.away;
    if (a) {
      a.t += dt;
      const p = this.shot.position
        .copy(a.from)
        .addScaledVector(a.v, Math.min(a.t, a.hit?.t ?? 9));
      p.y -= 0.5 * DROP * Math.min(a.t, a.hit?.t ?? 9) ** 2;
      if (a.hit && !a.struck && a.t >= a.hit.t) {
        a.struck = true;
        this.prizes.strike(a.hit);
        sound.play("knock", { loud: -20, rate: 1.5, air: 0.5 });
      }
      if (a.struck) {
        // it jumps back off what it struck
        const u = a.t - a.hit.t;
        p.x -= 1.5 * u;
        p.y += 0.7 * u - 4.9 * u * u;
        p.z += 0.4 * u * Math.sign(a.hit.side || 1);
      }
      this.shot.rotation.x += real * 17;
      if (!a.struck && a.t > (a.hit?.t ?? 0.17) && !a.hit && !a.heard) {
        a.heard = true;
        sound.play("cloth", { loud: -31, rate: 1.4 });
      }
      if (a.t > 0.75) {
        this.away = null;
        this.shot.visible = false;
      }
    }
    this.prizes.update(dt, (p, how) => {
      if (how === "falls") {
        this.won.push(p.id);
        face.show("smile", 1.6);
        this.tell({ phase: "play", won: [...this.won], last: p.kind.name });
      } else if (how === "down") {
        sound.play("knock", { loud: -21, rate: 0.8, air: 0.7 });
        sound.play("bell.win", { loud: -25, at: 0.25, air: 0.8 });
      } else sound.play("tick", { loud: -34 });
    });
    if (this.phase === "play" && !this.left && !this.away && this.wait <= 0) {
      const moves = this.prizes.list.some(
        (p) =>
          p.state === "falls" || (p.state === "stands" && (p.lean || p.fall)),
      );
      if (!moves) {
        this.phase = "done";
        this.t = 0;
        face.base = this.won.length ? "smile" : "tired";
        this.k.bring({ prizes: this.won });
        this.tell({ phase: "done", won: [...this.won] });
      }
    }
  }

  // ---- the rifle at his shoulder, both hands on it

  lead(dt) {
    const { hands } = this;
    const { mover } = this.k;
    // while he loads, its muzzle goes up and the lever goes round
    const l = this.wait > 0 && this.left ? this.wait / LOAD : 0;
    const open = soft((1 - l) / 0.22) * soft(l / 0.3) * (l > 0 ? 1 : 0);
    const goal = Hands.own(mover, this.look_);
    const at = SHOULDER.clone();
    at.z -= 0.035 * this.kick;
    at.y -= 0.03 * open;
    const way = goal.sub(at).normalize();
    way.y += 0.34 * open + 0.035 * this.kick;
    way.x += 0.16 * open;
    way.normalize();
    const q = aimed(way, -7 - 26 * open);
    this.gun.matrix
      .compose(mover.p, this.facing, ONE)
      .multiply(new M4().compose(at, q, ONE));
    this.gun.matrixWorldNeedsUpdate = true;
    this.bolt.rotation.set(0, 0, 1.15 * open);
    this.bolt.position.z = 0.26 - 0.05 * open;

    // his right hand round its neck, the first finger at the trigger
    const grip = new V(0, -0.024, GRIP).applyQuaternion(q).add(at);
    const right = turned(
      new V(0.28, -0.3, 0.91).applyQuaternion(q).toArray(),
      new V(0.93, 0.28, -0.12).applyQuaternion(q).toArray(),
    );
    const palm = new V(0.0, 0.074, -0.024).applyQuaternion(right);
    hands.reach("r", grip.clone().sub(palm), right, dt);
    const back = q.clone().invert();
    const v = new V();
    const far = (p) => {
      v.copy(p).sub(at).applyQuaternion(back);
      const y = v.y + 0.02;
      return Math.hypot(v.x, y * 0.9) - 0.0165;
    };
    hands.wrap("r", far, { least: [8, 10, 6], most: [70, 84, 50] });
    hands.thumb("r", [10, 20, 16, 8, 22]);

    // his left under it; while he loads it reaches for a cork
    const fore = new V(0.004, -0.032, FORE).applyQuaternion(q).add(at);
    const left = turned(
      new V(-0.74, 0.1, 0.66).applyQuaternion(q).toArray(),
      new V(0.12, 0.98, -0.02).applyQuaternion(q).toArray(),
    );
    const under = new V(0, 0.062, -0.022).applyQuaternion(left);
    hands.reach("l", fore.clone().sub(under), left, dt);
    const hold = (p) => {
      v.copy(p).sub(at).applyQuaternion(back);
      return Math.hypot(v.x, (v.y + 0.012) * 0.9) - 0.0195;
    };
    hands.wrap("l", hold, { least: [10, 14, 8], most: [72, 84, 52] });
    hands.thumb("l", [4, 16, 14, 2, 34]);
  }

  look() {
    // over his right shoulder; the lens turns only a part of what the rifle does
    const { eye } = this;
    const { mover } = this.k;
    const own = (v) => v.applyQuaternion(this.facing).add(mover.p);
    const g = Hands.own(mover, this.look_);
    eye.p.copy(own(new V(-0.98 - 0.1 * g.x, 1.84, -0.86)));
    eye.to.copy(own(new V(-0.1 + g.x * 0.36, 1.36 + (g.y - 1.42) * 0.3, 2.3)));
    eye.fov = 39;
    this.focus.copy(this.look_);
    return eye;
  }

  /** The ring that says where he aims. */
  lay(el, camera, W, H) {
    const ring = el.children[0];
    if (!ring || !this.look_) return;
    const v = (this.spot ??= new V()).copy(this.look_).project(camera);
    const x = (v.x * 0.5 + 0.5) * W;
    const y = (-v.y * 0.5 + 0.5) * H;
    ring.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  }
}
const ONE = new V(1, 1, 1);
