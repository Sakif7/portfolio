import Image from "next/image";

import type { Project } from "@/lib/content";

import { SiteLink } from "./site-link";

/**
 * A project's day side: what it is, with its picture in ice grey. On a phone
 * the picture carries the cut itself, grey on one side and as it is on the
 * other; with the strokes the night side has the coloured one.
 */
export function ProjectDay({ project }: { project: Project }) {
  const live = project.links.find((link) => link.kind === "live");
  const facts = [
    { label: "My part", value: project.role },
    { label: "Team", value: project.caseStudy?.team },
    {
      label: project.status === "in-progress" ? "Now" : "Since",
      value:
        project.status === "in-progress"
          ? "In progress"
          : project.year?.toString(),
    },
  ].filter((fact): fact is { label: string; value: string } =>
    Boolean(fact.value),
  );
  return (
    <div className="project">
      <h2 className="project-name text-name">{project.title}</h2>
      <div data-drift className="project-copy">
        <p className="text-say">{project.summary}</p>
        <dl className="project-facts text-plain">
          {facts.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
        {live ? (
          <a
            href={live.url}
            target="_blank"
            rel="noreferrer"
            className="act text-plain"
          >
            Open the site
          </a>
        ) : null}
      </div>
      {project.cover ? (
        <div className="project-picture">
          <div className="iced absolute inset-0">
            <Image
              data-picture
              src={project.cover.src}
              alt={project.cover.alt}
              fill
              quality={90}
              sizes="(min-width: 64rem) 72vw, 100vw"
              className="object-cover object-top"
            />
          </div>
          <SplitPicture project={project} />
        </div>
      ) : null}
    </div>
  );
}

/** The coloured half and the cut, for a page without strokes. */
function SplitPicture({ project }: { project: Project }) {
  if (!project.cover) return null;
  return (
    <div aria-hidden className="project-split">
      <div className="project-split-half">
        <Image
          src={project.cover.src}
          alt=""
          fill
          quality={90}
          sizes="(min-width: 64rem) 72vw, 100vw"
          className="object-cover object-top"
        />
      </div>
      <span className="project-split-line" />
    </div>
  );
}

/**
 * A project's night side: how it's built, in the same places, with the
 * picture as it really looks.
 */
export function ProjectNight({ project }: { project: Project }) {
  const built = project.built;
  return (
    <div className="project project-night">
      {/* The same name in the same place, so the cut runs through it. */}
      <p aria-hidden className="project-name text-name">
        {project.title}
      </p>
      <div data-drift className="project-copy">
        <h3 className="sr-only">How {project.title} is built</h3>
        <p className="text-say">{built?.text ?? project.description}</p>
        {built?.numbers.length ? (
          <dl className="project-numbers">
            {built.numbers.map((number) => (
              <div key={number.label}>
                <dt className="text-small text-soft">{number.label}</dt>
                <dd className="text-large tabular-nums">{number.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        <p className="text-small text-soft">{project.stack.join(", ")}</p>
        {project.caseStudy ? (
          <SiteLink href={`/work/${project.slug}`} className="act text-plain">
            Read how it’s built
          </SiteLink>
        ) : null}
      </div>
      {project.cover ? (
        <div className="project-picture">
          <Image
            data-picture
            src={project.cover.src}
            alt=""
            fill
            quality={90}
            sizes="(min-width: 64rem) 72vw, 100vw"
            className="object-cover object-top"
          />
        </div>
      ) : null}
    </div>
  );
}
