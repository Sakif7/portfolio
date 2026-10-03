import type { Metadata, Viewport } from "next";

import { SceneAnchor } from "@/components/canvas/scene-anchor";
import { SceneLoader } from "@/components/canvas/scene-loader";
import {
  toMilestones,
  toModels,
  toQuest,
  toSideQuest,
} from "@/components/hud/content";
import { Hud } from "@/components/hud/hud";
import { Providers } from "@/components/layout/providers";
import { SiteFooter } from "@/components/layout/site-footer";
import { WorldDocument } from "@/components/layout/world-document";
import { PaperFilters } from "@/components/ui/paper-filters";
import { env } from "@/env";
import {
  getDialogues,
  getFeaturedProjects,
  getModels,
  getProfile,
  getProjectIndex,
} from "@/lib/content";
import { monaSans, shipporiMincho } from "@/lib/fonts";
import "lenis/dist/lenis.css";
import "@/styles/globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const profile = await getProfile();
  return {
    metadataBase: new URL(env.NEXT_PUBLIC_SITE_URL),
    title: {
      default: `${profile.name} | ${profile.role}`,
      template: `%s | ${profile.name}`,
    },
    description: profile.description,
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      siteName: profile.name,
      locale: "en",
      url: "/",
    },
    // The image comes from opengraph-image.tsx; this makes it large on X.
    twitter: { card: "summary_large_image" },
  };
}

export const viewport: Viewport = {
  themeColor: "#15172e",
  colorScheme: "dark",
};

export default async function FrontendLayout({
  children,
  overlay,
}: LayoutProps<"/">) {
  const [profile, work, index, dialogues, models] = await Promise.all([
    getProfile(),
    getFeaturedProjects(),
    getProjectIndex(),
    getDialogues(),
    getModels(),
  ]);

  return (
    <html
      lang="en"
      className={`${shipporiMincho.variable} ${monaSans.variable}`}
    >
      <body>
        <PaperFilters />
        <Providers>
          <SceneLoader />
          {/* The world draws full screen into this, behind the page. */}
          <SceneAnchor
            id="world"
            className="pointer-events-none fixed inset-0"
          />
          <WorldDocument>
            {/* Inside the page, so it goes away with it when the world
                opens: its target is hidden then. */}
            <a
              href="#main"
              className="sr-only z-20 bg-dusk px-4 py-3 text-meta focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:px-4 focus:py-3"
            >
              Skip to content
            </a>
            <main id="main" tabIndex={-1} className="outline-none">
              {children}
            </main>
            <SiteFooter />
          </WorldDocument>
          <Hud
            content={{
              profile,
              quests: work.map(toQuest),
              sideQuests: index.map(toSideQuest),
              dialogues,
              milestones: toMilestones(profile),
              models: toModels(models),
            }}
          />
          {/* A page opened from inside the world: a case study, over it. */}
          {overlay}
        </Providers>
      </body>
    </html>
  );
}
