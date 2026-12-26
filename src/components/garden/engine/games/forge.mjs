// A blade out of a bar of steel: into the fire until it glows, onto the anvil
// while it's hot, blow by blow in time; into the fire once more, and then into
// the water at the right moment. What comes out hangs on the workshop's wall.
import * as THREE from "three";
import { aimed, Hands, turned } from "../../hero/hands.mjs";
import { SW } from "../../hero/stance.mjs";
import * as S from "../shaders.mjs";
import { live } from "../things.mjs";
import { haft, long, NAMES, Steel } from "./blade.mjs";
import { Facets } from "./facets.mjs";
import { Sparks } from "./sparks.mjs";

const { Vector3: V, Matrix4: M4, Quaternion: Q } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
const rnd = (a, b) => a + Math.random() * (b - a);

export const moves = "forge";
export const once = {
  forge_hit: { free: 0.5, fade: 0.05 },
  forge_dip: { free: 2.2, fade: 0.25 },
};

// In the workshop's own axes: x along it, y towards its back, z from its floor.
const FIRE = {
  him: [-2.62, 0.98, 0],
  lens: { p: [-1.06, 2.24, 1.52], to: [-2.6, 1.3, 1.12], fov: 45 },
};
const ANVIL = {
  him: [-1.71, 0.305, 0],
  lens: { p: [-0.58, 2.02, 1.44], to: [-1.76, 0.42, 1.0], fov: 45 },
};
const TUB = {
  him: [-2.62, 0.66, 90],
  lens: { p: [-2.12, -1.15, 1.5], to: [-2.86, 0.62, 1.02], fov: 42 },
};
const SHOW = {
  him: [-1.55, 0.02, 180],
  lens: { p: [-1.02, -1.72, 1.42], to: [-1.62, 0.02, 1.27], fov: 36 },
};
const TOP = 0.761;
/** Where the hammer meets it. */
const HIT = [-1.68, 0.78];

const BLOWS = 6;
/** Seconds from the key to the blow. */
const FALL = 0.108;

// The tongs, in his own axes (his left, up, ahead of him): which way they go
// from the steel to his hand, and how long they are.
const TONGS = {
  fire: { way: new V(0.14, 0.36, -0.92).normalize(), long: 0.42 },
  anvil: { way: new V(0.72, 0.42, -0.56).normalize(), long: 0.36 },
};
/** Where something lies on his open hand, seen from its wrist. */
const PALMED = new V(0.004, 0.1, -0.021);
/** That hand, thumb to little finger (hands.mjs says how it's meant). */
const PALM = [
  [4, 12, 14, 0, 10],
  [14, 24, 14],
  [11, 20, 12],
  [12, 20, 12],
  [18, 26, 16],
];

/** Right, good enough, or not: how far off the beat a key may be. */
const TIGHT = 0.085;
const LOOSE = 0.2;

