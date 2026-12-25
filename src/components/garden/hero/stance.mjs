// The poses themselves. x = his left, y = up, z = the way he faces; metres and degrees.
import * as THREE from "three";
import { v3, X, Y, Z, D2R } from "./rig.mjs";
const lerp = (a, b, t) => a.clone().lerp(b, t);
// the sword in its own bone: pommel at x = -.194, handle to +.06, guard, tip at x = +.804, sharp side = -z
export const SW = { pommel: -0.194, guard: 0.064, r: 0.0175 };
const segLine = (a, b, o, d) => {
  let m = 9;
  for (let i = 0; i <= 8; i++) {
    const p = lerp(a, b, i / 8).sub(o);
    p.addScaledVector(d, -p.dot(d));
    const l = p.length();
    if (l < m) m = l;
  }
  return m;
};
const tipOf = (P, n, len) =>
  v3([0, len, 0]).applyQuaternion(P.quat(n)).add(P.pos(n));
const loc = (P, n, ...rot) => {
  const b = P.b[n];
  b.quaternion.copy(P.N[n].q);
  for (const [ax, deg] of rot)
    b.quaternion.multiply(
      new THREE.Quaternion().setFromAxisAngle(ax, deg * D2R),
    );
  b.updateMatrixWorld(true);
};
export function gripFrame(P, s, G, A, palm, o = {}) {
  const sd = s === "l" ? 1 : -1,
    t = (o.tilt ?? 22) * D2R,
    r = o.r ?? SW.r,
    a = v3([sd * Math.cos(t), Math.sin(t), 0]),
    nz = v3([0, 0, -1]),
    g = v3([0, o.deep ?? 0.08, -(0.017 + r)]),
    N = palm.clone().addScaledVector(A, -palm.dot(A)).normalize(),
    W = new THREE.Matrix4().makeBasis(
      A,
      N,
      new THREE.Vector3().crossVectors(A, N),
    ),
    L = new THREE.Matrix4().makeBasis(
      a,
      nz,
      new THREE.Vector3().crossVectors(a, nz),
    ),
    q = new THREE.Quaternion().setFromRotationMatrix(W.multiply(L.transpose()));
  return { q, wrist: G.clone().sub(g.applyQuaternion(q)) };
}
// hand s closes round a line: G = point on it, A = its direction toward the index finger, palm = where the palm looks, tilt = how diagonally it lies in the hand
export function grip(P, s, G, A, palm, elbow, o = {}) {
  const sd = s === "l" ? 1 : -1,
    t = (o.tilt ?? 22) * D2R,
    r = o.r ?? SW.r,
    a = v3([sd * Math.cos(t), Math.sin(t), 0]),
    nz = v3([0, 0, -1]),
    g = v3([0, o.deep ?? 0.08, -(0.017 + r)]);
  const N = palm.clone().addScaledVector(A, -palm.dot(A)).normalize(),
    W = new THREE.Matrix4().makeBasis(
      A,
      N,
      new THREE.Vector3().crossVectors(A, N),
    ),
    L = new THREE.Matrix4().makeBasis(
      a,
      nz,
      new THREE.Vector3().crossVectors(a, nz),
    ),
    q = new THREE.Quaternion().setFromRotationMatrix(W.multiply(L.transpose()));
  const wrist = G.clone().sub(g.applyQuaternion(q)),
    err = P.ik(
      "arm_stretch" + s,
      "forearm_stretch" + s,
      "hand" + s,
      wrist,
      elbow,
    );
  P.setQ("hand" + s, q);
  P.twist(s);
  const fr = 0.0085,
    O = G,
    D = A.clone().normalize(),
    len = {
      index: [0.057, 0.037, 0.03],
      middle: [0.064, 0.034, 0.032],
      ring: [0.054, 0.037, 0.03],
      pinky: [0.046, 0.028, 0.026],
    },
    res = { reach: +err.toFixed(3), roll: Math.round(P.roll[s]) };
  for (const f of ["index", "middle", "ring", "pinky"]) {
    const max = [100, 112, 85],
      ang = [];
    for (let j = 1; j <= 3; j++) loc(P, f + j + s);
    for (let j = 1; j <= 3; j++) {
      const n = f + j + s;
      let deg = 0,
        hit = false;
      for (; deg <= max[j - 1]; deg += 2) {
        loc(P, n, [X, -deg]);
        const p0 = P.pos(n),
          p1 = tipOf(P, n, len[f][j - 1]);
        if (deg > 6 && segLine(lerp(p0, p1, 0.45), p1, O, D) < r + fr) {
          hit = true;
          break;
        }
      }
      ang.push(deg + (hit ? "" : "!"));
    }
    res[f] = ang.join(",");
  }
  if (o.thumb !== false) {
    const n1 = "thumb1" + s,
      n2 = "thumb2" + s,
      n3 = "thumb3" + s,
      tr = r + 0.0105,
      lim = [
        [-10, 60],
        [-30, 30],
        [0, 40],
        [0, 60],
        [0, 60],
      ],
      put = (q) => {
        loc(P, n1, [Y, sd * q[0]], [Z, q[1]], [X, -q[2]]);
        loc(P, n2, [X, -q[3]]);
        loc(P, n3, [X, -q[4]]);
      },
      cost = (q) => {
        put(q);
        const a1 = P.pos(n2),
          a2 = P.pos(n3),
          a3 = tipOf(P, n3, 0.034),
          d2 = segLine(a1, a2, O, D) - tr,
          d3 = segLine(a2, a3, O, D) - tr,
          far = a3.clone().sub(O).dot(N);
        return (
          60 * Math.abs(d3) +
          30 * Math.abs(d2) +
          (d2 < 0 ? 400 * -d2 : 0) +
          (d3 < 0 ? 400 * -d3 : 0) -
          14 * far +
          0.004 * (Math.abs(q[1]) + q[0] * 0.5 + q[2] + q[3] * 0.5 + q[4] * 0.5)
        );
      };
    let best = [1e9];
    for (const a of [-10, 15, 40, 60])
      for (const b of [-30, 0, 30])
        for (const c of [0, 20, 40])
          for (const e of [0, 30, 60])
            for (const f of [0, 30, 60]) {
              const q = [a, b, c, e, f],
                k = cost(q);
              if (k < best[0]) best = [k, q];
            }
    for (const st of [10, 5, 2])
      for (let go = true; go;) {
        go = false;
        for (let i = 0; i < 5; i++)
          for (const d of [-st, st]) {
            const q = best[1].slice();
            q[i] = Math.max(lim[i][0], Math.min(lim[i][1], q[i] + d));
            const k = cost(q);
            if (k < best[0] - 1e-6) {
              best = [k, q];
              go = true;
            }
          }
      }
    put(best[1]);
    res.thumb = best[1].join(",");
  }
  return res;
}
export function looseHand(P, s, k = 1) {
  const c = {
    index: [14, 22, 14],
    middle: [20, 28, 18],
    ring: [26, 32, 20],
    pinky: [30, 34, 20],
  };
  for (const f in c)
    c[f].forEach((d, j) => loc(P, f + (j + 1) + s, [X, -d * k]));
  loc(P, "thumb1" + s, [Y, (s === "l" ? 1 : -1) * 18], [X, -8]);
  loc(P, "thumb2" + s, [X, -14]);
  loc(P, "thumb3" + s, [X, -18]);
}
// sword out: right foot forward, back heel light, both hands on the handle, sharp side down and away
export function guardBase(P, ang = 40) {
  P.bind();
  P.setP("rootx", v3([0, 0.885, 0.0]));
  P.rel("rootx", 3, 6, 0);
  P.rel("spine_01x", 3, 4, 0);
  P.rel("spine_02x", 3, 1, 0);
  P.rel("spine_03x", 2, -2, 0);
  P.rel("neckx", 4, -1, 0);
  P.rel("headx", -1, 0, 0);
  const feet = [
    P.foot("r", [-0.12, 0.39], -3, 0),
    P.foot("l", [0.125, -0.055], 6, 16),
  ];
  P.add("shoulderr", 0, 14, 2);
  P.add("shoulderl", 0, -10, -2);
  const el = ang * D2R,
    A = v3([0, Math.sin(el), Math.cos(el)]),
    E = v3([0, -Math.cos(el), Math.sin(el)]),
    pom = v3([0.0, 0.945, 0.285]);
  return { feet, A, E, at: (d) => pom.clone().addScaledVector(A, d) };
}
export const HANDS = {
  r: { d: 0.2, tilt: 34, palm: [1, 0.07, -0.06], pole: [-0.3, -1, -0.5] },
  l: { d: 0.05, tilt: 18, palm: [-0.98, 0.13, -0.11], pole: [0.3, -1, -0.5] },
};
