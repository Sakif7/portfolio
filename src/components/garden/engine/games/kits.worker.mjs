import { lay } from "./lay.mjs";

self.onmessage = ({ data: { id, seed } }) => {
  const kit = lay(seed);
  self.postMessage(
    { id, kit },
    kit.parts.flatMap(({ p, n, c }) => [p.buffer, n.buffer, c.buffer]),
  );
};
