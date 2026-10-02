import Link from "next/link";

import { toSideQuest } from "@/components/hud/content";
import { SideQuestList } from "@/components/hud/side-quest-list";
import type { Profile, Project } from "@/lib/content";

interface QuickViewProps {
  profile: Profile;
  work: Project[];
  /** Everything that isn't a case study. */
  index: Project[];
}

/**
 * The site without the game: the case studies, the bio and the ways to get in
 * touch, readable straight away and by search engines. The loader's
 * "Quick view" link lands here.
 */
export function QuickView({ profile, work, index }: QuickViewProps) {
  return (
    <div className="bg-deep px-page">
      <div className="mx-auto grid max-w-content gap-section py-section">
        <section id="work" aria-labelledby="work-title" className="scroll-mt-8">
          <h2
            id="work-title"
            className="font-display text-title font-stretch-110%"
          >
            Work
          </h2>
          <ul className="mt-12 grid gap-x-gutter gap-y-12 md:grid-cols-3">
            {work.map((project) => (
              <li key={project.slug}>
                <WorkItem project={project} />
              </li>
            ))}
          </ul>
          {index.length > 0 ? (
            <div className="mt-section grid gap-10">
              <h3 className="font-display text-heading font-stretch-110%">
                Everything else
              </h3>
              <SideQuestList
                quests={index.map(toSideQuest)}
                headingLevel={4}
                columns
              />
            </div>
          ) : null}
        </section>

        <section
          id="about"
          aria-labelledby="about-title"
          className="scroll-mt-8"
        >
          <h2
            id="about-title"
            className="font-display text-title font-stretch-110%"
          >
            About
          </h2>
          <div className="mt-12 grid max-w-prose gap-6">
            {profile.bio.map((paragraph) => (
              <p key={paragraph.slice(0, 32)}>{paragraph}</p>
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
        </section>

        <section
          id="contact"
          aria-labelledby="contact-title"
          className="scroll-mt-8"
        >
          <h2
            id="contact-title"
            className="font-display text-title font-stretch-110%"
          >
            Contact
          </h2>
          <div className="mt-12 grid gap-8">
            <a
              href={`mailto:${profile.email}`}
              className="justify-self-start link-underline font-display text-lead font-bold break-words sm:text-heading"
            >
              {/* If it ever has to wrap, it wraps after the @. */}
              {profile.email.split("@").map((part, i) => (
                <span key={part}>
                  {i > 0 ? (
                    <>
                      @<wbr />
                    </>
                  ) : null}
                  {part}
                </span>
              ))}
            </a>
            <ul className="grid gap-2">
              {profile.phones.map((phone) => (
                <li key={phone.tel}>
                  <a
                    href={`tel:${phone.tel}`}
                    className="link-underline tabular-nums"
                  >
                    {phone.display}
                  </a>{" "}
                  <span className="text-muted">({phone.label})</span>
                </li>
              ))}
            </ul>
            <ul className="flex flex-wrap gap-x-8 gap-y-2">
              {profile.socials.map((social) => (
                <li key={social.url}>
                  <a
                    href={social.url}
                    target="_blank"
                    rel="noreferrer"
                    className="link-underline"
                  >
                    {social.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}

function WorkItem({ project }: { project: Project }) {
  const live = project.links.find((link) => link.kind === "live");
  // The role and the date are separate facts, so they get space, not commas.
  const meta = [
    project.role,
    project.status === "in-progress" ? "In progress" : project.year,
  ].filter((item) => item !== undefined);

  return (
    <article className="border-t border-raised pt-6">
      <h3 className="font-display text-heading font-stretch-110%">
        {project.title}
      </h3>
      {meta.length > 0 ? (
        <p className="mt-2 flex flex-wrap gap-x-4 text-meta text-muted">
          {meta.map((item) => (
            <span key={item}>{item}</span>
          ))}
        </p>
      ) : null}
      <p className="mt-4">{project.summary}</p>
      {project.caseStudy || live ? (
        <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
          {project.caseStudy ? (
            <Link
              href={`/work/${project.slug}`}
              scroll={false}
              className="link-underline font-medium text-paper"
            >
              View case study
            </Link>
          ) : null}
          {live ? (
            <a
              href={live.url}
              target="_blank"
              rel="noreferrer"
              className="link-underline text-paper"
            >
              Open live site
            </a>
          ) : null}
        </p>
      ) : null}
    </article>
  );
}
