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
 * The character sheet on its own, for a shared link or a refresh. Opened from
 * inside the world (C, or the menu), the same route shows over it instead
 * (see the @overlay slot).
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
