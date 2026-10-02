"use client";

import Link from "next/link";

import { useGame, type SpawnPoint } from "@/stores/game";

/**
 * From a page read on its own into the world: a case study starts at the
 * quest board it belongs to, the contact page at the shrine (`at`); without
 * one, at the gate.
 */
export function EnterWorldLink({ at }: { at?: SpawnPoint }) {
  return (
    <Link
      href="/"
      onClick={() => useGame.getState().setSpawnAt(at ?? null)}
      className="cut-corner inline-block px-5 py-3 font-medium text-paper hover:[--cut-line:var(--color-muted)]"
    >
      Enter the world
    </Link>
  );
}