export default class Forging {
  constructor(tools) {
    this.k = tools;
    const { world, light, meta, him } = tools;
    const { shop } = meta.places;
    this.shop = shop;
    this.up = shop.at[2] + shop.floor;
    this.group = new THREE.Group();
    this.group.visible = false;
    world.scene.add(this.group);
    const spot = this.place(-1.9, 0.9, 1);
    this.steel = new Steel(world, light, spot);
    this.group.add(this.steel.mesh);
    this.iron = live(world, light, spot, { shine: 0.5 });
    this.wood = live(world, light, this.place(-1.6, 0, 1.2), { shine: 0.15 });

    // the tongs: two arms from his hand to the steel, crossed at a pin
    const t = new Facets();
    const IRON = [0.05, 0.048, 0.046, 0.6];
    for (const s of [1, -1]) {
      t.bar(
        [s * 0.011, -0.16, 0],
        [-s * 0.006, 0.72, 0],
        [
          [0.0055, 0],
          [0.007, 0.5],
          [0.0075, 1],
        ],
        6,
        IRON,
      );
      t.bar(
        [-s * 0.006, 0.72, 0],
        [s * 0.014, 0.8, 0],
        [
          [0.0075, 0],
          [0.008, 1],
        ],
        6,
        IRON,
      );
      t.bar(
        [s * 0.014, 0.8, 0],
        [s * 0.0075, 1, 0],
        [
          [0.008, 0],
          [0.006, 1],
        ],
        6,
        IRON,
      );
    }
    t.bar(
      [0, 0.72, -0.013],
      [0, 0.72, 0.013],
      [
        [0.01, 0],
        [0.01, 1],
      ],
      8,
      IRON,
    );
    this.tongs = this.mesh(t.done(), this.iron);

    // the hammer, where the sword would be
    const h = new Facets();
    h.bar(
      [0, 0, 0],
      [0.4, 0, 0],
      [
        [0.013, 0],
        [0.0155, 0.3],
        [0.0135, 1],
      ],
      8,
      [0.2, 0.115, 0.055],
    );
    h.plate([0.365, 0, 0], [0.058, 0.125, 0.058], [0.055, 0.053, 0.052, 0.75], {
      bevel: 0.009,
    });
    this.hammer = this.mesh(h.done(), live(world, light, spot, { shine: 0.5 }));
    this.hammer.removeFromParent();
    this.hammer.position.x = SW.pommel;
    this.hand = him.poser.b.cc_sword;
    this.left = him.poser.b.handl;
    this.grip = this.mesh(haft(Facets), this.wood);

    // his hands are led to what they hold: the tongs, and the finished blade
    this.hands = new Hands(tools.walker);
    this.fists = {
      tongs: this.hands.round("l", 0.0125, 48),
      haft: this.hands.round("r", 0.0155, 24),
    };
    this.palm = this.hands.aside(() => this.hands.bent("l", PALM));
    this.fit = { hands: (dt) => this.lead(dt) };

    this.sparks = new Sparks(world.scene, this.up);
    // what the glow does to him
    this.lamp = new THREE.PointLight(0xff6a22, 0, 2.6, 1.6);
    this.group.add(this.lamp);
    const g = new THREE.InstancedBufferGeometry();
    g.index = world.quad.index;
    g.setAttribute("position", world.quad.attributes.position);
    g.setAttribute(
      "iA",
      new THREE.InstancedBufferAttribute(
        new Float32Array(64 * 4).map(() => Math.random()),
        4,
      ),
    );
    g.instanceCount = 64;
    this.steam = this.mesh(
      g,
      world.material(
        S.steamV,
        S.steamF,
        {
          t: { value: 99 },
          org: { value: this.place(-3.16, 0.62, 0.52) },
          out_: { value: new THREE.Vector2(0.34, 1) },
          tone: { value: new V(0.5, 0.47, 0.45) },
        },
        {
          transparent: true,
          depthWrite: false,
          premultipliedAlpha: true,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneMinusSrcAlphaFactor,
        },
      ),
    );
    this.steam.renderOrder = 8;
    // the hammer that lies on the anvil otherwise
    const c = Math.cos(shop.turn);
    const s = Math.sin(shop.turn);
    const mid = this.place(-1.55, 0.67, TOP + 0.038);
    this.box = new M4()
      .makeBasis(new V(c, 0, -s), new V(0, 1, 0), new V(s, 0, c))
      .setPosition(mid)
      .multiply(new M4().makeScale(0.24, 0.0445, 0.21));
    this.eye = { p: new V(), to: new V(), fov: 40 };
    this.focus = new V();
    this.soft = 4;
  }

  mesh(g, m) {
    const o = new THREE.Mesh(g, m);
    o.layers.set(1);
    o.frustumCulled = false;
    this.group.add(o);
    return o;
  }

  /** From the workshop's axes to the page's. */
  place(x, y, z = 0) {
    const { at, turn } = this.shop;
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    return new V(at[0] + x * c - y * s, this.up + z, -(at[1] + x * s + y * c));
  }
  way(x, y, z = 0) {
    return this.place(x, y, z).sub(this.place(0, 0, 0));
  }

  /** He goes to a place, and the lens with him: a cut, as in a film. */
  stand(stage) {
    const { mover, follow, light, walker, him } = this.k;
    this.stage = stage;
    const [x, y, deg] = stage.him;
    const p = this.place(x, y);
    // deg: turned to his left from the back wall
    const to = this.way(
      -Math.sin((deg * Math.PI) / 180),
      Math.cos((deg * Math.PI) / 180),
    );
    mover.place(p.x, p.z, Math.atan2(to.x, to.z));
    follow.snap(mover);
    walker.first = light.first = true;
    him.life.reset();
    this.near = 0;
    this.roll = null;
    this.hands.swing = { l: null, r: null };
  }

