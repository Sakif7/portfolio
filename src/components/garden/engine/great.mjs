// The big sword of the suits. There are four of them, and all of them live in
// his scabbard: when he draws with a suit on, the slim blade he has drawn grows
// into the big one, splinter by splinter, and before it goes home it's slim
// again. While he powers up, the whole of it grows at his hip: see dock.mjs.
import * as THREE from "three";
import { read } from "./load.mjs";
import { Nano } from "./nano.mjs";

const { Vector3: V } = THREE;
/** The four of them; the first one is his until he takes another. */
export const SWORDS = ["sabre", "frame", "spine", "cleaver"];
/** How long it takes: in his hand, in the middle of a cut, and to go. */
const SEC = { grow: 0.36, cut: 0.15, go: 0.2, home: 0.12 };
/**
 * When a blade runs into its scabbard, by move, in seconds. Until then the big
 * one has to be gone.
 */
const HOME = {
  iai_1: 0.683,
  iai_2: 0.683,
  iai_3: 0.61,
  iai_dash: 1.567,
  iai_crescent: 0.683,
  iai_storm: 1.22,
  sheathe: 0.683,
};
/** From his hand to the tip: of the slim one, and of the big ones, in metres. */
const LONG = [0.804, 1.45];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const soft = (x) => {
  x = clamp(x, 0, 1);
  return x * x * (3 - 2 * x);
};

export class Great {
  /**
   * @param o.him     who has it (him.mjs)
   * @param o.base    where the files are
   * @param o.signal  when all of it ends
   * @param o.pause   lets the picture go on while it is made
   * @param o.kind    which one: a name out of SWORDS
   */
  constructor(o) {
    Object.assign(this, o);
    /** Which one he wants; `now` is the one he has. */
    this.kind = SWORDS.includes(o.kind) ? o.kind : SWORDS[0];
    this.now = null;
    this.all = new Map();
    /** How much of it is there, 0 to 1. */
    this.k = 0;
    /** At his hip it comes and goes as somebody else says: 0 to 1, or null. */
    this.hip = null;
    this.hand = true;
    this.gone = { value: 0 };
  }

  /** Fetches the one he wants. */
  ready(kind = this.kind) {
    if (!this.all.has(kind)) {
      const made = this.make(kind);
      made.catch(() => this.all.delete(kind));
      this.all.set(kind, made);
    }
    return this.all.get(kind);
  }

  async make(kind) {
    const { him } = this;
    const file = await read(
      `${this.base}armour/sword-${kind}.bin`,
      undefined,
      this.signal,
    );
    const nano = new Nano(him, file, { cell: 0.06, way: this.way, slow: true });
    for (const _ of nano.steps) {
      void _;
      if (this.pause) await this.pause();
    }
    this.fades();
    if (this.kind === kind) this.now ??= nano;
    return nano;
  }

  /**
   * Another one of the four.
   * @returns whether it is another one
   */
  async take(kind) {
    if (!SWORDS.includes(kind) || kind === this.kind) return false;
    const was = this.kind;
    this.kind = kind;
    try {
      const nano = await this.ready(kind);
      if (this.kind !== kind) return false;
      this.now?.set(0);
      this.now = nano;
      this.hang(this.hand);
      this.show();
      return true;
    } catch (e) {
      if (this.kind === kind) this.kind = was;
      throw e;
    }
  }

  // Out of the slim blade, and along it: first what he holds, the tip last.
  way(mid, luck, _, nano) {
    const { size } = nano;
    const x = mid.x / size;
    const from = new V(
      clamp(x * 0.55, -0.17, 0.76) + 0.05 * (luck[1] - 0.5),
      0.012 * (luck[2] - 0.5),
      0.02 * (luck[3] - 0.5),
    ).multiplyScalar(size);
    // on its way it swings out to the side it belongs to
    const past = mid
      .clone()
      .multiply(new V(0.86, 2.6, 1.7))
      .add(
        new V(
          0.04 * (luck[1] - 0.5),
          0.12 * (luck[2] - 0.5),
          0.12 * (luck[3] - 0.5),
        ),
      );
    return [
      clamp(0.86 * ((x + 0.36) / 1.82) + 0.14 * luck[0], 0, 1),
      from,
      past,
    ];
  }

  // his scabbard has no body of its own any more while the big blade is there
  fades() {
    if (this.fading) return;
    this.fading = true;
    const { him } = this;
    const { katana_saya: saya } = him.part;
    saya.material = him.stuff(
      saya.material,
      (s) => {
        s.uniforms.gone = this.gone;
        s.fragmentShader = s.fragmentShader
          .replace(
            "#include <common>",
            "#include <common>\nuniform float gone;",
          )
          .replace(
            "#include <emissivemap_fragment>",
            "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(3., .04, .08) * gone * (1. - gone) * 2.;",
          )
          .replace(
            "#include <clipping_planes_fragment>",
            `#include <clipping_planes_fragment>
            if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) < gone * 1.02) discard;`,
          );
      },
      "scabbard that goes",
    );
  }

  /** In his hand, or at his hip in the scabbard's place. */
  hang(hand) {
    const { b } = this.him.poser;
    const bone = hand ? b.cc_sword : b.cc_sword_sheathed;
    if (this.now?.mesh) this.now.mesh.skeleton.bones[0] = bone;
    this.hand = hand;
  }

  /** All of it at once: there, or gone. */
  put(k) {
    this.k = k;
    this.show();
  }

  show() {
    const { k, now } = this;
    if (!now) return;
    const { walker, part } = this.him;
    now.set(k);
    // in the middle of the way the slim one goes
    const slim = k < 0.7;
    if (this.hand)
      for (const o of walker.parts.hand) o.visible = walker.out && slim;
    else for (const o of walker.parts.sheathed) o.visible = !walker.out && slim;
    this.gone.value = soft((k - 0.15) / 0.5);
    part.katana_saya.visible = this.gone.value < 0.995;
    walker.long = 1 + (LONG[1] / LONG[0] - 1) * soft((k - 0.2) / 0.7);
  }

  /** Is the blade about to run into its scabbard, or on its way there? */
  get homing() {
    const { walker } = this.him;
    return [walker.arms, walker.act].some((m) => {
      const at = m && HOME[m.name];
      return at !== undefined && m && m.t > at - SEC.go;
    });
  }

  /**
   * Once a frame, after he has moved.
   * @param worn  whether he has a suit on
   * @returns "grown" when it has just grown, "gone" when it has just left
   */
  update(dt, worn) {
    const { now, k } = this;
    if (!now) return null;
    const { walker } = this.him;
    let to;
    let sec = SEC.grow;
    if (this.hip !== null && !walker.out) {
      if (this.hand) this.hang(false);
      to = this.hip;
      sec = 0;
    } else if (walker.out) {
      // out of the scabbard it stays what it is
      if (!this.hand) this.hang(true);
      this.hip = null;
      to = worn && !this.homing ? 1 : 0;
      if (!to) sec = SEC.go;
      else if (walker.cutting) sec = SEC.cut;
    } else {
      to = 0;
      sec = SEC.home;
      if (k > 0 && this.hand) this.hang(false);
    }
    if (k === to) {
      // (who draws or puts away shows the slim one by himself)
      if (k > 0) this.show();
      return null;
    }
    this.k = sec
      ? clamp(
          k + (dt / sec) * Math.sign(to - k),
          Math.min(k, to),
          Math.max(k, to),
        )
      : to;
    this.show();
    if (this.k === to) return to ? "grown" : "gone";
    return null;
  }

  dispose() {
    for (const made of this.all.values())
      void made.then((nano) => nano.dispose()).catch(() => {});
  }
}
