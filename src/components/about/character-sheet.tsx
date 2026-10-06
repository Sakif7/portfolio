import Image from "next/image";
import { useId, type ReactNode } from "react";

import { InkStroke } from "@/components/ui/ink-stroke";
import { Section } from "@/components/ui/section";
import type { Profile } from "@/lib/content";
import { span } from "@/lib/dates";

/**
 * Sakif's character sheet: who he is and what he's done, in real facts only
 * (the roles, the years, the degrees, the award, the skills he uses), with
 * the CV as the one item to take. No bars, levels or invented stats.
 */
export function CharacterSheet({
  profile,
  level,
  footer,
}: {
  profile: Profile;
  /** h1 on its own page; h2 inside the overlay, under the page's own h1. */
  level: 1 | 2;
  /** Under the sheet: back to the world, or nothing in the overlay. */
  footer?: ReactNode;
}) {
  const Title = level === 1 ? "h1" : "h2";
  const sections = level === 1 ? 2 : 3;
  const Item = level === 1 ? "h3" : "h4";
  const titleId = useId();

  return (
    <article aria-labelledby={titleId}>
      <header className="grid gap-8 border-b border-raised pb-12 sm:grid-cols-[auto_1fr] sm:items-end sm:gap-x-10">
        <Image
          src="/images/portrait-sakif.webp"
          alt=""
          width={320}
          height={320}
          priority={level === 1}
          className="size-32 border border-edge bg-deep sm:size-44"
        />
        <div className="grid gap-5">
          <div className="grid gap-2">
            <Title id={titleId} className="font-display text-title">
              {profile.name}
            </Title>
            <InkStroke
              stroke="sweep"
              className="h-3 w-40 text-energy md:h-4 md:w-56"
            />
            <p className="text-lead">{profile.role}</p>
          </div>
          <dl className="grid gap-x-10 gap-y-3 sm:grid-cols-[auto_1fr]">
            <div className="grid gap-1">
              <dt className="text-meta text-muted">Based in</dt>
              <dd>{profile.location}</dd>
            </div>
            <div className="grid gap-1">
              <dt className="text-meta text-muted">Availability</dt>
              <dd>{profile.availability}</dd>
            </div>
          </dl>
          <a
            href={profile.resume.src}
            download
            className="cut-corner flex items-center gap-3 justify-self-start px-5 py-3 font-medium text-paper hover:[--cut-line:var(--color-muted)]"
          >
            <ScrollIcon />
            Download my CV (PDF)
          </a>
        </div>
      </header>

      <div className="mt-16 grid gap-16 md:mt-20 md:gap-20">
        <Section heading="Background" level={sections}>
          <div className="grid max-w-[62ch] gap-5">
            {profile.bio.map((paragraph) => (
              <p key={paragraph.slice(0, 32)}>{paragraph}</p>
            ))}
          </div>
        </Section>

        <Section heading="Experience" level={sections}>
          <ol className="grid max-w-[62ch] gap-10">
            {profile.experience.map((job) => (
              <li
                key={`${job.organization}-${job.start}`}
                className="grid gap-2"
              >
                <Item className="font-semibold">
                  {job.role}, {job.organization}
                </Item>
                <p className="text-meta text-muted">
                  {span(job.start, job.end)}, {job.location}
                </p>
                {job.summary ? <p>{job.summary}</p> : null}
              </li>
            ))}
          </ol>
        </Section>

        <Section heading="Education" level={sections}>
          <ul className="grid max-w-[62ch] gap-8">
            {profile.education.map((school) => (
              <li key={school.degree} className="grid gap-2">
                <Item className="font-semibold">
                  {school.degree}
                  {school.note ? (
                    <span className="font-normal">, {school.note}</span>
                  ) : null}
                </Item>
                <p className="text-meta text-muted">
                  {school.institution}, {span(school.start, school.end)}
                </p>
              </li>
            ))}
          </ul>
        </Section>

        <Section heading="Award" level={sections}>
          <ul className="grid max-w-[62ch] gap-8">
            {profile.awards.map((award) => (
              <li key={award.title} className="grid gap-2">
                <Item className="font-semibold">
                  {award.url ? (
                    <a
                      href={award.url}
                      target="_blank"
                      rel="noreferrer"
                      className="link-underline"
                    >
                      {award.title}
                    </a>
                  ) : (
                    award.title
                  )}
                </Item>
                <p className="text-meta text-muted">
                  {award.year}
                  {award.detail ? `, ${award.detail}` : null}
                </p>
              </li>
            ))}
          </ul>
        </Section>

        <Section heading="Skills" level={sections}>
          <div className="grid gap-10 sm:grid-cols-3 sm:gap-x-gutter">
            {profile.capabilities.map((group) => (
              <div key={group.name} className="grid content-start gap-3">
                <Item className="text-meta text-muted">{group.name}</Item>
                <ul className="grid gap-1.5">
                  {group.skills.map((skill) => (
                    <li key={skill}>{skill}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Section>
      </div>

      {footer ? (
        <div className="mt-16 border-t border-raised pt-8 md:mt-24">
          {footer}
        </div>
      ) : null}
    </article>
  );
}

/** A rolled scroll: the CV, as the sheet's one item. */
function ScrollIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-5"
    >
      <rect x="3.5" y="3" width="17" height="4" rx="2" />
      <rect x="3.5" y="17" width="17" height="4" rx="2" />
      <path d="M6 7v10M18 7v10M9 10.5h6M9 13.5h4" />
    </svg>
  );
}
