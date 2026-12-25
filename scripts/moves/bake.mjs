// Makes every move and pose of his and writes them into his model.
//   node scripts/moves/bake.mjs                 all of them, into public/models/sakif.glb
//   node scripts/moves/bake.mjs cut_1 bow       only these, the rest stays as it is in the file
//   options: --in <model.glb>  --out <model.glb>  --raw <file.glb> (also one that Blender and other tools can open)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { NodeIO } from "@gltf-transform/core";
import {
  ALL_EXTENSIONS,
  EXTMeshoptCompression,
} from "@gltf-transform/extensions";
import { dedup, dequantize, prune } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { Poser } from "../../src/components/garden/hero/rig.mjs";
import { Life, LOOP } from "../../src/components/garden/hero/life.mjs";
import { Studio, slip, summary } from "./workshop.mjs";
import { MOVES } from "./moveset.mjs";
const here = (p) => fileURLToPath(new URL(p, import.meta.url)),
  json = (p) => JSON.parse(readFileSync(here(p), "utf8")),
  args = process.argv.slice(2),
  opt = (n, d) => {
    const i = args.indexOf("--" + n);
    if (i < 0) return d;
    const v = args[i + 1];
    args.splice(i, 2);
    return v;
  };
const MODEL = here("../../public/models/sakif.glb"),
  IN = opt("in", MODEL),
  OUT = opt("out", MODEL),
  RAW = opt("raw", null),
  only = args.length ? new Set(args) : null,
  clean = (s) => THREE.PropertyBinding.sanitizeNodeName(s);
await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({
      "meshopt.decoder": MeshoptDecoder,
      "meshopt.encoder": MeshoptEncoder,
    }),
  doc = await io.read(IN),
  root = doc.getRoot(),
  buffer = root.listBuffers()[0];

// his bones, as three.js sees them
const nodes = new Map(),
  skins = root.listSkins(),
  joints = new Set(skins.flatMap((s) => s.listJoints())),
  build = (n) => {
    const o = joints.has(n) ? new THREE.Bone() : new THREE.Object3D();
    o.name = clean(n.getName());
    o.position.fromArray(n.getTranslation());
    o.quaternion.fromArray(n.getRotation());
    o.scale.fromArray(n.getScale());
    nodes.set(o.name, { o, n });
    for (const c of n.listChildren()) o.add(build(c));
    return o;
  },
  hero = new THREE.Group();
for (const n of root.listScenes()[0].listChildren()) hero.add(build(n));
hero.updateMatrixWorld(true);
const skin = skins.reduce((a, b) =>
    b.listJoints().length > a.listJoints().length ? b : a,
  ),
  inv = skin.getInverseBindMatrices(),
  skeleton = {
    bones: skin.listJoints().map((j) => nodes.get(clean(j.getName())).o),
    boneInverses: skin
      .listJoints()
      .map((_, i) => new THREE.Matrix4().fromArray(inv.getElement(i, []))),
  };
const P = new Poser(
    hero,
    json("../../src/components/garden/hero/rig.json"),
    skeleton,
  ),
  S = new Studio(P, json("./gaits.json"));

// standing: the living loop itself, written down
function stand() {
  const L = new Life(P, { tilt: 55, out: 24 }),
    fps = 60,
    keep = 4,
    n = (LOOP * fps) / keep,
    bones = Object.keys(P.b),
    T = {
      name: "stand",
      sec: LOOP,
      fps: fps / keep,
      n,
      loop: true,
      bones,
      q: new Float32Array(n * bones.length * 4),
      root: new Float32Array(n * 3),
      sword: new Float32Array(n * 9),
      out: new Uint8Array(n),
      step: new Float32Array(n),
    };
  for (let i = -20 * fps; i < LOOP * fps; i++) {
    L.update(LOOP + i / fps, 1 / fps, 0);
    if (i < 0 || i % keep) continue;
    const k = i / keep;
    P.b.cc_sword.position.copy(S.carry.p);
    P.b.cc_sword.quaternion.copy(S.carry.q);
    bones.forEach((m, b) =>
      P.b[m].quaternion.toArray(T.q, (k * bones.length + b) * 4),
    );
    P.b.rootx.position.toArray(T.root, k * 3);
    ["cc_sword", "cc_sword_case", "cc_sword_sheathed"].forEach((m, j) =>
      P.b[m].position.toArray(T.sword, k * 9 + j * 3),
    );
  }
  return T;
}

