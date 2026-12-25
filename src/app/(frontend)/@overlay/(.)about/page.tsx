import type { Metadata } from "next";

import { AboutArticle } from "@/components/site/about-article";
import { PageOverlay } from "@/components/layout/page-overlay";
import { getProfile } from "@/lib/content";

export async function generateMetadata(): Promise<Metadata> {
  const profile = await getProfile();
  return { title: "About", description: profile.description };
}

/**
 * /about opened from inside the site (the header, the menu): who he is, over
 * the page, with the URL of its own page.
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
      <AboutArticle profile={profile} level={2} />
    </PageOverlay>
  );
}
