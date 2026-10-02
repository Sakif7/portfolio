// Makes the in-world interface's paper and ink assets, in public/images/ui/.
//
//   node scripts/ui-assets.mjs <art/ui folder>
//
// - washi.webp: a tile of Sakif's washi paper, recoloured to the panels'
//   paper colour (each pixel keeps its difference from the sheet's average,
//   so the fibres and flecks stay), small enough to repeat cheaply.
// - stroke-*.webp: each brush stroke from his stroke sheet, cut out by its
//   alpha and trimmed. They're used as CSS masks over an ink fill, so only
//   their alpha matters: the colour is set to black.
import { mkdirSync, statSync } from "node:fs";
import { join } from "node:path";

import sharp from "sharp";

const OUT = "public/images/ui";
/** The paper colour the tile is centred on (--color-washi). */
const WASHI = [0xe9, 0xdc, 0xcb];
const TILE = 384;
/**
 * The strokes, left to right and top to bottom on the sheet, by the centre
 * of their bounding boxes (sheet pixels).
 */
const STROKES = [
  { name: "sweep", near: [770, 140], longest: 720 },
  { name: "wave", near: [770, 390], longest: 720 },
  { name: "dab", near: [320, 760], longest: 320 },
  { name: "enso", near: [760, 760], longest: 360 },
  { name: "drop", near: [1170, 690], longest: 360 },
  { name: "dry", near: [1400, 700], longest: 360 },
];

const [folder] = process.argv.slice(2);
if (!folder) {
  console.error("Usage: node scripts/ui-assets.mjs <art/ui folder>");
  process.exit(1);
}
mkdirSync(OUT, { recursive: true });
const kb = (path) => `${(statSync(path).size / 1024).toFixed(1)} KB`;

// The paper.
{
  const { data, info } = await sharp(join(folder, "washi.png"))
    .removeAlpha()
    .resize(TILE, TILE, { kernel: "lanczos3" })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const mean = [0, 0, 0];
  for (let i = 0; i < data.length; i += 3) {
    for (let c = 0; c < 3; c++) mean[c] += data[i + c];
  }
  for (let c = 0; c < 3; c++) mean[c] /= data.length / 3;
  const out = Buffer.alloc(data.length);
  for (let i = 0; i < data.length; i += 3) {
    for (let c = 0; c < 3; c++) {
      out[i + c] = Math.min(
        255,
        Math.round((WASHI[c] * data[i + c]) / mean[c]),
      );
    }
  }
  const path = `${OUT}/washi.webp`;
  await sharp(out, {
    raw: { width: info.width, height: info.height, channels: 3 },
  })
    .webp({ quality: 82, effort: 6 })
    .toFile(path);
  console.log(`${path}: ${info.width}px, ${kb(path)}`);
}

// The strokes.
{
  const sheet = join(folder, "brush-strokes.png");
  const { data, info } = await sharp(sheet)
    .extractChannel(3)
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const label = labelRegions(data, W, H, 24);
  for (const stroke of STROKES) {
    const [nx, ny] = stroke.near;
    const id = nearestLabel(label, W, H, nx, ny);
    let x0 = W;
    let y0 = H;
    let x1 = 0;
    let y1 = 0;
    for (let i = 0; i < label.length; i++) {
      if (label[i] !== id) continue;
      const x = i % W;
      const y = (i - x) / W;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
    // A little room, so specks just outside the main body stay in.
    const pad = 6;
    x0 = Math.max(0, x0 - pad);
    y0 = Math.max(0, y0 - pad);
    x1 = Math.min(W - 1, x1 + pad);
    y1 = Math.min(H - 1, y1 + pad);
    const w = x1 - x0 + 1;
    const h = y1 - y0 + 1;
    // Only this stroke's pixels (and the soft edge round them): another
    // stroke's tip can reach into the box.
    const mine = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (label[(y + y0) * W + (x + x0)] !== id) continue;
        for (let dy = -3; dy <= 3; dy++) {
          for (let dx = -3; dx <= 3; dx++) {
            const sx = x + dx;
            const sy = y + dy;
            if (sx >= 0 && sy >= 0 && sx < w && sy < h) mine[sy * w + sx] = 1;
          }
        }
      }
    }
    const rgba = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!mine[y * w + x]) continue;
        const own = label[(y + y0) * W + (x + x0)];
        if (own && own !== id) continue;
        rgba[(y * w + x) * 4 + 3] = data[(y + y0) * W + (x + x0)];
      }
    }
    const path = `${OUT}/stroke-${stroke.name}.webp`;
    const scale = Math.min(1, stroke.longest / Math.max(w, h));
    const size = {
      width: Math.round(w * scale),
      height: Math.round(h * scale),
    };
    await sharp(rgba, { raw: { width: w, height: h, channels: 4 } })
      .resize(size)
      .webp({ quality: 90, alphaQuality: 90, effort: 6 })
      .toFile(path);
    console.log(`${path}: ${size.width}x${size.height}, ${kb(path)}`);
  }
}

/**
 * 8-connected regions of alpha at or over the threshold, grown across small
 * gaps (dry brush leaves them) by joining pixels up to 3 apart.
 */
function labelRegions(alpha, width, height, threshold) {
  const label = new Int32Array(width * height);
  let next = 1;
  const stack = [];
  for (let start = 0; start < label.length; start++) {
    if (label[start] || alpha[start] < threshold) continue;
    label[start] = next;
    stack.push(start);
    while (stack.length) {
      const i = stack.pop();
      const x = i % width;
      const y = (i - x) / width;
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          const sx = x + dx;
          const sy = y + dy;
          if (sx < 0 || sy < 0 || sx >= width || sy >= height) continue;
          const j = sy * width + sx;
          if (label[j] || alpha[j] < threshold) continue;
          label[j] = next;
          stack.push(j);
        }
      }
    }
    next++;
  }
  return label;
}

/** The region with the most pixels within 120 px of a point. */
function nearestLabel(label, width, height, cx, cy) {
  const counts = new Map();
  for (let y = Math.max(0, cy - 120); y < Math.min(height, cy + 120); y++) {
    for (let x = Math.max(0, cx - 120); x < Math.min(width, cx + 120); x++) {
      const l = label[y * width + x];
      if (l) counts.set(l, (counts.get(l) ?? 0) + 1);
    }
  }
  let best = 0;
  let most = 0;
  for (const [l, n] of counts) {
    if (n > most) {
      most = n;
      best = l;
    }
  }
  return best;
}
