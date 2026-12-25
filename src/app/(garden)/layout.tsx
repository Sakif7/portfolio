import type { Metadata, Viewport } from "next";

import { env } from "@/env";
import { marcellus } from "@/lib/fonts";

export const metadata: Metadata = {
  metadataBase: new URL(env.NEXT_PUBLIC_SITE_URL),
  title: "Sakif's garden",
  description:
    "Walk through Sakif's garden: seven places, seven stamps, and his work in between.",
  alternates: { canonical: "/garden" },
  openGraph: { type: "website", url: "/garden", locale: "en" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#140a05",
  colorScheme: "dark",
};

/**
 * A root layout of its own: the garden stands apart from the pages and from
 * the first island, and loads nothing of either.
 */
export default function GardenLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={marcellus.variable}>
      <body style={{ margin: 0, background: "#140a05" }}>{children}</body>
    </html>
  );
}
