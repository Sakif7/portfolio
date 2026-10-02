import Image from "next/image";
import Link from "next/link";

import { InkStroke } from "@/components/ui/ink-stroke";

import type { Quest } from "./content";

/**
 * The main quests: the work Sakif has led, as the quest board and the menu's
 * Work tab list it on washi. Each has its cover beside it, torn at the edges
 * like a print pasted on the sheet. The whole entry opens the case study over
 * the world (its title is the link, stretched over the entry); a live site
 * opens in a new tab from its own link.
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
    // Laid out by its own width: on a narrow sheet the cover is small and
    // the summary runs under both; on a wide one they sit side by side.
    <ul className="@container grid">
      {quests.map((quest) => (
        <li
          key={quest.slug}
          className="group relative grid grid-cols-[4.5rem_minmax(0,1fr)] content-start gap-x-4 gap-y-1.5 border-t border-raised py-5 first:border-t-0 first:pt-0 @[26rem]:grid-cols-[minmax(0,10rem)_minmax(0,1fr)] @[26rem]:gap-x-5"
        >
          <div className="relative row-span-2 aspect-[16/10] self-start overflow-hidden bg-raised [filter:url(#deckle)] @[26rem]:row-span-4">
            {quest.cover ? (
              <Image
                src={quest.cover.src}
                alt=""
                fill
                sizes="(min-width: 640px) 10rem, 4.5rem"
                className="object-cover transition-transform duration-(--duration-base) ease-out-expo group-hover:scale-[1.04]"
              />
            ) : (
              // No cover yet: a quiet mark of ink in its place.
              <InkStroke
                stroke="dab"
                className="absolute inset-[22%] text-ink opacity-15"
              />
            )}
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <Title className="font-display text-lead font-semibold">
              {quest.caseStudy ? (
                <Link
                  href={`/work/${quest.slug}`}
                  scroll={false}
                  className="link-underline after:absolute after:inset-0"
                >
                  {quest.title}
                </Link>
              ) : (
                quest.title
              )}
            </Title>
            {quest.when ? (
              <span className="text-meta text-muted tabular-nums">
                {quest.when}
              </span>
            ) : null}
          </div>
          {quest.role ? (
            <p className="text-meta text-muted">{quest.role}</p>
          ) : null}
          <p className="col-span-2 mt-1 text-meta @[26rem]:col-span-1 @[26rem]:col-start-2 @[26rem]:mt-0">
            {quest.summary}
          </p>
          {quest.live ? (
            <p className="col-span-2 mt-1 @[26rem]:col-span-1 @[26rem]:col-start-2">
              <a
                href={quest.live}
                target="_blank"
                rel="noreferrer"
                // Above the entry's stretched link.
                className="relative z-10 link-underline text-meta font-medium"
              >
                Open live site
                <span className="sr-only"> for {quest.title}</span>
              </a>
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
