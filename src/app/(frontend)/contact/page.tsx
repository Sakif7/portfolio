import type { Metadata } from "next";

import { ContactSheet } from "@/components/contact/contact-sheet";
import { SiteHeader } from "@/components/layout/site-header";
import { EnterWorldLink } from "@/components/work/enter-world-link";
import { getProfile } from "@/lib/content";

export async function generateMetadata(): Promise<Metadata> {
  const profile = await getProfile();
  return {
    title: "Contact",
    description: `How to reach ${profile.name}: email, phone, GitHub and LinkedIn.`,
    alternates: { canonical: "/contact" },
    openGraph: { url: "/contact" },
  };
}

/**
 * How to get in touch, for a shared link or a refresh. Opened from inside the
 * site, the same route shows over the world or the page instead (see the
 * @overlay slot). Into the world from here starts at the shrine.
 */
export default async function ContactPage() {
  const profile = await getProfile();
  return (
    <>
      <SiteHeader />
      <div className="bg-deep px-page">
        <div className="mx-auto max-w-content pt-28 pb-section md:pt-40">
          <ContactSheet
            profile={profile}
            level={1}
            footer={<EnterWorldLink at="shrine" />}
          />
        </div>
      </div>
    </>
  );
}
