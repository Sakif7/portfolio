import type {
  Dialogue,
  DialogueId,
  Profile,
  Project,
  ProjectCategory,
  ProjectLink,
} from "@/lib/content";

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

/** A project in the index, as the side-quest board and the menu list it. */
export interface SideQuest {
  slug: string;
  title: string;
  summary: string;
  category: ProjectCategory;
  inProgress: boolean;
  links: { label: string; url: string }[];
}

/** Everything the HUD shows, from the server's content getters. */
export interface HudContent {
  profile: Profile;
  quests: Quest[];
  sideQuests: SideQuest[];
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

/** What each kind of link does, said as the action. */
const LINK_LABELS: Record<ProjectLink["kind"], string> = {
  live: "Open live site",
  video: "Watch the video",
  repo: "View the code",
  demo: "Try the demo",
};

export function toSideQuest(project: Project): SideQuest {
  return {
    slug: project.slug,
    title: project.title,
    summary: project.summary,
    category: project.category,
    inProgress: project.status === "in-progress",
    links: project.links.map((link) => ({
      label: LINK_LABELS[link.kind],
      url: link.url,
    })),
  };
}

/** The index's kinds of work, in the order they're listed, as named. */
export const CATEGORIES: { id: ProjectCategory; name: string }[] = [
  { id: "web", name: "Web" },
  { id: "game", name: "Games" },
  { id: "software", name: "Software" },
  { id: "mobile", name: "Mobile" },
];
