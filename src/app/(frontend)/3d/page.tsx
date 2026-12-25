import type { Metadata } from "next";

import { Header } from "@/components/site/header";
import { ModelsArticle } from "@/components/site/models-article";
import { getModels, getProfile } from "@/lib/content";

export async function generateMetadata(): Promise<Metadata> {
  const profile = await getProfile();
  return {
    title: "3D",
    description: `Models ${profile.name} has made and rendered in Blender.`,
    alternates: { canonical: "/3d" },
    openGraph: { url: "/3d" },
  };
}

/**
 * The 3D work on its own, for a shared link or a refresh. Opened from inside
 * the site (the armory, I, the menu), the same route shows over the world or
 * the page instead (see the @overlay slot). Into the world from here starts
 * at the armory.
 */
export default async function ModelsPage() {
  const models = await getModels();
  return (
    <>
      <Header />
      <ModelsArticle models={models} level={1} />
    </>
  );
}
