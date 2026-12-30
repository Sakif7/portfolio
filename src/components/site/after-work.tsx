import Image from "next/image";
import type { CSSProperties } from "react";

import type { Project, RenderSet, WallRow } from "@/lib/content";

import { ProjectRows } from "./project-rows";
import { RENDER_QUALITY } from "./render-quality";
import { RenderWall } from "./render-wall";
import { SiteLink } from "./site-link";

/**
 * The night side, after the work: his models as three leaning windows, side
 * by side at the cut's own angle, the one you look at opening wider; under
 * them what he made for the garden, and then the games.
 */
export function AfterWork({
  line,
  models,
  wall,
  renders,
  games,
}: {
  line: string;
  models: Project[];
  /** The garden's renders that are shown here… */
  wall: WallRow[];
  /** …out of all of them. */
  renders: RenderSet[];
  games: Project[];
}) {
  return (
    <section
      id="after-work"
      aria-labelledby="after-work-title"
      className="night overflow-x-clip pt-[clamp(6rem,16vh,11rem)] pb-section"
    >
      <div className="grid gap-x-gutter gap-y-8 px-page md:grid-cols-12 md:items-end">
        <h2
          id="after-work-title"
          className="-ml-[0.05em] text-name md:col-span-8"
        >
          After work
        </h2>
        <p className="max-w-[34ch] pb-2 text-say md:col-span-4">{line}</p>
      </div>
      <ul className="blades mt-[clamp(2.5rem,8vh,5rem)]">
        {models.map((model) => (
          <li key={model.slug} className="blade">
            {/* The whole window opens the 3D page. */}
            <SiteLink href="/3d" className="blade-link">
              {model.cover ? (
                <Image
                  src={model.cover.src}
                  alt={model.cover.alt}
                  width={model.cover.width}
                  height={model.cover.height}
                  quality={RENDER_QUALITY}
                  sizes="(min-width: 64rem) 72vw, 150vw"
                  className="blade-picture"
                  style={
                    { "--focus": model.cover.focus ?? 50 } as CSSProperties
                  }
                />
              ) : null}
              <span className="blade-words">
                <span className="block text-large">{model.title}</span>
                <span className="blade-line text-plain">
                  <span>{model.summary}</span>
                </span>
              </span>
            </SiteLink>
          </li>
        ))}
      </ul>
      <section aria-labelledby="for-the-garden">
        <div className="mt-[clamp(4rem,14vh,9rem)] grid gap-x-gutter gap-y-4 px-page md:grid-cols-12 md:items-end">
          <h3 id="for-the-garden" className="text-statement md:col-span-8">
            For the garden
          </h3>
          <p className="max-w-[34ch] pb-1 text-say md:col-span-4">
            What stands, walks and fights there. All of it is made in Blender.
          </p>
        </div>
        <RenderWall rows={wall} sets={renders} />
        <p className="mt-10 px-page text-say">
          <SiteLink href="/3d" className="act">
            See every render
          </SiteLink>
        </p>
      </section>
      <div className="mt-[clamp(4rem,12vh,8rem)] px-page">
        <ProjectRows title="Games" projects={games} />
      </div>
    </section>
  );
}
