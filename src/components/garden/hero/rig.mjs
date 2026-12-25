// Poses built by hand on his skeleton: body, arms and legs by position, fingers closed until they touch, coat hung by gravity.
import * as THREE from "three";
const X = new THREE.Vector3(1, 0, 0),
  Y = new THREE.Vector3(0, 1, 0),
  Z = new THREE.Vector3(0, 0, 1),
  D2R = Math.PI / 180;
const v3 = (a) => new THREE.Vector3(...a);
export class Poser {
  constructor(hero, rig, skeleton = null) {
    this.hero = hero;
    this.b = {};
    let sk = skeleton;
    hero.traverse((o) => {
      if (o.isBone) this.b[o.name] = o;
      if (
        !skeleton &&
        o.isSkinnedMesh &&
        (!sk || o.skeleton.bones.length > sk.bones.length)
      )
        sk = o.skeleton;
    });
    this.sk = sk;
    // the neutral stance is stored in the mesh's own packed units: bring it back to metres, soles on the floor
    const M = {},
      m = new THREE.Matrix4();
    sk.bones.forEach((o, i) => {
      m.copy(sk.boneInverses[i]).invert();
      const t = new THREE.Vector3(),
        q = new THREE.Quaternion(),
        c = new THREE.Vector3();
      m.decompose(t, q, c);
      M[o.name] = { p: t, q };
    });
    const k =
        this.b.leg_stretchl.position.length() /
        M.thigh_stretchl.p.distanceTo(M.leg_stretchl.p),
      o = new THREE.Vector3(
        M.rootx.p.x,
        M.toes_01l.p.y - 0.0338 / k,
        M.rootx.p.z - 0.029 / k,
      );
    this.N = {};
    for (const n in M) M[n].p.sub(o).multiplyScalar(k);
    const chain = (b) => {
      if (b.isBone && M[b.name]) {
        const u = b.parent && M[b.parent.name],
          iq = u ? u.q.clone().invert() : new THREE.Quaternion();
        this.N[b.name] = {
          p: M[b.name].p
            .clone()
            .sub(u ? u.p : new THREE.Vector3())
            .applyQuaternion(iq),
          q: iq.clone().multiply(M[b.name].q),
        };
      }
      b.children.forEach(chain);
    };
    chain(hero);
    for (const n in rig.hold)
      this.N[n] = {
        p: v3(rig.hold[n].p),
        q: new THREE.Quaternion(...rig.hold[n].q),
      };
    this.bind();
    this.B = {};
    for (const n in this.b) this.B[n] = { p: this.pos(n), q: this.quat(n) };
    // which way elbows and knees fold, in each bone's own axes
    this.nl = {};
    for (const n in rig.fold) this.nl[n] = v3(rig.fold[n]);
    for (const s of "lr")
      for (const n of ["thigh_stretch", "leg_stretch"])
        this.nl[n + s] = X.clone().applyQuaternion(
          this.B[n + s].q.clone().invert(),
        );
  }
  bind() {
    for (const n in this.b) {
      const b = this.b[n],
        t = this.N[n];
      if (t) {
        b.position.copy(t.p);
        b.quaternion.copy(t.q);
      }
      b.scale.set(1, 1, 1);
    }
    this.hero.updateMatrixWorld(true);
  }
  pos(n) {
    return this.b[n].getWorldPosition(new THREE.Vector3());
  }
  quat(n) {
    return this.b[n].getWorldQuaternion(new THREE.Quaternion());
  }
  setQ(n, q) {
    const b = this.b[n];
    b.quaternion.copy(
      b.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q),
    );
    b.updateMatrixWorld(true);
  }
  setP(n, p) {
    const b = this.b[n];
    b.position.copy(b.parent.worldToLocal(p.clone()));
    b.updateMatrixWorld(true);
  }
  normal(a, b, c) {
    const A = this.pos(a),
      B = this.pos(b),
      C = this.pos(c);
    return new THREE.Vector3()
      .crossVectors(B.clone().sub(A), C.clone().sub(B))
      .normalize();
  }
  // turn a bone by degrees round the model's own axes, on top of the neutral stance: x nods forward, y turns to his left, z leans to his right
  rel(n, x, y, z) {
    const e = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(x * D2R, y * D2R, z * D2R, "YXZ"),
    );
    this.setQ(n, e.multiply(this.B[n].q));
  }
  add(n, x, y, z) {
    const e = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(x * D2R, y * D2R, z * D2R, "YXZ"),
    );
    this.setQ(n, e.multiply(this.quat(n)));
  }
  // bone n: its length along dir, its folding axis along nor
  aim(n, dir, nor) {
    const l = this.nl[n],
      y = dir.clone().normalize(),
      x = nor.clone().addScaledVector(y, -nor.dot(y)).normalize(),
      z = new THREE.Vector3().crossVectors(x, y);
    const lx = l.clone().addScaledVector(Y, -l.y).normalize(),
      lz = new THREE.Vector3().crossVectors(lx, Y);
    const W = new THREE.Matrix4().makeBasis(x, y, z),
      L = new THREE.Matrix4().makeBasis(lx, Y, lz);
    this.setQ(
      n,
      new THREE.Quaternion().setFromRotationMatrix(W.multiply(L.transpose())),
    );
  }
  ik(a, b, c, target, pole) {
    const A = this.pos(a),
      l1 = this.pos(b).distanceTo(A),
      l2 = this.pos(c).distanceTo(this.pos(b)),
      d = target.clone().sub(A),
      L = Math.min(d.length(), (l1 + l2) * 0.9995);
    d.normalize();
    const k = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(),
      ca = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L),
      sa = Math.sqrt(Math.max(0, 1 - ca * ca));
    const E = A.clone()
        .addScaledVector(d, l1 * ca)
        .addScaledVector(k, l1 * sa),
      T = A.clone().addScaledVector(d, L);
    const n = new THREE.Vector3()
      .crossVectors(E.clone().sub(A), T.clone().sub(E))
      .normalize();
    this.aim(a, E.clone().sub(A), n);
    this.aim(b, T.clone().sub(this.pos(b)), n);
    return T.distanceTo(target);
  }
  // foot: where the ball of the foot stands, turned out by yaw, heel lifted by lift degrees, sole following the ground g(x, z)
  sole(s, ball, yaw, g) {
    if (!g) return { n: Y.clone(), y: 0 };
    const o = s === "l" ? 8 : -8,
      f = [Math.sin((yaw + o) * D2R), Math.cos((yaw + o) * D2R)],
      r = [f[1], -f[0]],
      h = (a, b) =>
        g(ball[0] + f[0] * a + r[0] * b, ball[1] + f[1] * a + r[1] * b);
    const front =
        (h(0.05, -0.03) + h(0.05, 0.03) + h(0, -0.035) + h(0, 0.035)) / 4,
      heel = (h(-0.17, -0.025) + h(-0.17, 0.025) + h(-0.13, 0)) / 3,
      side =
        (h(0, 0.035) + h(-0.12, 0.03) - h(0, -0.035) - h(-0.12, -0.03)) /
        2 /
        0.065;
    const u = new THREE.Vector3(f[0], (front - heel) / 0.185, f[1]),
      v = new THREE.Vector3(r[0], side, r[1]);
    return {
      n: new THREE.Vector3().crossVectors(u, v).normalize(),
      y: Math.max(front, h(0, 0) - 0.004),
    };
  }
  ankle(s, ball, yaw, lift, g) {
    const B = this.B,
      S = this.sole(s, ball, yaw, g),
      qg = new THREE.Quaternion().setFromUnitVectors(Y, S.n),
      q = qg.multiply(
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw * D2R, 0)),
      ),
      qf = q
        .clone()
        .multiply(
          new THREE.Quaternion().setFromEuler(
            new THREE.Euler(lift * D2R, 0, 0),
          ),
        ),
      toe = new THREE.Vector3(ball[0], S.y, ball[1]).addScaledVector(
        S.n,
        B["toes_01" + s].p.y,
      );
    return {
      q,
      qf,
      toe,
      at: B["foot" + s].p
        .clone()
        .sub(B["toes_01" + s].p)
        .applyQuaternion(qf)
        .add(toe),
    };
  }
  foot(s, ball, yaw, lift, pole = null, g = null) {
    const f = "foot" + s,
      t = "toes_01" + s,
      B = this.B,
      A = this.ankle(s, ball, yaw, lift, g);
    const err = this.ik(
      "thigh_stretch" + s,
      "leg_stretch" + s,
      f,
      A.at,
      pole ||
        Z.clone().applyQuaternion(
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw * D2R, 0)),
        ),
    );
    this.setQ(f, A.qf.multiply(B[f].q));
    this.setQ(t, A.q.multiply(B[t].q));
    return err;
  }
  // a foot on its way: where its ball is, turn-out, heel up (+) or toe up (-), height of its lowest point, and how much the toes stay flat
  tread(s, x, z, yaw, pitch, low, flat = 1) {
    const f = "foot" + s,
      t = "toes_01" + s,
      B = this.B,
      r = pitch * D2R,
      q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw * D2R, 0)),
      qf = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(X, r)),
      h = B[t].p.y,
      toe = new THREE.Vector3(
        x,
        (pitch >= 0
          ? h * (flat + (1 - flat) * Math.cos(r)) +
            (1 - flat) * 0.065 * Math.sin(r)
          : h * Math.cos(r) + 0.235 * Math.sin(-r)) + low,
        z,
      );
    return {
      toe,
      at: B[f].p.clone().sub(B[t].p).applyQuaternion(qf).add(toe),
      qf: qf.multiply(B[f].q),
      qt: (pitch >= 0
        ? q
            .clone()
            .multiply(
              new THREE.Quaternion().setFromAxisAngle(X, r * (1 - flat)),
            )
        : q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(X, r))
      ).multiply(B[t].q),
      pole: Z.clone().applyQuaternion(q),
    };
  }
  setLeg(s, T, pole) {
    const e = this.ik(
      "thigh_stretch" + s,
      "leg_stretch" + s,
      "foot" + s,
      T.at,
      pole || T.pole,
    );
    this.setQ("foot" + s, T.qf);
    this.setQ("toes_01" + s, T.qt);
    return e;
  }
  // hand axes in the model: fingers point along dir, palm looks along palm
  hand(s, wrist, dir, palm, elbow) {
    const err = this.ik(
      "arm_stretch" + s,
      "forearm_stretch" + s,
      "hand" + s,
      wrist,
      elbow,
    );
    this.orient(s, dir, palm);
    return err;
  }
  orient(s, dir, palm) {
    const y = dir.clone().normalize(),
      z = palm.clone().addScaledVector(y, -palm.dot(y)).normalize().negate(),
      x = new THREE.Vector3().crossVectors(y, z);
    this.setQ(
      "hand" + s,
      new THREE.Quaternion().setFromRotationMatrix(
        new THREE.Matrix4().makeBasis(x, y, z),
      ),
    );
    this.twist(s);
  }
  twist(s) {
    const h = this.b["hand" + s].quaternion,
      t = new THREE.Quaternion(0, h.y, 0, h.w).normalize();
    if (t.w < 0) t.set(-t.x, -t.y, -t.z, -t.w);
    const a = 2 * Math.atan2(t.y, t.w);
    this.b["forearm_twist" + s].quaternion.setFromAxisAngle(Y, a * 0.55);
    this.b["forearm_twist" + s].updateMatrixWorld(true);
    this.roll = this.roll || {};
    this.roll[s] = a / D2R;
  }
  wrist(s, flex, side, turn) {
    const b = this.b["hand" + s],
      q = (ax, d) => new THREE.Quaternion().setFromAxisAngle(ax, d * D2R);
    b.quaternion
      .copy(this.N["hand" + s].q)
      .multiply(q(Y, turn))
      .multiply(q(X, -flex))
      .multiply(q(Z, -side));
    this.b["forearm_twist" + s].quaternion.setFromAxisAngle(
      Y,
      turn * 0.55 * D2R,
    );
    b.updateMatrixWorld(true);
    this.b["forearm_twist" + s].updateMatrixWorld(true);
  }
  wristOf(s) {
    const r = this.N["hand" + s].q
      .clone()
      .invert()
      .multiply(this.b["hand" + s].quaternion);
    if (r.w < 0) r.set(-r.x, -r.y, -r.z, -r.w);
    const t = 2 * Math.atan2(r.y, r.w),
      y = Y.clone().applyQuaternion(
        new THREE.Quaternion().setFromAxisAngle(Y, -t).multiply(r),
      );
    return {
      flex: Math.atan2(-y.z, y.y) / D2R,
      side: Math.atan2(y.x, y.y) / D2R,
      turn: t / D2R,
    };
  }
  curl(n, deg, side = 0) {
    const b = this.b[n];
    b.quaternion.setFromEuler(new THREE.Euler(-deg * D2R, 0, side * D2R));
    b.updateMatrixWorld(true);
  }
}
export { v3, X, Y, Z, D2R };
