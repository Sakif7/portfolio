// His moves, built from recordings of real people (CMU motion library) and laid over his own stance:
// feet that stay where they stand, wrists a person can do, the left hand steadying the scabbard, the coat by its own weight.
import * as THREE from "three";
import { v3, X, Y, D2R } from "../../src/components/garden/hero/rig.mjs";
import { Life } from "../../src/components/garden/hero/life.mjs";
const Q = THREE.Quaternion,
  V = THREE.Vector3,
  mix = (a, b, t) => a + (b - a) * t;
export const ease = (x) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * x * (x * (6 * x - 15) + 10);
};
const FING = ["index", "middle", "ring", "pinky", "thumb"],
  rx = (d) => new Q().setFromAxisAngle(X, d * D2R);
export class Mover {
  constructor(P, gaits) {
    this.P = P;
    this.G = gaits;
    this.L = new Life(P, { tilt: 55, out: 24 });
    P.bind();
    this.cache = {};
  }
  shape(s, c) {
    const P = this.P,
      r = {};
    FING.forEach((f, i) =>
      [1, 2, 3].forEach((j) => {
        const n = f + j + s,
          q = P.N[n].q.clone();
        if (f === "thumb" && j === 1)
          q.multiply(
            new Q().setFromAxisAngle(
              Y,
              (s === "l" ? 1 : -1) * (c[4][3] || 0) * D2R,
            ),
          );
        r[n] = q.multiply(rx(-c[i][j - 1]));
      }),
    );
    return r;
  }
  at(name, ph) {
    const g = this.G[name],
      N = g.N,
      u = (((ph % 1) + 1) % 1) * N,
      i = Math.floor(u) % N,
      j = (i + 1) % N,
      f = u - Math.floor(u),
      m = (a) => a[i] + (a[j] - a[i]) * f;
    return {
      hips: [0, 1, 2].map(
        (k) => g.hips[i][k] + (g.hips[j][k] - g.hips[i][k]) * f,
      ),
      D: (b) => new Q(...g.D[b][i]).slerp(new Q(...g.D[b][j]), f),
      foot: (s) => {
        const o = g.feet["foot" + s];
        return {
          x: m(o.x),
          z: m(o.z),
          yaw: m(o.yaw),
          pitch: m(o.pitch),
          low: m(o.low),
          down: o.down[i],
        };
      },
    };
  }
  hipLimit(T, s, px, pz, rq, k) {
    const P = this.P,
      hp = P.B["thigh_stretch" + s].p
        .clone()
        .sub(P.B.rootx.p)
        .applyQuaternion(rq),
      dx = px + hp.x - T.at.x,
      dz = pz + hp.z - T.at.z,
      L = 0.827 * k;
    return (
      T.at.y + Math.sqrt(Math.max(0.0004, L * L - dx * dx - dz * dz)) - hp.y
    );
  }
  caps() {
    const P = this.P,
      caps = [];
    for (const sd of "lr") {
      const A = P.pos("thigh_stretch" + sd),
        K = P.pos("leg_stretch" + sd),
        F = P.pos("foot" + sd);
      for (const [p, q, r0, r1] of [
        [A, K, 0.098, 0.082],
        [K, F, 0.08, 0.068],
      ]) {
        const d = q.clone().sub(p);
        caps.push([p.x, p.y, p.z, d.x, d.y, d.z, r0, r1, d.lengthSq()]);
      }
    }
    const rp = P.pos("rootx");
    caps.push([
      rp.x - 0.07,
      rp.y + 0.03,
      rp.z,
      0.14,
      0,
      0,
      0.135,
      0.135,
      0.0196,
    ]);
    return caps;
  }
  // legs of a gait: feet from the recording, hips as high as both legs allow, on one smooth curve
  legs(name, ph, o) {
    const P = this.P,
      key = name + JSON.stringify([o.lean, o.sink, o.wide, o.kick]);
    const feet = (S) => {
      const r = {};
      for (const s of "lr") {
        const f = S.foot(s),
          sg = s === "l" ? 1 : -1,
          x = sg * Math.max(o.wide ?? 0.085, sg * f.x * 0.5 + 0.045);
        r[s] = P.tread(
          s,
          x,
          f.z + (o.fz ?? 0),
          sg * mix(6, Math.max(-4, Math.min(14, sg * f.yaw)), 0.5),
          f.pitch,
          f.low * (o.kick ?? 1),
          f.pitch > 0 ? (f.down ? 1 : 0.35) : 1,
        );
      }
      return r;
    };
    const hipsQ = (S) =>
      rx((o.lean ?? 0) * 0.35)
        .multiply(S.D("rootx"))
        .multiply(P.B.rootx.q);
    if (!this.cache[key]) {
      const N = 48,
        raw = [],
        lim = [];
      for (let i = 0; i < N; i++) {
        const S = this.at(name, i / N),
          F = feet(S),
          q = hipsQ(S);
        raw.push(S.hips[1]);
        lim.push(
          Math.min(
            this.hipLimit(F.l, "l", S.hips[0], S.hips[2], q, 0.995),
            this.hipLimit(F.r, "r", S.hips[0], S.hips[2], q, 0.995),
          ),
        );
      }
      const d = raw.map((r, i) => lim[i] - r).sort((a, b) => a - b),
        c = Math.min(d[Math.floor(N * 0.06)], 0.965 - Math.max(...raw));
      this.cache[key] = {
        c: c - (o.sink ?? 0),
        low: Math.min(...raw) + c,
        high: Math.max(...raw) + c,
        short: Math.min(...raw.map((r, i) => lim[i] - r - c)),
      };
    }
    const S = this.at(name, ph),
      F = feet(S),
      q = hipsQ(S),
      C = this.cache[key];
    P.setQ("rootx", q);
    P.setP("rootx", v3([S.hips[0], S.hips[1] + C.c, S.hips[2]]));
    this.reach = Math.max(P.setLeg("l", F.l), P.setLeg("r", F.r));
    return S;
  }
  // back, neck and head of a gait. lean: extra degrees forward, calm: how still the head stays
  trunk(S, o) {
    const P = this.P,
      l = o.lean ?? 0;
    for (const [n, k] of [
      ["spine_01x", 0.55],
      ["spine_02x", 0.8],
      ["spine_03x", 1],
    ])
      P.setQ(
        n,
        rx(l * k + (o.up ?? 0) * k)
          .multiply(new Q().slerp(S.D(n), o.twist ?? 1))
          .multiply(P.B[n].q),
      );
    const hd = rx(o.look ?? 0).multiply(P.B.headx.q),
      nk = rx((l + (o.up ?? 0)) * 0.45 + (o.look ?? 0) * 0.5).multiply(
        P.B.neckx.q,
      );
    P.setQ(
      "neckx",
      rx(l * 0.5)
        .multiply(S.D("neckx"))
        .multiply(P.B.neckx.q)
        .slerp(nk, o.calm ?? 0.75),
    );
    P.setQ(
      "headx",
      rx(l * 0.3)
        .multiply(S.D("headx"))
        .multiply(P.B.headx.q)
        .slerp(hd, o.calm ?? 0.75),
    );
  }
}
export const GAITS = {
  walk: {
    from: "walk",
    lean: 2,
    look: -1,
    calm: 0.7,
    swing: 0.95,
    fist: 0.12,
    sink: 0.004,
  },
  run: {
    from: "run",
    fz: 0.1,
    lean: 9,
    look: 2,
    calm: 0.75,
    swing: 0.85,
    fist: 0.8,
    wide: 0.075,
    swingZ: 0.1,
  },
  sprint: {
    from: "sprint",
    fz: 0.14,
    lean: 17,
    look: 4,
    calm: 0.8,
    swing: 1,
    fist: 0.9,
    wide: 0.07,
    swingZ: 0.12,
    kick: 1.15,
  },
};