// the keys that count: a moment stays only where a straight line between its neighbours would miss it
function thin(t, v, w, step) {
  const n = t.length,
    keep = [0];
  let a = 0;
  const same = (i, j) => {
    for (let x = 0; x < w; x++) if (v[i * w + x] !== v[j * w + x]) return false;
    return true;
  };
  if (step) {
    for (let i = 1; i < n; i++) if (!same(i, i - 1)) keep.push(i);
    return keep;
  }
  for (let i = 2; i < n; i++) {
    let ok = true;
    for (let j = a + 1; j < i && ok; j++) {
      const f = (t[j] - t[a]) / (t[i] - t[a]);
      for (let x = 0; x < w; x++)
        if (
          Math.abs(
            v[a * w + x] + (v[i * w + x] - v[a * w + x]) * f - v[j * w + x],
          ) > 1.5e-4
        ) {
          ok = false;
          break;
        }
    }
    if (!ok) keep.push((a = i - 1));
  }
  keep.push(n - 1);
  return keep;
}
// takes a move out of the file with everything that belongs to it
function drop(a) {
  for (const c of a.listChannels()) c.dispose();
  for (const s of a.listSamplers()) {
    const own = [s.getInput(), s.getOutput()];
    s.dispose();
    for (const x of own)
      if (x && !x.isDisposed() && x.listParents().every((p) => p === root))
        x.dispose();
  }
  a.dispose();
}
// one move into the file. slow ones need fewer keys
function write(T, every) {
  if ([...T.q, ...T.root, ...T.sword].some((x) => !Number.isFinite(x)))
    throw new Error(
      `${T.name}: a broken number (NaN) in the result, check its values in moveset.mjs`,
    );
  const old = root.listAnimations().find((a) => a.getName() === T.name);
  if (old) drop(old);
  const idx = [];
  for (let i = 0; i < T.n; i += every) idx.push(i);
  if (!T.loop && idx.at(-1) !== T.n - 1) idx.push(T.n - 1);
  const t = idx.map((i) => i / T.fps);
  if (T.loop) {
    idx.push(0);
    t.push(T.sec);
  }
  const a = doc.createAnimation(T.name),
    add = (node, path, type, arr, mode = "LINEAR") => {
      const w = type === "VEC4" ? 4 : 3,
        k = thin(t, arr, w, mode === "STEP"),
        acc = (y, v) =>
          doc.createAccessor().setType(y).setArray(v).setBuffer(buffer),
        out = Float32Array.from(
          k.flatMap((i) => [...arr.subarray(i * w, i * w + w)]),
        ),
        s = doc
          .createAnimationSampler()
          .setInput(
            acc(
              "SCALAR",
              Float32Array.from(k, (i) => t[i]),
            ),
          )
          .setOutput(
            type === "VEC4"
              ? acc(
                  type,
                  Int16Array.from(out, (v) => Math.round(v * 32767)),
                ).setNormalized(true)
              : acc(type, out),
          )
          .setInterpolation(mode);
      a.addSampler(s).addChannel(
        doc
          .createAnimationChannel()
          .setTargetNode(node)
          .setTargetPath(path)
          .setSampler(s),
      );
    },
    m = idx.length,
    nb = T.bones.length;
  T.bones.forEach((b, j) => {
    const { n } = nodes.get(b),
      q = new Float32Array(m * 4);
    let p = null;
    idx.forEach((i, k) => {
      const o = (i * nb + j) * 4,
        s =
          p &&
          p[0] * T.q[o] +
            p[1] * T.q[o + 1] +
            p[2] * T.q[o + 2] +
            p[3] * T.q[o + 3] <
            0
            ? -1
            : 1;
      p = [0, 1, 2, 3].map((x) => s * T.q[o + x]);
      q.set(p, k * 4);
    });
    add(n, "rotation", "VEC4", q);
  });
  const vec = (src, w, off) => {
    const v = new Float32Array(m * 3);
    idx.forEach((i, k) =>
      v.set(src.subarray(i * w + off, i * w + off + 3), k * 3),
    );
    return v;
  };
  add(nodes.get("rootx").n, "translation", "VEC3", vec(T.root, 3, 0));
  ["cc_sword", "cc_sword_case", "cc_sword_sheathed"].forEach((b, j) =>
    add(nodes.get(b).n, "translation", "VEC3", vec(T.sword, 9, j * 3)),
  );
  const show = (f) => {
    const v = new Float32Array(m * 3);
    idx.forEach((i, k) => v.fill(f(i) ? 1 : 0, k * 3, k * 3 + 3));
    return v;
  };
  add(
    nodes.get("cc_sword").n,
    "scale",
    "VEC3",
    show((i) => T.out[i]),
    "STEP",
  );
  add(
    nodes.get("cc_sword_sheathed").n,
    "scale",
    "VEC3",
    show((i) => !T.out[i]),
    "STEP",
  );
  add(
    nodes.get("cc_sword_case").n,
    "scale",
    "VEC3",
    show(() => true),
    "STEP",
  );
  if (T.step.some((x) => x)) {
    const v = new Float32Array(m * 3);
    idx.forEach((i, k) => (v[k * 3 + 2] = T.step[i]));
    add(nodes.get("root").n, "translation", "VEC3", v);
  }
}
const names = Object.keys(MOVES),
  wanted = (n) => !only || only.has(n);
