import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

// Validated environment. Add server variables (database, storage, email) here
// as the CMS and contact form land, and document them in .env.example.
export const env = createEnv({
  server: {},
  client: {
    NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3000"),
    // Link the status bar's build commit to this repository. Public repos only.
    NEXT_PUBLIC_REPO_URL: z.url().optional(),
    // Set by next.config.ts at build time, not by hand.
    NEXT_PUBLIC_BUILD_SHA: z.string().optional(),
    NEXT_PUBLIC_BUILD_DATE: z.string().optional(),
  },
  runtimeEnv: {
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_REPO_URL: process.env.NEXT_PUBLIC_REPO_URL,
    NEXT_PUBLIC_BUILD_SHA: process.env.NEXT_PUBLIC_BUILD_SHA,
    NEXT_PUBLIC_BUILD_DATE: process.env.NEXT_PUBLIC_BUILD_DATE,
  },
  emptyStringAsUndefined: true,
});
