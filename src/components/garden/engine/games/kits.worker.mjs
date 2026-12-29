import { make } from "./lay.mjs";

self.onmessage = async ({ data: { id, seed, moving, base } }) => {
  const kit = await make(seed, moving, base).catch(() => null);
  self.postMessage(
    { id, kit },
    (kit?.parts ?? []).flatMap(({ p, n, c }) => [p.buffer, n.buffer, c.buffer]),
  );
};
