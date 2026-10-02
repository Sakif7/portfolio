import type { QualityTier } from "@/stores/viewport";

export interface TierSettings {
  /** Device pixel ratio cap. */
  dpr: number;
  /** Half-float postprocessing: bloom, AgX tone mapping, dithering. */
  post: boolean;
  /** MSAA samples for the postprocessing buffer. */
  msaa: number;
  shadowMapSize: number;
}

// Tier 0 has no entry: it means posters and no canvas at all.
export const TIERS: Record<Exclude<QualityTier, 0>, TierSettings> = {
  1: { dpr: 1, post: false, msaa: 0, shadowMapSize: 0 },
  2: { dpr: 1.5, post: true, msaa: 0, shadowMapSize: 1024 },
  3: { dpr: 2, post: true, msaa: 4, shadowMapSize: 2048 },
};

/**
 * `?tier=0` to `?tier=3` forces a quality tier, for testing and comparisons;
 * the performance monitor leaves a forced tier alone.
 */
export function forcedTier(): QualityTier | null {
  const value = new URLSearchParams(window.location.search).get("tier");
  return value !== null && /^[0-3]$/.test(value)
    ? (Number(value) as QualityTier)
    : null;
}
