"use client";

import Link from "next/link";

import { useGame } from "@/stores/game";

/**
 * From a case study read on its own page into the world, starting at the
 * quest board the case study belongs to.
 */
export function EnterWorldLink() {
  return (
    <Link
      href="/"
      onClick={() => useGame.getState().setSpawnAt("quest-board")}
      className="cut-corner inline-block px-5 py-3 font-medium text-paper hover:[--cut-line:var(--color-muted)]"
    >
      Enter the world
    </Link>
  );
}
