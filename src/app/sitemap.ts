import type { MetadataRoute } from "next";

import { env } from "@/env";
import { getCaseStudies } from "@/lib/content";

// Only pages that exist: the home page and each case study's own page.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const studies = await getCaseStudies();
  return [
    {
      url: new URL("/", env.NEXT_PUBLIC_SITE_URL).toString(),
      changeFrequency: "monthly",
      priority: 1,
    },
    ...studies.map((project) => ({
      url: new URL(
        `/work/${project.slug}`,
        env.NEXT_PUBLIC_SITE_URL,
      ).toString(),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
  ];
}
