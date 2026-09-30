import type { Metadata, Viewport } from "next";
import { Hubot_Sans, Mona_Sans } from "next/font/google";

import { SceneLoader } from "@/components/canvas/scene-loader";
import { Providers } from "@/components/layout/providers";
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
        <Providers>
          <SceneLoader />
          {children}
        </Providers>
      </body>
    </html>
  );
}
