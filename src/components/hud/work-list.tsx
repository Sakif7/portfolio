import type { Quest, SideQuest } from "./content";
import { QuestList } from "./quest-list";
import { SideQuestList } from "./side-quest-list";

/**
 * All the work: the main quests (the case studies), then everything else by
 * kind of work. The quest board's panel and the menu's Work tab show it, each
 * under its own second-level heading.
 */
export function WorkList({
  quests,
  sideQuests,
}: {
  quests: Quest[];
  sideQuests: SideQuest[];
}) {
  return (
    <div className="grid gap-12">
      <QuestList quests={quests} />
      {sideQuests.length > 0 ? (
        <section className="grid gap-6 border-t border-raised pt-8">
          <h3 className="font-display text-lead font-bold font-stretch-110%">
            Everything else
          </h3>
          <SideQuestList quests={sideQuests} headingLevel={4} labels />
        </section>
      ) : null}
    </div>
  );
}
