import type { Metadata, Viewport } from "next";
import Image from "next/image";
import Link from "next/link";

import { monaSans, shipporiMincho } from "@/lib/fonts";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: "Page not found | Saadman Sakif",
};

export const viewport: Viewport = {
  themeColor: "#161312",
  colorScheme: "dark",
};

/**
 * Any URL the site doesn't have: Sakif at the island's edge, facing the
 * sea, and the two ways back the loader offers. It renders outside every
 * layout, so it brings its own fonts and styles, and no world.
 */
export default function GlobalNotFound() {
  return (
    <html
      lang="en"
      className={`${shipporiMincho.variable} ${monaSans.variable}`}
    >
      <body>
        <main className="relative isolate min-h-dvh overflow-hidden bg-deep">
          {/* On a phone the still takes the lower two thirds, its top fading
              into the page, so the words above never sit on him. */}
          <div className="absolute inset-x-0 bottom-0 -z-10 h-[64%] [mask-image:linear-gradient(to_bottom,transparent,black_30%)] sm:h-full sm:[mask-image:none]">
            <Image
              src="/images/off-the-map.webp"
              alt="Sakif from behind, at the edge of the island, with dark sea ahead"
              fill
              priority
              // Covering its box, the 16:9 still is as wide as the box is
              // tall times 16/9: 114vh on a phone, 178vh on a tall screen.
              sizes="(max-width: 639px) 114vh, (max-aspect-ratio: 16/9) 178vh, 100vw"
              className="object-cover"
            />
          </div>
          <div className="px-page pt-[max(3rem,9vh)] sm:pt-[max(4rem,14vh)]">
            <div className="mx-auto grid max-w-content justify-items-start gap-6">
              <h1 className="font-display text-title">
                You walked off the map.
              </h1>
              <p className="text-lead text-muted">
                There&apos;s no page at this address.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-x-8 gap-y-4">
                <Link
                  href="/"
                  className="cut-corner px-5 py-3 font-medium text-paper hover:[--cut-line:var(--color-muted)]"
                >
                  Back to the island
                </Link>
                <Link href="/#work" className="link-underline text-paper">
                  View my work
                </Link>
              </div>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
