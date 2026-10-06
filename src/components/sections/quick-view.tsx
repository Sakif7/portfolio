import Image from "next/image";
import Link from "next/link";
import { useId, type ReactNode } from "react";

import { ContactDetails } from "@/components/contact/contact-details";
import { toSideQuest, type Model } from "@/components/hud/content";
import { SideQuestList } from "@/components/hud/side-quest-list";
import { ModelList } from "@/components/models/model-list";
import { CutReveal } from "@/components/ui/cut-reveal";
import { InkStroke } from "@/components/ui/ink-stroke";
import type { Profile, Project } from "@/lib/content";

interface QuickViewProps {
  profile: Profile;
  work: Project[];
  /** Everything that isn't a case study or a 3D model. */
  index: Project[];
  models: Model[];
}

/**
 * The site without the game, readable straight away and by search engines:
 * the products as chapters, each opening with its name set large and its
 * picture across the whole width; then what Sakif does, who he is, his
 * tools, the rest of his projects, the 3D and how to reach him. "View my
 * work" on the title screen lands here.
 */
export function QuickView({ profile, work, index, models }: QuickViewProps) {
  return (
    <div className="bg-deep">
      <Chapter
        id="work"
        title="Selected work"
        wide={work.map((project) => (
          <WorkChapter key={project.slug} project={project} />
        ))}
      >
        <p className="max-w-[40ch] text-lead text-muted">
          The products I lead, all of them in health tech.
        </p>
      </Chapter>

      <Chapter id="services" title="What I do">
        {/* Sheets of washi with ink on them, as the world's panels are. The
            titles share a row across the sheets, so however they wrap, the
            paragraphs under them start level. */}
        <ul className="grid gap-x-gutter gap-y-6 md:grid-cols-3 md:grid-rows-[auto_auto] md:gap-y-0">
          {profile.services.map((service) => (
            <li
              key={service.title}
              className="washi grid content-start gap-4 px-7 pt-8 pb-10 md:row-span-2 md:grid-rows-subgrid"
            >
              <h3 className="font-display text-heading">{service.title}</h3>
              <p className="max-w-[46ch] text-muted">{service.body}</p>
            </li>
          ))}
        </ul>
      </Chapter>

      <Chapter id="about" title="About">
        <div className="grid gap-x-gutter gap-y-10 md:grid-cols-12 md:items-start">
          <CutReveal className="md:col-span-5">
            <Image
              src={profile.portrait.src}
              alt={profile.portrait.alt}
              width={profile.portrait.width}
              height={profile.portrait.height}
              sizes="(min-width: 768px) 40vw, 100vw"
              className="h-auto w-full"
            />
          </CutReveal>
          <div className="grid max-w-prose gap-6 md:col-span-6 md:col-start-7">
            {profile.bio.map((paragraph) => (
              <p key={paragraph.slice(0, 32)} className="first:text-lead">
                {paragraph}
              </p>
            ))}
            <p className="text-muted">{profile.availability}</p>
            <Link
              href="/about"
              scroll={false}
              className="justify-self-start link-underline font-medium text-paper"
            >
              Experience, education and skills
            </Link>
          </div>
        </div>
      </Chapter>

      <Chapter id="stack" title="Stack">
        <div className="grid gap-x-gutter gap-y-12 md:grid-cols-3">
          {profile.capabilities.map((group) => (
            <section key={group.name} className="border-t border-raised pt-6">
              <h3 className="text-meta text-muted">{group.name}</h3>
              <ul className="mt-4 grid gap-1">
                {group.skills.map((skill) => (
                  <li key={skill} className="font-display text-lead">
                    {skill}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Chapter>

      {index.length > 0 ? (
        <Chapter id="projects" title="More projects">
          <SideQuestList
            quests={index.map(toSideQuest)}
            headingLevel={3}
            columns
          />
        </Chapter>
      ) : null}

      {models.length > 0 ? (
        <Chapter id="models" title="3D">
          <div className="grid gap-10">
            <ModelList models={models} headingLevel={3} layout="columns" />
            <Link
              href="/3d"
              scroll={false}
              className="justify-self-start link-underline font-medium text-paper"
            >
              Open the 3D page
            </Link>
          </div>
        </Chapter>
      ) : null}

      <Chapter id="contact" title="Contact" last>
        {/* On a sheet of washi, as the shrine's bell shows it in the world. */}
        <div className="washi grid max-w-[56rem] gap-8 px-8 pt-10 pb-12 [--cut:18px] md:px-12">
          <p className="max-w-[40ch] text-lead text-muted">
            {profile.availability}
          </p>
          <ContactDetails profile={profile} size="page" />
        </div>
      </Chapter>
    </div>
  );
}

/**
 * A part of the page: its title set large, then what it holds; `wide` comes
 * after, across the whole width (the products' pictures run edge to edge).
 */
function Chapter({
  id,
  title,
  last = false,
  wide,
  children,
}: {
  id: string;
  title: string;
  last?: boolean;
  wide?: ReactNode;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <section
      id={id}
      aria-labelledby={titleId}
      className="scroll-mt-8 pt-section data-[last=true]:pb-section"
      data-last={last}
    >
      <div className="mx-auto max-w-content px-page">
        <h2 id={titleId} className="font-display text-title">
          {title}
        </h2>
        {/* A sweep of red ink under the title, from Sakif's brush sheet. */}
        <InkStroke
          stroke="sweep"
          className="mt-3 h-3 w-44 text-energy md:mt-4 md:h-4 md:w-64"
        />
        <div className="mt-10 md:mt-14">{children}</div>
      </div>
      {wide}
    </section>
  );
}

/**
 * A product as a chapter: its name as large as the page sets anything, the
 * facts, then its picture from edge to edge, cut into view the first time it
 * scrolls in, and what it is with where to read more.
 */
function WorkChapter({ project }: { project: Project }) {
  const titleId = useId();
  const live = project.links.find((link) => link.kind === "live");
  const facts = [
    { label: "Role", value: project.role },
    {
      label: project.status === "in-progress" ? "Status" : "Since",
      value:
        project.status === "in-progress"
          ? "In progress"
          : project.year?.toString(),
    },
    { label: "Stack", value: project.stack.slice(0, 4).join(", ") },
  ].filter((fact): fact is { label: string; value: string } =>
    Boolean(fact.value),
  );

  return (
    <article aria-labelledby={titleId} className="pt-[clamp(5rem,9vw,9rem)]">
      <div className="mx-auto max-w-content px-page">
        <h3 id={titleId} className="font-display text-display">
          {project.title}
        </h3>
        <dl className="mt-6 grid gap-x-gutter gap-y-4 sm:grid-cols-[repeat(3,auto)] sm:justify-start sm:gap-x-12">
          {facts.map((fact) => (
            <div key={fact.label} className="grid gap-1">
              <dt className="text-meta text-muted">{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {project.cover ? (
        <CutReveal className="mt-10 md:mt-14">
          <Image
            src={project.cover.src}
            alt={project.cover.alt}
            width={project.cover.width}
            height={project.cover.height}
            sizes="100vw"
            className="h-auto w-full"
          />
        </CutReveal>
      ) : null}
      <div className="mx-auto mt-10 grid max-w-content gap-x-gutter gap-y-6 px-page md:mt-14 md:grid-cols-12 md:items-baseline">
        <p className="max-w-[46ch] text-lead md:col-span-7">
          {project.summary}
        </p>
        {project.caseStudy || live ? (
          <p className="flex flex-wrap gap-x-8 gap-y-3 md:col-span-5 md:justify-self-end">
            {project.caseStudy ? (
              <Link
                href={`/work/${project.slug}`}
                scroll={false}
                className="cut-corner px-5 py-3 font-medium text-paper hover:[--cut-line:var(--color-muted)]"
              >
                Read the case study
              </Link>
            ) : null}
            {live ? (
              <a
                href={live.url}
                target="_blank"
                rel="noreferrer"
                className="self-center link-underline text-paper"
              >
                Open live site
              </a>
            ) : null}
          </p>
        ) : null}
      </div>
    </article>
  );
}
