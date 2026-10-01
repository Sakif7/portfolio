import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";

import { getProfile } from "@/lib/content";

// The default link preview for every page: a still of the loader panel. The
// diagonal runs corner to corner through the name, and the hero line sits in
// the lower-right corner, clear of it.

export const alt = "Saadman Sakif, software and game developer";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const fontDir = join(process.cwd(), "src/assets/og");
const hubot = readFile(join(fontDir, "HubotSans-ExtraBoldExpanded.ttf"));
const monaRegular = readFile(join(fontDir, "MonaSans-Regular.ttf"));
const monaMedium = readFile(join(fontDir, "MonaSans-Medium.ttf"));

const DEEP = "#15172e";
const PAPER = "#efeae0";
const MUTED = "#b3b0c8";

export default async function OpenGraphImage() {
  const profile = await getProfile();
  const sentences = profile.tagline.split(/(?<=\.)\s+/);

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        backgroundColor: DEEP,
        color: PAPER,
      }}
    >
      <svg
        width={size.width}
        height={size.height}
        style={{ position: "absolute", top: 0, left: 0 }}
      >
        <line
          x1={0}
          y1={size.height}
          x2={size.width}
          y2={0}
          stroke={PAPER}
          strokeOpacity={0.55}
          strokeWidth={1.5}
        />
      </svg>
      <div
        style={{
          position: "absolute",
          left: 72,
          right: 72,
          top: 262,
          display: "flex",
          fontFamily: "Hubot Sans",
          fontSize: 108,
          lineHeight: 1,
          letterSpacing: "-0.03em",
        }}
      >
        {profile.name}
      </div>
      <div
        style={{
          position: "absolute",
          right: 72,
          bottom: 56,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          textAlign: "right",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-end",
            fontFamily: "Mona Sans",
            fontSize: 34,
            lineHeight: 1.35,
          }}
        >
          {sentences.map((sentence) => (
            <span key={sentence}>{sentence}</span>
          ))}
        </div>
        <div
          style={{
            marginTop: 16,
            fontFamily: "Mona Sans Medium",
            fontSize: 24,
            color: MUTED,
          }}
        >
          {profile.location}
        </div>
      </div>
    </div>,
    {
      ...size,
      fonts: [
        { name: "Hubot Sans", data: await hubot, weight: 800 },
        { name: "Mona Sans", data: await monaRegular, weight: 400 },
        { name: "Mona Sans Medium", data: await monaMedium, weight: 500 },
      ],
    },
  );
}
