// The first playable scene's files. The sizes only weight the progress bar:
// servers may compress responses, so Content-Length can't be trusted, but a
// stream always yields the real file's bytes. Update them when assets change.
export const FIRST_SCENE = [
  { url: "/models/sakif.glb", bytes: 3_130_000 },
  { url: "/models/gate.glb", bytes: 840_000 },
  { url: "/textures/ground-map.png", bytes: 51_000 },
  { url: "/textures/ground-splat.png", bytes: 17_000 },
  { url: "/textures/grass.webp", bytes: 40_000 },
  { url: "/textures/moss.webp", bytes: 40_000 },
  { url: "/textures/sand.webp", bytes: 24_000 },
  { url: "/textures/path.webp", bytes: 48_000 },
];

const buffers = new Map<string, Promise<ArrayBuffer>>();

/**
 * Downloads the first scene's files and reports the share of bytes received.
 * The buffers stay cached for the scene to parse without a second request.
 */
export function preloadFirstScene(
  onProgress: (share: number) => void,
): Promise<void> {
  const total = FIRST_SCENE.reduce((sum, asset) => sum + asset.bytes, 0);
  const received = new Map<string, number>();
  const report = () => {
    let sum = 0;
    for (const bytes of received.values()) sum += bytes;
    // 1 is reported only once every file has finished.
    onProgress(Math.min(sum / total, 0.99));
  };

  return Promise.all(
    FIRST_SCENE.map(({ url, bytes }) =>
      load(url, (n) => {
        received.set(url, Math.min(n, bytes));
        report();
      }),
    ),
  ).then(() => onProgress(1));
}

/** A file from the first scene, downloading it if the preload didn't. */
export function assetBuffer(url: string): Promise<ArrayBuffer> {
  return load(url, () => {});
}

function load(url: string, onBytes: (received: number) => void) {
  let buffer = buffers.get(url);
  if (!buffer) {
    buffer = download(url, onBytes).catch((error: unknown) => {
      // Forget the failure so a retry downloads again.
      buffers.delete(url);
      throw error;
    });
    buffers.set(url, buffer);
  }
  return buffer;
}

async function download(
  url: string,
  onBytes: (received: number) => void,
): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  if (!response.body) return response.arrayBuffer();

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.byteLength;
    onBytes(received);
  }
  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes.buffer;
}