// ---- time lines: values that pass smoothly through their marks
const slopes = (T, Vv) => {
  const n = T.length,
    d = [],
    m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++)
    d.push((Vv[i + 1] - Vv[i]) / (T[i + 1] - T[i]));
  for (let i = 1; i < n - 1; i++)
    m[i] = d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  return m;
};
export const line = (keys) => {
  const T = keys.map((k) => k[0]),
    W = Array.isArray(keys[0][1]) ? keys[0][1].length : 0,
    S = W
      ? Array.from({ length: W }, (_, c) =>
          slopes(
            T,
            keys.map((k) => k[1][c]),
          ),
        )
      : [
          slopes(
            T,
            keys.map((k) => k[1]),
          ),
        ];
  return (t) => {
    let i = 0;
    const n = T.length;
    if (t <= T[0]) return keys[0][1];
    if (t >= T[n - 1]) return keys[n - 1][1];
    while (T[i + 1] < t) i++;
    const h = T[i + 1] - T[i],
      u = (t - T[i]) / h,
      a = 1 + u * u * (2 * u - 3),
      b = u * (1 - u) * (1 - u),
      c = u * u * (3 - 2 * u),
      e = u * u * (u - 1),
      f = (p, q, m) => a * p + b * h * m[i] + c * q + e * h * m[i + 1];
    return W
      ? keys[i][1].map((p, k) => f(p, keys[i + 1][1][k], S[k]))
      : f(keys[i][1], keys[i + 1][1], S[0]);
  };
};
// the blade's own frame: A from pommel to tip, E the sharp side
export const blade = (A, E) => {
  const a = v3(A).normalize(),
    e = v3(E).addScaledVector(a, -v3(E).dot(a)).normalize();
  return new Q().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(
      a,
      new V().crossVectors(e.clone().negate(), a),
      e.clone().negate(),
    ),
  );
};
// a cut in the plane of "straight ahead" and L: angle 0 points ahead, before that the blade is on its way, the sharp side always in front
export const cutAt = (L, deg) => {
  const l = v3(L).normalize(),
    c = Math.cos(deg * D2R),
    s = Math.sin(deg * D2R);
  return blade(
    [l.x * s, l.y * s, c + l.z * s],
    [l.x * c, l.y * c, -s + l.z * c],
  );
};
Object.assign(Mover.prototype, {
  // body from numbers: hips, back, head, feet
  body(b) {
    const P = this.P;
    P.bind();
    const rq = new Q()
        .setFromEuler(
          new THREE.Euler(
            (b.lean ?? 0) * D2R,
            (b.yaw ?? 0) * D2R,
            (b.roll ?? 0) * D2R,
            "YXZ",
          ),
        )
        .multiply(P.B.rootx.q),
      F = {};
    for (const s of "lr") {
      const f = b[s === "l" ? "fl" : "fr"] || [0, 0, 0, 0, 0];
      F[s] = P.tread(s, f[0], f[1], f[2], f[3], f[4] ?? 0, 1);
    }
    const top = Math.min(
      b.kl ? 9 : this.hipLimit(F.l, "l", b.x, b.z, rq, 0.996),
      b.kr ? 9 : this.hipLimit(F.r, "r", b.x, b.z, rq, 0.996),
    );
    P.setQ("rootx", rq);
    P.setP("rootx", v3([b.x, Math.min(b.y, top), b.z]));
    this.reach = Math.max(
      ...["l", "r"].map((s) => {
        const k = b["k" + s];
        if (!k) return P.setLeg(s, F[s], b["p" + s] && v3(b["p" + s]));
        const T = v3(k.toe).normalize(),
          U = v3(k.up).addScaledVector(T, -v3(k.up).dot(T)).normalize(),
          R = new Q().setFromRotationMatrix(
            new THREE.Matrix4().makeBasis(new V().crossVectors(U, T), U, T),
          ),
          e = P.ik(
            "thigh_stretch" + s,
            "leg_stretch" + s,
            "foot" + s,
            v3(k.at),
            v3(k.knee),
          );
        P.setQ("foot" + s, R.clone().multiply(P.B["foot" + s].q));
        P.setQ(
          "toes_01" + s,
          (k.flat ? new Q() : R).multiply(P.B["toes_01" + s].q),
        );
        return e;
      }),
    );
    const cy = b.chest ?? 0,
      cp = b.bend ?? 0,
      cr = b.tip ?? 0,
      m = (k) => (b.yaw ?? 0) + (cy - (b.yaw ?? 0)) * k;
    P.rel("spine_01x", mix(b.lean ?? 0, cp, 0.35), m(0.3), cr * 0.3);
    P.rel("spine_02x", mix(b.lean ?? 0, cp, 0.7), m(0.65), cr * 0.65);
    P.rel("spine_03x", cp, cy, cr);
    P.rel(
      "neckx",
      (b.nod ?? 0) * 0.5 + cp * 0.35,
      mix(cy, b.face ?? 0, 0.5),
      cr * 0.3,
    );
    P.rel("headx", b.nod ?? 0, b.face ?? 0, 0);
    if (b.shr) P.add("shoulderr", ...b.shr);
    if (b.shl) P.add("shoulderl", ...b.shl);
  },
});
