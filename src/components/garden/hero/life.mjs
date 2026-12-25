// He stands, breathes, shifts his weight, looks around, and now and then does something with his hands.
// Feet stay planted, the left hand stays on the scabbard, the coat hangs and swings by its own weight.
import * as THREE from "three";
import { v3, X, Y, D2R } from "./rig.mjs";
import { grip, gripFrame, looseHand } from "./stance.mjs";
const Q = THREE.Quaternion,
  V = THREE.Vector3,
  ease = (x) => {
    x = Math.max(0, Math.min(1, x));
    return x * x * x * (x * (6 * x - 15) + 10);
  },
  mix = (a, b, t) => a + (b - a) * t;
const wave = (t, s) =>
  0.5 * Math.sin((t / 5.3) * 6.283 + s) +
  0.3 * Math.sin((t / 3.1) * 6.283 + s * 2.3) +
  0.2 * Math.sin((t / 8.9) * 6.283 + s * 4.1);
class Spring {
  constructor(x, f, z) {
    this.x = this.to = x;
    this.v = 0;
    this.w = f * 6.283;
    this.z = z;
  }
  step(to, dt) {
    for (let n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; n--;) {
      this.v +=
        (this.w * this.w * (to - this.x) - 2 * this.z * this.w * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}
const FING = ["index", "middle", "ring", "pinky", "thumb"];

// ---- the coat: twelve hanging chains
class Coat {
  constructor(P) {
    const r = P.B.rootx,
      iq = r.q.clone().invert();
    this.C = [];
    for (const s of "lr")
      for (let i = 1; i <= 6; i++) {
        const n = [1, 2, 3].map((j) => `c_kilt_0${i}_0${j}${s}`),
          p0 = P.B[n[0]].p.clone().sub(r.p),
          out = new V(p0.x, 0, p0.z - 0.016).normalize(),
          d = Y.clone().applyQuaternion(P.B[n[0]].q);
        this.C.push({
          n,
          s,
          p0: p0.applyQuaternion(iq),
          d,
          out0: out,
          len: P.N[n[1]].p.length(),
        });
      }
    const n = (this.n = this.C.length);
    this.p = new Float64Array(n * 12);
    this.o = new Float64Array(n * 12);
    this.near = [];
    this.fresh = true;
    this.C.forEach((c, i) => {
      c.at = i * 12;
      c.rt = [0, 1, 2, 3].map((k) => {
        const v = c.d.clone().multiplyScalar(c.len * k);
        return v.x * -c.out0.z + v.z * c.out0.x;
      });
      if (i % 6 < 5) for (let k = 1; k < 4; k++) this.near.push([i, i + 1, k]);
    });
    const at = (c, k) => c.p0.clone().addScaledVector(c.d, c.len * k);
    this.near = this.near.map(([a, b, k]) => [
      a * 12 + k * 3,
      b * 12 + k * 3,
      at(this.C[a], k).distanceTo(at(this.C[b], k)),
    ]);
  }
  step(P, h, caps, wind, yawBack) {
    const p = this.p,
      o = this.o,
      rp = P.pos("rootx"),
      rq = P.quat("rootx"),
      f = new V(0, 0, 1).applyQuaternion(rq),
      ya = Math.atan2(f.x, f.z),
      cy = Math.cos(ya),
      sy = Math.sin(ya),
      v = new V();
    yawBack = Math.max(-0.1, Math.min(0.1, yawBack * 0.7));
    if (yawBack) {
      const c = Math.cos(yawBack),
        s = Math.sin(yawBack);
      for (const a of [p, o])
        for (let i = 0; i < a.length; i += 3) {
          const x = a[i],
            z = a[i + 2];
          a[i] = x * c + z * s;
          a[i + 2] = z * c - x * s;
        }
    }
    for (const c of this.C) {
      v.copy(c.p0).applyQuaternion(rq).add(rp);
      const a = c.at;
      c.ox = c.out0.x * cy + c.out0.z * sy;
      c.oz = c.out0.z * cy - c.out0.x * sy;
      if (this.fresh)
        for (let k = 0; k < 4; k++) {
          const d = c.d
            .clone()
            .applyQuaternion(rq)
            .multiplyScalar(c.len * k)
            .add(v);
          const fl =
            typeof this.floor === "function"
              ? this.floor(d.x, d.z)
              : this.floor;
          if (this.floor != null && d.y < fl + 0.02 && k) {
            const j = a + (k - 1) * 3,
              r = Math.sqrt(
                Math.max(
                  1e-6,
                  c.len * c.len -
                    Math.min(c.len, Math.max(0, p[j + 1] - fl - 0.02)) ** 2,
                ),
              );
            d.set(p[j] + c.ox * r, fl + 0.02, p[j + 2] + c.oz * r);
          }
          p[a + k * 3] = o[a + k * 3] = d.x;
          p[a + k * 3 + 1] = o[a + k * 3 + 1] = d.y;
          p[a + k * 3 + 2] = o[a + k * 3 + 2] = d.z;
        }
      p[a] = v.x;
      p[a + 1] = v.y;
      p[a + 2] = v.z;
    }
    const n = this.fresh ? 500 : Math.max(1, Math.round(h * 120));
    this.fresh = false;
    for (let it = 0; it < n; it++)
      this.sub(caps, wind, this.damp || (n > 100 ? 0.93 : 0.965));
  }
  sub(caps, wind, damp) {
    const p = this.p,
      o = this.o,
      G = 0.0011,
      H = this.hand;
    for (const c of this.C)
      for (let k = 1; k < 4; k++) {
        const i = c.at + k * 3;
        for (let x = 0; x < 3; x++) {
          const q = p[i + x],
            d = Math.max(-0.05, Math.min(0.05, (q - o[i + x]) * damp));
          o[i + x] = q;
          p[i + x] = q + d;
        }
        const w = k * 0.5;
        p[i] += G * (wind.x * w + c.ox * 0.16);
        p[i + 1] -= G * (1 - (wind.y || 0) * w);
        p[i + 2] += G * (wind.z * w + c.oz * 0.16);
      }
    for (let q = 0; q < 5; q++) {
      if (this.floor != null)
        for (const c of this.C)
          for (let k = 1; k < 4; k++) {
            const y = c.at + k * 3 + 1,
              f =
                typeof this.floor === "function"
                  ? this.floor(p[y - 1], p[y + 1])
                  : this.floor;
            if (p[y] < f) {
              p[y] = f;
              if (o[y] < f) o[y] = f;
              const x = y - 1,
                z = y + 1;
              o[x] += (p[x] - o[x]) * 0.5;
              o[z] += (p[z] - o[z]) * 0.5;
            }
          }
      for (const c of this.C)
        for (let k = 1; k < 4; k++) {
          const a = c.at + (k - 1) * 3,
            b = a + 3,
            dx = p[b] - p[a],
            dy = p[b + 1] - p[a + 1],
            dz = p[b + 2] - p[a + 2],
            l = Math.sqrt(dx * dx + dy * dy + dz * dz),
            e = (l - c.len) / l,
            ka = k === 1 ? 0 : e * 0.5,
            kb = k === 1 ? e : e * 0.5;
          p[a] += dx * ka;
          p[a + 1] += dy * ka;
          p[a + 2] += dz * ka;
          p[b] -= dx * kb;
          p[b + 1] -= dy * kb;
          p[b + 2] -= dz * kb;
          if (
            k > 1 &&
            !(
              this.floor != null &&
              p[b + 1] <
                (typeof this.floor === "function"
                  ? this.floor(p[b], p[b + 2])
                  : this.floor) +
                  0.05
            )
          ) {
            const w = a - 3,
              ex = p[a] - p[w],
              ey = p[a + 1] - p[w + 1],
              ez = p[a + 2] - p[w + 2],
              m = c.len / Math.sqrt(ex * ex + ey * ey + ez * ez);
            p[b] += (p[a] + ex * m - p[b]) * 0.05;
            p[b + 1] += (p[a + 1] + ey * m - p[b + 1]) * 0.05;
            p[b + 2] += (p[a + 2] + ez * m - p[b + 2]) * 0.05;
          }
        }
      for (const c of this.C)
        for (let k = 1; k < 4; k++) {
          const i = c.at + k * 3 + 1,
            top = p[c.at + 1] + (k === 1 ? 0.015 : k === 2 ? 0.08 : 0.13);
          if (p[i] > top) {
            p[i] = top;
            if (o[i] < top - 0.01) o[i] = top - 0.01;
          }
        } // the skirt never turns inside out like an umbrella
      for (const [a, b, l0] of this.near) {
        const dx = p[b] - p[a],
          dy = p[b + 1] - p[a + 1],
          dz = p[b + 2] - p[a + 2],
          l = Math.sqrt(dx * dx + dy * dy + dz * dz),
          e = ((l - l0) / l) * (l > l0 ? 0.11 : 0.06);
        p[a] += dx * e;
        p[a + 1] += dy * e;
        p[a + 2] += dz * e;
        p[b] -= dx * e;
        p[b + 1] -= dy * e;
        p[b + 2] -= dz * e;
      }
      for (const c of this.C)
        for (let k = 1; k < 4; k++) {
          const i = c.at + k * 3,
            tx = -c.oz,
            tz = c.ox,
            rad = (p[i] - p[c.at]) * c.ox + (p[i + 2] - p[c.at + 2]) * c.oz;
          if (rad < -0.1) {
            p[i] += (-0.1 - rad) * c.ox;
            p[i + 2] += (-0.1 - rad) * c.oz;
          }
          const off =
            ((p[i] - p[c.at]) * tx +
              (p[i + 2] - p[c.at + 2]) * tz -
              c.rt[k] * 0.8) *
            (this.part ? 0.06 : 0.35);
          p[i] -= off * tx;
          p[i + 2] -= off * tz;
        }
      if (H)
        for (const c of this.C)
          if (c.s === "r")
            for (let k = 1; k < 3; k++)
              for (let half = 0; half < 2; half++) {
                const i = c.at + k * 3,
                  j = i - 3,
                  x = half ? (p[i] + p[j]) * 0.5 : p[i],
                  y = half ? (p[i + 1] + p[j + 1]) * 0.5 : p[i + 1],
                  z = half ? (p[i + 2] + p[j + 2]) * 0.5 : p[i + 2],
                  l = Math.hypot(x - H.x, y - H.y, z - H.z);
                if (l < 0.085) {
                  const m = (0.085 - l) * (half ? 0.6 : 0.8);
                  p[i] -= c.ox * m;
                  p[i + 2] -= c.oz * m;
                }
              }
      for (const c of this.C)
        for (let k = 1; k < 4; k++)
          for (const C of caps)
            for (let half = 0; half < (k === 1 ? 1 : 2); half++) {
              const i = c.at + k * 3,
                j = i - 3;
              let x = p[i],
                y = p[i + 1],
                z = p[i + 2];
              if (half) {
                x = (x + p[j]) * 0.5;
                y = (y + p[j + 1]) * 0.5;
                z = (z + p[j + 2]) * 0.5;
              }
              const t = Math.max(
                  0,
                  Math.min(
                    1,
                    ((x - C[0]) * C[3] +
                      (y - C[1]) * C[4] +
                      (z - C[2]) * C[5]) /
                      C[8],
                  ),
                ),
                dx = x - C[0] - C[3] * t,
                dy = y - C[1] - C[4] * t,
                dz = z - C[2] - C[5] * t,
                l = Math.sqrt(dx * dx + dy * dy + dz * dz),
                r = C[6] + (C[7] - C[6]) * t + 0.012;
              if (l < r) {
                let nx = dx + c.ox * 0.25 * l,
                  nz = dz + c.oz * 0.25 * l,
                  vy = dy;
                if (this.part && C[5] > 0.2 && C[1] > 0.3) {
                  const e = this.part;
                  nx = dx * (1 - e) + (c.s === "r" ? -1 : 1) * e * l;
                  vy = dy * (1 - e);
                  nz = dz * (1 - e);
                }
                const m =
                  (r - l) /
                  Math.max(1e-6, Math.sqrt(nx * nx + vy * vy + nz * nz));
                nx *= m;
                nz *= m;
                const ny = vy * m;
                if (half) {
                  p[i] += nx * 0.7;
                  p[i + 1] += ny * 0.7;
                  p[i + 2] += nz * 0.7;
                  if (k > 1) {
                    p[j] += nx * 0.5;
                    p[j + 1] += ny * 0.5;
                    p[j + 2] += nz * 0.5;
                  }
                } else {
                  p[i] += nx;
                  p[i + 1] += ny;
                  p[i + 2] += nz;
                }
              }
            }
    }
  }
  // take over the shape the coat's bones have now, at rest
  adopt(P) {
    const p = this.p,
      o = this.o;
    for (const c of this.C) {
      for (let k = 0; k < 3; k++) P.pos(c.n[k]).toArray(p, c.at + k * 3);
      const d = Y.clone().applyQuaternion(P.quat(c.n[2])).multiplyScalar(c.len);
      for (let x = 0; x < 3; x++)
        p[c.at + 9 + x] = p[c.at + 6 + x] + d.getComponent(x);
      for (let i = 0; i < 12; i++) o[c.at + i] = p[c.at + i];
    }
    this.fresh = false;
  }
  apply(P) {
    const p = this.p,
      d = new V(),
      y = new V();
    for (const c of this.C)
      for (let k = 0; k < 3; k++) {
        const n = c.n[k],
          i = c.at + k * 3 + 3,
          at = P.pos(n),
          q = P.quat(n);
        d.set(p[i] - at.x, p[i + 1] - at.y, p[i + 2] - at.z).normalize();
        y.copy(Y).applyQuaternion(q);
        P.setQ(n, new Q().setFromUnitVectors(y, d).multiply(q));
      }
  }
}

// ---- when he does what: one loop of 48 seconds. Weight: 1 on his right leg, -1 on his left. Gaze: degrees to his left, degrees down.
export const LOOP = 48,
  SCORE = {
    weight: [
      [0, 1],
      [8.2, -0.55],
      [20.5, 1],
      [34.5, -0.45],
      [43.5, 1],
    ],
    gaze: [
      [0, 22, 2],
      [2.8, 4, 15],
      [6.4, 34, 0],
      [9.6, 12, -13],
      [12.4, 14, 4],
      [15.9, -34, 1],
      [18.9, -6, 13],
      [22.2, 22, 17],
      [28.8, 26, 0],
      [32, -20, -2],
      [35.4, 0, 17],
      [39.6, 38, -6],
      [44.4, 22, 2],
    ],
    glasses: [12.4],
    arm: [22.2],
  };
// ---- arm shapes found by trying many and keeping the ones a wrist can really do (solve.js). flex: toward the palm, side: along the hand's x, turn: of the forearm
export const ARMS = {
  hang: { flex: 7, side: 4, turn: -26 },
  clear: 0.116, // hangs beside the coat, this far from it
  glasses: { pole: [-0.7, -0.8, 0.1], flex: 4, side: 5, turn: 75 },
  look: {
    at: [0.285, 0.025, 0.345],
    pole: [0.3, -1, -0.3],
    flex: 2,
    side: 0,
    turn: -46,
  },
  hold: [
    [40, -20, 0.13, 1, 0.3, -0.6],
    [47, -15, 0.13, 0.9, 0.2, -0.8],
    [55, -5, 0.115, 0.6, 0.1, -1],
    [62, -5, 0.085, 0.6, 0.1, -1],
    [68, -10, 0.085, 0.6, 0.1, -1],
  ],
  across: -10, // scabbard angle, palm round it, place along it, elbow; how it lies across the hand
};
const at = (list, t) => {
  let r = list[0];
  for (const e of list) if (e[0] <= t) r = e;
  return r;
};

export class Life {
  constructor(P, o = {}) {
    this.P = P;
    this.tilt = o.tilt ?? 55;
    this.out = o.out ?? 24;
    this.ground = null;
    this.glass = [0, 0.094, 0.122];
    P.bind();
    const c = P.N.cc_sword_case,
      ax = X.clone().applyQuaternion(c.q);
    this.belt = c.p.clone().addScaledVector(ax, 0.14);
    this.gap = P.N.cc_sword_sheathed.p.clone().sub(c.p).dot(ax);
    // finger shapes, worked out once
    const read = (s) => {
        const r = {};
        for (const f of FING)
          for (let j = 1; j <= 3; j++) {
            const n = f + j + s;
            r[n] = P.b[n].quaternion.clone();
          }
        return r;
      },
      shape = (s, c) => {
        FING.forEach((f, i) =>
          [1, 2, 3].forEach((j) => {
            const n = f + j + s;
            P.b[n].quaternion.copy(P.N[n].q);
            if (f === "thumb" && j === 1)
              P.b[n].quaternion.multiply(
                new Q().setFromAxisAngle(
                  Y,
                  (s === "l" ? 1 : -1) * (c[4][3] || 0) * D2R,
                ),
              );
            P.b[n].quaternion.multiply(
              new Q().setFromAxisAngle(X, -c[i][j - 1] * D2R),
            );
          }),
        );
        P.b["hand" + s].updateMatrixWorld(true);
        return read(s);
      };
    this.sheath();
    looseHand(P, "r", 0.72);
    this.F = { loose: read("r") };
    const L = this.case(),
      h = this.holdAt(this.tilt);
    grip(P, "l", L.at(h.x), L.a, L.palm(h.psi), v3(h.pole), {
      r: 0.024,
      tilt: ARMS.across,
    });
    this.F.hold = read("l");
    this.F.open = shape("l", [
      [4, 8, 6],
      [6, 10, 7],
      [9, 13, 8],
      [12, 16, 9],
      [4, 8, 6, 8],
    ]);
    this.F.fist = shape("l", [
      [78, 92, 60],
      [82, 96, 62],
      [84, 96, 62],
      [84, 94, 60],
      [22, 34, 40, 46],
    ]);
    this.F.point = shape("r", [
      [10, 15, 9],
      [13, 19, 11],
      [28, 40, 24],
      [36, 46, 28],
      [6, 12, 10, 10],
    ]);
    this.coat = new Coat(P);
    const S = (x, f, z) => new Spring(x, f, z);
    this.s = {
      w: S(1, 0.62, 0.92),
      wc: S(1, 0.46, 0.95),
      yaw: S(22, 1.05, 0.92),
      pit: S(2, 1.15, 0.92),
      cy: S(22, 0.5, 1),
      armx: S(-0.3, 0.95, 0.45),
      armz: S(0.05, 0.95, 0.45),
      clear: S(0, 1.5, 1),
    };
    this.first = true;
    this.info = {};
  }
  sheath() {
    const P = this.P,
      th = this.tilt * D2R,
      ph = this.out * D2R,
      d = v3([
        Math.sin(ph) * Math.cos(th),
        -Math.sin(th),
        -Math.cos(ph) * Math.cos(th),
      ]),
      up = Y.clone()
        .addScaledVector(d, -d.y)
        .normalize()
        .applyAxisAngle(d, -0.22),
      z = up.clone().negate(),
      y = new V().crossVectors(z, d),
      m = new THREE.Matrix4().makeBasis(d, y, z),
      q = new Q().setFromRotationMatrix(m);
    for (const [n, x] of [
      ["cc_sword_case", -0.14],
      ["cc_sword_sheathed", -0.14 + this.gap],
    ]) {
      const b = P.b[n];
      b.quaternion.copy(q);
      b.position.copy(this.belt).addScaledVector(d, x);
      b.updateMatrixWorld(true);
    }
  }
  // the scabbard as a line, and the palm directions round it (0: from outside toward the body)
  case() {
    const P = this.P,
      q = P.quat("cc_sword_case"),
      p = P.pos("cc_sword_case"),
      d = X.clone().applyQuaternion(q),
      a = d.clone().negate(),
      e1 = v3([-1, 0, 0]).addScaledVector(a, a.x).normalize(),
      e2 = new V().crossVectors(a, e1);
    return {
      a,
      at: (x) => p.clone().addScaledVector(d, x),
      palm: (psi) =>
        e1
          .clone()
          .multiplyScalar(Math.cos(psi * D2R))
          .addScaledVector(e2, Math.sin(psi * D2R)),
    };
  }
  holdAt(tilt) {
    const H = ARMS.hold;
    let i = 0;
    while (i < H.length - 2 && H[i + 1][0] < tilt) i++;
    const a = H[i],
      b = H[i + 1],
      k = Math.max(0, Math.min(1, (tilt - a[0]) / (b[0] - a[0]))),
      m = (j) => a[j] + (b[j] - a[j]) * k;
    return { psi: m(1), x: m(2), pole: [m(3), m(4), m(5)] };
  }
  fingers(s, a, b, k) {
    for (const n in a) this.P.b[n].quaternion.copy(a[n]).slerp(b[n], k);
    this.P.b["hand" + s].updateMatrixWorld(true);
  }
  reset() {
    this.first = true;
    this.coat.fresh = true;
  }
  tipR() {
    const P = this.P;
    return v3([0, 0.03, 0])
      .applyQuaternion(P.quat("index3r"))
      .add(P.pos("index3r"))
      .add(
        v3([0, 0.032, 0])
          .applyQuaternion(P.quat("middle3r"))
          .add(P.pos("middle3r")),
      )
      .multiplyScalar(0.5);
  }
  glassGoal(push = 0) {
    const P = this.P,
      q = P.quat("headx").multiply(P.B.headx.q.clone().invert());
    return v3(this.glass)
      .add(new V(-0.004, -0.012 + push * 0.007, 0.014))
      .applyQuaternion(q)
      .add(P.pos("headx"));
  }
  arm(s, wrist, pole, w) {
    this.P.ik(
      "arm_stretch" + s,
      "forearm_stretch" + s,
      "hand" + s,
      wrist,
      pole,
    );
    this.P.wrist(s, w.flex, w.side, w.turn);
  }
  // how far out the coat stands at this height and depth on his right side
  coatEdge(y, z) {
    const p = this.coat.p,
      pts = [];
    for (const c of this.coat.C)
      if (c.s === "r") {
        for (let k = 1; k < 4; k++) {
          const i = c.at + k * 3,
            j = i - 3;
          if (p[i + 1] <= y || k === 3) {
            const f = Math.max(
              0,
              Math.min(1, (p[j + 1] - y) / (p[j + 1] - p[i + 1])),
            );
            pts.push([
              p[j] + (p[i] - p[j]) * f,
              p[j + 2] + (p[i + 2] - p[j + 2]) * f,
            ]);
            break;
          }
        }
      }
    let x = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] =
        pts[i][1] > pts[i + 1][1] ? [pts[i + 1], pts[i]] : [pts[i], pts[i + 1]];
      if (z >= a[1] && z <= b[1])
        x = Math.min(
          x,
          a[0] + ((b[0] - a[0]) * (z - a[1])) / Math.max(1e-5, b[1] - a[1]),
        );
    }
    return x;
  }
  // legs and hips as thick lines, for the coat to lie on
  caps() {
    const P = this.P;
    const caps = [];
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
  // t: seconds on his clock, dt: step, turned: how far he was turned since the last frame (radians)
  update(t, dt, turned = 0, cloth = true) {
    const P = this.P,
      s = this.s,
      T = t % LOOP,
      h = P.hero,
      sp = h.position.clone(),
      sr = h.quaternion.clone(),
      gr = this.ground;
    h.position.set(0, 0, 0);
    h.quaternion.identity();
    P.bind();
    const W = at(SCORE.weight, T)[1],
      g = at(SCORE.gaze, T);
    if (this.first) {
      for (const [k, x] of [
        ["w", W],
        ["wc", W],
        ["yaw", g[1]],
        ["cy", g[1]],
        ["pit", g[2]],
        ["clear", 0],
      ]) {
        s[k].x = x;
        s[k].v = 0;
      }
      dt = 0;
    }
    // small gestures: 0 at rest, 1 at the goal
    let u = 0,
      push = 0;
    for (const a of SCORE.glasses) {
      const x = T - a;
      if (x > 0 && x < 3.4) {
        u = ease(x / 1.0) * (1 - ease((x - 1.65) / 1.2));
        push = ease((x - 1.0) / 0.24) * (1 - ease((x - 1.38) / 0.3));
      }
    }
    let m = 0,
      op = 0,
      tw = 0,
      cl = 0,
      wv = [0, 0, 0, 0];
    for (const a of SCORE.arm) {
      const x = T - a;
      if (x > 0 && x < 6.6) {
        m = ease((x - 0.18) / 1.05) * (1 - ease((x - 4.95) / 1.15));
        op = ease(x / 0.32) * (1 - ease((x - 5.95) / 0.4));
        tw =
          32 *
          Math.sin(ease((x - 1.3) / 1.5) * 6.283) *
          (1 - ease((x - 4.4) / 0.4));
        wv = [0, 1, 2, 3].map(
          (i) =>
            ease((x - 2.6 - i * 0.11) / 0.34) *
            (1 - ease((x - 3.25 - i * 0.11) / 0.34)),
        );
        cl = ease((x - 3.95) / 0.4) * (1 - ease((x - 4.7) / 0.4));
      }
    }
    const w = s.w.step(W, dt),
      wc = s.wc.step(W, dt),
      a = (w + 1) / 2,
      ac = (wc + 1) / 2,
      yaw = s.yaw.step(g[1], dt),
      pit = s.pit.step(g[2] + 5 * u - 4 * push, dt),
      cy = s.cy.step(g[1], dt);
    const ph = (t / 4.3) % 1,
      br = ph < 0.42 ? ease(ph / 0.42) : 1 - ease((ph - 0.42) / 0.58),
      n1 = wave(t, 0.4),
      n2 = wave(t, 2.1),
      n3 = wave(t, 4.4);
    // hips over the leg that carries him
    const liftL = mix(2, 14, a),
      liftR = mix(9, 0, a),
      fL = [0.205, 0.255],
      fR = [-0.128, 0.115],
      px = mix(0.06, -0.045, a) + n1 * 0.006,
      pz = mix(0.045, 0, a) + n2 * 0.005,
      roll = mix(3, -3.5, a) + n1 * 0.35,
      yw = mix(1, 8, a) + n3 * 0.8;
    P.rel("rootx", 2 + n2 * 0.3, yw, roll);
    const rq = P.quat("rootx"),
      L = 0.827,
      need = (sd, ball, yawF, lift, k) => {
        const an = P.ankle(sd, ball, yawF, lift, gr).at,
          hp = P.B["thigh_stretch" + sd].p
            .clone()
            .sub(P.B.rootx.p)
            .applyQuaternion(rq),
          dx = px + hp.x - an.x,
          dz = pz + hp.z - an.z;
        return (
          an.y +
          Math.sqrt(Math.max(0.01, L * L * k * k - dx * dx - dz * dz)) -
          hp.y
        );
      };
    const yR = need("r", fR, -10, liftR, 0.986),
      yL = need("l", fL, 16, liftL, 0.986),
      py =
        Math.min(
          mix(yL, yR, a),
          need("r", fR, -10, liftR, 0.998),
          need("l", fL, 16, liftL, 0.998),
        ) +
        br * 0.0015;
    P.setP("rootx", v3([px, py, pz]));
    // back, chest, head
    const cr = mix(-2.5, 3, ac),
      hy = yaw,
      down = pit;
    P.rel("spine_01x", 1 + n2 * 0.2, yw * 0.6 + cy * 0.03, roll * 0.45);
    P.rel("spine_02x", -1 - br * 0.4, yw * 0.2 + cy * 0.09, cr * 0.35);
    P.rel(
      "spine_03x",
      -2.6 - br * 1.3 + u * 1.2 + m * 2,
      -3 + cy * 0.2 + u * 3 - m * 3,
      cr + n3 * 0.3,
    );
    P.rel("neckx", 2 + down * 0.38 - br * 0.2, hy * 0.56, 1 + n1 * 0.4);
    P.rel("headx", -3 + down + n2 * 0.5, hy + n3 * 0.8, -1 - n1 * 0.5);
    P.add("shoulderr", 0, u * 6, 6 - br * 1.8 - u * 7);
    P.add("shoulderl", 0, -8 + m * 14, -2 + br * 1.6 + m * 2);
    this.info.feet = [
      P.foot("r", fR, -10, liftR, null, gr),
      P.foot("l", fL, 16, liftL, null, gr),
    ];
    this.sheath();
    // coat first, so that the right arm knows where it hangs
    const caps = this.caps();
    const gust =
        0.1 +
        0.1 * Math.sin(t * 1.5) +
        0.07 * Math.sin(t * 2.7 + 1) +
        0.1 * Math.max(0, Math.sin(t * 0.37 + 0.6)),
      air = v3([0.8, 0, 0.6])
        .multiplyScalar(gust)
        .applyQuaternion(sr.clone().invert());
    this.coat.hand = this.handAt && u < 0.02 ? this.handAt : null;
    if (cloth) {
      this.coat.step(P, dt, caps, air, turned);
      this.coat.apply(P);
    }
    // right arm: hangs loose outside the coat, or reaches for the glasses
    const sh = P.pos("arm_stretchr"),
      rz = sh.z + 0.062,
      yh = sh.y - 0.455,
      edge = Math.min(
        this.coatEdge(yh, rz),
        this.coatEdge(yh - 0.09, rz + 0.01),
        this.coatEdge(yh + 0.12, rz - 0.02),
      ),
      over = Math.max(0, sh.x - 0.078 - (edge - ARMS.clear));
    if (this.first) s.clear.x = over;
    const rx = sh.x - 0.078 - s.clear.step(over, dt);
    if (this.first) {
      s.armx.x = rx;
      s.armz.x = rz;
      s.armx.v = s.armz.v = 0;
    }
    const lx = s.armx.step(rx, dt),
      lz = s.armz.step(rz, dt),
      hx = Math.min(rx + (lx - rx) * 1.2, rx + 0.004),
      out = Math.hypot(hx - sh.x, 0.06),
      hang = new V(
        hx,
        sh.y - Math.sqrt(0.459 * 0.459 - Math.min(0.2, out * out)),
        rz + (lz - rz) * 1.2 + 0.004 * n2,
      ),
      R0 = ARMS.hang,
      R1 = ARMS.glasses,
      p0 = v3([-0.55, 0, -1]);
    if (u > 0.0001) {
      const q = P.quat("headx").multiply(P.B.headx.q.clone().invert()),
        goal = this.glassGoal(push),
        k = u,
        ka = ease(Math.min(1, k * 1.08)),
        w_ = {
          flex: mix(R0.flex, R1.flex, ka),
          side: mix(R0.side, R1.side, ka),
          turn: mix(R0.turn, R1.turn, ka),
        },
        pole = p0.clone().lerp(v3(R1.pole), ease(k));
      this.fingers("r", this.F.loose, this.F.point, ease(k * 1.3));
      const Wg = this.glassW
        ? this.glassW.clone().applyQuaternion(q).add(P.pos("headx"))
        : goal.clone().add(v3([-0.05, -0.15, 0.06]));
      if (k > 0.35 || !this.glassW)
        for (let i = 0; i < 5; i++) {
          this.arm("r", Wg, v3(R1.pole), R1);
          Wg.add(goal).sub(this.tipR());
        }
      this.glassW = Wg.clone()
        .sub(P.pos("headx"))
        .applyQuaternion(q.clone().invert());
      const C = new V(sh.x - 0.13, sh.y - 0.3, sh.z + 0.38),
        wr = hang
          .clone()
          .multiplyScalar((1 - k) * (1 - k))
          .addScaledVector(C, 2 * k * (1 - k))
          .addScaledVector(Wg, k * k);
      this.arm("r", wr, pole, w_);
      this.info.glass = k > 0.999 ? this.tipR().distanceTo(goal) : null;
    } else {
      this.arm("r", hang, p0, R0);
      this.fingers("r", this.F.loose, this.F.loose, 0);
    }
    this.handAt = P.pos("middle2r");
    // left arm: on the scabbard, or held up to look at
    const H = this.holdAt(this.tilt),
      K = this.case(),
      G = gripFrame(P, "l", K.at(H.x), K.a, K.palm(H.psi), {
        r: 0.024,
        tilt: ARMS.across,
      });
    this.P.ik("arm_stretchl", "forearm_stretchl", "handl", G.wrist, v3(H.pole));
    P.setQ("handl", G.q);
    const wh = P.wristOf("l");
    P.wrist("l", wh.flex, wh.side, wh.turn);
    this.info.hold = wh;
    if (m > 0.0001) {
      const L1 = ARMS.look,
        W1 = P.pos("spine_03x")
          .add(v3(L1.at))
          .add(v3([0, 0.012 * Math.sin(t * 1.7), 0])),
        C = G.wrist
          .clone()
          .lerp(W1, 0.42)
          .add(v3([0.17, 0.02, 0.1])),
        wl = G.wrist
          .clone()
          .multiplyScalar((1 - m) * (1 - m))
          .addScaledVector(C, 2 * m * (1 - m))
          .addScaledVector(W1, m * m),
        k = ease(Math.min(1, m * 1.06));
      this.arm("l", wl, v3(H.pole).lerp(v3(L1.pole), m), {
        flex: mix(wh.flex, L1.flex, k),
        side: mix(wh.side, L1.side, k),
        turn: mix(wh.turn, L1.turn + tw * 0.9, k),
      });
    }
    for (const n in this.F.hold) {
      const i = FING.findIndex((f) => n.startsWith(f)),
        c = Math.max(cl, i < 4 ? wv[i] * 0.75 : wv[0] * 0.3);
      P.b[n].quaternion
        .copy(this.F.hold[n])
        .slerp(this.F.open[n], op)
        .slerp(this.F.fist[n], c * op);
    }
    P.b.handl.updateMatrixWorld(true);
    this.info.contacts = ["l", "r"].map((sd) => [
      P.pos("toes_01" + sd),
      P.pos("foot" + sd),
      sd === "l" ? liftL : liftR,
    ]);
    this.first = false;
    h.position.copy(sp);
    h.quaternion.copy(sr);
    h.updateMatrixWorld(true);
  }
}
