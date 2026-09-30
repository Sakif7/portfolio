import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";

import { getProfile } from "@/lib/content";

// The default link preview for every page: the site's studio grey, the name
// in Hubot Sans, and a faint viewport grid with its X and Y axes.

export const alt = "Saadman Sakif, software and game developer";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const fontDir = join(process.cwd(), "src/assets/og");
const hubot = readFile(join(fontDir, "HubotSans-ExtraBoldExpanded.ttf"));
const monaRegular = readFile(join(fontDir, "MonaSans-Regular.ttf"));
const monaMedium = readFile(join(fontDir, "MonaSans-Medium.ttf"));

const GRID = 60;

export default async function OpenGraphImage() {
  const profile = await getProfile();
  const [first, ...rest] = profile.name.split(" ");

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        backgroundColor: "#3a3d42",
        color: "#e8e9eb",
      }}
    >
      {Array.from({ length: size.width / GRID + 1 }, (_, i) => (
        <div
          key={`v${i}`}
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: i * GRID,
            width: 1,
            backgroundColor: "#4a4e54",
          }}
        />
      ))}
      {Array.from({ length: Math.ceil(size.height / GRID) + 1 }, (_, i) => (
        <div
          key={`h${i}`}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: i * GRID,
            height: 1,
            backgroundColor: "#4a4e54",
          }}
        />
      ))}
      {/* The axes meet low on the right, clear of the text, like a scene origin. */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 9 * GRID,
          height: 2,
          backgroundColor: "#e5484d",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          left: 17 * GRID,
          width: 2,
          backgroundColor: "#7ec243",
        }}
      />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 72px",
          width: "100%",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            fontFamily: "Hubot Sans",
            fontSize: 128,
            lineHeight: 0.92,
            letterSpacing: "-0.03em",
          }}
        >
          <span>{first}</span>
          <span>{rest.join(" ")}</span>
        </div>
        <div
          style={{
            marginTop: 36,
            fontFamily: "Mona Sans",
            fontSize: 38,
          }}
        >
          {profile.tagline}
        </div>
        <div
          style={{
            marginTop: 14,
            fontFamily: "Mona Sans Medium",
            fontSize: 26,
            color: "#a9aeb5",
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
