// Makes the title screen's painting and its depth map for the web, in
// public/images/hero/.
//
//   node scripts/hero.mjs <painting.png> <depth.png>
//
// The depth map is disparity (brighter is nearer), estimated from the
// painting (Depth Anything v2 works well on these). It's curved so the
// distant layers, which the estimate crowds near black, get some parallax
// too, grown by a pixel round near things so their edges don't pick up the
// background as they move, and halved: it's smooth.
import { mkdirSync, statSync } from "node:fs";

import sharp from "sharp";

const OUT = "public/images/hero";
const WIDTH = 2048;
const CURVE = 0.65;

const [painting, depth] = process.argv.slice(2);
if (!painting || !depth) {
  console.error("Usage: node scripts/hero.mjs <painting.png> <depth.png>");
  process.exit(1);
}
mkdirSync(OUT, { recursive: true });

const meta = await sharp(painting).metadata();
const width = Math.min(WIDTH, meta.width);
await sharp(painting)
  .resize({ width })
  .webp({ quality: 82, effort: 6 })
  .toFile(`${OUT}/painting.webp`);

const half = {
  width: Math.round(width / 2),
  height: Math.round((width / 2) * (meta.height / meta.width)),
};
const { data, info } = await sharp(depth)
  .greyscale()
  .resize(half)
  .raw()
  .toBuffer({ resolveWithObject: true });
let low = 255;
let high = 0;
for (const v of data) {
  low = Math.min(low, v);
  high = Math.max(high, v);
}
const curved = Buffer.alloc(data.length);
for (let i = 0; i < data.length; i++) {
  curved[i] = Math.round(255 * ((data[i] - low) / (high - low || 1)) ** CURVE);
}
const grown = Buffer.alloc(curved.length);
for (let y = 0; y < info.height; y++) {
  for (let x = 0; x < info.width; x++) {
    let v = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const sx = Math.min(info.width - 1, Math.max(0, x + dx));
        const sy = Math.min(info.height - 1, Math.max(0, y + dy));
        v = Math.max(v, curved[sy * info.width + sx]);
      }
    }
    grown[y * info.width + x] = v;
  }
}
await sharp(grown, {
  raw: { width: info.width, height: info.height, channels: 1 },
})
  .png({ compressionLevel: 9 })
  .toFile(`${OUT}/depth.png`);

const kb = (path) => `${(statSync(path).size / 1024).toFixed(0)} KB`;
console.log(`${OUT}/painting.webp: ${width}px, ${kb(`${OUT}/painting.webp`)}`);
console.log(
  `${OUT}/depth.png: ${info.width}x${info.height}, ${kb(`${OUT}/depth.png`)}`,
);
