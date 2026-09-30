"use client";

import { cn } from "@/lib/utils";
import { useScene } from "@/stores/scene";
import { useViewport, type Shading } from "@/stores/viewport";

const MODE_LABEL: Record<Shading, string> = {
  wireframe: "Wireframe",
  solid: "Solid",
  material: "Material",
  rendered: "Rendered",
};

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
 * Blender's status bar, for real: the shading mode, the renderer's live frame
 * rate and triangle count, and the commit this build came from.
 */
export function StatusBar({
  buildSha,
  buildDate,
  repoUrl,
  className,
}: StatusBarProps) {
  const shading = useViewport((s) => s.shading);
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
      <span>{MODE_LABEL[shading]}</span>
      {status === "posters" ? (
        <span>Posters, no WebGL</span>
      ) : status === "pending" ? (
        <span>Loading 3D</span>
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
