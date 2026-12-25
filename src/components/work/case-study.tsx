import { useId, type ReactNode } from "react";

import { SiteLink } from "@/components/site/site-link";
import { SplitPicture } from "@/components/site/split-picture";
import type { CaseStudyBlock, GraphStep, Project } from "@/lib/content";
import { cn } from "@/lib/utils";

interface CaseStudyArticleProps {
  project: Project;
  /** h1 on its own page; h2 inside the overlay, under the page's own h1. */
  level: 1 | 2;
  /** The next write-up, named at the end. */
  next?: Project;
}

/**
 * A project written up: its name across the page, what it is, its picture
 * with the cut through it, then the write-up in blocks. The words are on the
 * day side; how a request travels goes over to the night, with the cut as
 * its path.
 */
export function CaseStudyArticle({
  project,
  level,
  next,
}: CaseStudyArticleProps) {
  const Title = level === 1 ? "h1" : "h2";
  const live = project.links.find((link) => link.kind === "live");
  const titleId = useId();
  const facts = [
    { label: "My part", value: project.role },
    { label: "Team", value: project.caseStudy?.team },
    { label: "Since", value: project.year?.toString() },
    { label: "Built with", value: project.stack.join(", ") },
  ].filter((fact): fact is { label: string; value: string } =>
    Boolean(fact.value),
  );

  return (
    <article aria-labelledby={titleId}>
      <header className="day px-page pt-[clamp(5.5rem,14vh,9rem)]">
        <Title id={titleId} className="-ml-[0.05em] text-name">
          {project.title}
        </Title>
        <div className="mt-[clamp(2rem,6vh,4rem)] grid gap-x-gutter gap-y-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="max-w-[30ch] text-large text-balance">
              {project.summary}
            </p>
            {live ? (
              <a
                href={live.url}
                target="_blank"
                rel="noreferrer"
                className="act mt-6 text-plain"
              >
                Open the site
              </a>
            ) : null}
          </div>
          <dl className="project-facts text-plain md:col-span-6 md:col-start-7">
            {facts.map((fact) => (
              <div key={fact.label}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        {project.cover ? (
          <SplitPicture
            picture={project.cover}
            sizes="100vw"
            priority={level === 1}
            className="-mx-page mt-[clamp(3rem,9vh,6rem)]"
          />
        ) : null}
      </header>
      {project.caseStudy?.blocks.map((block) => (
        <Block key={block.heading} block={block} level={level} />
      ))}
      {next ? (
        <nav
          aria-label="Next project"
          className="night px-page py-[clamp(5rem,16vh,9rem)]"
        >
          <SiteLink href={`/work/${next.slug}`} className="group block">
            <span className="text-say text-soft">Next</span>
            <span className="mt-2 -ml-[0.05em] block text-name transition-transform duration-(--duration-slow) ease-out-expo group-hover:translate-x-4">
              {next.title}
            </span>
          </SiteLink>
        </nav>
      ) : null}
    </article>
  );
}

function Block({ block, level }: { block: CaseStudyBlock; level: 1 | 2 }) {
  const Heading = level === 1 ? "h2" : "h3";
  const Item = level === 1 ? "h3" : "h4";
  const headingId = useId();
  const night = block.type === "graph";
  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        "px-page",
        night
          ? "night py-[clamp(5rem,16vh,9rem)]"
          : "day pt-[clamp(4rem,12vh,7rem)] last:pb-[clamp(4rem,14vh,8rem)] [&:has(+.night)]:pb-[clamp(4rem,14vh,8rem)]",
      )}
    >
      <div className="grid gap-x-gutter gap-y-6 md:grid-cols-12">
        <Heading
          id={headingId}
          className="text-large text-balance md:sticky md:top-20 md:col-span-4 md:self-start md:pr-8"
        >
          {block.heading}
        </Heading>
        <div className="md:col-span-8">
          <Body block={block} Item={Item} />
        </div>
      </div>
    </section>
  );
}

function Body({
  block,
  Item,
}: {
  block: CaseStudyBlock;
  Item: "h3" | "h4";
}): ReactNode {
  switch (block.type) {
    case "text":
      return (
        <div className="grid max-w-[58ch] gap-5 text-say">
          {block.paragraphs.map((paragraph) => (
            <p key={paragraph.slice(0, 40)}>{paragraph}</p>
          ))}
        </div>
      );
    case "graph":
      return <RequestPath steps={block.steps} />;
    case "notes":
      return (
        <div className="ruled">
          {block.items.map((item) => (
            <div
              key={item.title}
              className="grid gap-x-gutter gap-y-2 py-6 lg:grid-cols-8"
            >
              <Item className="text-say font-[650] text-balance lg:col-span-3 lg:pr-6">
                {item.title}
              </Item>
              <p className="max-w-[56ch] text-plain lg:col-span-5">
                {item.body}
              </p>
            </div>
          ))}
        </div>
      );
    case "facts":
      return (
        <dl className="ruled">
          {block.items.map((item) => (
            <div
              key={item.label}
              className="grid gap-x-gutter gap-y-1 py-4 sm:grid-cols-8 sm:items-baseline"
            >
              <dt className="text-plain text-soft sm:col-span-3">
                {item.label}
              </dt>
              <dd className="text-large text-balance tabular-nums sm:col-span-5">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      );
  }
}

/**
 * The architecture as the path one request takes: down along the cut, with
 * the steps standing off it in order and what works beside them on the other
 * side. It's an ordered list, so read without the picture it's the same
 * steps in the same order.
 */
function RequestPath({ steps }: { steps: GraphStep[] }) {
  return (
    <ol
      className="path"
      style={{ "--steps": steps.length } as React.CSSProperties}
    >
      {steps.map((step, i) => (
        <li
          key={step.title}
          className="path-step"
          style={{ "--step": i } as React.CSSProperties}
        >
          <div className="path-main">
            <p className="text-[1.75rem] leading-[1.15] font-[550] tracking-[-0.025em]">
              {step.title}
            </p>
            <p className="mt-1 max-w-[34ch] text-plain text-soft">
              {step.detail}
            </p>
          </div>
          {step.aside ? (
            <div className="path-aside">
              <p className="text-say">{step.aside.title}</p>
              <p className="mt-0.5 text-small text-soft">{step.aside.detail}</p>
            </div>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
