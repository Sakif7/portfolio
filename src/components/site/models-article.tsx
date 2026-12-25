import Image from "next/image";
import { useId } from "react";

import type { Project } from "@/lib/content";

import { EnterGarden } from "./enter-garden";

/**
 * The renders' image quality: their studio skies and backdrops are smooth
 * gradients, which band in blocks at the default 75 (allowed in next.config).
 */
export const RENDER_QUALITY = 90;

/** The 3D work, on the night side: each render the width of the page. */
export function ModelsArticle({
  models,
  level,
}: {
  models: Project[];
  /** h1 on its own page; h2 inside the overlay, under the page's own h1. */
  level: 1 | 2;
}) {
  const Title = level === 1 ? "h1" : "h2";
  const Heading = level === 1 ? "h2" : "h3";
  const titleId = useId();
  return (
    <article aria-labelledby={titleId} className="night">
      <div className="px-page pt-[clamp(5.5rem,14vh,9rem)] pb-section">
        <div className="grid gap-x-gutter gap-y-6 md:grid-cols-12 md:items-end">
          <Title id={titleId} className="-ml-[0.05em] text-name md:col-span-7">
            3D
          </Title>
          <p className="max-w-[34ch] pb-2 text-say md:col-span-5">
            Modeled, textured and rendered in Blender.
          </p>
        </div>
        <ul className="mt-[clamp(2.5rem,8vh,5rem)] grid gap-[clamp(4rem,12vh,8rem)]">
          {models.map((model, i) => (
            <li key={model.slug}>
              {model.cover ? (
                <div className="-mx-page">
                  <Image
                    src={model.cover.src}
                    alt={model.cover.alt}
                    width={model.cover.width}
                    height={model.cover.height}
                    quality={RENDER_QUALITY}
                    priority={level === 1 && i === 0}
                    sizes="100vw"
                    className="h-auto w-full"
                  />
                </div>
              ) : null}
              <div className="mt-6 grid gap-x-gutter gap-y-3 md:grid-cols-12">
                <Heading className="text-statement md:col-span-7">
                  {model.title}
                </Heading>
                <p className="max-w-[46ch] text-say md:col-span-5 md:pt-2">
                  {model.description}
                </p>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-[clamp(4rem,12vh,8rem)] border-t border-rule pt-6 text-say">
          <p className="max-w-[40ch]">
            The biggest thing I’ve made in 3D is a place you can walk around in.
          </p>
          <EnterGarden className="act mt-3" />
        </div>
      </div>
    </article>
  );
}
