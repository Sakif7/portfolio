// What a blade that size does to a lake: a flat blow sends a wave out before it
// like a sickle, a blow from above parts the water in a line.
const FAST = 15; // metres a second
const LONG = 1.05; // seconds

export class Surge {
  constructor(site) {
    this.site = site;
    this.list = [];
  }

  /**
   * @param side  -1 or 1: which way the blade went; 0: straight down
   * @param hard  1 for the big blade
   */
  send(x, z, yaw, side, hard = 1) {
    this.list.push({
      hard,
      x,
      z,
      s: Math.sin(yaw),
      c: Math.cos(yaw),
      side,
      t: 0,
      far: 0,
    });
  }

  update(dt) {
    const { water, spray } = this.site;
    for (const w of this.list) {
      const was = w.far;
      w.t += dt;
      const k = Math.min(1, w.t / LONG);
      // it gets slower, and lower
      w.far = FAST * (w.t - 0.32 * w.t * k);
      const v = (w.far - was) / Math.max(dt, 1e-3);
      const weak = (1 - k) ** 0.7 * w.hard;
      if (w.side === 0) {
        for (let far = was; far < w.far; far += 0.45) {
          const x = w.x + w.s * (4.4 + far);
          const z = w.z + w.c * (4.4 + far);
          spray.splash(x, z, 0.35, 0.5 + 2.3 * weak, 11, [w.s * 3, w.c * 3]);
        }
        const x = w.x + w.s * (4.4 + w.far);
        const z = w.z + w.c * (4.4 + w.far);
        water.stir(x, z, 0.8, w.s * v * 0.4, w.c * v * 0.4, 1, -14 * weak);
        // the two sides of the furrow run apart
        for (const s of [-1, 1])
          water.stir(
            x + w.c * 0.9 * s - w.s,
            z - w.s * 0.9 * s - w.c,
            0.6,
            w.c * 5 * s * weak,
            -w.s * 5 * s * weak,
            1.4,
            10 * weak,
          );
        continue;
      }
      const wide = 2.2 + w.far * 0.3;
      for (let i = -2; i <= 2; i++) {
        // the middle is ahead, the ends hang back
        const a = i / 2;
        const far = 3.6 + w.far - 1.5 * a * a;
        const aside = a * wide - w.side * 0.5 * (1 - k);
        const x = w.x + w.s * far + w.c * aside;
        const z = w.z + w.c * far - w.s * aside;
        const thin = (1 - 0.55 * a * a) * weak;
        water.stir(
          x,
          z,
          0.62,
          w.s * v * 0.6 * thin,
          w.c * v * 0.6 * thin,
          1.3 * thin,
          9 * thin,
        );
        w.owed = (w.owed ?? 0) + dt * 46 * thin;
        while (w.owed > 1) {
          w.owed--;
          const b = (Math.random() - 0.5) * wide * 0.5;
          spray.fan(
            x + w.c * b,
            z - w.s * b,
            w.s * v * 0.75,
            (1.4 + 3.2 * Math.random()) * thin + 0.4,
            w.c * v * 0.75,
          );
        }
      }
    }
    this.list = this.list.filter((w) => w.t < LONG);
  }
}
