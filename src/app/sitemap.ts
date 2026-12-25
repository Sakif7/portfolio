import type { MetadataRoute } from "next";

import { env } from "@/env";
import { getCaseStudies } from "@/lib/content";

// Only pages that exist: the front, who he is, the 3D work, the garden, the
// contact page and each case study's own page.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const studies = await getCaseStudies();
  return [
    {
      url: new URL("/", env.NEXT_PUBLIC_SITE_URL).toString(),
      changeFrequency: "monthly",
      priority: 1,
    },
    {
      url: new URL("/about", env.NEXT_PUBLIC_SITE_URL).toString(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: new URL("/3d", env.NEXT_PUBLIC_SITE_URL).toString(),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: new URL("/garden", env.NEXT_PUBLIC_SITE_URL).toString(),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: new URL("/contact", env.NEXT_PUBLIC_SITE_URL).toString(),
      changeFrequency: "yearly",
      priority: 0.6,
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
