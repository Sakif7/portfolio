"use client";

import { useEffect } from "react";

import { SceneAnchor } from "@/components/canvas/scene-anchor";
import { SceneLoader } from "@/components/canvas/scene-loader";
import type { HudContent } from "@/components/hud/content";
import { Hud } from "@/components/hud/hud";
import { PaperFilters } from "@/components/ui/paper-filters";
import { useGame } from "@/stores/game";

/** Loads the first island and opens it as soon as it's ready. */
export function FirstIslandWorld({ content }: { content: HudContent }) {
  const ready = useGame((s) => s.phase === "ready" && !s.noWorld);

  useEffect(() => {
    if (!ready) return;
    window.scrollTo(0, 0);
    useGame.getState().setPhase("playing");
  }, [ready]);

  return (
    <>
      <PaperFilters />
      <SceneLoader />
      {/* The world draws full screen into this, behind the page. */}
      <SceneAnchor id="world" className="pointer-events-none fixed inset-0" />
      <Hud content={content} />
    </>
  );
}
