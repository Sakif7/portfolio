import Link from "next/link";
import type { ComponentProps } from "react";

/**
 * A link inside the site. Pages open over the one they're opened from (the
 * @overlay slot), so the page underneath keeps its place.
 */
export function SiteLink({ href, ...props }: ComponentProps<typeof Link>) {
  const inPage = typeof href === "string" && href.startsWith("#");
  return <Link href={href} scroll={inPage ? undefined : false} {...props} />;
}
