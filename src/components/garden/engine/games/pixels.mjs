// Large points on a small canvas: letters, lines, figures out of rows of
// letters. What the arcade machines draw with.
const FONT = {
  A: "010101111101101",
  B: "110101110101110",
  C: "011100100100011",
  D: "110101101101110",
  E: "111100110100111",
  F: "111100110100100",
  G: "011100101101011",
  H: "101101111101101",
  I: "111010010010111",
  J: "001001001101010",
  K: "101101110101101",
  L: "100100100100111",
  M: "101111111101101",
  N: "111101101101101",
  O: "010101101101010",
  P: "110101110100100",
  Q: "010101101111011",
  R: "110101110101101",
  S: "011100010001110",
  T: "111010010010010",
  U: "101101101101111",
  V: "101101101101010",
  W: "101101111111101",
  X: "101101010101101",
  Y: "101101010010010",
  Z: "111001010100111",
  0: "111101101101111",
  1: "010110010010111",
  2: "111001111100111",
  3: "111001111001111",
  4: "101101111001001",
  5: "111100111001111",
  6: "111100111101111",
  7: "111001010010010",
  8: "111101111101111",
  9: "111101111001111",
  ".": "000000000000010",
  "-": "000000111000000",
  "!": "010010010000010",
  "'": "010010000000000",
};

// the few letters of their names, five by five
const LARGE = {
  N: "1000111001101011001110001",
  I: "0111000100001000010001110",
  G: "0111110000100111000101111",
  H: "1000110001111111000110001",
  T: "1111100100001000010000100",
  R: "1111010001111101001010001",
  U: "1000110001100011000101110",
  P: "1111010001111101000010000",
  O: "0111010001100011000101110",
  D: "1111010001100011000111110",
};

export class Pixels {
  constructor(g, w, h) {
    Object.assign(this, { g, w, h });
    g.imageSmoothingEnabled = false;
  }

  box(x, y, w, h, color) {
    this.g.fillStyle = color;
    this.g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  wide(text, k = 1) {
    return text.length * 4 * k - k;
  }

  /** Letters three points wide and five high, k times as large. at: -1 left, 0 middle, 1 right. */
  text(text, x, y, color, k = 1, at = -1) {
    x = Math.round(x - ((at + 1) / 2) * this.wide(text, k));
    y = Math.round(y);
    this.g.fillStyle = color;
    for (const c of text.toUpperCase()) {
      const f = FONT[c];
      if (f)
        for (let i = 0; i < 15; i++)
          if (f[i] === "1")
            this.g.fillRect(x + (i % 3) * k, y + Math.floor(i / 3) * k, k, k);
      x += 4 * k;
    }
  }

  /** A name in the large letters, in the middle. */
  name(text, x, y, color, k) {
    x = Math.round(x - (text.length * 6 * k - k) / 2);
    this.g.fillStyle = color;
    for (const c of text) {
      const f = LARGE[c];
      for (let i = 0; i < 25; i++)
        if (f[i] === "1")
          this.g.fillRect(x + (i % 5) * k, y + Math.floor(i / 5) * k, k, k);
      x += 6 * k;
    }
  }

  /** A line without soft edges, t points thick. */
  line(x0, y0, x1, y1, color, t = 1) {
    const n = Math.max(
      1,
      Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))),
    );
    this.g.fillStyle = color;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      this.g.fillRect(
        Math.round(x0 + (x1 - x0) * u - t / 2),
        Math.round(y0 + (y1 - y0) * u - t / 2),
        t,
        t,
      );
    }
  }

  disk(x, y, r, color) {
    this.g.fillStyle = color;
    for (let j = -Math.ceil(r); j <= r; j++) {
      const w = Math.sqrt(Math.max(0, r * r - j * j));
      if (w > 0.3)
        this.g.fillRect(
          Math.round(x - w),
          Math.round(y + j),
          Math.max(1, Math.round(w * 2)),
          1,
        );
    }
  }

  /** Rows of letters, each letter a colour of the palette; anything else is clear. */
  figure(rows, palette, x, y, flip = false) {
    x = Math.round(x);
    y = Math.round(y);
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const c = palette[row[flip ? row.length - 1 - i : i]];
        if (!c) continue;
        this.g.fillStyle = c;
        this.g.fillRect(x + i, y + j, 1, 1);
      }
    });
  }
}
