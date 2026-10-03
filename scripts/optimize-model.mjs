// Turns a raw glTF export from Blender into the web asset in public/models/.
//
//   node scripts/optimize-model.mjs <raw.glb> <name>
//
// Keyframes are merged where interpolation already covers them, textures become
// WebP, and the result is quantized and meshopt-compressed. Each asset below
// says which meshes are flat shaded (they lose their normals and are welded:
// flatShading computes face normals in the shader, so the split per-face
// vertices aren't needed) and how its textures compress.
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

const ASSETS = {
  sakif: {
    flat: ["sakif"],
    // Name patterns must not overlap, or a texture would be compressed twice.
    textures: [
      { pattern: /^sakif_/, resize: [2048, 2048], lossless: true },
      // .+ keeps empty URIs (embedded images) out of this pattern
      { pattern: /^(?!sakif_).+/, resize: [1024, 1024], quality: 85 },
    ],
  },
  gate: {
    flat: [
      "terrain",
      "ground",
      "water",
      "arrival",
      "boat_mesh",
      "gate",
      "plaza",
      "town",
      "house_teahouse",
      "house_shop",
      "house_storehouse",
      "house_armory",
      "koi_0_mesh",
      "koi_1_mesh",
      "koi_2_mesh",
      "koi_3_mesh",
      "road",
      "shrine",
      "bell_mesh",
      "nature",
    ],
    // The palette atlas stays lossless at 128 px: every face reads one texel.
    textures: [{ pattern: /PixPal/, lossless: true }],
    // Empties mark the spawn, the walkable areas, lights, interaction points,
    // camera subjects, groves and posts.
    // Pruning would drop them as unused leaves.
    markers: true,
  },
};
// Socket bones show or hide what they carry by switching scale between 1 and a
// hidden value. Blender exports those keys as linear, which would grow a sword
// over one frame instead of swapping it. The hidden value is 0.001 in Blender,
// because the exporter can't recover a zero-scale bone's rotation from its
// matrix; it becomes exactly 0 here.
const STEP_SCALE = /^cc_/;
const HIDDEN_BELOW = 0.01;
const [input, name] = process.argv.slice(2);
const asset = ASSETS[name];
if (!input || !asset) {
  console.error(
    `Usage: node scripts/optimize-model.mjs <raw.glb> <${Object.keys(ASSETS).join("|")}>`,
  );
  process.exit(1);
}
const flat = new Set(asset.flat);
const keepLeaves = asset.markers ?? false;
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

await doc.transform(resample(), prune({ keepLeaves }), dedup());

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

for (const { pattern, resize, lossless, quality } of asset.textures) {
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
  if (!flat.has(mesh.getName())) continue;
  for (const prim of mesh.listPrimitives()) {
    const normal = prim.getAttribute("NORMAL");
    if (!normal) continue;
    prim.setAttribute("NORMAL", null);
    if (normal.listParents().length === 1) normal.dispose();
  }
}
await doc.transform(
  weld(),
  prune({ keepLeaves }),
  reorder({ encoder: MeshoptEncoder, target: "size" }),
  // 14-bit UVs keep flat-colour texture borders on their texels
  // Custom attributes (the plants' _sway weights, 0 to 1) need no more than 8 bits.
  quantize({
    quantizeTexcoord: 14,
    quantizePosition: 14,
    quantizeNormal: 10,
    quantizeGeneric: 8,
  }),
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
