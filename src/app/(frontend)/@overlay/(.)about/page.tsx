import type { Metadata } from "next";

import { CharacterSheet } from "@/components/about/character-sheet";
import { PageOverlay } from "@/components/layout/page-overlay";
import { getProfile } from "@/lib/content";

export async function generateMetadata(): Promise<Metadata> {
  const profile = await getProfile();
  return { title: "About", description: profile.description };
}

/**
 * /about opened from inside the site (C in the world, the menu): the
 * character sheet over the paused world, with the URL of its own page.
 */
export default async function AboutOverlayPage() {
  const profile = await getProfile();
  return (
    <PageOverlay
      title="About"
      // The layout's title template, applied by hand (see the overlay).
      documentTitle={`About | ${profile.name}`}
      href="/about"
    >
      <CharacterSheet profile={profile} level={2} />
    </PageOverlay>
  );
}
