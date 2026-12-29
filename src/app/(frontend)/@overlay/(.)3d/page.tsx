import type { Metadata } from "next";

import { PageOverlay } from "@/components/layout/page-overlay";
import { ModelsArticle } from "@/components/site/models-article";
import { getModels, getProfile, getRenders } from "@/lib/content";

export async function generateMetadata(): Promise<Metadata> {
  const profile = await getProfile();
  return {
    title: "3D",
    description: `Models ${profile.name} has made and rendered in Blender.`,
  };
}

/**
 * /3d opened from inside the site (the header, the menu): the models over the
 * page, with the URL of their own page.
 */
export default async function ModelsOverlayPage() {
  const [profile, models, renders] = await Promise.all([
    getProfile(),
    getModels(),
    getRenders(),
  ]);
  return (
    <PageOverlay
      title="3D"
      // The layout's title template, applied by hand (see the overlay).
      documentTitle={`3D | ${profile.name}`}
      href="/3d"
    >
      <ModelsArticle models={models} renders={renders} level={2} />
    </PageOverlay>
  );
}
