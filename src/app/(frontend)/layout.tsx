import type { Metadata, Viewport } from "next";

import { Providers } from "@/components/layout/providers";
import { Footer } from "@/components/site/footer";
import { env } from "@/env";
import { getProfile } from "@/lib/content";
import { hankenGrotesk } from "@/lib/fonts";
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
  themeColor: "#060607",
  colorScheme: "dark",
};

export default function FrontendLayout({
  children,
  overlay,
}: LayoutProps<"/">) {
  return (
    <html lang="en" className={hankenGrotesk.variable}>
      <body>
        <Providers>
          <div className="site">
            <a
              href="#main"
              className="sr-only z-20 bg-obsidian px-4 py-3 text-small text-ice focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:px-4 focus:py-3"
            >
              Skip to content
            </a>
            <main id="main" tabIndex={-1} className="outline-none">
              {children}
            </main>
            <Footer />
          </div>
          {/* A page opened from inside the site, over the one it came from. */}
          {overlay}
        </Providers>
      </body>
    </html>
  );
}
