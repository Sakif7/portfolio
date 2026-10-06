import Image from "next/image";
import { useId, type ReactNode } from "react";

import type { Model } from "@/components/hud/content";
import { InkStroke } from "@/components/ui/ink-stroke";

import { RENDER_QUALITY } from "./model-list";

/**
 * Sakif's 3D work, each model by his own render, shown large under its name
 * and what it is. In the world, the swords stand outside the armory, and
 * going in opens this.
 */
export function ModelGallery({
  models,
  level,
  footer,
}: {
  models: Model[];
  /** h1 on its own page; h2 inside the overlay, under the page's own h1. */
  level: 1 | 2;
  /** Under the gallery: into the world, or nothing in the overlay. */
  footer?: ReactNode;
}) {
  const Title = level === 1 ? "h1" : "h2";
  const Item = level === 1 ? "h2" : "h3";
  const titleId = useId();

  return (
    <article aria-labelledby={titleId}>
      <header className="grid gap-5 border-b border-raised pb-12">
        <Title id={titleId} className="font-display text-title">
          3D
        </Title>
        <InkStroke
          stroke="sweep"
          className="h-3 w-40 text-energy md:h-4 md:w-56"
        />
        <p className="max-w-[38ch] text-lead">
          Models I&apos;ve made and rendered in Blender, in my spare time.
        </p>
      </header>

      <ul className="mt-16 grid gap-20 md:mt-20 md:gap-28">
        {models.map((model, index) => (
          <li key={model.slug} className="grid gap-6 md:gap-8">
            <div className="grid gap-2 md:grid-cols-12 md:items-baseline md:gap-x-gutter">
              <Item className="font-display text-heading md:col-span-4">
                {model.title}
              </Item>
              <p className="md:col-span-8 lg:col-span-7">{model.description}</p>
            </div>
            <Image
              src={model.render.src}
              alt={model.render.alt}
              width={model.render.width}
              height={model.render.height}
              // The first render is the page's largest image.
              priority={level === 1 && index === 0}
              quality={RENDER_QUALITY}
              sizes="(min-width: 1600px) 1500px, 100vw"
              className="h-auto w-full"
            />
          </li>
        ))}
      </ul>

      {footer ? (
        <div className="mt-16 border-t border-raised pt-8 md:mt-24">
          {footer}
        </div>
      ) : null}
    </article>
  );
}
