import Image from "next/image";

import type { Model } from "@/components/hud/content";
import { cn } from "@/lib/utils";

/**
 * The renders' image quality: their studio skies and backdrops are smooth
 * gradients, which band in blocks at the default 75 (allowed in next.config).
 */
export const RENDER_QUALITY = 90;

/**
 * The 3D models in brief: each one's render with its name and line. In rows
 * (the menu, a list like its other tabs) the render is small and framed; in
 * columns (the quick view, three across like its work) the renders sit side
 * by side. The 3D page shows them full size.
 */
export function ModelList({
  models,
  headingLevel,
  layout,
}: {
  models: Model[];
  headingLevel: 3 | 4;
  layout: "rows" | "columns";
}) {
  const Heading = headingLevel === 3 ? "h3" : "h4";
  const rows = layout === "rows";
  return (
    <ul
      className={cn(
        "grid",
        rows ? "gap-6" : "gap-10 md:grid-cols-3 md:gap-x-gutter",
      )}
    >
      {models.map((model) => (
        <li
          key={model.slug}
          className={cn(
            "grid",
            // On a phone the render is smaller, leaving a name like
            // "Dragonslayer" room on one line.
            rows
              ? "grid-cols-[minmax(0,7rem)_minmax(0,1fr)] items-center gap-x-4 sm:grid-cols-[minmax(0,9rem)_minmax(0,1fr)] sm:gap-x-5"
              : "content-start gap-4",
          )}
        >
          <Image
            src={model.render.src}
            alt={model.render.alt}
            width={model.render.width}
            height={model.render.height}
            sizes={
              rows
                ? "(min-width: 640px) 9rem, 7rem"
                : "(min-width: 768px) 33vw, 100vw"
            }
            quality={RENDER_QUALITY}
            className={cn("h-auto w-full", rows && "border border-edge")}
          />
          <div className="grid gap-1">
            <Heading
              className={cn(
                "font-display",
                rows ? "text-lead font-bold" : "text-heading",
              )}
            >
              {model.title}
            </Heading>
            <p className={rows ? "text-meta text-muted" : "text-muted"}>
              {model.summary}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
