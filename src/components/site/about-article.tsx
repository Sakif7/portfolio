import { useId } from "react";

import type { Profile } from "@/lib/content";

import { SplitPicture } from "./split-picture";
import { Timeline } from "./timeline";
import { Tools } from "./tools";

/**
 * Who he is: his own words beside his photograph, with the cut through it;
 * then the work, the degrees and the award, and what he works with. Facts
 * only, with the CV to take along.
 */
export function AboutArticle({
  profile,
  level,
}: {
  profile: Profile;
  /** h1 on its own page; h2 inside the overlay, under the page's own h1. */
  level: 1 | 2;
}) {
  const Title = level === 1 ? "h1" : "h2";
  const Heading = level === 1 ? "h2" : "h3";
  const titleId = useId();
  const parts = [
    { title: "Work", body: <Timeline profile={profile} jobs /> },
    { title: "Study and awards", body: <Timeline profile={profile} /> },
    { title: "Tools", body: <Tools capabilities={profile.capabilities} /> },
  ];
  return (
    <article aria-labelledby={titleId} className="day">
      <div className="px-page pt-[clamp(5.5rem,14vh,9rem)] pb-section">
        <Title id={titleId} className="-ml-[0.05em] text-name">
          About
        </Title>
        <div className="mt-[clamp(2.5rem,8vh,5rem)] grid gap-x-gutter gap-y-10 md:grid-cols-12">
          <SplitPicture
            picture={profile.portrait}
            sizes="(min-width: 48rem) 40vw, 100vw"
            priority={level === 1}
            className="max-md:-mx-page md:col-span-5"
          />
          <div className="grid content-start gap-6 text-say md:col-span-6 md:col-start-7">
            {profile.bio.map((paragraph) => (
              <p key={paragraph.slice(0, 32)} className="max-w-[54ch]">
                {paragraph}
              </p>
            ))}
            <p className="max-w-[54ch] text-soft">
              Based in {profile.location}. {profile.availability}
            </p>
            <p>
              <a href={profile.resume.src} className="act">
                {profile.resume.label}
              </a>
            </p>
          </div>
        </div>
        {parts.map((part) => (
          <section key={part.title} className="mt-[clamp(5rem,15vh,9rem)]">
            <Heading className="text-large">{part.title}</Heading>
            <div className="mt-6">{part.body}</div>
          </section>
        ))}
      </div>
    </article>
  );
}
