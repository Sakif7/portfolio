import type { Metadata } from "next";

import { AboutArticle } from "@/components/site/about-article";
import { Header } from "@/components/site/header";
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
 * Who he is, for a shared link or a refresh. Opened from inside the site, the
 * same route shows over the page instead (see the @overlay slot).
 */
export default async function AboutPage() {
  const profile = await getProfile();
  return (
    <>
      <Header />
      <AboutArticle profile={profile} level={1} />
    </>
  );
}
