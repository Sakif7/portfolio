import Link from "next/link";

import type { Quest } from "./content";

/**
 * The main quests: the work Sakif has led, as the quest board and the menu's
 * Work tab list it. A case study opens over the world; a live site opens in
 * a new tab.
 */
export function QuestList({
  quests,
  headingLevel = 3,
}: {
  quests: Quest[];
  headingLevel?: 3 | 4;
}) {
  const Title = headingLevel === 3 ? "h3" : "h4";
  return (
    <ul className="grid">
      {quests.map((quest) => (
        <li
          key={quest.slug}
          className="grid gap-3 border-t border-raised py-5 first:border-t-0 first:pt-0"
        >
          <div className="grid gap-1">
            <Title className="font-display text-lead font-bold font-stretch-110%">
              {quest.title}
            </Title>
            {quest.meta.length > 0 ? (
              <p className="flex flex-wrap gap-x-4 text-meta text-muted">
                {quest.meta.map((item) => (
                  <span key={item}>{item}</span>
                ))}
              </p>
            ) : null}
          </div>
          <p>{quest.summary}</p>
          {quest.caseStudy || quest.live ? (
            <p className="flex flex-wrap gap-x-6 gap-y-2">
              {quest.caseStudy ? (
                <Link
                  href={`/work/${quest.slug}`}
                  scroll={false}
                  className="link-underline font-medium text-paper"
                >
                  View case study
                </Link>
              ) : null}
              {quest.live ? (
                <a
                  href={quest.live}
                  target="_blank"
                  rel="noreferrer"
                  className="link-underline text-paper"
                >
                  Open live site
                </a>
              ) : null}
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
