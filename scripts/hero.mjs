// Makes the title screen's layers for the web, in public/images/hero/.
//
//   node scripts/hero.mjs <painting.png> <plate.png> <plate-depth.png> <matte.png>
//
// The painting is the finished title art with the figure on the ledge; the
// plate is the same painting with the figure painted out; the depth map is
// the plate's disparity (brighter is nearer), estimated from it (Depth
// Anything v2 works well on these); the matte is the figure's alpha, the
// painting's size, from a background-removal model run on a crop round him
// (ORMBG does it cleanly: differencing the painting against the plate picks
// up everything the plate repainted round him). Out come:
// - plate.webp and depth.png: the background and its depth. The depth is
//   curved so the distant layers, which the estimate crowds near black, get
//   some parallax too, grown by a pixel round near things so their edges
//   don't pick up the background as they move, and halved: it's smooth.
// - figure.webp and figure.json: the figure alone, cut out by the matte,
//   with where it sits in the painting and how near: the ledge's nearness
//   at his feet, so he stays planted on it as the view moves.
// - painting.webp: the whole painting, drawn still where WebGL can't run.
import { mkdirSync, statSync, writeFileSync } from "node:fs";

import sharp from "sharp";

const OUT = "public/images/hero";
const WIDTH = 2048;
const CURVE = 0.65;
/** Matte values under this are taken as background (the model's haze). */
const MATTE_FLOOR = 24;

const [paintingPath, platePath, depthPath, mattePath] = process.argv.slice(2);
if (!paintingPath || !platePath || !depthPath || !mattePath) {
  console.error(
    "Usage: node scripts/hero.mjs <painting.png> <plate.png> <plate-depth.png> <matte.png>",
  );
  process.exit(1);
}
mkdirSync(OUT, { recursive: true });

const meta = await sharp(paintingPath).metadata();
const W = meta.width;
const H = meta.height;
const width = Math.min(WIDTH, W);
const painting = await sharp(paintingPath).removeAlpha().raw().toBuffer();

for (const [path, out] of [
  [paintingPath, "painting.webp"],
  [platePath, "plate.webp"],
]) {
  await sharp(path)
    .resize({ width })
    .webp({ quality: 82, effort: 6 })
    .toFile(`${OUT}/${out}`);
}

// The plate's depth: curved, grown and halved.
const half = { width: Math.round(W / 2), height: Math.round(H / 2) };
const depthRaw = await sharp(depthPath)
  .resize(half)
  .extractChannel(0)
  .raw()
  .toBuffer();
let low = 255;
let high = 0;
for (const v of depthRaw) {
  low = Math.min(low, v);
  high = Math.max(high, v);
}
const curved = depthRaw.map((v) =>
  Math.round(255 * ((v - low) / (high - low || 1)) ** CURVE),
);
const depth = dilate(curved, half.width, half.height, 1);
await sharp(Buffer.from(depth), {
  raw: { width: half.width, height: half.height, channels: 1 },
})
  .png({ compressionLevel: 9 })
  .toFile(`${OUT}/depth.png`);

// The figure: the matte, keeping only its largest piece (the model leaves
// faint specks elsewhere).
const matte = await sharp(mattePath)
  .resize(W, H, { fit: "fill" })
  .extractChannel(0)
  .raw()
  .toBuffer();
const seed = largestComponent(matte, W, H, 128);
const box = bounds(seed, W, H, 4);
const keep = dilate(seed, W, H, 8);
const crop = { width: box.x1 - box.x0, height: box.y1 - box.y0 };
const rgba = Buffer.alloc(crop.width * crop.height * 4);
for (let y = 0; y < crop.height; y++) {
  for (let x = 0; x < crop.width; x++) {
    const i = (y + box.y0) * W + (x + box.x0);
    const o = (y * crop.width + x) * 4;
    const a = keep[i] ? (matte[i] - MATTE_FLOOR) / (255 - MATTE_FLOOR) : 0;
    rgba[o] = painting[i * 3];
    rgba[o + 1] = painting[i * 3 + 1];
    rgba[o + 2] = painting[i * 3 + 2];
    rgba[o + 3] = Math.round(255 * Math.min(1, Math.max(0, a)));
  }
}
await sharp(rgba, { raw: { ...crop, channels: 4 } })
  .webp({ quality: 88, alphaQuality: 100, effort: 6 })
  .toFile(`${OUT}/figure.webp`);