const unknown = only ? [...only].filter((n) => !MOVES[n] && n !== "stand") : [];
if (unknown.length) {
  console.error(
    `No move called ${unknown.join(", ")}. There are: ${[...names, "stand"].join(", ")}`,
  );
  process.exit(1);
}
if (!only) for (const a of root.listAnimations()) drop(a);
console.log(
  "For each move: how long it is, how far an arm falls short of what it holds, and for each wrist how far it bends | leans to the thumb | how far the forearm turns, in degrees, and how fast it turns. An ! marks what a person could not do.",
);
const beyond = (w) =>
  w.some(
    ([bend, lean, turn]) =>
      bend < -60 ||
      bend > 75 ||
      lean < -42 ||
      lean > 32 ||
      Math.abs(turn) > 105,
  );
for (const n of names) {
  const first = n === "sword_idle",
    lead = names.some((m) => wanted(m) && MOVES[m].follow?.[0] === n);
  if (!wanted(n) && !first && !lead) continue;
  const T = S.bake(MOVES[n]);
  if (!wanted(n)) continue;
  write(T, MOVES[n].pose || n === "sword_idle" ? 6 : T.sec > 2 ? 2 : 1);
  const r = summary(T),
    v = MOVES[n].v,
    mark = (s) => (beyond(T.info.wr[s]) ? " !" : "");
  console.log(
    n.padEnd(15),
    T.sec.toFixed(2) + " s",
    "arm " + r.arm_mm + " mm" + (r.arm_mm > 25 ? " !" : ""),
    " right " + r.R + mark("r"),
    " left " + r.L + mark("l"),
    " deg/s " + r.wristspeed.join("/"),
    v
      ? " foot slides " +
          Object.values(slip(S, T, v)).join("/") +
          " mm at " +
          v +
          " m/s"
      : "",
  );
}
if (wanted("stand")) {
  write(stand(), 1);
  console.log("stand");
}
await doc.transform(
  dedup({ propertyTypes: ["Accessor"] }),
  prune({ keepLeaves: true, keepAttributes: true, keepSolidTextures: true }),
);
doc
  .createExtension(EXTMeshoptCompression)
  .setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(OUT, doc);
console.log(
  "written",
  OUT,
  (readFileSync(OUT).length / 1e6).toFixed(2) + " MB,",
  root.listAnimations().length,
  "clips",
);
if (RAW) {
  await doc.transform(dequantize());
  root
    .listExtensionsUsed()
    .find((e) => e.extensionName === "EXT_meshopt_compression")
    ?.dispose();
  await io.write(RAW, doc);
  console.log(
    "written",
    RAW,
    (readFileSync(RAW).length / 1e6).toFixed(2) + " MB",
  );
}
