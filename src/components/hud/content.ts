import type { Dialogue, DialogueId, Profile, Project } from "@/lib/content";

/** A project as the quest board and the menu list it. */
export interface Quest {
  slug: string;
  title: string;
  summary: string;
  /** Role, and the year or "In progress": separate facts, shown apart. */
  meta: string[];
  live?: string;
  /** Whether /work/[slug] exists, so the entry can link to it. */
  caseStudy: boolean;
}

/** Everything the HUD shows, from the server's content getters. */
export interface HudContent {
  profile: Profile;
  quests: Quest[];
  dialogues: Record<DialogueId, Dialogue>;
}

export function toQuest(project: Project): Quest {
  return {
    slug: project.slug,
    title: project.title,
    summary: project.summary,
    meta: [
      project.role,
      project.status === "in-progress" ? "In progress" : project.year,
    ]
      .filter((item) => item !== undefined)
      .map(String),
    live: project.links.find((link) => link.kind === "live")?.url,
    caseStudy: Boolean(project.caseStudy),
  };
}
