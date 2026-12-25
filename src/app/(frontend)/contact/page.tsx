import type { Metadata } from "next";

import { ContactScene } from "@/components/site/contact-scene";
import { Header } from "@/components/site/header";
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
      <Header />
      <ContactScene profile={profile} level={1} />
    </>
  );
}
