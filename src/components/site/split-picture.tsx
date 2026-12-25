import Image from "next/image";

import type { ImageAsset } from "@/lib/content";
import { cn } from "@/lib/utils";

/**
 * A picture with the cut through it: ice grey on the day's side, as it is on
 * the night's. As it scrolls by the cut moves over it and brings the colour
 * in, where the browser can tie the two together; elsewhere it stands still.
 */
export function SplitPicture({
  picture,
  sizes,
  priority,
  quality = 90,
  className,
}: {
  picture: ImageAsset;
  sizes: string;
  priority?: boolean;
  quality?: number;
  className?: string;
}) {
  const { src, alt, width, height } = picture;
  const shared = { src, width, height, sizes, quality, priority };
  return (
    <div
      className={cn("split", className)}
      style={{ aspectRatio: `${width} / ${height}` }}
    >
      <div className="iced split-side">
        <Image {...shared} alt={alt} className="split-image" />
      </div>
      <div aria-hidden className="split-side split-night">
        <Image {...shared} alt="" className="split-image" />
      </div>
      <span aria-hidden className="split-line" />
    </div>
  );
}
