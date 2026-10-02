import Image from "next/image";
import { useId, type ReactNode } from "react";

import type { CaseStudyBlock, GraphStep, Project } from "@/lib/content";
import { cn } from "@/lib/utils";

interface CaseStudyArticleProps {
  project: Project;
  /** h1 on its own page; h2 inside the overlay, under the page's own h1. */
  level: 1 | 2;
  /** The cover is the page's largest image, so it loads first there. */
  priorityCover?: boolean;
  /** Under the article: back to the world, or nothing in the overlay. */
  footer?: ReactNode;
}

/**
 * A case study: the title, the facts about the work, the cover, then the
 * write-up in blocks, each under a heading that holds its place in the left
 * column while its section scrolls past.
 */
export function CaseStudyArticle({
  project,
  level,
  priorityCover = false,
  footer,
}: CaseStudyArticleProps) {
  const Title = level === 1 ? "h1" : "h2";
  const live = project.links.find((link) => link.kind === "live");
  const titleId = useId();
  const meta = [
    { label: "Role", value: project.role },
    { label: "Since", value: project.year?.toString() },
    { label: "Team", value: project.caseStudy?.team },
    { label: "Stack", value: project.stack.join(", ") },
  ].filter((item): item is { label: string; value: string } =>
    Boolean(item.value),
  );

  return (
    <article aria-labelledby={titleId}>
      <header className="grid gap-8">
        <div className="grid gap-5">
          <Title
            id={titleId}
            className="font-display text-title font-stretch-110%"
          >
            {project.title}
          </Title>
          <p className="max-w-[38ch] text-lead">{project.summary}</p>
        </div>
        <dl className="grid grid-cols-2 gap-x-gutter gap-y-6 border-t border-raised pt-6 md:grid-cols-[repeat(3,auto)_minmax(0,1fr)]">
          {meta.map((item) => (
            <div
              key={item.label}
              className={cn(
                "grid content-start gap-1 md:pr-10",
                item.label === "Stack" && "col-span-2 md:col-span-1",
              )}
            >
              <dt className="text-meta text-muted">{item.label}</dt>
              <dd>{item.value}</dd>
            </div>
          ))}
        </dl>
        {live ? (
          <a
            href={live.url}
            target="_blank"
            rel="noreferrer"
            className="justify-self-start link-underline text-paper"
          >
            Open live site
          </a>
        ) : null}
      </header>

      {project.cover ? (
        <Image
          src={project.cover.src}
          alt={project.cover.alt}
          width={project.cover.width}
          height={project.cover.height}
          priority={priorityCover}
          sizes="(min-width: 1600px) 1500px, 100vw"
          className="mt-12 h-auto w-full md:mt-16"
        />
      ) : null}

      <div className="mt-16 grid gap-16 md:mt-24 md:gap-24">
        {project.caseStudy?.blocks.map((block) => (
          <Section key={block.heading} block={block} level={level} />
        ))}
      </div>

      {footer ? (
        <div className="mt-16 border-t border-raised pt-8 md:mt-24">
          {footer}
        </div>
      ) : null}
    </article>
  );
}

/**
 * A heading in the left column (held while its section scrolls), the block
 * beside it. Headings step down from the title's level, never skipping one.
 */
function Section({ block, level }: { block: CaseStudyBlock; level: 1 | 2 }) {
  const headingId = useId();
  const Heading = level === 1 ? "h2" : "h3";
  return (
    <section
      aria-labelledby={headingId}
      className="grid gap-6 md:grid-cols-12 md:gap-x-gutter"
    >
      <Heading
        id={headingId}
        className="font-display text-lead font-bold font-stretch-110% md:sticky md:top-8 md:col-span-4 md:self-start md:pr-8"
      >
        {block.heading}
      </Heading>
      <div className="md:col-span-8 lg:col-span-7">
        <Block block={block} level={level} />
      </div>
    </section>
  );
}

function Block({ block, level }: { block: CaseStudyBlock; level: 1 | 2 }) {
  const Item = level === 1 ? "h3" : "h4";
  switch (block.type) {
    case "text":
      return (
        <div className="grid max-w-[62ch] gap-5">
          {block.paragraphs.map((paragraph) => (
            <p key={paragraph.slice(0, 40)}>{paragraph}</p>
          ))}
        </div>
      );
    case "graph":
      return <RequestPath steps={block.steps} />;
    case "notes":
      return (
        <div className="grid max-w-[62ch] gap-10">
          {block.items.map((item) => (
            <div key={item.title} className="grid gap-2">
              <Item className="font-semibold">{item.title}</Item>
              <p>{item.body}</p>
            </div>
          ))}
        </div>
      );
    case "facts":
      return (
        <dl className="max-w-[62ch] border-b border-raised">
          {block.items.map((item) => (
            <div
              key={item.label}
              className="grid grid-cols-[minmax(7.5rem,1fr)_2fr] gap-x-6 border-t border-raised py-3"
            >
              <dt className="text-meta text-muted">{item.label}</dt>
              <dd>{item.value}</dd>
            </div>
          ))}
        </dl>
      );
  }
}

/**
 * The architecture as the path one request takes: nodes on a spine, in
 * order, with side systems branching off. It's an ordered list, so read
 * without the picture it's the same steps in the same order.
 */
function RequestPath({ steps }: { steps: GraphStep[] }) {
  return (
    <ol className="grid">
      {steps.map((step) => (
        <li
          key={step.title}
          className={cn(
            "relative grid gap-3 pb-6 last:pb-0 md:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] md:items-center md:gap-x-8",
            // The spine, drawn behind the nodes and seen in the gaps.
            "before:absolute before:top-0 before:bottom-0 before:left-6 before:w-px before:bg-edge last:before:hidden",
          )}
        >
          <div className="cut-corner grid gap-1 px-5 py-4 [--cut-fill:var(--color-raised)]">
            <p className="font-display font-bold font-stretch-110%">
              {step.title}
            </p>
            <p className="text-meta text-muted">{step.detail}</p>
          </div>
          {step.aside ? (
            <div
              className={cn(
                "relative ml-12 grid gap-1 border border-dashed border-edge bg-deep px-5 py-4 md:ml-0",
                // The branch: a tick from the spine (phones) or the node (wider).
                "before:absolute before:top-1/2 before:right-full before:h-px before:w-6 before:bg-edge md:before:w-8",
              )}
            >
              <p className="font-display font-bold font-stretch-110%">
                {step.aside.title}
              </p>
              <p className="text-meta text-muted">{step.aside.detail}</p>
            </div>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
