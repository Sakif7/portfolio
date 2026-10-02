import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * A key to press, as a small keycap: ink on paper panels, or an outline in
 * the current colour where it sits over the world.
 */
export function Keycap({
  children,
  tone = "ink",
  className,
}: {
  children: ReactNode;
  tone?: "ink" | "outline";
  className?: string;
}) {
  return (
    <kbd
      className={cn(
        "inline-grid h-7 min-w-7 place-items-center rounded-[4px] px-1.5 font-sans text-meta leading-none font-semibold",
        tone === "ink"
          ? "bg-ink text-washi"
          : "border border-current bg-deep/35",
        className,
      )}
    >
      {children}
    </kbd>
  );
}
