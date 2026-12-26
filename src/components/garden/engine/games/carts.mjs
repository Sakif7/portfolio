// The two games in the arcade machines. Night Run: over the roofs, faster and
// faster. Pond: a koi that grows with every petal and must not meet its tail.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const rnd = (a, b) => a + Math.random() * (b - a);

const NIGHT = {
  sky: "#07070c",
  far: "#101019",
  mid: "#191a26",
  near: "#262837",
  rim: "#3d4157",
  ice: "#e4eaf1",
  red: "#ff3b30",
  deep: "#8f1518",
  skin: "#e2a47e",
  hair: "#16171e",
  coat: "#20222c",
  steel: "#97a5b4",
  gold: "#ffb347",
};

const HEAD = [
  "...hh.hhh.",
  ".hhhhhhhhh",
  "hhhhhhhhh.",
  ".hhhhhsssh",
  ".hhhsgsgg.",
  ".hhhssssss",
  "..hhhshhh.",
  "...hhhhh..",
];
const HUES = { h: "#1c1e28", s: NIGHT.skin, g: "#3a4152" };

/** He runs by himself; jump over the gaps, cut what stands in the way. */
export class NightRun {
  static title = ["NIGHT", "RUN"];
  static id = "run";

  constructor(sfx) {
    this.sfx = sfx;
    this.best = 0;
    this.reset();
    this.on = false;
  }

  reset() {
    this.t = 0;
    this.x = 0;
    this.speed = 78;
    this.y = 100;
    this.v = 0;
    this.up = false;
    this.cut = 0;
    this.roofs = [{ x: -40, w: 330, y: 112, k: 0 }];
    this.things = [];
    this.bits = [];
    this.score = 0;
    this.extra = 0;
    this.over = 0;
    this.shake = 0;
    this.row = 0;
    this.lines = Array.from({ length: 26 }, (_, i) => ({
      x: i * 11,
      h: 14 + ((i * 7919) % 31),
      w: 8 + ((i * 31) % 7),
    }));
  }

  floor(x) {
    const r = this.roofs.find((q) => x >= q.x - 3 && x <= q.x + q.w + 3);
    return r ? r.y : 999;
  }

  build() {
    const last = this.roofs.at(-1);
    if (last.x + last.w > this.x + 330) return;
    const hard = clamp(this.x / 5200, 0, 1);
    const gap = rnd(20, 26 + 26 * hard) * (0.75 + this.speed / 330);
    const w = rnd(120, 230) * (0.9 + this.speed / 260);
    const y = clamp(last.y + rnd(-15, 17), 92, 128);
    const x = last.x + last.w + gap;
    this.roofs.push({ x, w, y, k: Math.floor(rnd(0, 3)) });
    // what stands on it: bamboo to cut, drones to cut or to jump over, lanterns to catch
    let at = x + 46;
    while (at < x + w - 34) {
      const kind = Math.random();
      if (kind < 0.42)
        this.things.push({
          what: "cane",
          x: at,
          y,
          n: 2 + Math.floor(rnd(0, 3)),
        });
      else if (kind < 0.62)
        this.things.push({
          what: "drone",
          x: at,
          y: y - rnd(10, 26),
          p: rnd(0, 6),
        });
      else
        for (let i = 0; i < 4; i++)
          this.things.push({
            what: "lamp",
            x: at + i * 11,
            y: y - 16 - 20 * Math.sin(((i + 0.5) / 4) * Math.PI),
          });
      at += rnd(62, 104) * (0.72 + this.speed / 250);
    }
  }

