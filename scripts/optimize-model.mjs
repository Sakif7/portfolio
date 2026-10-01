// Turns a raw glTF export from Blender into the web asset in public/models/.
//
//   node scripts/optimize-model.mjs <raw.glb> <name>
//
// Keyframes are merged where interpolation already covers them, textures become
// WebP (lossless for flat-colour character maps, lossy for the rest), and the
// result is quantized and meshopt-compressed. Meshes named in FLAT_SHADED lose
// their normals and are welded: they render with flatShading, which computes
// face normals in the shader, so the split per-face vertices aren't needed.
import { statSync } from "node:fs";

import { NodeIO } from "@gltf-transform/core";
import {
  ALL_EXTENSIONS,
  EXTMeshoptCompression,
} from "@gltf-transform/extensions";
import {
  dedup,
  prune,
  quantize,
  reorder,
  resample,
  textureCompress,
  weld,
} from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";

const FLAT_SHADED = new Set(["sakif"]);
// Socket bones show or hide what they carry by switching scale between 1 and a
// hidden value. Blender exports those keys as linear, which would grow a sword
// over one frame instead of swapping it. The hidden value is 0.001 in Blender,
// because the exporter can't recover a zero-scale bone's rotation from its
// matrix; it becomes exactly 0 here.
const STEP_SCALE = /^cc_/;
const HIDDEN_BELOW = 0.01;
// Name patterns must not overlap, or a texture would be compressed twice.
const TEXTURES = [
  { pattern: /^sakif_/, resize: [2048, 2048], lossless: true },
  // .+ keeps empty URIs (embedded images) out of this pattern
  { pattern: /^(?!sakif_).+/, resize: [1024, 1024], quality: 85 },
];

const [input, name] = process.argv.slice(2);
if (!input || !name) {
  console.error("Usage: node scripts/optimize-model.mjs <raw.glb> <name>");
  process.exit(1);
}
const output = `public/models/${name}.glb`;

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    "meshopt.decoder": MeshoptDecoder,
    "meshopt.encoder": MeshoptEncoder,
  });
const doc = await io.read(input);

await doc.transform(resample(), prune(), dedup());

// After resample: as linear keys, a 0/1 switch keeps one key either side of
// the change, which step interpolation then plays as an instant swap.
for (const animation of doc.getRoot().listAnimations()) {
  for (const channel of animation.listChannels()) {
    const node = channel.getTargetNode();
    const sampler = channel.getSampler();
    if (channel.getTargetPath() !== "scale" || !node || !sampler) continue;
    if (!STEP_SCALE.test(node.getName())) continue;
    sampler.setInterpolation("STEP");
    const output = sampler.getOutput();
    const values = output
      .getArray()
      .map((v) => (Math.abs(v) < HIDDEN_BELOW ? 0 : v));
    output.setArray(values);
  }
}

for (const { pattern, resize, lossless, quality } of TEXTURES) {
  await doc.transform(
    textureCompress({
      encoder: sharp,
      targetFormat: "webp",
      pattern,
      resize,
      lossless,
      quality,
    }),
  );
}

for (const mesh of doc.getRoot().listMeshes()) {
  if (!FLAT_SHADED.has(mesh.getName())) continue;
  for (const prim of mesh.listPrimitives()) {
    const normal = prim.getAttribute("NORMAL");
    if (!normal) continue;
    prim.setAttribute("NORMAL", null);
    if (normal.listParents().length === 1) normal.dispose();
  }
}
await doc.transform(
  weld(),
  prune(),
  reorder({ encoder: MeshoptEncoder, target: "size" }),
  // 14-bit UVs keep flat-colour texture borders on their texels
  quantize({ quantizeTexcoord: 14, quantizePosition: 14, quantizeNormal: 10 }),
);
doc
  .createExtension(EXTMeshoptCompression)
  .setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });

await io.write(output, doc);

const mb = (path) => (statSync(path).size / 1e6).toFixed(2);
const root = doc.getRoot();
console.log(
  `${output}: ${mb(output)} MB (from ${mb(input)} MB), ` +
    `${root.listMeshes().length} meshes, ${root.listAnimations().length} animations, ` +
    `${root.listTextures().length} textures`,
);
