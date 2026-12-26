// What the visitor wrote at the computer comes true in the garden: "When he
// jumps, it rains." Each line is a pair: when, and what then. The words
// themselves are the page's; here are only their names.
import * as THREE from "three";
import { boxes } from "./evening.mjs";
import { solid } from "./games/facets.mjs";
import { fish, KOI } from "./games/koi.mjs";
import * as S from "./shaders.mjs";
import { live } from "./things.mjs";

const { Vector3: V } = THREE;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};
const rnd = (a, b) => a + Math.random() * (b - a);

/** How long each lasts, in seconds; what isn't here happens once. */
const LASTS = {
  rain: 15,
  snow: 26,
  petals: 10,
  giant: 30,
  gold: 22,
  high: 14,
};
/** How quickly it comes and goes: a share of the way each second. */
const EASE = {
  rain: [0.7, 0.5],
  snow: [0.55, 0.4],
  petals: [1.3, 0.7],
  gold: [0.55, 0.5],
  high: [9, 9],
};
/** Not again before so many seconds. */
const PAUSE = { koi: 3, fireworks: 4, lanterns: 16, bell: 4 };

const GOLD = [
  [1.15, 0.62, 0.1],
  [1.5, 1.02, 0.3],
];
const TONES = [
  [1, 0.12, 0.08],
  [1, 0.55, 0.12],
  [0.55, 0.75, 1],
  [1, 0.86, 0.55],
  [1, 0.3, 0.5],
];

/** A paper lantern without its float: middle, size, colour, glow, narrower on top, lid. */
const PAPER = [
  [[0, 0, 0.1], [0.19, 0.19, 0.24], [0.9, 0.72, 0.48], 1, 0.82, false],
  [[0, 0, 0.222], [0.158, 0.158, 0.008], [0.9, 0.72, 0.48], 0.8],
  [
    [0, 0.092, -0.018],
    [0.19, 0.008, 0.008],
    [0.16, 0.09, 0.05],
  ],
  [
    [0, -0.092, -0.018],
    [0.19, 0.008, 0.008],
    [0.16, 0.09, 0.05],
  ],
  [
    [0.092, 0, -0.018],
    [0.008, 0.19, 0.008],
    [0.16, 0.09, 0.05],
  ],
  [
    [-0.092, 0, -0.018],
    [0.008, 0.19, 0.008],
    [0.16, 0.09, 0.05],
  ],
];

// bends a fish in the air as it swims
const SWIM = S.liveV
  .replace(
    "vec4 w = modelMatrix * vec4(position, 1.);",
    "vec3 q = position; float bend = clamp(.62 - q.x, 0., 1.2); q.z += sin(q.x * 6. + time * beat) * .085 * bend * bend; vec4 w = modelMatrix * vec4(q, 1.);",
  )
  .replace(
    "uniform mat4 shMat;",
    "uniform mat4 shMat; uniform float time, beat;",
  );

export class Wishes {
  /** @param k { R, world, light, props, sound, film, mover, walker, meta, shake } */
  constructor(k) {
    this.k = k;
    this.lines = [];
    this.on = Object.fromEntries(
      Object.keys(LASTS).map((n) => [n, { k: 0, left: 0 }]),
    );
    this.last = {};
    this.every = 8;
    this.was = {};
    this.trash = [];
    this.rockets = [];
    this.leaps = [];
    /** While he shows it at the computer, nothing happens by itself. */
    this.quiet = false;
  }

  /** A new program. lines: [[when, then], ...] */
  write(lines) {
    this.lines = lines.map(([when, then]) => ({ when, then }));
    this.every = 6;
    this.was = {};
    // what is no longer asked for goes away
    for (const [n, o] of Object.entries(this.on))
      if (!this.lines.some((l) => l.then === n)) o.left = 0;
  }

