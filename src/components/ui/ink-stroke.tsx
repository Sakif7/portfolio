import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";

/** The strokes from Sakif's brush sheet (scripts/ui-assets.mjs). */
export type Stroke = "sweep" | "wave" | "dab" | "enso" | "drop" | "dry";

/**
 * A brush stroke in the current colour, stretched to its box: behind a
 * speaker's name, under the selected tab, round the Cut button. Decorative.
 */
export function InkStroke({
  stroke,
  className,
}: {
  stroke: Stroke;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn("block ink-stroke", className)}
      style={
        { "--stroke": `url(/images/ui/stroke-${stroke}.webp)` } as CSSProperties
      }
    />
  );
}
