import type { Metadata } from "next";

import { ContactSheet } from "@/components/contact/contact-sheet";
import { PageOverlay } from "@/components/layout/page-overlay";
import { getProfile } from "@/lib/content";

export async function generateMetadata(): Promise<Metadata> {
  const profile = await getProfile();
  return {
    title: "Contact",
    description: `How to reach ${profile.name}: email, phone, GitHub and LinkedIn.`,
  };
}

/**
 * /contact opened from inside the site (the header, the menu): the details
 * over the page or the paused world, with the URL of their own page.
 */
export default async function ContactOverlayPage() {
  const profile = await getProfile();
  return (
    <PageOverlay
      title="Contact"
      // The layout's title template, applied by hand (see the overlay).
      documentTitle={`Contact | ${profile.name}`}
      href="/contact"
    >
      <ContactSheet profile={profile} level={2} />
    </PageOverlay>
  );
}
