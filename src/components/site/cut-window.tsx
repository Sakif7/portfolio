import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * A window onto the night side, its left edge the cut. The stage moves it;
 * until then it stands where the cut rests (--x0 in site.css).
 */
export function CutWindow({
  children,
  className,
  hidden,
}: {
  children: ReactNode;
  className?: string;
  /** A copy for the eye only: what it holds is said elsewhere. */
  hidden?: boolean;
}) {
  return (
    <div
      data-cut="window"
      aria-hidden={hidden}
      className={cn("cut-window night", className)}
    >
      {children}
    </div>
  );
}
