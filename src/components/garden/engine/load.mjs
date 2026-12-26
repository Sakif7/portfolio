// Fetches what the garden is made of and unpacks it.
import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

/** The pictures, and how each one is compressed: avif for what holds light. */
export const PICTURES = {
  house: "avif",
  roof: "avif",
  work: "avif",
  shed: "avif",
  yard: "avif",
  rocks: "avif",
  ground: "avif",
  stands: "avif",
  ways: "avif",
  pano: "avif",
  near: "avif",
  blossom: "webp",
  sprays: "webp",
  detail: "webp",
};
export const NUMBERS = [
  "geo",
  "points",
  "ground",
  "sunvis",
  "lut",
  "env",
  "amb",
  "far",
  "near",
];

/** One file as bytes, counting them as they come. The .bin files are gzipped. */
export async function read(url, onBytes = () => {}, signal) {
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  let bytes;
  if (!r.body) bytes = new Uint8Array(await r.arrayBuffer());
  else {
    const reader = r.body.getReader();
    const parts = [];
    let n = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      n += value.length;
      onBytes(value.length);
    }
    bytes = new Uint8Array(n);
    let at = 0;
    for (const part of parts) {
      bytes.set(part, at);
      at += part.length;
    }
  }
  return unzip(bytes);
}

export async function unzip(bytes) {
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b)
    return bytes.byteOffset || bytes.byteLength !== bytes.buffer.byteLength
      ? bytes.slice().buffer
      : bytes.buffer;
  const stream = new Blob([bytes]).stream();
  return new Response(
    stream.pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
}

/**
 * Everything at once. onProgress gets 0 to 1.
 * @returns {{ meta, numbers, pictures, hero }} raw bytes, by name
 */
export async function loadGarden({
  base,
  hero,
  onProgress,
  signal,
  get = read,
}) {
  const meta = await (await fetch(base + "meta.json", { signal })).json();
  const total =
    Object.values(meta.size).reduce((a, b) => a + b, 0) +
    (meta.heroSize || 2.6e6);
  let got = 0;
  const more = (n) => {
    got += n;
    onProgress?.(Math.min(1, got / total));
  };
  const all = async (files) =>
    Object.fromEntries(
      await Promise.all(
        files.map(async ([n, ext]) => [
          n,
          await get(`${base}${n}.${ext}`, more, signal),
        ]),
      ),
    );
  const [numbers, pictures, him] = await Promise.all([
    all(NUMBERS.map((n) => [n, "bin"])),
    all(Object.entries(PICTURES)),
    get(hero, more, signal),
  ]);
  numbers.points = rows(numbers.points, 14, true).buffer;
  await MeshoptDecoder.ready;
  return { meta, numbers, pictures, hero: him };
}

/**
 * Plants lie in their file column by column, which packs better. This puts
 * them back into rows of `size` bytes. With `places` the first six bytes of a
 * row are three numbers, written as steps from one plant to the next.
 */
export function rows(buffer, size, places = false) {
  const from = new Uint8Array(buffer);
  const n = from.length / size;
  const to = new Uint8Array(from.length);
  const view = new DataView(to.buffer);
  const first = places ? 6 : 0;
  for (let at = 0; at < first; at += 2) {
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const step = from[at * n + i] | (from[(at + 1) * n + i] << 8);
      sum += step & 1 ? -(step + 1) / 2 : step / 2;
      view.setInt16(i * size + at, sum * 4, true);
    }
  }
  for (let at = first; at < size; at++)
    for (let i = 0; i < n; i++) to[i * size + at] = from[at * n + i];
  return to;
}

/** A picture on the graphics card. half: at half its size, for small cards. */
export async function texture(
  buffer,
  { mip = true, half = false, repeat = false, aniso = 8 } = {},
) {
  // "RIFF" at the start is webp; not every browser looks for itself
  const webp = new Uint8Array(buffer, 0, 1)[0] === 0x52;
  const blob = new Blob([buffer], { type: webp ? "image/webp" : "image/avif" });
  const options = {
    imageOrientation: "flipY",
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
  };
  let bitmap = await createImageBitmap(blob, options);
  if (half) {
    const small = await createImageBitmap(blob, {
      ...options,
      resizeWidth: bitmap.width >> 1,
      resizeHeight: bitmap.height >> 1,
      resizeQuality: "high",
    });
    bitmap.close();
    bitmap = small;
  }
  const t = new THREE.Texture(bitmap);
  t.flipY = false;
  t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = mip;
  t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.anisotropy = aniso;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  // the picture lives on the card from here on
  t.onUpdate = () => {
    bitmap.close?.();
    t.onUpdate = null;
  };
  return t;
}

/** One shape out of geo.bin as a geometry in metres. */
export function geometry(meta, buffer, name) {
  const d = meta.mesh[name];
  const bytes = new Uint8Array(buffer);
  const stream = ([at, length], stride, filter) => {
    const out = new Uint8Array(d.n * stride);
    const part = bytes.subarray(at, at + length);
    MeshoptDecoder.decodeVertexBuffer(out, d.n, stride, part, filter);
    return out.buffer;
  };
  const g = new THREE.BufferGeometry();
  const set = (key, array, size, normal) =>
    g.setAttribute(key, new THREE.BufferAttribute(array, size, normal));

  const Index = d.n > 65535 ? Uint32Array : Uint16Array;
  const index = new Index(d.ni);
  MeshoptDecoder.decodeIndexBuffer(
    new Uint8Array(index.buffer),
    d.ni,
    Index.BYTES_PER_ELEMENT,
    bytes.subarray(d.i[0], d.i[0] + d.i[1]),
  );
  g.setIndex(new THREE.BufferAttribute(index, 1));

  // where a corner is, and where on its picture
  const wide = d.uv ? 6 : 4;
  const raw = new Uint16Array(stream(d.v, wide * 2));
  const place = new Float32Array(d.n * 3);
  for (let i = 0; i < d.n; i++)
    for (let c = 0; c < 3; c++)
      place[i * 3 + c] = d.lo[c] + (raw[i * wide + c] / d.top) * d.sp[c];
  set("position", place, 3);
  if (d.uv) {
    const uv = new Uint16Array(d.n * 2);
    for (let i = 0; i < d.n; i++)
      for (let c = 0; c < 2; c++) uv[i * 2 + c] = raw[i * wide + 4 + c] * 2 + 1;
    set("uv", uv, 2, true);
  }
  // which way it looks (and what it is made of), and which way its grain runs
  for (const key of ["nrm", "grn"])
    if (d[key])
      set(key, new Int8Array(stream(d[key], 4, "OCTAHEDRAL")), 4, true);
  if (d.col) set("color", new Uint8Array(stream(d.col, 4)), 4, true);
  return g;
}

/** Colours for the corners of a shape that were packed on their own. */
export function colours(buffer, n) {
  const out = new Uint8Array(n * 4);
  MeshoptDecoder.decodeVertexBuffer(out, n, 4, new Uint8Array(buffer));
  return out;
}
