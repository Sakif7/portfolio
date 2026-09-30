import type { MetadataRoute } from "next";

import { env } from "@/env";

// Only pages that exist. Case studies (/work/[slug]) join when they're built.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: new URL("/", env.NEXT_PUBLIC_SITE_URL).toString(),
      changeFrequency: "monthly",
      priority: 1,
    },
  ];
}
