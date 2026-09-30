import type { Metadata, Viewport } from "next";
import { Hubot_Sans, Mona_Sans } from "next/font/google";

import { SceneLoader } from "@/components/canvas/scene-loader";
import { Providers } from "@/components/layout/providers";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { env } from "@/env";
import { getProfile } from "@/lib/content";
import "lenis/dist/lenis.css";
import "@/styles/globals.css";

const hubotSans = Hubot_Sans({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-hubot-sans",
});

const monaSans = Mona_Sans({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-mona-sans",
});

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
  themeColor: "#3a3d42",
  colorScheme: "dark",
};

export default function FrontendLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${hubotSans.variable} ${monaSans.variable}`}>
      <body>
        <a
          href="#main"
          className="sr-only z-20 rounded-control bg-void px-4 py-3 text-meta focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:px-4 focus:py-3"
        >
          Skip to content
        </a>
        <Providers>
          <SceneLoader />
          <SiteHeader />
          <main id="main" tabIndex={-1} className="outline-none">
            {children}
          </main>
          <SiteFooter />
        </Providers>
      </body>
    </html>
  );
}