// How near he stands: the plate's depth just under his feet.
let feetY = 0;
for (let i = 0; i < W * H; i++) {
  if (seed[i]) feetY = Math.max(feetY, Math.floor(i / W));
}
const under = [];
for (let x = box.x0; x < box.x1; x++) {
  if (!seed[(feetY - 4) * W + x]) continue;
  const dy = Math.min(half.height - 1, Math.round((feetY + 3) / 2));
  under.push(depth[dy * half.width + Math.round(x / 2)]);
}
under.sort((a, b) => a - b);
const nearness = (under[Math.floor(under.length / 2)] ?? 128) / 255;

const layout = {
  figure: {
    x: round(box.x0 / W),
    y: round(box.y0 / H),
    width: round(crop.width / W),
    height: round(crop.height / H),
    nearness: round(nearness),
  },
};
writeFileSync(`${OUT}/figure.json`, `${JSON.stringify(layout, null, 2)}\n`);

const kb = (path) => `${(statSync(path).size / 1024).toFixed(0)} KB`;
for (const name of [
  "plate.webp",
  "painting.webp",
  "depth.png",
  "figure.webp",
]) {
  console.log(`${OUT}/${name}: ${kb(`${OUT}/${name}`)}`);
}
console.log(`figure: ${crop.width}x${crop.height} px`, layout.figure);

function round(v) {
  return Math.round(v * 10000) / 10000;
}

/** The maximum over a square of the given reach. */
function dilate(source, width, height, reach) {
  const out = new Uint8Array(source.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let v = 0;
      for (let dy = -reach; dy <= reach; dy++) {
        for (let dx = -reach; dx <= reach; dx++) {
          const sx = Math.min(width - 1, Math.max(0, x + dx));
          const sy = Math.min(height - 1, Math.max(0, y + dy));
          v = Math.max(v, source[sy * width + sx]);
        }
      }
      out[y * width + x] = v;
    }
  }
  return out;
}

/** The largest 4-connected region at or over the threshold, as 0/1. */
function largestComponent(values, width, height, threshold) {
  const label = new Int32Array(width * height);
  let best = 0;
  let bestSize = 0;
  let next = 1;
  const stack = [];
  for (let start = 0; start < width * height; start++) {
    if (label[start] || values[start] < threshold) continue;
    let size = 0;
    label[start] = next;
    stack.push(start);
    while (stack.length) {
      const i = stack.pop();
      size++;
      const x = i % width;
      const around = [
        x > 0 ? i - 1 : -1,
        x < width - 1 ? i + 1 : -1,
        i - width,
        i + width,
      ];
      for (const j of around) {
        if (j < 0 || j >= width * height) continue;
        if (label[j] || values[j] < threshold) continue;
        label[j] = next;
        stack.push(j);
      }
    }
    if (size > bestSize) {
      bestSize = size;
      best = next;
    }
    next++;
  }
  return Uint8Array.from(label, (l) => (l === best ? 1 : 0));
}

/** The bounding box of a 0/1 mask, grown by a margin. */
function bounds(mask, width, height, margin) {
  let x0 = width;
  let y0 = height;
  let x1 = 0;
  let y1 = 0;
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    const x = i % width;
    const y = Math.floor(i / width);
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return {
    x0: Math.max(0, x0 - margin),
    y0: Math.max(0, y0 - margin),
    x1: Math.min(width, x1 + margin + 1),
    y1: Math.min(height, y1 + margin + 1),
  };
}
