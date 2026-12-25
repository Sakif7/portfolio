// The workshop where his moves are made: body by numbers or from a recording, hands by what they hold,
// each hand's way round a handle chosen over the whole move at once so that the wrists stay human, the coat by its own weight.
import * as THREE from "three";
import { v3, X, Y, Z, D2R } from "../../src/components/garden/hero/rig.mjs";
import {
  gripFrame,
  grip,
  guardBase,
  HANDS,
  SW,
} from "../../src/components/garden/hero/stance.mjs";
import { ARMS } from "../../src/components/garden/hero/life.mjs";
import { Mover, line, blade, cutAt, ease, GAITS } from "./gait.mjs";
const Q = THREE.Quaternion,
  V = THREE.Vector3,
  M4 = THREE.Matrix4,
  mix = (a, b, t) => a + (b - a) * t,
  cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
  st = (x) => {
    x = cl(x);
    return x * x * (3 - 2 * x);
  };
export const FPS = 60;
const TIL = [-60, -48, -36, -24, -12, 0, 12, 24],
  PSI = [-40, -20, 0, 20, 40],
  SWV = Array.from({ length: 24 }, (_, i) => i * 15 - 180),
  wrapd = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
// numbers over time: [[t, {x, y, ...}], ...], every value on its own smooth line through the keys that name it
export const track = (keys, base = {}) => {
  const names = new Set();
  keys.forEach(([, o]) => Object.keys(o).forEach((k) => names.add(k)));
  const L = {};
  for (const k of names) {
    const ks = keys.filter(([, o]) => k in o).map(([t, o]) => [t, o[k]]);
    L[k] = ks.length > 1 ? line(ks) : () => ks[0][1];
  }
  return (t) => {
    const r = { ...base };
    for (const k in L) r[k] = L[k](t);
    return r;
  };
};
export const turns = (keys) => {
  const q = keys.map((k) => k[1].clone());
  for (let i = 1; i < q.length; i++)
    if (q[i].dot(q[i - 1]) < 0) q[i].set(-q[i].x, -q[i].y, -q[i].z, -q[i].w);
  if (q.length === 1) return () => q[0].clone();
  const f = line(keys.map((k, i) => [k[0], [q[i].x, q[i].y, q[i].z, q[i].w]]));
  return (t) => new Q(...f(t)).normalize();
};
export const swing = (t, a, b) => ease((t - a) / (b - a));
export class Studio {
  constructor(P, gaits, shots) {
    this.P = P;
    const M = (this.M = new Mover(P, gaits)),
      L = (this.L = M.L);
    this.shots = shots;
    const read = (s) => {
        const r = {};
        for (const f of ["index", "middle", "ring", "pinky", "thumb"])
          for (let j = 1; j <= 3; j++) {
            const n = f + j + s;
            r[n] = P.b[n].quaternion.clone();
          }
        return r;
      },
      g = guardBase(P, 40);
    for (const s of "rl") {
      const H = HANDS[s];
      grip(P, s, g.at(H.d), g.A, v3(H.palm), v3(H.pole), { tilt: H.tilt });
    }
    const S = (n, t) => {
      this.F["r" + n] = M.shape("r", t);
      this.F["l" + n] = M.shape("l", t);
    };
    this.F = { rgrip: read("r"), lgrip: read("l"), lcase: L.F.hold };
    S("loose", [
      [10, 16, 10],
      [14, 20, 13],
      [19, 23, 14],
      [22, 25, 14],
      [8, 12, 12, 14],
    ]);
    S("open", [
      [4, 8, 6],
      [6, 10, 7],
      [9, 13, 8],
      [12, 16, 9],
      [4, 8, 6, 8],
    ]);
    S("flat", [
      [3, 5, 4],
      [4, 6, 4],
      [5, 7, 4],
      [6, 8, 5],
      [6, 10, 8, -14],
    ]);
    S("fist", [
      [70, 92, 60],
      [76, 96, 62],
      [80, 96, 62],
      [80, 94, 60],
      [20, 34, 40, 40],
    ]);
    S("soft", [
      [20, 28, 16],
      [24, 32, 18],
      [28, 36, 20],
      [32, 38, 20],
      [10, 16, 16, 16],
    ]);
    S("point", [
      [4, 8, 6],
      [14, 24, 14],
      [30, 40, 24],
      [36, 46, 26],
      [10, 16, 14, 12],
    ]);
    S("chin", [
      [34, 52, 30],
      [58, 66, 38],
      [66, 74, 42],
      [70, 74, 42],
      [14, 18, 14, 34],
    ]);
    S("tuck", [
      [24, 30, 18],
      [28, 34, 20],
      [32, 38, 22],
      [34, 38, 22],
      [6, 10, 10, 4],
    ]);
    S("drape", [
      [22, 30, 18],
      [26, 34, 20],
      [28, 36, 20],
      [30, 36, 20],
      [12, 14, 12, 20],
    ]);
    P.bind();
    this.S0 = {};
    for (const s of "lr")
      this.S0[s] = {
        l1: P.pos("forearm_stretch" + s).distanceTo(P.pos("arm_stretch" + s)),
        l2: P.pos("hand" + s).distanceTo(P.pos("forearm_stretch" + s)),
        iN: P.N["hand" + s].q.clone().invert(),
      };
    const K = [];
    for (const p of PSI)
      for (const t of TIL) for (const w of SWV) K.push([p, t, w]);
    this.K = K;
    const n = K.length,
      T = (this.T = new Float32Array(n * n));
    for (let a = 0; a < n; a++)
      for (let b = 0; b < n; b++) {
        const dp = (K[a][0] - K[b][0]) / 10,
          dt = (K[a][1] - K[b][1]) / 9,
          dw = wrapd(K[a][2] - K[b][2]) / 18;
        T[a * n + b] = dp * dp + dt * dt + dw * dw;
      }
  }
  // scabbard: angle down, turned out, slid back along itself, rolled
  sheath(o = {}) {
    const P = this.P,
      L = this.L,
      th = (o.tilt ?? 55) * D2R,
      ph = (o.out ?? 24) * D2R,
      d = v3([
        Math.sin(ph) * Math.cos(th),
        -Math.sin(th),
        -Math.cos(ph) * Math.cos(th),
      ]),
      up = Y.clone()
        .addScaledVector(d, -d.y)
        .normalize()
        .applyAxisAngle(d, -0.22 + (o.roll ?? 0) * D2R),
      z = up.clone().negate(),
      y = new V().crossVectors(z, d),
      q = new Q().setFromRotationMatrix(new M4().makeBasis(d, y, z));
    for (const [n, x] of [
      ["cc_sword_case", -0.14],
      ["cc_sword_sheathed", -0.14 + L.gap],
    ]) {
      const b = P.b[n];
      b.quaternion.copy(q);
      b.position.copy(L.belt).addScaledVector(d, x + (o.back ?? 0));
      if (o.lift) b.position.add(v3(o.lift));
      b.updateMatrixWorld(true);
    }
  }
  // the sheathed sword somewhere of its own: pommel at p, scabbard running along d, sharp side toward e
  place(p, d, e) {
    const P = this.P,
      q = blade(d, e),
      a = v3(d).normalize(),
      o = v3(p).addScaledVector(a, -SW.pommel);
    P.setQ("cc_sword_sheathed", q);
    P.setP("cc_sword_sheathed", o);
    P.setQ("cc_sword_case", q);
    P.setP("cc_sword_case", o.clone().addScaledVector(a, -this.L.gap));
  }
  // where the sword lies in the scabbard: its frame, its pommel, and the same drawn out by s
  inCase(s = 0) {
    const P = this.P,
      q = P.quat("cc_sword_sheathed"),
      a = X.clone().applyQuaternion(q),
      p = P.pos("cc_sword_sheathed").addScaledVector(a, SW.pommel - s);
    return { q, p };
  }
  aimQ(n, dir, nor) {
    const l = this.P.nl[n],
      y = dir.clone().normalize(),
      x = nor.clone().addScaledVector(y, -nor.dot(y)).normalize(),
      z = new V().crossVectors(x, y),
      lx = l.clone().addScaledVector(Y, -l.y).normalize(),
      lz = new V().crossVectors(lx, Y);
    return new Q().setFromRotationMatrix(
      new M4()
        .makeBasis(x, y, z)
        .multiply(new M4().makeBasis(lx, Y, lz).transpose()),
    );
  }
  frameOf(s, A, W) {
    const o = s === "r" ? -1 : 1,
      ax = W.clone().sub(A).normalize(),
      r = v3([-0.6 * o, -0.6, -0.5]).normalize(),
      u = r.addScaledVector(ax, -r.dot(ax)).normalize(),
      v = new V().crossVectors(ax, u).multiplyScalar(o);
    return { ax, u, v };
  }
  poleOf(s, A, W, sw) {
    const f = this.frameOf(s, A, W);
    return f.u
      .multiplyScalar(Math.cos(sw * D2R))
      .addScaledVector(f.v, Math.sin(sw * D2R));
  }
  // wrist angles without touching the skeleton
  test(s, A, W, H, sw) {
    const { l1, l2, iN } = this.S0[s],
      d = W.clone().sub(A),
      D = d.length(),
      L = Math.min(D, (l1 + l2) * 0.9995),
      k = this.poleOf(s, A, W, sw);
    d.normalize();
    const ca = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L),
      sa = Math.sqrt(Math.max(0, 1 - ca * ca)),
      E = A.clone()
        .addScaledVector(d, l1 * ca)
        .addScaledVector(k, l1 * sa),
      T = A.clone().addScaledVector(d, L),
      n = new V().crossVectors(E.clone().sub(A), T.clone().sub(E)).normalize(),
      qf = this.aimQ("forearm_stretch" + s, T.clone().sub(E), n),
      r = iN.clone().multiply(qf.invert().multiply(H));
    if (r.w < 0) r.set(-r.x, -r.y, -r.z, -r.w);
    const t = 2 * Math.atan2(r.y, r.w),
      y = Y.clone().applyQuaternion(
        new Q().setFromAxisAngle(Y, -t).multiply(r),
      );
    return {
      flex: Math.atan2(-y.z, y.y) / D2R,
      side: Math.atan2(y.x, y.y) / D2R,
      turn: t / D2R,
      E,
      err: Math.max(0, D - L) + Math.max(0, 0.17 - D),
      k,
    };
  }
  // legs, back and right arm of a recorded gait at phase ph; the arm comes back as a wish for the 'swing' hold
  gait(ph, o) {
    const P = this.P,
      M = this.M;
    P.bind();
    ph += PHASE[o.from] ?? 0;
    const S = M.legs(o.from, ph, o);
    M.trunk(S, o);
    P.setQ(
      "shoulderr",
      new Q().slerp(S.D("shoulderr"), 0.7).multiply(P.B.shoulderr.q),
    );
    P.setQ("arm_stretchr", S.D("arm_stretchr").multiply(P.B.arm_stretchr.q));
    P.setQ(
      "forearm_stretchr",
      S.D("forearm_stretchr").multiply(P.B.forearm_stretchr.q),
    );
    const sh = P.pos("arm_stretchr"),
      el = P.pos("forearm_stretchr"),
      w = P.pos("handr"),
      amp = o.swing ?? 1,
      mz = sh.z + (o.swingZ ?? 0.04);
    w.z = mz + (w.z - mz) * amp;
    el.z = sh.z + (el.z - sh.z) * mix(1, amp, 0.6);
    const pole = el.clone().sub(sh.clone().lerp(w, 0.5));
    pole.x = Math.min(pole.x, -0.02);
    if (pole.length() < 0.02) pole.set(-0.3, 0, -1);
    P.b.shoulderr.quaternion.copy(P.N.shoulderr.q);
    P.b.shoulderr.updateMatrixWorld(true);
    return {
      S,
      arm: {
        at: w,
        pole: pole.toArray(),
        flex: o.flex,
        turn: o.turn,
        fingers: o.fingers,
        clear: o.clear,
      },
    };
  }
  // hand frame of an anchor for one way of holding
  hold(s, a, c, psi, tl) {
    const P = this.P;
    if (a.kind === "grip") {
      const A = X.clone().applyQuaternion(c.q),
        E = Z.clone().negate().applyQuaternion(c.q),
        side = new V().crossVectors(A, E),
        sg = s === "r" ? 1 : -1,
        d = a.d ?? (s === "r" ? 0.2 : 0.05);
      return gripFrame(
        P,
        s,
        c.p.clone().addScaledVector(A, d),
        a.back ? A.clone().negate() : A,
        side
          .multiplyScalar(sg * Math.cos(psi * D2R))
          .addScaledVector(E, Math.sin(psi * D2R)),
        { tilt: (s === "r" ? 34 : 18) + tl + (a.ti ?? 0) },
      );
    }
    if (a.kind === "case") {
      const K = this.L.case();
      return gripFrame(
        P,
        s,
        K.at((a.x ?? 0.115) - (c.slide ?? 0)),
        K.a,
        K.palm((a.psi ?? -5) + psi),
        { r: 0.024, tilt: ARMS.across + tl },
      );
    }
    const f = a.dir.clone().normalize(),
      N = a.palm.clone().addScaledVector(f, -a.palm.dot(f)).normalize(),
      x = new V().crossVectors(f, N.clone().negate()),
      g = a.give ?? 0.35;
    const y = f
        .applyAxisAngle(x, tl * g * D2R)
        .applyAxisAngle(N, psi * g * D2R),
      z = N.addScaledVector(y, -N.dot(y)).normalize().negate();
    const q = new Q().setFromRotationMatrix(
      new M4().makeBasis(new V().crossVectors(y, z), y, z),
    );
    return {
      q,
      wrist: a.touch
        ? a.at.clone().sub(v3(a.touch).applyQuaternion(q))
        : a.at.clone(),
    };
  }
  strain(s, w, a) {
    const rad = w.side * (s === "l" ? 1 : -1),
      o = s === "r" ? -1 : 1;
    let c =
      ((w.flex + 4) / 26) ** 2 + ((rad + 6) / 13) ** 2 + (w.turn / 62) ** 2;
    if (Math.abs(w.flex) > 44) c += 6 + (Math.abs(w.flex) - 44) / 4;
    if (rad > 17) c += 6 + (rad - 17) / 3;
    if (rad < -30) c += 6 + (-30 - rad) / 3;
    if (Math.abs(w.turn) > 80) c += 6 + (Math.abs(w.turn) - 80) / 5;
    c += w.err * 120;
    const f = v3([0.35 * o, -0.8, -0.45]),
      kk = f.normalize().dot(w.k);
    c += 1.1 * (1 - kk) * (1 - kk) * (a.free ?? 1);
    const mid = o * w.E.x;
    if (mid < 0.12 && w.E.z < 0.17) c += (0.12 - mid) * 45;
    if (a.elbow) c += 3 * (1 - v3(a.elbow).normalize().dot(w.k)) ** 2;
    return c;
  }
  // how far the handle may turn in his fingers: hardly when he grips, freely while the blade slides in or out
  slip(a, tl) {
    const w = a.loose ?? 0;
    return mix(
      0.5 * (tl / 14) ** 2 + (Math.abs(tl) > 13 ? 3 : 0),
      0.1 * (tl / 30) ** 2,
      w,
    );
  }
  // shoulders follow the hands: up when they go high, forward when they reach
  clav(s, goal, w = 1, base = -5) {
    const P = this.P,
      o = s === "r" ? -1 : 1,
      sh = P.pos("arm_stretch" + s),
      d = goal.clone().sub(sh),
      up = base + w * 24 * st((d.y + 0.1) / 0.5),
      f =
        w * (15 * st((d.z - 0.16) / 0.34) + 15 * st((-o * d.x - 0.06) / 0.32)) -
        w * 9 * st((o * d.x - 0.22) / 0.3);
    P.add("shoulder" + s, 0, -o * f, o * up);
  }
  bake(def) {
    const P = this.P,
      sec = def.sec,
      n = Math.round(sec * FPS) + (def.loop ? 0 : 1),
      F = [],
      bones = Object.keys(P.b),
      hands = "rl",
      need = { r: new Set(), l: new Set() },
      sg = {};
    if (def.begin) def.begin(this);
    for (let i = 0; i < n; i++) {
      const t = i / FPS,
        c = def.at(t, this) || {};
      const f = { t, c, q: {}, A: {} };
      if (c.sheath) this.sheath(c.sheath);
      if (c.place) this.place(...c.place);
      if (c.inCase !== undefined) {
        const k = this.inCase(c.inCase);
        c.q = k.q;
        c.p = k.p;
      }
      for (const s of hands) {
        const h = (c[s] = c[s] || { a: s === "l" ? "case" : "hang", k: 0 });
        h.k = h.k ?? 0;
        const tgt = (nm) => {
          const a = this.anchor(def, nm, s, t, c);
          return a.kind === "grip" || a.kind === "case"
            ? this.hold(s, a, c, 0, 0).wrist
            : a.touch
              ? this.hold(s, a, c, 0, 0).wrist
              : a.at.clone();
        };
        const g =
          h.k <= 0
            ? tgt(h.a)
            : h.k >= 1
              ? tgt(h.b)
              : tgt(h.a).lerp(tgt(h.b), h.k);
        this.clav(s, g, c.clav ?? 1, c.low ?? -5);
        if (h.k < 1) need[s].add(h.a);
        if (h.k > 0) need[s].add(h.b);
      }
      if (c.sheath) this.sheath(c.sheath);
      if (c.place) this.place(...c.place);
      if (c.inCase !== undefined) {
        const k = this.inCase(c.inCase);
        c.q = k.q;
        c.p = k.p;
      }
      for (const s of hands) f.A[s] = P.pos("arm_stretch" + s);
      for (const m of bones) f.q[m] = P.b[m].quaternion.clone();
      f.root = P.b.rootx.position.clone();
      f.sw = ["cc_sword_case", "cc_sword_sheathed"].map((m) => [
        P.b[m].position.clone(),
        P.b[m].quaternion.clone(),
      ]);
      f.reach = this.M.reach;
      F.push(f);
    }
    const back = (f) => {
      P.bind();
      for (const m of bones) P.b[m].quaternion.copy(f.q[m]);
      P.b.rootx.position.copy(f.root);
      ["cc_sword_case", "cc_sword_sheathed"].forEach((m, j) => {
        P.b[m].position.copy(f.sw[j][0]);
        P.b[m].quaternion.copy(f.sw[j][1]);
      });
      P.hero.updateMatrixWorld(true);
    };
    this.slideUp(def, F, back);
    this.pullIn(def, F);
    if (def.relax) this.relax(def, F, (f) => back(f));
    // for every hand and everything it holds: the best way through the whole move
    for (const s of hands)
      for (const nm of need[s]) {
        const K = this.K,
          kn = K.length,
          use = F.map(
            (f) =>
              (f.c[s].a === nm && f.c[s].k < 1) ||
              (f.c[s].b === nm && f.c[s].k > 0),
          ),
          first = use.indexOf(true),
          last = use.lastIndexOf(true),
          a0 = this.anchor(def, nm, s, F[first].t, F[first].c);
        if (a0.kind === "rest") {
          sg[s + nm] = null;
          continue;
        }
        const cost = [];
        for (let i = first; i <= last; i++) {
          const f = F[i],
            C = new Float32Array(kn),
            h = f.c[s],
            wt = !use[i]
              ? 0.02
              : Math.max(
                  0.02,
                  h.a === nm && h.b === nm
                    ? 1
                    : h.a === nm
                      ? (1 - h.k) ** 2
                      : h.k ** 2,
                );
          back(f);
          const a = this.anchor(def, nm, s, f.t, f.c);
          let g = null,
            lp = null,
            lt = null;
          for (let k = 0; k < kn; k++) {
            const [psi, tl, sw] = K[k];
            if (psi !== lp || tl !== lt) {
              g = this.hold(s, a, f.c, psi, tl);
              lp = psi;
              lt = tl;
            }
            const w = this.test(s, f.A[s], g.wrist, g.q, sw);
            C[k] =
              wt *
              (this.strain(s, w, a) + 0.5 * (psi / 34) ** 2 + this.slip(a, tl));
          }
          cost.push(C);
        }
        const prev =
            def.follow &&
            first === 0 &&
            this.done &&
            this.done[def.follow[0]] &&
            this.done[def.follow[0]][s + nm],
          p0 = prev
            ? prev.cols.map(
                (c) =>
                  c[
                    cl(
                      Math.round(def.follow[1] * FPS) - prev.first,
                      0,
                      c.length - 1,
                    )
                  ],
              )
            : null;
        if (p0)
          K.forEach((k, j) => {
            cost[0][j] +=
              6 *
              (((k[0] - p0[0]) / 10) ** 2 +
                ((k[1] - p0[1]) / 9) ** 2 +
                (wrapd(k[2] - p0[2]) / 18) ** 2);
          });
        const m = cost.length;
        let D = cost[0].slice();
        const from = [];
        const lam = def.stiff ?? 1.0;
        for (let i = 1; i < m; i++) {
          const E = new Float32Array(kn),
            B = new Int16Array(kn);
          for (let b = 0; b < kn; b++) {
            let v = 1e9,
              j = 0;
            const o = b * kn;
            for (let a = 0; a < kn; a++) {
              const x = D[a] + lam * this.T[o + a];
              if (x < v) {
                v = x;
                j = a;
              }
            }
            E[b] = v + cost[i][b];
            B[b] = j;
          }
          D = E;
          from.push(B);
        }
        let k = 0;
        for (let b = 1; b < kn; b++) if (D[b] < D[k]) k = b;
        const path = [k];
        for (let i = m - 2; i >= 0; i--) {
          k = from[i][k];
          path.unshift(k);
        }
        const cols = [0, 1, 2].map((j) => {
          const r = path.map((x) => K[x][j]);
          if (j === 2)
            for (let i = 1; i < r.length; i++)
              r[i] = r[i - 1] + wrapd(r[i] - r[i - 1]);
          return this.smooth(r, def.soft ?? 3, def.loop && m === n, j === 2);
        });
        if (p0)
          cols.forEach((c, j) => {
            const e = j === 2 ? wrapd(p0[2] - c[0]) : p0[j] - c[0];
            for (let i = 0; i < Math.min(12, c.length); i++)
              c[i] += e * (1 - ease(i / 12));
          });
        sg[s + nm] = { first, cols };
      }
    (this.done = this.done || {})[def.name] = sg;
    this.soft = {};
    // put it all together, hang the coat, write it down
    const out = {
      name: def.name,
      sec,
      fps: FPS,
      n,
      loop: !!def.loop,
      bones,
      q: new Float32Array(n * bones.length * 4),
      root: new Float32Array(n * 3),
      sword: new Float32Array(n * 9),
      out: new Uint8Array(n),
      step: new Float32Array(n),
      info: { wr: { r: [], l: [] }, err: 0, reach: 0, slid: this.slid },
    };
    const coat = this.L.coat;
    coat.fresh = true;
    coat.hand = null;
    coat.floor = def.floor ?? null;
    coat.part = def.part ?? 0;
    coat.damp = def.damp ?? 0;
    const pre = def.loop ? n * Math.max(2, Math.ceil(2.5 / sec)) : 30;
    // getting down: from standing into the pose, so that the coat falls the way it would
    if (def.getDown) {
      this.M.body(def.getDown);
      const q0 = {},
        r0 = P.b.rootx.position.clone(),
        f = F[0];
      for (const m of bones) q0[m] = P.b[m].quaternion.clone();
      for (let k = 0; k <= 200; k++) {
        const u = ease(k / 130);
        for (const m of bones) P.b[m].quaternion.copy(q0[m]).slerp(f.q[m], u);
        P.b.rootx.position.copy(r0).lerp(f.root, u);
        P.hero.updateMatrixWorld(true);
        coat.step(
          P,
          1 / FPS,
          this.M.caps(),
          v3([0.02, 0, -0.12 * Math.sin(Math.PI * u)]),
          0,
        );
      }
    }
    for (let j = -pre; j < n; j++) {
      const i = def.loop ? ((j % n) + n) % n : Math.max(0, j),
        f = F[i];
      back(f);
      for (const s of hands)
        this.reachOut(s, def, f, i, sg, j >= 0 ? out.info : null);
      if (f.c.q && f.c.out) {
        P.setQ("cc_sword", f.c.q);
        P.setP(
          "cc_sword",
          f.c.p
            .clone()
            .addScaledVector(X.clone().applyQuaternion(f.c.q), -SW.pommel),
        );
      } else if (this.carry) {
        P.b.cc_sword.position.copy(this.carry.p);
        P.b.cc_sword.quaternion.copy(this.carry.q);
        P.b.cc_sword.updateMatrixWorld(true);
      }
      if (def.name === "sword_idle" && j === 0)
        this.carry = {
          p: P.b.cc_sword.position.clone(),
          q: P.b.cc_sword.quaternion.clone(),
        };
      const wind = def.wind
          ? def.wind(f.t)
          : v3([0.1 + 0.05 * Math.sin(f.t * 1.5), 0, 0.06]),
        H = f.c.handOnCoat ? P.pos("handr") : null;
      coat.hand = H;
      coat.step(P, 1 / FPS, this.M.caps(), wind, 0);
      if (def.after) def.after(this, f, j / FPS);
      coat.apply(P);
      if (j < 0) continue;
      bones.forEach((m, b) =>
        P.b[m].quaternion.toArray(out.q, (i * bones.length + b) * 4),
      );
      P.b.rootx.position.toArray(out.root, i * 3);
      ["cc_sword", "cc_sword_case", "cc_sword_sheathed"].forEach((m, k) =>
        P.b[m].position.toArray(out.sword, i * 9 + k * 3),
      );
      out.out[i] = f.c.out ? 1 : 0;
      out.step[i] = f.c.step || 0;
      out.info.reach = Math.max(out.info.reach, f.reach);
      if (def.watch) def.watch(this, f, i, out);
    }
    coat.floor = null;
    coat.part = coat.damp = 0;
    return out;
  }
  // how hard one way of holding the sword is for both hands, body as it stands
  probe(q, p, hands = "rl", d = {}, kinds = {}) {
    const out = {};
    const c = { q, p: v3(p) };
    for (const s of hands) {
      const a = kinds[s] || { kind: "grip", d: d[s] };
      this.clav(s, this.hold(s, a, c, 0, 0).wrist);
      const A = this.P.pos("arm_stretch" + s);
      let b = null;
      for (const [psi, tl, sw] of this.K) {
        const g = this.hold(s, a, c, psi, tl),
          w = this.test(s, A, g.wrist, g.q, sw),
          k = this.strain(s, w, a) + 0.5 * (psi / 34) ** 2 + this.slip(a, tl);
        if (!b || k < b.k) b = { k, w, psi, tl, sw };
      }
      out[s] = {
        k: b.k,
        w: [b.w.flex, b.w.side * (s === "l" ? 1 : -1), b.w.turn].map(
          Math.round,
        ),
        psi: b.psi,
        tl: b.tl,
        sw: b.sw,
        err: b.w.err,
        elbow: b.w.E.toArray().map((x) => +x.toFixed(2)),
      };
    }
    return out;
  }
  // where the edge need not lead, the blade may roll in his hands' favour
  relax(def, F, back) {
    const R = [
        -105, -90, -75, -60, -45, -30, -15, 0, 15, 30, 45, 60, 75, 90, 105,
      ],
      n = F.length,
      C = [];
    for (const f of F) {
      const c = f.c,
        m = c.q && c.out && c.inCase === undefined ? def.relax(f.t) : 0,
        row = R.map((r) => (r === 0 ? 0 : 1e6));
      if (m > 0.5) {
        back(f);
        R.forEach((r, i) => {
          if (Math.abs(r) > m * 1.6) return;
          const q = c.q.clone().multiply(new Q().setFromAxisAngle(X, r * D2R));
          let k = 0.6 * (r / m) ** 2;
          for (const s of "rl") {
            const h = c[s];
            for (const [nm, w] of [
              [h.a, 1 - h.k],
              [h.b, h.k],
            ]) {
              if (!nm || w < 0.05) continue;
              const a = this.anchor(def, nm, s, f.t, c);
              if (a.kind !== "grip") continue;
              let b = 1e9,
                g = null,
                lp = null,
                lt = null;
              for (const [psi, tl, sw] of this.K) {
                if (
                  psi % 40 ||
                  sw % 30 ||
                  (tl % 24 && tl > -13) ||
                  (tl < -13 && !a.loose)
                )
                  continue;
                if (psi !== lp || tl !== lt) {
                  g = this.hold(s, a, { q, p: c.p }, psi, tl);
                  lp = psi;
                  lt = tl;
                }
                const x =
                  this.strain(s, this.test(s, f.A[s], g.wrist, g.q, sw), a) +
                  0.5 * (psi / 34) ** 2 +
                  this.slip(a, tl);
                if (x < b) b = x;
              }
              k += w * w * b;
            }
          }
          row[i] = k;
        });
      }
      C.push(row);
    }
    let D = C[0].slice();
    const from = [];
    for (let i = 1; i < n; i++) {
      const E = [],
        B = [];
      for (let b = 0; b < R.length; b++) {
        let v = 1e12,
          j = 0;
        for (let a = 0; a < R.length; a++) {
          const x = D[a] + 1.2 * ((R[a] - R[b]) / 15) ** 2;
          if (x < v) {
            v = x;
            j = a;
          }
        }
        E.push(v + C[i][b]);
        B.push(j);
      }
      D = E;
      from.push(B);
    }
    let k = D.indexOf(Math.min(...D));
    const path = [k];
    for (let i = n - 2; i >= 0; i--) {
      k = from[i][k];
      path.unshift(k);
    }
    const r = this.smooth(
      path.map((x) => R[x]),
      2.2,
      def.loop,
      false,
    );
    F.forEach((f, i) => {
      if (f.c.q && f.c.out && f.c.inCase === undefined)
        f.c.q = f.c.q.clone().multiply(new Q().setFromAxisAngle(X, r[i] * D2R));
    });
    this.rolled = r;
  }
  // a hand that cannot reach its place on the scabbard takes it a little nearer
  slideUp(def, F, back) {
    const D = F.map((f) => {
        const h = f.c.l;
        let nm = h.a === "case" ? "case" : h.b === "case" ? "case" : null;
        if (!nm) return 0;
        back(f);
        let x = 0;
        for (; x < 0.14; x += 0.01) {
          f.c.slide = x;
          const W = this.hold(
            "l",
            this.anchor(def, nm, "l", f.t, f.c),
            f.c,
            0,
            0,
          ).wrist;
          if (f.A.l.distanceTo(W) < 0.466) break;
        }
        return x;
      }),
      S = this.smooth(D, 4, def.loop, false);
    F.forEach((f, i) => {
      f.c.slide = Math.max(S[i], 0);
    });
    this.slid = Math.max(...S);
  }
  pullIn(def, F) {
    const D = F.map((f) => {
      const c = f.c,
        o = new V();
      if (!c.q || !c.out || c.inCase !== undefined) return o;
      for (let it = 0; it < 3; it++)
        for (const s of "rl") {
          const h = c[s],
            g = h.k < 0.5 ? h.a : h.b,
            a = this.anchor(def, g, s, f.t, c);
          if (a.kind !== "grip") continue;
          const W = this.hold(
              s,
              a,
              { q: c.q, p: c.p.clone().add(o) },
              0,
              0,
            ).wrist,
            d = f.A[s].clone().sub(W),
            e = d.length() - 0.468;
          if (e > 0) o.addScaledVector(d.normalize(), e);
        }
      return o;
    });
    const n = F.length,
      big = D.map((_, i) => {
        let b = D[i];
        for (let k = -3; k <= 3; k++) {
          const x = D[cl(i + k, 0, n - 1)];
          if (x.lengthSq() > b.lengthSq()) b = x;
        }
        return b;
      }),
      S = ["x", "y", "z"].map((k) =>
        this.smooth(
          big.map((v) => v[k]),
          2,
          def.loop,
          false,
        ),
      );
    F.forEach((f, i) => {
      if (f.c.q && f.c.out && f.c.inCase === undefined)
        f.c.p = f.c.p.clone().add(new V(S[0][i], S[1][i], S[2][i]));
    });
  }
  ease(key, v, rate = 0.12) {
    const o = this.soft || (this.soft = {});
    return (o[key] = key in o ? o[key] + (v - o[key]) * rate : v);
  }
  smooth(r, sig, loop, turn) {
    const n = r.length,
      w = Math.ceil(sig * 3),
      o = new Array(n),
      lap = turn && loop ? Math.round((r[n - 1] - r[0]) / 360) * 360 : 0;
    for (let i = 0; i < n; i++) {
      let a = 0,
        b = 0;
      for (let k = -w; k <= w; k++) {
        const g = Math.exp(-0.5 * (k / sig) ** 2);
        let j = i + k,
          v;
        if (loop) {
          v = r[((j % n) + n) % n] + Math.floor(j / n) * lap;
        } else v = r[cl(j, 0, n - 1)];
        a += g * v;
        b += g;
      }
      o[i] = a / b;
    }
    return o;
  }
  anchor(def, nm, s, t, c) {
    let a = (def.anchors && def.anchors[nm]) || BASE[nm];
    if (typeof a === "function") a = a(this, s, t, c);
    const r = { ...a };
    for (const k of ["at", "dir", "palm"])
      if (r[k] && !r[k].isVector3) r[k] = v3(r[k]);
    return r;
  }
  one(s, def, nm, f, i, sg) {
    const a = this.anchor(def, nm, s, f.t, f.c),
      A = this.P.pos("arm_stretch" + s);
    if (a.kind === "rest") {
      const pole = v3(a.pole),
        P = this.P;
      P.ik("arm_stretch" + s, "forearm_stretch" + s, "hand" + s, a.at, pole);
      P.wrist(s, a.flex, a.side, a.turn);
      return { W: a.at, H: P.quat("hand" + s), pole, F: a.fingers || "loose" };
    }
    const g = sg[s + nm],
      x = i - g.first,
      [psi, tl, sw] = g.cols.map((c) => c[cl(x, 0, c.length - 1)]),
      h = this.hold(s, a, f.c, psi, tl);
    return {
      W: h.wrist,
      H: h.q,
      pole: this.poleOf(s, A, h.wrist, sw),
      F:
        a.fingers ||
        (a.kind === "grip" ? "grip" : a.kind === "case" ? "case" : "loose"),
    };
  }
  reachOut(s, def, f, i, sg, info) {
    const P = this.P,
      h = f.c[s],
      A = h.k < 1 ? this.one(s, def, h.a, f, i, sg) : null,
      B = h.k > 0 ? this.one(s, def, h.b, f, i, sg) : null;
    let W, H, pole;
    if (A && B) {
      const k = h.k;
      W = A.W.clone().lerp(B.W, k);
      if (h.arc) W.addScaledVector(v3(h.arc), Math.sin(Math.PI * k));
      H = A.H.clone().slerp(B.H, k);
      pole = A.pole.clone().normalize().lerp(B.pole.clone().normalize(), k);
      if (h.elbow) pole.addScaledVector(v3(h.elbow), Math.sin(Math.PI * k));
    } else ({ W, H, pole } = A || B);
    const bend = (x) => {
      P.ik("arm_stretch" + s, "forearm_stretch" + s, "hand" + s, x.W, x.pole);
      P.setQ("hand" + s, x.H);
      return P.wristOf(s);
    };
    let w, e;
    if (A && B) {
      const a = bend(A),
        b = bend(B),
        k = h.k;
      e = P.ik("arm_stretch" + s, "forearm_stretch" + s, "hand" + s, W, pole);
      w = {
        flex: mix(a.flex, b.flex, k),
        side: mix(a.side, b.side, k),
        turn: mix(a.turn, b.turn, k),
      };
    } else {
      e = P.ik("arm_stretch" + s, "forearm_stretch" + s, "hand" + s, W, pole);
      P.setQ("hand" + s, H);
      w = P.wristOf(s);
    }
    P.wrist(s, w.flex, w.side, w.turn);
    const fa = this.F[s + (A || B).F],
      fb = this.F[s + (B || A).F],
      k = A && B ? st((h.k - 0.25) / 0.6) : 0,
      op = A && B ? 0.75 * Math.sin(Math.PI * cl(h.k * 1.05)) : 0,
      o = this.F[s + "open"];
    for (const m in fa) {
      const q = P.b[m].quaternion.copy(fa[m]).slerp(fb[m], k);
      if (op > 0) q.slerp(o[m], op);
    }
    P.b["hand" + s].updateMatrixWorld(true);
    if (info) {
      info.err = Math.max(info.err, e);
      info.wr[s].push(
        [w.flex, w.side * (s === "l" ? 1 : -1), w.turn].map(Math.round),
      );
    }
  }
}
const PHASE = { walk: 0.938, run: 0.312, sprint: 0.646 };
// things a hand can do in any move
const BASE = {
  // right arm as recorded, kept outside the coat
  swing: (S, s, t, c) => {
    const L = S.L,
      w = c.arm.at.clone(),
      e = L.coat.fresh
        ? -0.3
        : Math.min(
            L.coatEdge(w.y, w.z),
            L.coatEdge(w.y - 0.08, w.z),
            L.coatEdge(w.y - 0.04, w.z + 0.05),
          ),
      want = S.ease("swing", e < -0.05 ? e - (c.arm.clear ?? 0.1) : -0.2, 0.1);
    w.x = Math.min(w.x, want + 1.5 * Math.max(0, w.y - 1.12));
    return {
      kind: "rest",
      at: w,
      pole: c.arm.pole,
      flex: c.arm.flex ?? 7,
      side: 4,
      turn: c.arm.turn ?? -12,
      fingers: c.arm.fingers || "loose",
    };
  },
  grip: { kind: "grip" },
  case: { kind: "case", x: 0.115 },
  hang: (S) => {
    const sh = S.P.pos("arm_stretchr"),
      L = S.L,
      y = sh.y - 0.455,
      z = sh.z + 0.062,
      e = L.coat.fresh
        ? sh.x
        : Math.min(
            L.coatEdge(y, z),
            L.coatEdge(y - 0.09, z + 0.01),
            L.coatEdge(y + 0.12, z - 0.02),
          ),
      x = Math.min(sh.x - 0.078, S.ease("hang", e - ARMS.clear)),
      dx = x - sh.x,
      r = Math.min(0.42, Math.hypot(dx, 0.06));
    return {
      kind: "rest",
      at: v3([x, sh.y - Math.sqrt(0.459 * 0.459 - r * r), z]),
      pole: [-0.55, 0, -1],
      flex: 7,
      side: 4,
      turn: -26,
    };
  },
};
// how far a standing foot slides over the ground while he walks or runs at speed v, in millimetres
export const slip = (S, T, v) => {
  const P = S.P,
    nb = T.bones.length,
    out = {};
  for (const s of "lr") {
    const on = [];
    for (let i = 0; i < T.n * 2; i++) {
      const k = i % T.n;
      T.bones.forEach((m, b) =>
        P.b[m].quaternion.fromArray(T.q, (k * nb + b) * 4),
      );
      P.b.rootx.position.fromArray(T.root, k * 3);
      P.hero.updateMatrixWorld(true);
      const p = P.pos("toes_01" + s);
      on.push([p.y, p.z + (v * i) / T.fps, p.x]);
    }
    let w = 0,
      run = null;
    for (const [y, z, x] of on) {
      if (y < 0.0352) {
        run = run || [z, z, x, x];
        run = [
          Math.min(run[0], z),
          Math.max(run[1], z),
          Math.min(run[2], x),
          Math.max(run[3], x),
        ];
        w = Math.max(w, Math.hypot(run[1] - run[0], run[3] - run[2]));
      } else run = null;
    }
    out[s] = Math.round(w * 1000);
  }
  P.bind();
  return out;
};
export const summary = (T) => {
  const f = (a, j) => {
      const v = a.map((x) => x[j]);
      return Math.min(...v) + "…" + Math.max(...v);
    },
    b = T.bones,
    sp = (nm) => {
      const k = b.indexOf(nm);
      let m = 0;
      for (let i = 1; i < T.n; i++) {
        let d = 0;
        for (let x = 0; x < 4; x++)
          d +=
            T.q[((i - 1) * b.length + k) * 4 + x] *
            T.q[(i * b.length + k) * 4 + x];
        m = Math.max(
          m,
          ((2 * Math.acos(Math.min(1, Math.abs(d)))) / D2R) * T.fps,
        );
      }
      return Math.round(m);
    };
  return {
    sec: T.sec,
    n: T.n,
    reach_mm: Math.round(T.info.reach * 1000),
    slid_mm: Math.round((T.info.slid || 0) * 1000),
    arm_mm: Math.round(T.info.err * 1000),
    R: [0, 1, 2].map((j) => f(T.info.wr.r, j)).join(" | "),
    L: [0, 1, 2].map((j) => f(T.info.wr.l, j)).join(" | "),
    wristspeed: [sp("handr"), sp("handl")],
    ...(T.info.more || {}),
  };
};
export { line, blade, cutAt, ease, GAITS, v3, D2R, SW, mix, cl, st };
