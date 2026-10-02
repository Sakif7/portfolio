import { cn } from "@/lib/utils";

import { CATEGORIES, type SideQuest } from "./content";

/**
 * The side quests: everything that isn't a case study, by kind of work, as
 * the side-quest board, the menu and the quick view list them. A link opens
 * in a new tab. `columns` lays a kind's projects out across a wide page;
 * `labels` names the kinds in small type, where a heading already sits above.
 */
export function SideQuestList({
  quests,
  headingLevel = 3,
  columns = false,
  labels = false,
}: {
  quests: SideQuest[];
  headingLevel?: 3 | 4;
  columns?: boolean;
  labels?: boolean;
}) {
  const Heading = headingLevel === 3 ? "h3" : "h4";
  const groups = CATEGORIES.map((category) => ({
    ...category,
    quests: quests.filter((quest) => quest.category === category.id),
  })).filter((group) => group.quests.length > 0);

  return (
    <div className={cn("grid", labels ? "gap-8" : "gap-10")}>
      {groups.map((group) => (
        <section key={group.id}>
          <Heading
            className={
              labels
                ? "text-meta text-muted"
                : "font-display text-lead font-bold font-stretch-110%"
            }
          >
            {group.name}
          </Heading>
          <ul
            className={cn(
              labels ? "mt-2 grid" : "mt-4 grid",
              columns && "gap-x-gutter gap-y-6 md:grid-cols-2 lg:grid-cols-3",
            )}
          >
            {group.quests.map((quest) => (
              <li
                key={quest.slug}
                className={cn(
                  "grid content-start gap-1.5 border-t border-raised",
                  columns ? "pt-4" : "py-4 first:border-t-0 first:pt-0",
                )}
              >
                <p className="font-semibold">
                  {quest.title}
                  {quest.inProgress ? (
                    <span className="ml-3 text-meta font-normal text-muted">
                      In progress
                    </span>
                  ) : null}
                </p>
                <p className="text-muted">{quest.summary}</p>
                {quest.links.length > 0 ? (
                  <p className="flex flex-wrap gap-x-6 gap-y-2">
                    {quest.links.map((link) => (
                      <a
                        key={link.url}
                        href={link.url}
                        target="_blank"
                        rel="noreferrer"
                        className="link-underline text-paper"
                      >
                        {link.label}
                        <span className="sr-only"> for {quest.title}</span>
                      </a>
                    ))}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
