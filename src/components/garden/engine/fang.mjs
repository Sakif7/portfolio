// The mask in his collar: half a face of black plates, with one thin line of
// light that is a closed mouth with two fangs. A key brings it out and sends
// it back. While it's on, his beard lies flat under it.
import * as THREE from "three";
import { read } from "./load.mjs";
import { Nano } from "./nano.mjs";

const { Vector3: V, Quaternion: Q } = THREE;
/** How long it takes to come, and to go, in seconds. */
const SEC = [0.95, 0.62];
/** What moves his mouth. */
const MOUTH = ["smile", "smirk", "frown", "open", "grit"];
const RAD = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** Whether a point lies inside an outline. */
function inside(list, x, y) {
  let yes = false;
  for (let i = 0, j = list.length - 1; i < list.length; j = i++) {
    const [a, b] = list[i];
    const [c, d] = list[j];
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) yes = !yes;
  }
  return yes;
}

export class Fang {
  /** @param him  who has it (him.mjs) */
  constructor(him, base, signal) {
    Object.assign(this, { him, base, signal });
    /** Whether he wants it on. */
    this.on = false;
    this.k = 0;
    this.late = { value: 0 };
  }

  /** Fetches it, once. */
  ready() {
    return (this.loading ??= (async () => {
      const file = await read(
        `${this.base}armour/fang.bin`,
        undefined,
        this.signal,
      );
      this.nano = new Nano(this.him, file, { cell: 0.0075, way: this.way() });
      this.under();
      this.show();
    })());
  }

  /**
   * On, or back into his collar; without a word: the other way.
   * @param now  at once, as when the game opens
   * @returns whether he has it on then
   */
  turn(on = !this.on, now = false) {
    this.on = on;
    if (now) this.k = on ? 1 : 0;
    this.ready().catch(() => (this.on = false));
    if (this.nano) this.show();
    return on;
  }

  // the face as it was measured: a is how far round, in degrees from the
  // middle to his left, h how high above the tip of his beard, r how far from
  // the middle of his head; the last two in millimetres
  get face() {
    if (this.seen) return this.seen;
    const f = this.nano?.head.face ?? this.file;
    const { size } = this.nano ?? this;
    const turn = new Q(...f.q);
    const back = turn.clone().invert();
    const mid = new V(...f.mid).sub(new V(...f.head));
    return (this.seen = {
      ...f,
      /** Into the axes of his head, in metres. */
      place: (a, h, r, out = new V()) =>
        out
          .set(Math.sin(a * RAD) * r, h, Math.cos(a * RAD) * r)
          .divideScalar(1000)
          .add(mid)
          .applyQuaternion(back)
          .multiplyScalar(size),
      /** And out of them. */
      from: (p, v = p.clone()) => {
        v.divideScalar(size).applyQuaternion(turn).sub(mid);
        return [
          Math.atan2(v.x, v.z) / RAD,
          v.y * 1000,
          Math.hypot(v.x, v.z) * 1000,
        ];
      },
      /** How far out the mask lies there. */
      out: (a, h) => {
        const b = Math.abs(a);
        const u = clamp(f.round.findIndex((x) => x > b) - 1, 0, 9);
        const v = clamp(f.tall.findIndex((x) => x > h) - 1, 0, 9);
        const x = clamp((b - f.round[u]) / (f.round[u + 1] - f.round[u]), 0, 1);
        const y = clamp((h - f.tall[v]) / (f.tall[v + 1] - f.tall[v]), 0, 1);
        const row = (j) => f.far[j][u] * (1 - x) + f.far[j][u + 1] * x;
        return row(v) * (1 - y) + row(v + 1) * y;
      },
    });
  }

  // out of the collar on both sides, round the corners of his jaw, and to the
  // middle last
  way() {
    return (mid, luck, _, nano) => {
      this.file ??= nano.head.face;
      this.size ??= nano.size;
      const { place, from } = this.face;
      const [a, h] = from(mid);
      const side = a < 0 || (a === 0 && luck[0] < 0.5) ? -1 : 1;
      const when = clamp(
        0.92 * (1 - Math.abs(a) / 94) + 0.08 * luck[0] + (h - 50) * 0.0006,
        0,
        1,
      );
      return [
        when,
        place(
          side * (58 + 46 * luck[1]),
          -84 + 20 * luck[2],
          66 + 14 * luck[3],
        ),
        place(
          side * (Math.abs(a) * 0.35 + 50 + 18 * luck[3]),
          6 + 0.45 * h + 24 * luck[1],
          104 + 16 * luck[2],
        ),
      ];
    };
  }

  // what would stick out of it: every corner of his face that lies further out
  // than the mask goes in under it, as soon as it has come so far
  under() {
    const { him } = this;
    const mesh = him.part.face;
    const { bones, boneInverses } = mesh.skeleton;
    const into = boneInverses[bones.indexOf(him.poser.b.headx)]
      .clone()
      .multiply(mesh.bindMatrix);
    const out = into.clone().invert();
    const { position } = mesh.geometry.attributes;
    const n = position.count;
    const go = new Float32Array(n * 4);
    const { place, from, out: far, outline } = this.face;
    const p = new V();
    const low = (a) => {
      // the lower edge of the mask there
      let h = Infinity;
      for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
        const [[x, y], [u, w]] = [outline[i], outline[j]];
        if (x > a === u > a) continue;
        h = Math.min(h, y + ((w - y) * (a - x)) / (u - x));
      }
      return h;
    };
    for (let i = 0; i < n; i++) {
      p.fromBufferAttribute(position, i);
      const was = p.clone();
      const [a, h, r] = from(p.applyMatrix4(into));
      // what lies lower is his collar
      if (Math.abs(a) > 78 || h < -7) continue;
      const edge = low(a) + 3;
      const beard = h < edge;
      if (!beard && !inside(outline, a, h - 1.5)) continue;
      const up = Math.max(h, edge);
      const deep = Math.min(r, far(a, up) - 2.2);
      if (!beard && deep === r) continue;
      place(a, up, deep, p).applyMatrix4(out).sub(was);
      go.set([p.x, p.y, p.z, 0.9 * (1 - Math.abs(a) / 94)], i * 4);
    }
    mesh.geometry.setAttribute("under", new THREE.BufferAttribute(go, 4));
    mesh.material = him.stuff(
      mesh.material,
      (s) => {
        s.uniforms.late = this.late;
        s.vertexShader = s.vertexShader
          .replace(
            "#include <common>",
            "#include <common>\nattribute vec4 under; uniform float late;",
          )
          .replace(
            "#include <morphtarget_vertex>",
            `#include <morphtarget_vertex>
            transformed += under.xyz * smoothstep(under.w * .68 + .10, under.w * .68 + .30, late);`,
          );
      },
      "under a mask",
    );
  }

  show() {
    this.nano.set(this.k);
    this.late.value = this.k;
  }

  /** Under it his mouth keeps still, or it would push through. */
  still({ index, out }) {
    if (!this.k) return;
    for (const m of MOUTH) if (m in index) out[index[m]] *= 1 - this.k;
  }

  /**
   * @param dt  how much time has passed
   * @returns "shut" in the moment when it has closed, "gone" when it has left
   */
  update(dt) {
    const { nano, on } = this;
    if (!nano) return null;
    const to = on ? 1 : 0;
    if (this.k === to) return null;
    this.k = clamp(this.k + (dt / SEC[on ? 0 : 1]) * (on ? 1 : -1), 0, 1);
    this.show();
    return this.k === to ? (on ? "shut" : "gone") : null;
  }

  dispose() {
    this.nano?.dispose();
  }
}