  /** One of his moves, with his hands led to what he holds. */
  move(name, sec) {
    const { walker } = this.k;
    walker.begin(name, sec);
    walker.act.fit = this.fit;
  }

  // ---- his hands, once a frame, from inside his move. All in his own axes.

  lead(dt) {
    const { hands, stage } = this;
    if (stage === SHOW) return this.present(dt);
    const { P } = hands;
    const fist = this.fists.tongs;
    let at;
    let to;
    if (stage === TUB) {
      // here the steel hangs from his hand
      at = new V(0, 0.075, -0.028)
        .applyQuaternion(P.quat("handl"))
        .add(P.pos("handl"));
      to = new V(-0.02, -0.2, 0.13).normalize();
    } else {
      const { way, long: l } = stage === FIRE ? TONGS.fire : TONGS.anvil;
      const end = this.steel.mesh.localToWorld(new V(0.03, 0, 0));
      at = Hands.own(this.k.mover, end).addScaledVector(way, l);
      to = way.clone().negate();
    }
    this.roll ??= hands.roll("l", fist, at, to);
    hands.hold("l", fist, at, aimed(to, this.roll), dt);
  }

  // He holds it out before him, its back on his metal palm and the edge up, and
  // turns it a little so that the light runs along it.
  present(dt) {
    const { hands } = this;
    const up = soft((this.t - 0.1) / 0.9);
    const turn = 0.2 + 0.17 * Math.sin(this.t * 0.9) * up;
    const at = new V(-0.25, 1.13 + 0.09 * up, 0.33 + 0.045 * up);
    const along = new V(1, 0.05, 0.02).normalize();
    // which way its back looks: down
    const back = new V(0, -Math.cos(turn), Math.sin(turn) * -1);
    this.held = { at, along, back };

    const grip = at.clone().addScaledVector(along, -0.118);
    this.roll ??= hands.roll("r", this.fists.haft, grip, along);
    // his fist turns with it
    const q = aimed(along, this.roll);
    q.premultiply(new Q().setFromAxisAngle(along, 0.2 - turn));
    hands.hold("r", this.fists.haft, grip, q, dt);

    const u = 0.7;
    const rest = at
      .clone()
      .addScaledVector(along, this.steel.line(u).x)
      .addScaledVector(back, this.steel.line(u).y + 0.0145);
    const open = turned([-0.12, 0.12, 1], [0.05, 1, -0.1]);
    this.lay_ ??= hands.eased(
      "l",
      hands.P.pos("arm_stretchl"),
      rest,
      PALMED,
      open,
      24,
    );
    hands.reach(
      "l",
      rest.sub(PALMED.clone().applyQuaternion(this.lay_)),
      this.lay_,
      dt,
    );
    hands.fingers("l", this.palm);
  }

  start() {
    const { walker, face } = this.k;
    walker.show(false);
    this.group.visible = true;
    face.base = "focused";
    this.begin();
  }

  stop() {
    const { walker, world, sound } = this.k;
    this.hammer.removeFromParent();
    this.group.visible = false;
    world.take(null);
    this.lamp.intensity = 0;
    this.phase = null;
    sound.fire(0);
    if (walker.act) walker.begin(null, 0);
  }

