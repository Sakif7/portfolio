import { lay } from "./lay.mjs";

self.onmessage = ({ data: { id, seed, moving } }) => {
  const kit = lay(seed, moving);
  self.postMessage(
    { id, kit },
    kit.parts.flatMap(({ p, n, c }) => [p.buffer, n.buffer, c.buffer]),
  );
};
