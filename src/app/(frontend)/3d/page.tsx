import type { Metadata } from "next";

import { Header } from "@/components/site/header";
import { ModelsArticle } from "@/components/site/models-article";
import { getModels, getProfile, getRenders } from "@/lib/content";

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
 * the site, the same route shows over the page instead (see the @overlay
 * slot).
 */
export default async function ModelsPage() {
  const [models, renders] = await Promise.all([getModels(), getRenders()]);
  return (
    <>
      <Header />
      <ModelsArticle models={models} renders={renders} level={1} />
    </>
  );
}
