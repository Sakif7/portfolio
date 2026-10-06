import type { CSSProperties, Ref } from "react";

import { cn } from "@/lib/utils";

/** The strokes from Sakif's brush sheet (scripts/ui-assets.mjs). */
export type Stroke = "sweep" | "wave" | "dab" | "enso" | "drop" | "dry";

/**
 * A brush stroke in the current colour, stretched to its box: behind a
 * speaker's name, under the selected tab, round the Cut button. With
 * `sweep`, it paints itself round from `--from` as far as `--draw` (both
 * angles; whole until `--draw` is animated). Decorative.
 */
export function InkStroke({
  stroke,
  sweep = false,
  className,
  style,
  ref,
}: {
  stroke: Stroke;
  sweep?: boolean;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<HTMLSpanElement>;
}) {
  return (
    <span
      ref={ref}
      aria-hidden
      className={cn(
        "block",
        sweep ? "ink-stroke-sweep" : "ink-stroke",
        className,
      )}
      style={
        {
          "--stroke": `url(/images/ui/stroke-${stroke}.webp)`,
          ...style,
        } as CSSProperties
      }
    />
  );
}
