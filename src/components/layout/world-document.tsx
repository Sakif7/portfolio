"use client";

import type { ReactNode } from "react";

import { isWorldOpen, useGame } from "@/stores/game";

/**
 * The page's own content: the loader panel, the quick view and the footer.
 * It steps aside once the world opens, so the canvas behind it owns the
 * screen and nothing hidden stays focusable.
 */
export function WorldDocument({ children }: { children: ReactNode }) {
  const open = useGame((s) => isWorldOpen(s.phase));
  return (
    <div hidden={open} inert={open} className="site">
      {children}
    </div>
  );
}
