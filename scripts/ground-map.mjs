// Copies the world's ground map from the Blender build into public/textures/.
//
//   node scripts/ground-map.mjs <ground_map.png>
//
// The map is data, not a picture: each texel's bytes are numbers the grass
// reads (density and height, the terrain's height, the ground's colour). It's
// re-encoded losslessly with adaptive filtering, about half the size, and
// checked byte for byte. It stays RGB with no alpha (browsers premultiply
// alpha) and no colour profile (they would convert the bytes).
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

import sharp from "sharp";

const OUT = "public/textures/ground-map.png";

const [input] = process.argv.slice(2);
if (!input) {
  console.error("Usage: node scripts/ground-map.mjs <ground_map.png>");
  process.exit(1);
}

const { data, info } = await sharp(input)
  .raw()
  .toBuffer({ resolveWithObject: true });
if (info.channels !== 3) {
  console.error(`Expected RGB, got ${info.channels} channels`);
  process.exit(1);
}

const raw = { width: info.width, height: info.height, channels: 3 };
const png = await sharp(data, { raw })
  .png({ compressionLevel: 9, adaptiveFiltering: true })
  .toBuffer();
const check = await sharp(png).raw().toBuffer();
if (Buffer.compare(check, data) !== 0) {
  console.error("The re-encoded map differs from the source");
  process.exit(1);
}

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, png);
const kb = (path) => (statSync(path).size / 1024).toFixed(0);
console.log(
  `${OUT}: ${info.width}x${info.height}, ${kb(OUT)} KB (from ${kb(input)} KB)`,
);
