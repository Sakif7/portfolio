// Files as bytes. This much a worker can use as well.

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
