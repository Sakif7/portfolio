import "server-only";

import type { Metadata } from "next";

import { getProject } from "@/lib/content";

/**
 * A case study's title, description, canonical URL and link preview. Its own
 * page and its overlay over the world share them, so the tab and the history
 * entry name the case study either way.
 */
export async function caseStudyMetadata(slug: string): Promise<Metadata> {
  const project = await getProject(slug);
  if (!project) return {};
  return {
    title: project.title,
    description: project.summary,
    alternates: { canonical: `/work/${project.slug}` },
    openGraph: {
      url: `/work/${project.slug}`,
      images: project.cover
        ? [
            {
              url: project.cover.src,
              width: project.cover.width,
              height: project.cover.height,
              alt: project.cover.alt,
            },
          ]
        : undefined,
    },
  };
}