  update(dt, pad) {
    if (this.over) {
      this.over += dt;
      this.fly(dt);
      return;
    }
    this.t += dt;
    this.speed = 78 + 74 * (1 - Math.exp(-this.x / 4200));
    this.x += this.speed * dt;
    this.build();
    const me = this.x + 46;
    const floor = this.floor(me);
    if (pad.jump && this.up === false) {
      this.v = -168;
      this.up = true;
      this.hold = 0.17;
      this.sfx.jump();
    }
    if (this.up) {
      this.hold = pad.held ? this.hold - dt : 0;
      this.v += (this.hold > 0 ? 210 : 640) * dt;
      this.y += this.v * dt;
      if (this.v > 0 && this.y >= floor && this.y - this.v * dt < floor + 9) {
        this.y = floor;
        this.up = false;
        this.v = 0;
        for (let i = 0; i < 4; i++)
          this.bit(me - 4, this.y, rnd(-50, 0), rnd(-30, -5), NIGHT.rim);
      }
    } else if (floor > this.y + 4) {
      this.up = true;
      this.v = 20;
    } else this.y = floor;
    if (this.y > 176) return this.end();
    if (pad.cut && this.cut <= 0.06) {
      this.cut = 0.26;
      this.sfx.cut();
    }
    this.cut = Math.max(0, this.cut - dt);
    for (const o of this.things) {
      if (o.gone) continue;
      const dx = o.x - me;
      if (o.what === "lamp") {
        if (Math.abs(dx) < 9 && Math.abs(o.y - (this.y - 11)) < 13) {
          o.gone = true;
          this.extra += 25;
          this.sfx.coin(this.row++);
          for (let i = 0; i < 5; i++)
            this.bit(o.x, o.y, rnd(-40, 60), rnd(-60, 10), NIGHT.gold);
        } else if (dx < -20) {
          o.gone = true;
          this.row = 0;
        }
        continue;
      }
      const high = o.what === "drone" ? o.y : o.y - 9;
      if (
        this.cut > 0.05 &&
        dx > -4 &&
        dx < 27 &&
        Math.abs(high - (this.y - 11)) < 24
      ) {
        o.gone = true;
        this.extra += 50;
        this.shake = 0.14;
        this.sfx.hit();
        for (let i = 0; i < 12; i++)
          this.bit(
            o.x,
            high + rnd(-9, 9),
            rnd(10, 130),
            rnd(-110, 20),
            o.what === "cane"
              ? ["#7ec27a", "#4d8a55"][i % 2]
              : [NIGHT.red, NIGHT.steel][i % 2],
          );
      } else if (
        Math.abs(dx) < (o.what === "cane" ? 5 : 8) &&
        Math.abs(high - (this.y - 11)) < (o.what === "cane" ? 17 : 13)
      )
        return this.end();
    }
    this.things = this.things.filter((o) => !o.gone && o.x > this.x - 20);
    this.roofs = this.roofs.filter((r) => r.x + r.w > this.x - 60);
    this.fly(dt);
    this.score = Math.floor(this.x / 10) + this.extra;
  }

