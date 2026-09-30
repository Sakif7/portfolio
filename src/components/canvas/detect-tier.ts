import { getGPUTier } from "detect-gpu";

import type { QualityTier } from "@/stores/viewport";

import { forcedTier } from "./quality";

/**
 * The starting quality tier for this device. Loaded as its own small chunk
 * before three.js, so a device that gets posters never downloads the 3D code.
 */
export async function detectTier(): Promise<QualityTier> {
  const forced = forcedTier();
  if (forced !== null) return forced;
  try {
    // Benchmarks are copied into public/ on install, so no CDN request.
    const gpu = await getGPUTier({ benchmarksURL: "/gpu-benchmarks" });
    if (gpu.type === "WEBGL_UNSUPPORTED" || gpu.type === "BLOCKLISTED") {
      return 0;
    }
    return Math.max(1, gpu.tier) as QualityTier;
  } catch {
    return 1;
  }
}