  /** All of it ends at once. */
  still() {
    for (const o of Object.values(this.on)) o.k = o.left = 0;
    this.wetness = this.lies = 0;
    this.was = {};
    this.last = {};
    this.rockets.forEach((r) => (r.at -= 99));
    this.leaps.forEach((l) => l.m && this.drop(l.m));
    this.leaps = [];
    if (this.big) this.drop(this.big.m);
    this.big = null;
    if (this.paper) this.paper.visible = false;
  }

  /** Something happened: jump, cut, draw, bell. */
  hear(what) {
    if (this.quiet) return;
    for (const l of this.lines) if (l.when === what) this.make(l.then);
  }

  /** Makes it come true, now. */
  make(then) {
    const now = this.k.world.u.time.value;
    if (LASTS[then]) {
      this.on[then].left = LASTS[then];
      if (then === "giant") this.giant();
      if (then === "rain" || then === "snow" || then === "petals")
        this.falls(then);
      return;
    }
    if (now - (this.last[then] ?? -99) < (PAUSE[then] ?? 0)) return;
    this.last[then] = now;
    if (then === "koi") this.jumps();
    else if (then === "fireworks") this.fireworks();
    else if (then === "lanterns") this.lanterns();
    else if (then === "bell") {
      this.k.props.ring();
      this.k.sound.bell();
    }
  }

  // ---- rain, snow and petals

  falls(kind) {
    const { world, R } = this.k;
    world.skylight(R);
    this.air ??= {};
    if (this.air[kind]) return;
    const [n, size, go, i] = {
      rain: [3200, [15, 8.5, 15], [0.9, -9.4, 0.4], 0],
      snow: [2400, [15, 8, 15], [0.32, -0.82, 0.2], 1],
      petals: [9000, [12, 6, 12], [3.6, -0.55, 1.7], 2],
    }[kind];
    const g = new THREE.InstancedBufferGeometry();
    g.index = world.quad.index;
    g.setAttribute("position", world.quad.attributes.position);
    const a = new Float32Array(n * 4).map(() => Math.random());
    const b = new Float32Array(n * 4).map(() => Math.random());
    for (let j = 0; j < n; j++) a[j * 4 + 3] = (j + 0.5) / n;
    g.setAttribute("iA", new THREE.InstancedBufferAttribute(a, 4));
    g.setAttribute("iB", new THREE.InstancedBufferAttribute(b, 4));
    g.instanceCount = n;
    const clear = {
      transparent: true,
      depthWrite: false,
      premultipliedAlpha: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    };
    const k = { value: 0 };
    const m = world.material(
      S.fallV,
      S.fallF,
      {
        k,
        kind: { value: i },
        size: { value: new V(...size) },
        go: { value: new V(...go) },
      },
      kind === "petals" ? {} : clear,
    );
    const mesh = this.mesh(g, m, 1, 7);
    this.air[kind] = { k, meshes: [mesh] };
    if (kind !== "rain") return;
    const h = g.clone();
    h.instanceCount = 420;
    const c = new Float32Array(420 * 4).map(() => Math.random());
    h.setAttribute("iA", new THREE.InstancedBufferAttribute(c, 4));
    this.air.rain.meshes.push(
      this.mesh(h, world.material(S.patterV, S.patterF, { k }, clear), 1, 6),
    );
  }

  mesh(g, m, layer = 0, order = 0) {
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = false;
    o.layers.set(layer);
    o.renderOrder = order;
    this.k.world.scene.add(o);
    this.trash.push(o);
    return o;
  }

  drop(o) {
    o.removeFromParent();
    o.geometry.dispose();
    o.material.dispose();
    this.trash = this.trash.filter((x) => x !== o);
  }

  // ---- the koi

  carp(kind) {
    const { world, light } = this.k;
    const m = live(world, light, new V(0.2, 0.8, 0.6), {
      vertex: SWIM,
      gain: 1.05,
      shine: 0.35,
      beat: { value: 9 },
    });
    return this.mesh(solid(fish(KOI[kind])), m);
  }