  dispose() {
    this.steel.dispose();
    this.sparks.dispose();
    this.hammer.geometry.dispose();
    this.hammer.material.dispose();
    this.group.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      o.material.dispose();
    });
    this.group.removeFromParent();
  }

  tell(news) {
    this.k.tell({ id: "forge", ...news });
  }

  begin() {
    this.grown = this.goal = 0;
    this.points = 0;
    this.of = 0;
    this.round = 0;
    this.seed = Math.floor(rnd(1, 1e6));
    this.steel.u.seed.value = (this.seed % 97) / 7;
    this.steel.u.done.value = 0;
    this.grip.visible = false;
    this.fire(true);
  }

  /** Into the embers, until he takes it out. */
  fire(first = false) {
    const { world } = this.k;
    world.take(null);
    this.hammer.removeFromParent();
    this.stand(FIRE);
    this.move("forge_fire", 0);
    this.heat = first ? 0.12 : 0.34;
    this.phase = "fire";
    this.t = 0;
    this.tongs.visible = true;
    this.tell({
      phase: "fire",
      round: this.round,
      verdict: first ? null : this.verdict,
    });
  }

  /** On the anvil, blow by blow. */
  anvil() {
    const { world } = this.k;
    this.stand(ANVIL);
    world.take(this.box);
    this.hand.add(this.hammer);
    this.hammer.traverse((o) => o.layers.set(1));
    this.move("forge_wait", 0);
    this.phase = "anvil";
    this.t = 0;
    // a cold bar gives him less time
    this.beats = Array.from({ length: BLOWS }, (_, i) => ({
      at: 1.25 + i * (0.98 - 0.09 * this.round),
      how: null,
    }));
    this.beat = 0;
    this.slide = 0;
    this.tell({
      phase: "anvil",
      round: this.round,
      verdict: this.verdict,
      beat: 0,
      of: BLOWS,
    });
  }

  /** At the tub: it cools, and there is one good moment. */
  tub() {
    const { world } = this.k;
    world.take(null);
    this.hammer.removeFromParent();
    this.stand(TUB);
    this.move("forge_fire", 0);
    this.phase = "tub";
    this.t = 0;
    this.heat = Math.min(this.heat, 0.92);
    this.tell({ phase: "tub", verdict: this.verdict });
  }

  show() {
    const { face, sound } = this.k;
    this.stand(SHOW);
    this.move("forge_show", 0);
    this.phase = "done";
    this.t = 0;
    this.lay_ = null;
    this.heat = 0;
    this.goal = this.grown = 1;
    this.steel.u.done.value = 1;
    this.grip.visible = true;
    this.tongs.visible = false;
    face.base = "smile";
    sound.shine();
    const score = this.points / this.of;
    const [name, meaning] = NAMES[this.seed % NAMES.length];
    this.k.hang?.(this.seed);
    this.tell({ phase: "done", name, meaning, seed: this.seed, share: score });
  }

  key(name) {
    if (name === "up") return true;
    if (![" ", "e", "enter"].includes(name)) return false;
    const { walker, sound, face } = this.k;
    if (this.phase === "fire" && this.t > 0.5) {
      const h = this.heat;
      const right = h > 0.72 && h < 0.97;
      this.verdict = right ? "right" : h >= 0.97 ? "hot" : "cold";
      this.score(right ? 1 : 0.4);
      sound.tong();
      if (!right) face.show("surprised", 0.8);
      this.phase = "cut";
      this.k.veil(() => (this.round < 2 ? this.anvil() : this.tub()));
      return true;
    }
    if (this.phase === "anvil") {
      if (walker.act?.name === "forge_hit" && walker.act.t < 0.3) return true;
      this.move("forge_hit", 0.05);
      this.blow = { t: 0 };
      sound.swing();
      return true;
    }
    if (this.phase === "tub" && this.t > 0.4) {
      const right = this.heat > 0.38 && this.heat < 0.66;
      this.verdict = right ? "right" : this.heat >= 0.66 ? "hot" : "cold";
      this.score(right ? 1 : 0.4);
      this.phase = "dip";
      this.t = 0;
      this.move("forge_dip", 0.2);
      this.tell({ phase: "dip", verdict: this.verdict });
      return true;
    }
    if (this.phase === "done" && this.t > 1.4) {
      this.phase = "wait";
      this.k.veil(() => this.begin());
    }
    return true;
  }

  score(k) {
    this.points += k;
    this.of++;
  }

  /** The hammer comes down: how near to the beat was it? */
  strike() {
    const { sound, face } = this.k;
    // the key is meant to be pressed when the ring closes
    const t = this.t - FALL;
    const b = this.beats[this.beat];
    const off = b ? Math.abs(t - b.at) : 9;
    const how = off < TIGHT ? "tight" : off < LOOSE ? "good" : "off";
    const spot = this.place(HIT[0], HIT[1], TOP + 0.012);
    const hot = clamp((this.heat - 0.22) * 1.8, 0, 1);
    if (how === "off") {
      sound.anvil(0.35, false);
      this.sparks.throw(spot, Math.round(5 * hot), 1.3, this.way(0, 0.6, 0.4));
      if (b && t > b.at - 0.45) {
        b.how = "off";
        this.next();
      }
      this.score(0);
      face.show("surprised", 0.5);
    } else {
      b.how = how;
      this.score(how === "tight" ? 1 : 0.7);
      this.goal = Math.min(
        1,
        this.goal + (how === "tight" ? 0.088 : 0.075) * (0.55 + 0.45 * hot),
      );
      sound.anvil(how === "tight" ? 1 : 0.75, true);
      this.sparks.throw(
        spot,
        Math.round((how === "tight" ? 46 : 26) * (0.25 + 0.75 * hot)),
        how === "tight" ? 3.1 : 2.2,
        this.way(0, 0.5, 0.5),
      );
      this.flash = how === "tight" ? 1 : 0.6;
      this.next();
    }
    this.k.shake(how === "tight" ? 0.42 : 0.22);
    this.jump = 1;
  }

  next() {
    this.beat++;
    this.slide = 0.055 * Math.sin(this.beat * 2.4);
    this.tell({
      phase: "anvil",
      beat: this.beat,
      of: BLOWS,
      how: this.beats[this.beat - 1].how,
    });
    if (this.beat === BLOWS) {
      this.round++;
      this.over = this.t + 0.95;
    }
  }

  update(dt, real) {
    if (!this.phase) return;
    const { sound, walker, world } = this.k;
    this.t += dt;
    const time = world.u.time.value;
    if (this.phase === "fire") {
      // slowly at first, then all at once
      this.heat += dt * (0.115 + 0.13 * this.heat);
      if (this.heat > 1)
        this.sparks.throw(
          this.place(-2.72, 1.86, 0.9),
          Math.random() < 0.4 ? 3 : 0,
          1.6,
        );
      if (this.heat > 1.22) this.key(" ");
      sound.fire(0.6 + 0.4 * this.heat);
    } else if (this.phase === "anvil") {
      this.heat *= Math.exp(-dt * 0.13);
      if (this.blow) {
        this.blow.t += dt;
        if (this.blow.t >= FALL) {
          this.blow = null;
          this.strike();
        }
      }
      const b = this.beats[this.beat];
      if (b && this.t > b.at + LOOSE + 0.02 && !this.blow) {
        b.how = "off";
        this.score(0);
        this.next();
      }
      if (this.over && this.t > this.over) {
        this.over = null;
        this.verdict = null;
        this.phase = "cut";
        this.k.veil(() => this.fire());
      }
      sound.fire(0.35);
    } else if (this.phase === "tub") {
      this.heat *= Math.exp(-dt * 0.36);
      if (this.heat < 0.2) this.key(" ");
      sound.fire(0.3);
    } else if (this.phase === "dip") {
      if (this.t > 0.55 && !this.hiss) {
        this.hiss = true;
        this.steam.material.uniforms.t.value = 0;
        sound.quench(clamp(this.heat * 1.5, 0.3, 1));
        this.k.shake(0.2);
      }
      if (this.hiss) this.heat *= Math.exp(-dt * 5);
      if (this.t > 2.15) {
        this.hiss = false;
        this.phase = "cut";
        this.k.veil(() => this.show());
      }
    }
    if (walker.act?.name === "forge_hit" && walker.act.t > 0.56)
      this.move("forge_wait", 0.12);
    const { steam } = this;
    steam.material.uniforms.t.value += dt;
    steam.visible = steam.material.uniforms.t.value < 6;
    this.grown += (this.goal - this.grown) * (1 - Math.exp(-dt * 13));
    this.steel.set(Math.round(this.grown * 400) / 400);
    this.steel.u.heat.value = this.heat;
    this.flash = (this.flash ?? 0) * Math.exp(-real * 9);
    this.jump = (this.jump ?? 0) * Math.exp(-dt * 16);
    this.near += dt;
    this.lie(time);
    this.sparks.update(dt);
  }

  /** Where the steel is now, and the tongs that hold it. */
  lie(time) {
    const m = this.steel.mesh;
    const set = (at, along, back) => {
      const x = along.normalize();
      const z = x.clone().cross(back).normalize();
      const y = z.clone().cross(x);
      m.position.copy(at);
      m.quaternion.setFromRotationMatrix(new M4().makeBasis(x, y, z));
    };
    if (this.stage === FIRE)
      // he moves it about in the embers
      set(
        this.place(
          -2.735 + 0.008 * Math.sin(time * 1.3),
          1.62 + 0.013 * Math.sin(time * 0.9),
          0.945 + 0.003 * Math.sin(time * 2.1),
        ),
        this.way(0.05, 0.98, -0.2),
        this.way(1, 0, 0),
      );
    else if (this.stage === ANVIL) {
      this.slid = (this.slid ?? 0) + (this.slide - (this.slid ?? 0)) * 0.2;
      const x = HIT[0] - Math.min(0.29, long(this.grown) * 0.5) + this.slid;
      set(
        this.place(x, HIT[1], TOP + 0.007 + 0.006 * this.jump),
        this.way(1, 0.015, 0),
        this.way(0, 1, 0),
      );
    } else if (this.stage === TUB) {
      const hand = this.fist().at;
      set(
        hand.add(this.way(-0.13, 0.02, -0.2)),
        this.way(-0.24, 0.06, -0.95),
        this.way(1, 0, 0.2),
      );
    } else {
      const { at, along, back } = this.held;
      const { hero } = this.k.him;
      set(
        hero.localToWorld(at.clone()),
        along.clone().transformDirection(hero.matrixWorld),
        back.clone().transformDirection(hero.matrixWorld),
      );
    }
    m.updateMatrixWorld(true);
    this.grip.position.copy(m.position);
    this.grip.quaternion.copy(m.quaternion);
    if (this.tongs.visible) {
      const { at, q } = this.fist();
      const to = m.localToWorld(new V(0.03, 0, 0)).sub(at);
      this.tongs.scale.set(1, to.length(), 1);
      this.tongs.position.copy(at);
      // along the line to the steel, and flat in his fist
      const x = new V(1, 0, 0).applyQuaternion(q);
      const y = to.normalize();
      x.addScaledVector(y, -x.dot(y)).normalize();
      this.tongs.quaternion.setFromRotationMatrix(
        new M4().makeBasis(x, y, new V().crossVectors(x, y)),
      );
    }
    const mid = m.localToWorld(this.steel.line(0.55));
    this.focus.copy(mid);
    this.lamp.position.copy(mid).y += 0.05;
    const h = clamp(this.heat, 0, 1.2);
    // the bellows
    const blow = this.stage === FIRE ? 0.55 + 0.45 * Math.sin(time * 2.1) : 0;
    const { hearth } = this.k.world.u;
    hearth.value.w += (blow - hearth.value.w) * 0.1;
    const breath = Math.floor((time * 2.1) / 6.2832 + 0.25);
    if (this.stage === FIRE && breath !== this.breath) this.k.sound.bellows();
    this.breath = breath;
    const embers =
      this.stage === FIRE
        ? 1.5 + 0.35 * Math.sin(time * 9) * Math.sin(time * 5.3)
        : 0;
    this.lamp.intensity = embers + 2.6 * h * h * (1 + 2.2 * this.flash);
    this.lamp.color.setRGB(1, 0.24 + 0.3 * h, 0.06 + 0.14 * h * h);
  }

  /** The middle of his metal fist on the page, and how what he holds is turned. */
  fist() {
    this.left.updateWorldMatrix(true, false);
    const [at, q] = [new V(), new Q()];
    this.left.matrixWorld.decompose(at, q, new V());
    const { wrist, q: own } = this.fists.tongs;
    q.multiply(own.clone().invert());
    return { at: at.sub(wrist.clone().applyQuaternion(q)), q };
  }

  look() {
    const { p, to, fov } = this.stage.lens;
    const k = this.near;
    const [x, y, z] = p;
    // it creeps closer
    const u = 1 - Math.exp(-k * 0.35);
    const done = this.phase === "done" ? 0.2 : 0.06;
    this.eye.p.copy(
      this.place(
        x + (to[0] - x) * done * u,
        y + (to[1] - y) * done * u,
        z + (to[2] - z) * done * u,
      ),
    );
    this.eye.to.copy(this.place(...to));
    this.eye.fov = fov;
    return this.eye;
  }

  /** The ring that closes round the next blow. */
  lay(el, camera, W, H) {
    const child = el.firstElementChild;
    if (!child) return;
    const b = this.phase === "anvil" ? this.beats[this.beat] : null;
    const left = b ? b.at - this.t : 9;
    const v = this.place(HIT[0], HIT[1], TOP + 0.01).project(camera);
    child.style.transform = `translate3d(${((v.x * 0.5 + 0.5) * W).toFixed(1)}px, ${((-v.y * 0.5 + 0.5) * H).toFixed(1)}px, 0)`;
    child.style.setProperty("--left", clamp(left / 0.85, 0, 1).toFixed(3));
    child.style.opacity = left < 0.85 && left > -LOOSE ? "1" : "0";
  }
}
