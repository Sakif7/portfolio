import { execSync } from "node:child_process";

import type { NextConfig } from "next";

// The commit and time of this build, shown in the footer's status bar.
function buildSha() {
  const vercel = process.env.VERCEL_GIT_COMMIT_SHA;
  if (vercel) return vercel.slice(0, 7);
  try {
    return execSync("git rev-parse --short HEAD").toString().trim();
  } catch {
    return undefined;
  }
}

const nextConfig: NextConfig = {
  reactCompiler: true,
  images: {
    // 90 for the 3D renders: their studio gradients band in blocks at 75.
    qualities: [75, 90],
  },
  experimental: {
    // The site has two root layouts (the frontend and, later, Payload's), so
    // a 404 for unmatched URLs can't come from either: global-not-found.tsx.
    globalNotFound: true,
  },
  env: {
    NEXT_PUBLIC_BUILD_SHA: buildSha() ?? "",
    NEXT_PUBLIC_BUILD_DATE: new Date().toISOString(),
  },
};

export default nextConfig;
