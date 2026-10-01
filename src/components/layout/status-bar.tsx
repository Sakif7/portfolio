"use client";

import { cn } from "@/lib/utils";
import { useScene } from "@/stores/scene";

const count = new Intl.NumberFormat("en");
const date = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

interface StatusBarProps {
  buildSha?: string;
  buildDate?: string;
  /** Links the commit when set; only for a public repository. */
  repoUrl?: string;
  className?: string;
}

/**
 * The renderer's live frame rate and triangle count, and the commit this build
 * came from. Moves into the backtick console later.
 */
export function StatusBar({
  buildSha,
  buildDate,
  repoUrl,
  className,
}: StatusBarProps) {
  const status = useScene((s) => s.status);
  const fps = useScene((s) => s.fps);
  const triangles = useScene((s) => s.triangles);
  const drawing = useScene((s) => s.visible.size > 0);

  return (
    <p
      className={cn(
        "flex flex-wrap gap-x-6 gap-y-1 text-meta text-muted tabular-nums",
        className,
      )}
    >
      {status === "posters" ? (
        <span>3D world off</span>
      ) : status === "pending" ? (
        <span>Loading the world</span>
      ) : drawing ? (
        <>
          <span>{fps} fps</span>
          <span>{count.format(triangles)} tris</span>
        </>
      ) : (
        <span>Renderer idle</span>
      )}
      {buildSha ? (
        <span>
          Build{" "}
          {repoUrl ? (
            <a
              href={`${repoUrl}/commit/${buildSha}`}
              className="link-underline text-paper"
            >
              {buildSha}
            </a>
          ) : (
            buildSha
          )}
          {buildDate ? `, ${date.format(new Date(buildDate))}` : null}
        </span>
      ) : null}
    </p>
  );
}