  bit(x, y, vx, vy, c) {
    this.bits.push({ x, y, vx, vy, c, t: rnd(0.3, 0.7) });
  }
  fly(dt) {
    this.shake = Math.max(0, this.shake - dt);
    for (const b of this.bits) {
      b.t -= dt;
      b.vy += 260 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    this.bits = this.bits.filter((b) => b.t > 0);
  }

  end() {
    this.over = 0.001;
    this.shake = 0.3;
    this.fresh = this.score > this.best;
    this.best = Math.max(this.best, this.score);
    this.sfx.end();
    for (let i = 0; i < 22; i++)
      this.bit(
        this.x + 46,
        Math.min(150, this.y - 10),
        rnd(-80, 110),
        rnd(-150, 0),
        [NIGHT.red, NIGHT.ice, NIGHT.deep][i % 3],
      );
  }

  draw(p) {
    const { w, h } = p;
    const X = this.x;
    p.box(0, 0, w, h, NIGHT.sky);
    for (let i = 0; i < 40; i++)
      p.box(
        (i * 53 - X * 0.01) % w < 0
          ? ((i * 53 - X * 0.01) % w) + w
          : (i * 53 - X * 0.01) % w,
        (i * 29) % 74,
        1,
        1,
        i % 5 ? "#3a3f52" : NIGHT.ice,
      );
    p.disk(158, 38, 21, "#1d0a0c");
    p.disk(158, 38, 19, NIGHT.red);
    // hills, the town, then the roofs
    for (let i = -1; i < 7; i++) {
      const x = i * 44 - ((X * 0.05) % 44);
      for (let k = 0; k < 24; k++)
        p.box(x + k, 96 - k * 0.9, 88 - 2 * k, 1.4, NIGHT.far);
    }
    const span = this.lines.length * 11;
    for (const l of this.lines) {
      const x = ((((l.x - X * 0.14) % span) + span) % span) - 12;
      p.box(x, 108 - l.h, l.w, 60 + l.h, NIGHT.mid);
      for (let j = 4; j < l.h; j += 6)
        if ((l.x + j * 3) % 5 < 2)
          p.box(x + 2 + ((l.x + j) % 3) * 2, 108 - l.h + j, 1, 2, "#7a4a2a");
    }
    p.box(0, 124, w, h, "#13141d");
    const sx = this.shake > 0 ? Math.round(rnd(-2, 2)) : 0;
    const at = (x) => x - X + sx;
    for (const r of this.roofs) {
      const x = at(r.x);
      if (x > w + 20) continue;
      p.box(x + 5, r.y + 8, r.w - 10, h, NIGHT.near);
      for (let i = 12; i < r.w - 14; i += 17)
        for (let j = 16; j < 60; j += 15)
          p.box(
            x + i,
            r.y + j,
            7,
            8,
            (i * 7 + j * 13 + r.k * 29) % 11 < 3 ? "#c97b34" : "#1a1c28",
          );
      // the tiles, with their ends turned up
      p.box(x - 5, r.y + 2, r.w + 10, 6, "#343850");
      p.box(x - 7, r.y - 1, 6, 4, "#343850");
      p.box(x + r.w + 1, r.y - 1, 6, 4, "#343850");
      p.box(x - 3, r.y, r.w + 6, 2, NIGHT.rim);
      for (let i = -3; i < r.w + 5; i += 5)
        p.box(x + i, r.y + 6, 3, 2, "#4b5070");
    }
    for (const o of this.things) {
      const x = at(o.x);
      if (x > w + 12 || x < -12) continue;
      if (o.what === "cane")
        for (let i = 0; i < o.n; i++) {
          const y = o.y - 21 + ((i * 7) % 5);
          p.box(x - 4 + i * 3, y, 2, o.y - y, "#5fa968");
          p.box(x - 4 + i * 3, y + 7, 2, 1, "#a5dca0");
          p.box(x - 4 + i * 3, y + 14, 2, 1, "#a5dca0");
        }
      else if (o.what === "drone") {
        const y = o.y + Math.sin(this.t * 5 + o.p) * 2;
        p.box(x - 6, y - 3, 12, 6, "#4a5063");
        p.box(x - 4, y - 5, 8, 2, NIGHT.steel);
        p.box(x - 5, y - 1, 3, 2, NIGHT.red);
        p.box(
          x - 9 + (Math.floor(this.t * 30) % 2) * 2,
          y - 7,
          16,
          1,
          NIGHT.ice,
        );
      } else {
        const y = o.y + Math.sin(this.t * 4 + o.x) * 1.5;
        p.box(x - 2, y - 3, 4, 6, NIGHT.gold);
        p.box(x - 1, y - 4, 2, 8, "#ffe0a0");
      }
    }
    for (const b of this.bits) p.box(at(b.x), b.y, 2, 2, b.c);
    if (!this.over || this.over < 0.05) this.him(p, 46 + sx, this.y);
    if (this.on) {
      p.text(String(this.score).padStart(5, "0"), 6, 6, NIGHT.ice, 2);
      p.text(`BEST ${this.best}`, w - 6, 6, "#8a94a3", 1, 1);
    }
  }

  // he, from his feet up
  him(p, x, y) {
    const a = this.t * (this.speed / 78) * 11;
    const air = this.up;
    const legs = air
      ? [
          [4, -7, 7, -2],
          [-3, -6, -8, -3],
        ]
      : [0, Math.PI].map((o) => {
          const s = Math.sin(a + o);
          const c = Math.cos(a + o);
          return [
            s * 4.5,
            -5.5 - Math.max(0, c) * 1.6,
            s * 7 - Math.max(0, c) * 3.4,
            -Math.max(0, c) * 4.6,
          ];
        });
    const bob = air ? 0 : Math.abs(Math.sin(a)) * 1.2;
    const hip = y - 10 - bob;
    legs.forEach(([kx, ky, fx, fy], i) => {
      const c = i ? "#2d3040" : "#3c4156";
      p.line(x, hip, x + kx, y + ky, c, 3);
      p.line(x + kx, y + ky, x + fx, y + fy - 1, c, 2);
      p.box(x + fx - 1, y + fy - 2, 4, 2, NIGHT.ice);
    });
    // the coat flies behind him
    const f = Math.sin(this.t * 17) * 1.5;
    for (let i = 0; i < 9; i++)
      p.box(
        x - 3 - i * 1.15,
        hip - 3 + i * (air ? -0.35 : 0.35) + (f * i) / 9,
        4,
        5 - i * 0.3,
        i % 4 === 3 ? NIGHT.ice : i % 2 ? NIGHT.red : NIGHT.deep,
      );
    p.box(x - 3, hip - 9, 7, 10, NIGHT.coat);
    p.box(x - 3, hip - 9, 2, 10, NIGHT.red);
    p.box(x - 3, hip - 1, 7, 1, NIGHT.steel);
    p.box(x - 3, hip - 11, 7, 2, NIGHT.red);
    p.figure(HEAD, HUES, x - 5, hip - 18);
    const s = this.cut;
    if (s > 0) {
      const u = 1 - s / 0.26;
      const w = -2.3 + 3.4 * Math.min(1, u * 1.7);
      p.line(
        x + 2,
        hip - 7,
        x + 2 + Math.cos(w) * 6,
        hip - 7 + Math.sin(w) * 6,
        NIGHT.steel,
        2,
      );
      for (let i = 0; i < 9; i++) {
        const v = w - i * 0.17;
        const r = 20 - i * 0.4;
        if (v > -2.4)
          p.line(
            x + 3 + Math.cos(v) * (r - 8 + i * 0.6),
            hip - 7 + Math.sin(v) * (r - 8 + i * 0.6),
            x + 3 + Math.cos(v) * r,
            hip - 7 + Math.sin(v) * r,
            i < 2 ? "#ffffff" : i < 5 ? "#ffb7b0" : NIGHT.red,
            1,
          );
      }
    } else {
      p.line(x + 1, hip - 7, x + 4, hip - 3, NIGHT.steel, 2);
      p.line(x + 5, hip - 1, x - 11, hip - 4, NIGHT.red, 1);
      p.box(x + 4, hip - 2, 2, 3, NIGHT.ice);
    }
  }
}

const POOL = {
  deep: "#06141a",
  water: "#0a222b",
  light: "#123944",
  pad: "#2e5a34",
  rim: "#4c8450",
  petal: "#ff9db4",
  white: "#f1efe8",
  red: "#ff4a2c",
  ink: "#e4eaf1",
};

/** A koi seen from above: it eats petals, grows, and must not bite its tail. */
export class Pond {
  static title = ["POND"];
  static id = "pond";

