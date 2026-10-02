// Turns Sakif's ground textures into the world's tiling textures in
// public/textures/.
//
//   node scripts/textures.mjs <folder of textures>
//
// Each named texture is made to tile without a seam, then resized and saved
// as WebP. The seams go by blending the image with itself shifted half a
// tile both ways: the shifted copy is continuous across the original's
// edges, so it takes over near them, and the original keeps the middle. On
// painterly ground (grass, moss, sand, earth) the blend between them doesn't
// show; patterned textures (paving, steps, planks) need their own treatment.
import { mkdirSync, statSync } from "node:fs";
import { join } from "node:path";

import sharp from "sharp";

const SIZE = 512;
const QUALITY = 80;
const TEXTURES = ["grass", "moss", "sand", "path"];

const [folder] = process.argv.slice(2);
if (!folder) {
  console.error("Usage: node scripts/textures.mjs <folder of textures>");
  process.exit(1);
}

mkdirSync("public/textures", { recursive: true });
for (const name of TEXTURES) {
  const input = join(folder, `${name}.png`);
  const { data, info } = await sharp(input)
    .removeAlpha()
    .resize(SIZE, SIZE, { kernel: "lanczos3" })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const seamless = tileable(data, info.width, info.height);
  const out = `public/textures/${name}.webp`;
  await sharp(seamless, {
    raw: { width: info.width, height: info.height, channels: 3 },
  })
    .webp({ quality: QUALITY, effort: 6 })
    .toFile(out);
  console.log(`${out}: ${(statSync(out).size / 1024).toFixed(0)} KB`);
}

/** The image blended with itself shifted half a tile, weighted away from its edges. */
function tileable(data, width, height) {
  const out = Buffer.alloc(data.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // 1 in the middle, falling to 0 at the edges.
      const wx = edgeWeight(x / (width - 1));
      const wy = edgeWeight(y / (height - 1));
      const w = wx * wy;
      const sx = (x + width / 2) % width;
      const sy = (y + height / 2) % height;
      for (let c = 0; c < 3; c++) {
        const own = data[(y * width + x) * 3 + c];
        const shifted = data[(sy * width + sx) * 3 + c];
        out[(y * width + x) * 3 + c] = Math.round(own * w + shifted * (1 - w));
      }
    }
  }
  return out;
}

function edgeWeight(t) {
  const d = Math.min(t, 1 - t) / 0.25;
  const s = Math.min(1, Math.max(0, d));
  return s * s * (3 - 2 * s);
}
