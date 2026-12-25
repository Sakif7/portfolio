"use client";

import dynamic from "next/dynamic";

import type { HudContent } from "@/components/hud/content";
import { useGame } from "@/stores/game";

// The first island and its interface, three.js and all: nothing of it is
// downloaded until someone asks for it.
const FirstIslandWorld = dynamic(
  () => import("./first-island-world").then((m) => m.FirstIslandWorld),
  { ssr: false },
);

/**
 * The first island, kept behind the site until the new one has all its
 * places. The footer's link asks for it (`wanted`).
 */
export function FirstIsland({ content }: { content: HudContent }) {
  const wanted = useGame((s) => s.wanted);
  return wanted ? <FirstIslandWorld content={content} /> : null;
}
