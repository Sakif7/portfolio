// Copies detect-gpu's benchmark data into public/ so GPU tier detection is
// served from this site instead of a third-party CDN at runtime.
import { cpSync, existsSync } from "node:fs";

const from = "node_modules/detect-gpu/dist/benchmarks";
const to = "public/gpu-benchmarks";

if (existsSync(from)) {
  cpSync(from, to, { recursive: true });
}
