import type { Metadata } from "next";

import { CharacterSheet } from "@/components/about/character-sheet";
import { SiteHeader } from "@/components/layout/site-header";
import { EnterWorldLink } from "@/components/work/enter-world-link";
import { getProfile } from "@/lib/content";

export async function generateMetadata(): Promise<Metadata> {
  const profile = await getProfile();
  return {
    title: "About",
    description: profile.description,
    alternates: { canonical: "/about" },
    openGraph: { url: "/about" },
  };
}

/**
 * The character sheet on its own, for a shared link or a refresh. Opened from
 * inside the world (C, or the menu), the same route shows over it instead
 * (see the @overlay slot).
 */
export default async function AboutPage() {
  const profile = await getProfile();
  return (
    <>
      <SiteHeader />
      <div className="bg-deep px-page">
        <div className="mx-auto max-w-content pt-28 pb-section md:pt-40">
          <CharacterSheet
            profile={profile}
            level={1}
            footer={<EnterWorldLink />}
          />
        </div>
      </div>
    </>
  );
}
