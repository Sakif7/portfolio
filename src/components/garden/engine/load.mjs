// Fetches what the garden is made of and unpacks it.
import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

export const PICTURES = [
  "house",
  "roof",
  "work",
  "shed",
  "yard",
  "rocks",
  "ground",
  "stands",
  "pano",
  "blossom",
  "sprays",
  "detail",
];
export const NUMBERS = [
  "geo",
  "points",
  "ground",
  "sunvis",
  "lut",
  "env",
  "amb",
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
  const all = (names, ext) =>
    Promise.all(names.map((n) => get(`${base}${n}.${ext}`, more, signal))).then(
      (list) => Object.fromEntries(list.map((b, i) => [names[i], b])),
    );
  const [numbers, pictures, him] = await Promise.all([
    all(NUMBERS, "bin"),
    all(PICTURES, "webp"),
    get(hero, more, signal),
  ]);
  await MeshoptDecoder.ready;
  return { meta, numbers, pictures, hero: him };
}

/** A picture on the graphics card. half: at half its size, for small cards. */
export async function texture(
  buffer,
  { mip = true, half = false, repeat = false, aniso = 8 } = {},
) {
  const blob = new Blob([buffer]);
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

const PARTS = {
  pos: ["position", Uint16Array, 4, 2, false],
  uv: ["uv", Uint16Array, 2, 2, true],
  nrm: ["nrm", Int8Array, 4, 1, true],
  grn: ["grn", Int8Array, 4, 1, true],
  col: ["color", Uint8Array, 4, 1, true],
};

/** One shape out of geo.bin as a geometry in metres. */
export function geometry(meta, buffer, name) {
  const d = meta.mesh[name];
  const bytes = new Uint8Array(buffer);
  const raw = new Uint8Array(d.n * d.stride);
  MeshoptDecoder.decodeVertexBuffer(
    raw,
    d.n,
    d.stride,
    bytes.subarray(d.v[0], d.v[0] + d.v[1]),
  );
  const width = d.wide ? 4 : 2;
  const index = new Uint8Array(d.ni * width);
  MeshoptDecoder.decodeIndexBuffer(
    index,
    d.ni,
    width,
    bytes.subarray(d.i[0], d.i[0] + d.i[1]),
  );
  const g = new THREE.BufferGeometry();
  g.setIndex(
    new THREE.BufferAttribute(
      d.wide ? new Uint32Array(index.buffer) : new Uint16Array(index.buffer),
      1,
    ),
  );
  const view = new DataView(raw.buffer);
  for (const [key, off] of Object.entries(d.parts)) {
    const [attribute, Kind, w, size, normal] = PARTS[key];
    if (key === "pos") {
      const p = new Float32Array(d.n * 3);
      for (let i = 0; i < d.n; i++)
        for (let c = 0; c < 3; c++)
          p[i * 3 + c] =
            d.lo[c] +
            (view.getUint16(i * d.stride + off + c * 2, true) / 65535) *
              d.sp[c];
      g.setAttribute(attribute, new THREE.BufferAttribute(p, 3));
      continue;
    }
    const a = new Kind(d.n * w);
    for (let i = 0; i < d.n; i++)
      for (let c = 0; c < w; c++) {
        const at = i * d.stride + off + c * size;
        a[i * w + c] =
          Kind === Uint16Array
            ? view.getUint16(at, true)
            : Kind === Int8Array
              ? view.getInt8(at)
              : raw[at];
      }
    g.setAttribute(attribute, new THREE.BufferAttribute(a, w, normal));
  }
  return g;
}