  /** Five of them, one after the other, in a bow over the water. */
  jumps() {
    const { world } = this.k;
    const now = world.u.time.value;
    for (let i = 0; i < 5; i++) {
      const a = rnd(0, 6.28);
      const way = rnd(0, 6.28);
      const far = rnd(0.9, 1.4);
      this.leaps.push({
        at: now + 0.1 + i * 0.42 + rnd(0, 0.2),
        sec: rnd(0.95, 1.15),
        from: new V(0.2 + Math.cos(a) * 1.7, -0.12, 0.9 + Math.sin(a) * 1.05),
        go: new V(Math.cos(way) * far, 0, Math.sin(way) * far),
        high: rnd(0.75, 1.15),
        long: rnd(0.42, 0.6),
        kind: [0, 1, 2, 4, 5][i],
      });
    }
  }

  splash(p, k) {
    const { world, sound } = this.k;
    world.ripple(p.x, -p.z, 0.8 + k);
    sound.splash(k);
  }

  leaping(t) {
    for (const l of this.leaps) {
      const u = (t - l.at) / l.sec;
      if (u < 0) continue;
      if (!l.m) {
        l.m = this.carp(l.kind);
        l.m.scale.setScalar(l.long);
        this.splash(l.from, 0.35);
      }
      const { m } = l;
      m.position.copy(l.from).addScaledVector(l.go, u);
      m.position.y += 4 * l.high * u * (1 - u);
      // it looks where it flies
      const up = (4 * l.high * (1 - 2 * u)) / Math.hypot(l.go.x, l.go.z);
      m.rotation.set(0, Math.atan2(-l.go.z, l.go.x), Math.atan(up), "YZX");
      if (u >= 1) {
        this.splash(m.position, 0.55);
        this.drop(m);
        l.done = true;
      }
    }
    this.leaps = this.leaps.filter((l) => !l.done);
  }

  /** One of them comes out of the pond and grows as it climbs. */
  giant() {
    if (this.big) return;
    this.big = { m: this.carp(0), t: 0 };
    this.big.m.material.uniforms.beat.value = 3.2;
    this.big.m.material.uniforms.gain.value = 1.35;
    this.splash(new V(0.2, 0, 0.9), 1);
  }

  soaring(dt) {
    const b = this.big;
    if (!b) return;
    const { left } = this.on.giant;
    b.t += dt;
    b.up = clamp((b.up ?? 0) + (left > 0 ? dt / 9 : -dt / 7), 0, 1);
    if (b.up <= 0) {
      this.splash(b.m.position, 1);
      this.drop(b.m);
      this.big = null;
      return;
    }
    const k = soft(b.up);
    const at = (t) => {
      const a = 1.2 - t * 0.2;
      const r = 1.1 + 10.5 * k;
      return new V(
        0.2 + Math.cos(a) * r,
        -0.15 + 6.6 * k + 0.7 * k * Math.sin(t * 0.5),
        0.9 + Math.sin(a) * r * 0.82 - 3 * k,
      );
    };
    const p = at(b.t);
    const q = at(b.t + 0.05).sub(p);
    b.m.position.copy(p);
    b.m.scale.setScalar(0.5 + 7 * k * k);
    const climb = (left > 0 ? 1 : -1) * (1 - k) * 0.75;
    b.m.rotation.set(
      0.16 * k,
      Math.atan2(-q.z, q.x),
      climb + 0.1 * Math.sin(b.t * 0.5),
      "YZX",
    );
  }

  // ---- in the sky

  fireworks() {
    const now = this.k.world.u.time.value;
    for (let i = 0; i < 7; i++)
      this.rockets.push({ at: now + 0.2 + i * 0.62 + rnd(0, 0.3), n: i });
  }

