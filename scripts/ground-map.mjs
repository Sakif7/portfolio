// Copies the world's ground maps from the Blender build's export folder into
// public/textures/.
//
//   node scripts/ground-map.mjs <export folder>
//
// ground_map.png: what the grass grows from (density and height, the
// terrain's height, the ground's colour). ground_splat.png: how much sand,
// moss and dark grass the textured terrain shows. Both are data, not
// pictures: each texel's bytes are numbers. They're re-encoded losslessly
// with adaptive filtering (about half the size) and checked byte for byte,
// and stay RGB with no alpha (browsers premultiply alpha) and no colour
// profile (they would convert the bytes).
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import sharp from "sharp";

const MAPS = [
  ["ground_map.png", "public/textures/ground-map.png"],
  ["ground_splat.png", "public/textures/ground-splat.png"],
];

const [folder] = process.argv.slice(2);
if (!folder) {
  console.error("Usage: node scripts/ground-map.mjs <export folder>");
  process.exit(1);
}

mkdirSync("public/textures", { recursive: true });
const kb = (path) => (statSync(path).size / 1024).toFixed(0);
for (const [name, out] of MAPS) {
  const input = join(folder, name);
  const { data, info } = await sharp(input)
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (info.channels !== 3) {
    console.error(`${input}: expected RGB, got ${info.channels} channels`);
    process.exit(1);
  }
  const raw = { width: info.width, height: info.height, channels: 3 };
  const png = await sharp(data, { raw })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toBuffer();
  const check = await sharp(png).raw().toBuffer();
  if (Buffer.compare(check, data) !== 0) {
    console.error(`${input}: the re-encoded map differs from the source`);
    process.exit(1);
  }
  writeFileSync(out, png);
  console.log(
    `${out}: ${info.width}x${info.height}, ${kb(out)} KB (from ${kb(input)} KB)`,
  );
}
