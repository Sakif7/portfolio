import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";

import { hankenGrotesk } from "@/lib/fonts";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: "Page not found | Saadman Sakif",
};

export const viewport: Viewport = {
  themeColor: "#060607",
  colorScheme: "dark",
};

/**
 * Any URL the site doesn't have. The front's two sides once more, with the cut
 * through the number: his work is one way on, the garden the other. It renders
 * outside every layout, so it brings its own font and styles.
 */
export default function GlobalNotFound() {
  return (
    <html lang="en" className={hankenGrotesk.variable}>
      <body>
        <main
          className="site [container-type:size] relative h-dvh min-h-112 overflow-hidden"
          style={{ "--x0": "50cqw" } as CSSProperties}
        >
          <div className="day absolute inset-0">
            <h1>
              <span className="sr-only">Page not found</span>
              <Digits />
            </h1>
            <div className="absolute bottom-[7svh] left-page max-w-60 text-say tall:top-[7svh] tall:bottom-auto tall:max-w-52">
              <p className="text-balance">
                There&apos;s no page at this address.
              </p>
              <Link href="/" className="act mt-3">
                Go to the front page
              </Link>
            </div>
          </div>
          <div className="cut-window night">
            <Digits />
            <div className="absolute right-page bottom-[7svh] max-w-60 text-say tall:max-w-52">
              <p>There is a garden, though.</p>
              <Link href="/garden" className="act mt-3">
                Walk in
              </Link>
            </div>
          </div>
          <span aria-hidden className="cut-line" />
        </main>
      </body>
    </html>
  );
}

// The same number on both sides, so that the cut runs through it.
function Digits() {
  return (
    <span
      aria-hidden
      className="absolute inset-0 grid place-content-center pb-[6svh] text-[min(44vw,64svh)] leading-none font-[550] tracking-[-0.07em] tall:pb-0 tall:text-[56vw]"
    >
      404
    </span>
  );
}