  burst(n) {
    const { world, sound } = this.k;
    this.sparks ??= (() => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = world.quad.index;
      g.setAttribute("position", world.quad.attributes.position);
      const many = 190;
      const a = new Float32Array(many * 4);
      for (let i = 0; i < many; i++) {
        const y = 1 - (2 * (i + 0.5)) / many;
        const r = Math.sqrt(1 - y * y);
        const w = i * 2.39996;
        a.set([Math.cos(w) * r, y, Math.sin(w) * r, (i * 0.618) % 1], i * 4);
      }
      g.setAttribute("iA", new THREE.InstancedBufferAttribute(a, 4));
      g.instanceCount = many;
      return g;
    })();
    // over the house and the woods, where the title picture sees them as well
    const x = -6.5 + ((n * 5.3 + rnd(0, 2)) % 14);
    const from = new V(x * 0.85, 2, -19);
    const to = new V(x, rnd(7.6, 10.4), -21 + rnd(-3, 2));
    const m = world.material(
      S.burstV,
      S.burstF,
      {
        t: { value: -1.05 },
        from: { value: from },
        to: { value: to },
        wide: { value: rnd(3, 4.4) },
        tone: {
          value: new V(...TONES[(n + Math.floor(rnd(0, 2))) % TONES.length]),
        },
      },
      {
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      },
    );
    const o = new THREE.Mesh(this.sparks, m);
    o.frustumCulled = false;
    o.renderOrder = 9;
    world.scene.add(o);
    this.trash.push(o);
    sound.rocket(clamp(x / 8, -0.8, 0.8));
    return o;
  }

  shooting(t) {
    for (const r of this.rockets) {
      if (t < r.at) continue;
      r.o ??= this.burst(r.n);
      const s = t - r.at - 1.05;
      r.o.material.uniforms.t.value = s;
      if (s > 0 && !r.bang) {
        r.bang = true;
        this.flash = 1;
      }
      if (s > 3) {
        r.o.removeFromParent();
        r.o.material.dispose();
        this.trash = this.trash.filter((x) => x !== r.o);
        r.done = true;
      }
    }
    this.rockets = this.rockets.filter((r) => !r.done);
  }

  /** Paper lanterns let go of the water and climb out of sight. */
  lanterns() {
    const { world, meta, sound } = this.k;
    if (!meta.evening) return;
    if (!this.paper) {
      const { float } = meta.evening;
      const list = [
        ...float,
        ...float.map(([x, y]) => [x * 0.55 + 0.3, y * 0.6 - 0.4]),
      ];
      const g = boxes(PAPER);
      const a = new Float32Array(list.length * 4);
      const b = new Float32Array(list.length * 3);
      list.forEach(([x, y], i) => {
        a.set([x, y, -0.06, rnd(0.95, 1.35)], i * 4);
        b.set([(i * 0.618) % 1, 0, i * 1.9], i * 3);
      });
      g.setAttribute("iA", new THREE.InstancedBufferAttribute(a, 4));
      g.setAttribute("iB", new THREE.InstancedBufferAttribute(b, 3));
      g.instanceCount = list.length;
      this.paper = this.mesh(
        g,
        world.material(S.riseV, S.lampF, { t: { value: 0 } }),
      );
      this.paper.renderOrder = 1;
    }
    this.paper.visible = true;
    this.paper.material.uniforms.t.value = 0;
    sound.rise();
  }

  // ---- every frame, up in the garden

  update(t, dt) {
    const { world, mover, walker, film, props, sound, light } = this.k;
    // ---- what he does and where he is
    const { p } = mover;
    const now = {
      run: mover.speed > 5.4,
      still:
        (this.stood =
          mover.speed < 0.05 && !walker.act ? (this.stood ?? 0) + dt : 0) > 3,
      pond: Math.hypot((p.x - 0.2) / 5.2, (p.z - 0.9) / 3.6) < 1.12,
      bridge: this.k.bridge(p),
      jump: walker.airborne,
    };
    this.every -= dt;
    const again = this.every < 0;
    if (again) this.every = 30;
    for (const { when, then } of this.quiet ? [] : this.lines) {
      if (when === "always") {
        if (LASTS[then]) {
          if (!(this.on[then].left > 2)) this.make(then);
        } else if (t - (this.last[then] ?? -99) > (PAUSE[then] ?? 4) + 5)
          this.make(then);
      } else if (when === "every") {
        if (again) this.make(then);
      } else if (now[when] && !this.was[when]) this.make(then);
      // while it is so, it goes on
      else if (now[when] && LASTS[then] && this.on[then].left < 3)
        this.on[then].left = 3;
    }
    this.was = now;

    // ---- how far everything has come
    for (const [n, o] of Object.entries(this.on)) {
      o.left = Math.max(0, o.left - dt);
      const [come, go] = EASE[n] ?? [1, 1];
      const to = o.left > 0 ? 1 : 0;
      o.k += (to - o.k) * (1 - Math.exp(-dt * (to ? come : go)));
      if (to === 0 && o.k < 0.004) o.k = 0;
      if (to === 1 && o.k > 0.996) o.k = 1;
    }
    const { rain, snow, petals, gold, high } = this.on;
    for (const n of ["rain", "snow", "petals"]) {
      const a = this.air?.[n];
      if (!a) continue;
      a.k.value = this.on[n].k;
      for (const m of a.meshes) m.visible = a.k.value > 0.002;
    }
    const { u } = world;
    // the ground takes longer than the air
    this.wetness =
      (this.wetness ?? 0) +
      (rain.k - (this.wetness ?? 0)) *
        (1 - Math.exp(-dt * (rain.k > (this.wetness ?? 0) ? 0.55 : 0.22)));
    this.lies = clamp(
      (this.lies ?? 0) + (snow.left > 0 ? dt / 13 : -dt / 11),
      0,
      1,
    );
    u.wet.value = this.wetness < 0.004 ? 0 : this.wetness;
    u.snow.value = this.lies;
    u.rain.value = rain.k * 0.62;
    const f = film.m;
    f.out.uniforms.cool.value = Math.max(
      rain.k,
      0.5 * snow.k,
      0.35 * this.lies,
    );
    f.fog.uniforms.more.value = 1 + 0.5 * Math.max(rain.k, snow.k);
    this.sun ??= f.fog.uniforms.sun.value.clone();
    f.fog.uniforms.sun.value
      .copy(this.sun)
      .multiplyScalar(1 - 0.86 * Math.max(rain.k, 0.8 * snow.k));
    light.cloud = Math.max(rain.k * 0.85, snow.k * 0.7);
    sound.rain(rain.k);
    sound.storm(petals.k);
    // the blossom, on the trees, on the ground and in the air
    if (gold.k !== this.golden) {
      this.golden = gold.k;
      this.tint(gold.k);
    }
    mover.spring = 1 + high.k;
    this.leaping(t);
    this.soaring(dt);
    this.shooting(t);
    this.flash = (this.flash ?? 0) * Math.exp(-dt * 5);
    if (this.paper?.visible) {
      const s = (this.paper.material.uniforms.t.value += dt);
      if (s > 34) this.paper.visible = false;
    }
    void props;
  }

  tint(k) {
    const { world } = this.k;
    this.pinks ??= (() => {
      const all = new Set();
      world.scene.traverse((o) => {
        for (const m of [o.material].flat()) {
          const q = m?.uniforms;
          if (!q) continue;
          if (q.tintA && q.map?.value === world.pictures.blossom)
            all.add(["tintA", "tintB", q]);
          else if (q.kind?.value === 1 && q.lo && q.lo.value.x > 0.5)
            all.add(["lo", "hi", q]);
        }
      });
      const seen = new Set();
      return [...all]
        .filter(([, , q]) => !seen.has(q) && seen.add(q))
        .map(([a, b, q]) => ({
          a: q[a].value,
          b: q[b].value,
          from: [q[a].value.clone(), q[b].value.clone()],
        }));
    })();
    for (const { a, b, from } of this.pinks) {
      a.lerpVectors(from[0], new V(...GOLD[0]), k);
      b.lerpVectors(from[1], new V(...GOLD[1]), k);
    }
  }

  /** Underground nothing of it is heard. */
  hush() {
    this.k.sound.rain(0);
    this.k.sound.storm(0);
    this.k.film.m.out.uniforms.cool.value = 0;
  }

  dispose() {
    for (const o of [...this.trash]) this.drop(o);
    this.sparks?.dispose();
  }
}