  constructor(sfx) {
    this.sfx = sfx;
    this.best = 0;
    this.pads = [
      [34, 40, 13],
      [168, 124, 15],
      [150, 42, 10],
      [60, 122, 9],
    ];
    this.reset();
    this.on = false;
  }

  reset() {
    this.t = 0;
    this.x = 104;
    this.y = 80;
    this.a = 0;
    this.long = 24;
    this.way = Array.from({ length: 40 }, (_, i) => [104 - i, 80]);
    this.petals = [];
    this.rings = [];
    this.score = 0;
    this.over = 0;
    for (let i = 0; i < 3; i++) this.sow();
  }

  sow() {
    for (let k = 0; k < 40; k++) {
      const x = rnd(12, 196);
      const y = rnd(18, 148);
      if (Math.hypot(x - this.x, y - this.y) < 34) continue;
      if (this.pads.some(([a, b, r]) => Math.hypot(x - a, y - b) < r + 6))
        continue;
      this.petals.push({ x, y, p: rnd(0, 6) });
      return;
    }
  }

  update(dt, pad) {
    this.t += dt;
    for (const r of this.rings) r.t += dt;
    this.rings = this.rings.filter((r) => r.t < 1.1);
    if (this.over) {
      this.over += dt;
      return;
    }
    const v = 44 + Math.min(38, this.score * 0.9);
    this.a += ((pad.right ? 1 : 0) - (pad.left ? 1 : 0)) * 3.7 * dt;
    this.x += Math.cos(this.a) * v * dt;
    this.y += Math.sin(this.a) * v * dt;
    // out on one side, in on the other
    if (this.x < -4) this.x += 216;
    if (this.x > 212) this.x -= 216;
    if (this.y < -4) this.y += 168;
    if (this.y > 164) this.y -= 168;
    const [lx, ly] = this.way[0];
    if (Math.hypot(this.x - lx, this.y - ly) >= 1)
      this.way.unshift([this.x, this.y]);
    this.way.length = Math.min(this.way.length, Math.ceil(this.long) + 4);
    for (const q of this.petals)
      if (Math.hypot(q.x - this.x, q.y - this.y) < 8) {
        q.gone = true;
        this.score++;
        this.long += 9;
        this.rings.push({ x: q.x, y: q.y, t: 0 });
        this.sfx.coin(this.score % 9);
      }
    if (this.petals.some((q) => q.gone)) {
      this.petals = this.petals.filter((q) => !q.gone);
      while (this.petals.length < 3 + Math.floor(this.score / 14)) this.sow();
    }
    // a leaf doesn't hurt, it only turns the fish away
    for (const [a, b, r] of this.pads) {
      const d = Math.hypot(this.x - a, this.y - b);
      if (d > r + 2) continue;
      const out = Math.atan2(this.y - b, this.x - a);
      const off = Math.atan2(Math.sin(this.a - out), Math.cos(this.a - out));
      this.a = out + clamp(off, -1.5, 1.5);
      this.x = a + Math.cos(out) * (r + 2.2);
      this.y = b + Math.sin(out) * (r + 2.2);
    }
    for (let i = 20; i < Math.min(this.way.length, this.long - 5); i++) {
      const [a, b] = this.way[i];
      if (Math.hypot(this.x - a, this.y - b) < 4.4) return this.end();
    }
  }

