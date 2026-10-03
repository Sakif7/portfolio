import type { Metadata } from "next";

import { toModels } from "@/components/hud/content";
import { SiteHeader } from "@/components/layout/site-header";
import { ModelGallery } from "@/components/models/model-gallery";
import { EnterWorldLink } from "@/components/work/enter-world-link";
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
  const models = toModels(await getModels());
  return (
    <>
      <SiteHeader />
      <div className="bg-deep px-page">
        <div className="mx-auto max-w-content pt-28 pb-section md:pt-40">
          <ModelGallery
            models={models}
            level={1}
            footer={<EnterWorldLink at="armory" />}
          />
        </div>
      </div>
    </>
  );
}
