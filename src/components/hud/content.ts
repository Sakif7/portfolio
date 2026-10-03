import type {
  Dialogue,
  DialogueId,
  ImageAsset,
  Profile,
  Project,
  ProjectCategory,
  ProjectLink,
} from "@/lib/content";
import { during } from "@/lib/dates";

/** A project as the quest board and the menu list it. */
export interface Quest {
  slug: string;
  title: string;
  summary: string;
  /** Role, and the year or "In progress": separate facts, shown apart. */
  meta: string[];
  role?: string;
  /** The year it started, or "In progress". */
  when?: string;
  cover?: ImageAsset;
  live?: string;
  /** Whether /work/[slug] exists, so the entry can link to it. */
  caseStudy: boolean;
}

/** A project in the index, as the quest board and the menu list it. */
export interface SideQuest {
  slug: string;
  title: string;
  summary: string;
  category: ProjectCategory;
  inProgress: boolean;
  links: { label: string; url: string }[];
}

/** A 3D model: its render, and what it is, as a line and in brief. */
export interface Model {
  slug: string;
  title: string;
  /** Standing alone, in the menu and the quick view. */
  summary: string;
  /** Under the 3D page's lead, which says the rest. */
  description: string;
  render: ImageAsset;
}

/** A milestone up the road: the year cut in its stone, its prompt, its words. */
export interface Milestone {
  year: string;
  label: string;
  dialogue: Dialogue;
}

/** Everything the HUD shows, from the server's content getters. */
export interface HudContent {
  profile: Profile;
  quests: Quest[];
  sideQuests: SideQuest[];
  dialogues: Record<DialogueId, Dialogue>;
  milestones: Milestone[];
  models: Model[];
}

/** The 3D models that have a render to show them by. */
export function toModels(projects: Project[]): Model[] {
  return projects.flatMap(({ slug, title, summary, description, cover }) =>
    cover ? [{ slug, title, summary, description, render: cover }] : [],
  );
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
    role: project.role,
    when:
      project.status === "in-progress"
        ? "In progress"
        : project.year !== undefined
          ? String(project.year)
          : undefined,
    cover: project.cover,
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

/**
 * The career as milestones, oldest first: the degrees, the award and the jobs,
 * each at the year it began. A stone names the place, then says what and
 * when; a job adds what Sakif did there.
 */
export function toMilestones(profile: Profile): Milestone[] {
  const entries = [
    ...profile.education.map((school) => ({
      start: school.start,
      speaker: school.institution,
      pages: [
        `${school.degree}${school.note ? ` (${school.note})` : ""}, ${during(school.start, school.end)}.`,
      ],
    })),
    ...profile.awards.map((award) => ({
      start: String(award.year),
      speaker: award.title,
      pages: [
        award.detail ? `${award.detail}, ${award.year}.` : `${award.year}.`,
      ],
    })),
    ...profile.experience.map((job) => ({
      start: job.start,
      speaker: job.organization,
      pages: [
        `${job.role} in ${job.location}, ${during(job.start, job.end)}.`,
        job.summary,
      ],
    })),
  ];
  return entries
    .sort((a, b) => a.start.localeCompare(b.start))
    .map(({ start, speaker, pages }) => {
      const year = start.slice(0, 4);
      return {
        year,
        label: `Read the ${year} milestone`,
        dialogue: { speaker, portrait: false, pages },
      };
    });
}

/** The index's kinds of work, in the order they're listed, as named. */
export const CATEGORIES: { id: ProjectCategory; name: string }[] = [
  { id: "web", name: "Web" },
  { id: "game", name: "Games" },
  { id: "software", name: "Software" },
  { id: "mobile", name: "Mobile" },
];
