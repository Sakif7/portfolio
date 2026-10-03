import type { Metadata } from "next";

import { toModels } from "@/components/hud/content";
import { PageOverlay } from "@/components/layout/page-overlay";
import { ModelGallery } from "@/components/models/model-gallery";
import { getModels, getProfile } from "@/lib/content";

export async function generateMetadata(): Promise<Metadata> {
  const profile = await getProfile();
  return {
    title: "3D",
    description: `Models ${profile.name} has made and rendered in Blender.`,
  };
}

/**
 * /3d opened from inside the site (going into the armory, I, the menu): the
 * models over the paused world or the page, with the URL of their own page.
 */
export default async function ModelsOverlayPage() {
  const [profile, models] = await Promise.all([getProfile(), getModels()]);
  return (
    <PageOverlay
      title="3D"
      // The layout's title template, applied by hand (see the overlay).
      documentTitle={`3D | ${profile.name}`}
      href="/3d"
    >
      <ModelGallery models={toModels(models)} level={2} />
    </PageOverlay>
  );
}
