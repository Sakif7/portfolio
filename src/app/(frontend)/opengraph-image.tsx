import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";

import { getProfile } from "@/lib/content";

// The default link preview for every page: a still of the title screen. The
// sakura, the name a word to a line in Shippori Mincho capitals, then the
// role and the line under it.

export const alt = "Saadman Sakif, software developer";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const fontDir = join(process.cwd(), "src/assets/og");
const shippori = readFile(join(fontDir, "ShipporiMincho-SemiBold.ttf"));
const monaRegular = readFile(join(fontDir, "MonaSans-Regular.ttf"));

const DEEP = "#161312";
const PAPER = "#efe7db";
const MUTED = "#b3a99e";
const ENERGY = "#ff4a1f";
// One petal pointing up, as the site's emblem draws it (ui/sakura-mark).
const PETAL =
  "M50 53C36 47 28 35 32 23C35 15 42 12 47 16L50 21L53 16C58 12 65 15 68 23C72 35 64 47 50 53Z";

export default async function OpenGraphImage() {
  const profile = await getProfile();

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        padding: "56px 72px",
        backgroundColor: DEEP,
        color: PAPER,
      }}
    >
      <svg width={56} height={56} viewBox="0 0 100 100">
        {[0, 72, 144, 216, 288].map((turn) => (
          <path
            key={turn}
            d={PETAL}
            fill={ENERGY}
            transform={`rotate(${turn} 50 50)`}
          />
        ))}
        <circle cx="50" cy="50" r="5" fill={PAPER} />
      </svg>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          marginTop: 20,
          marginLeft: -5,
          fontFamily: "Shippori Mincho",
          fontSize: 156,
          lineHeight: 0.86,
          letterSpacing: "0.02em",
        }}
      >
        {profile.name
          .toUpperCase()
          .split(" ")
          .map((word) => (
            <span key={word}>{word}</span>
          ))}
      </div>
      <div
        style={{
          display: "flex",
          marginTop: 28,
          fontFamily: "Shippori Mincho",
          fontSize: 44,
        }}
      >
        {profile.role}
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          marginTop: 10,
          fontFamily: "Mona Sans",
          fontSize: 27,
          lineHeight: 1.4,
          color: MUTED,
        }}
      >
        {/* A sentence to a line, so no word is left hanging at a break. */}
        {profile.tagline.split(/(?<=\.)\s+/).map((sentence) => (
          <span key={sentence}>{sentence}</span>
        ))}
      </div>
    </div>,
    {
      ...size,
      fonts: [
        { name: "Shippori Mincho", data: await shippori, weight: 600 },
        { name: "Mona Sans", data: await monaRegular, weight: 400 },
      ],
    },
  );
}