  end() {
    this.over = 0.001;
    this.fresh = this.score > this.best;
    this.best = Math.max(this.best, this.score);
    this.rings.push(
      { x: this.x, y: this.y, t: 0 },
      { x: this.x, y: this.y, t: -0.2 },
    );
    this.sfx.end();
  }

  draw(p) {
    const { w, h } = p;
    p.box(0, 0, w, h, POOL.water);
    // light that moves over the bottom
    for (let j = 0; j < h; j += 4)
      for (let i = 0; i < w; i += 8) {
        const v =
          Math.sin(
            i * 0.07 + this.t * 0.7 + Math.sin(j * 0.09 + this.t * 0.5) * 2,
          ) + Math.sin(j * 0.11 - this.t * 0.6);
        if (v > 1.25) p.box(i, j, 8, 2, POOL.light);
        else if (v < -1.5) p.box(i, j, 8, 4, POOL.deep);
      }
    for (const r of this.rings)
      if (r.t > 0)
        this.ring(p, r.x, r.y, 4 + r.t * 26, r.t < 0.6 ? "#4f8f9d" : "#2b5f6b");
    // the fish, from its tail on: white, with red and black where they fall
    const n = Math.min(this.way.length - 1, Math.floor(this.long));
    const thick = (u) =>
      u < 0.16 ? 2.4 + 9 * u : 4.1 * (1 - (u - 0.16) / 0.95) + 0.5;
    for (let k = 0; k < 2; k++)
      for (let i = n; i >= 0; i--) {
        const u = i / n;
        const [a, b] = this.way[i];
        const [c, d] = this.way[Math.min(n, i + 3)];
        const f = Math.atan2(b - d, a - c);
        const s = Math.sin(this.t * 9 - i * 0.22) * 1.5 * u;
        const x = a - Math.sin(f) * s;
        const y = b + Math.cos(f) * s;
        if (!k) p.disk(x + 3, y + 4, thick(u), "#04141a");
        else {
          p.disk(
            x,
            y,
            thick(u),
            (i * 0.37 + Math.floor(i / 13) * 5) % 19 < 8
              ? POOL.red
              : i % 47 > 41
                ? "#20222b"
                : POOL.white,
          );
          if (i === Math.floor(n * 0.22))
            for (const o of [1, -1])
              p.line(
                x,
                y,
                x - Math.cos(f + o * 0.9) * -1 - Math.cos(f - o * 0.8) * 8,
                y - Math.sin(f - o * 0.8) * 8,
                "#cfcac0",
                2,
              );
          if (i === n)
            for (const o of [1, -1])
              p.line(
                x,
                y,
                x - Math.cos(f + o * 0.45 + s * 0.2) * 8,
                y - Math.sin(f + o * 0.45 + s * 0.2) * 8,
                "#ffb9a6",
                2,
              );
        }
      }
    for (const o of [0.8, -0.8])
      p.box(
        this.x + Math.cos(this.a + o) * 2.6,
        this.y + Math.sin(this.a + o) * 2.6,
        1,
        1,
        "#0b0c10",
      );
    for (const [a, b, r] of this.pads) {
      p.disk(a + 2, b + 3, r, "#061319");
      p.disk(a, b, r, POOL.rim);
      p.disk(a, b, r - 1.5, POOL.pad);
      p.line(a, b, a + r, b - r * 0.4, POOL.water, 2);
      for (let k = 0; k < 6; k++)
        p.line(
          a,
          b,
          a + Math.cos(k * 1.05 + 0.5) * (r - 3),
          b + Math.sin(k * 1.05 + 0.5) * (r - 3),
          "#3a6d3f",
          1,
        );
    }
    for (const q of this.petals) {
      const y = q.y + Math.sin(this.t * 2 + q.p);
      p.box(q.x - 3, y - 1, 6, 3, POOL.petal);
      p.box(q.x - 2, y - 2, 4, 5, POOL.petal);
      p.box(q.x - 1, y - 1, 2, 2, "#ffd9e2");
    }
    if (this.on) {
      p.text(String(this.score), 6, 6, POOL.ink, 2);
      p.text(`BEST ${this.best}`, w - 6, 6, "#7fa6b0", 1, 1);
    }
  }

  ring(p, x, y, r, c) {
    const n = Math.ceil(r * 5);
    p.g.fillStyle = c;
    for (let i = 0; i < n; i++)
      p.g.fillRect(
        Math.round(x + Math.cos((i / n) * 6.2832) * r),
        Math.round(y + Math.sin((i / n) * 6.2832) * r * 0.8),
        1,
        1,
      );
  }
}
