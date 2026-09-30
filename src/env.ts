import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

// Validated environment. Add server variables (database, storage, email) here
// as the CMS and contact form land, and document them in .env.example.
export const env = createEnv({
  server: {},
  client: {
    NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3000"),
  },
  runtimeEnv: {
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  },
  emptyStringAsUndefined: true,
});
