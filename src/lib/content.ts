import "server-only";

import { cache } from "react";

import { profile } from "@/content/profile";
import { projects } from "@/content/projects";
import { renders, wall } from "@/content/renders";
import type {
  Profile,
  Project,
  ProjectCategory,
  RenderSet,
  WallRow,
} from "@/content/types";

// The one way components read content. These return the typed seed data for
// now and will query Payload later without changing their signatures.
// cache() dedupes calls within a render, e.g. generateMetadata plus the page.

export type {
  Award,
  CaseStudy,
  CaseStudyBlock,
  Capability,
  EducationEntry,
  ExperienceEntry,
  FileAsset,
  GraphStep,
  ImageAsset,
  Link,
  PhoneNumber,
  Profile,
  Project,
  ProjectCategory,
  ProjectLink,
  ProjectStatus,
  RenderFrame,
  RenderSet,
  Service,
  WallItem,
  WallRow,
} from "@/content/types";

export const getProfile = cache(async (): Promise<Profile> => profile);

export const getProjects = cache(async (): Promise<Project[]> => projects);

/** The case studies shown in Selected work, in order. */
export const getFeaturedProjects = cache(async (): Promise<Project[]> =>
  projects.filter((p) => p.featured),
);

/**
 * Everything else: the projects without a case study, in the content's
 * order, but the 3D models, which have a place of their own.
 */
export const getProjectIndex = cache(async (): Promise<Project[]> =>
  projects.filter((p) => !p.featured && p.category !== "3d"),
);

export const getProjectsByCategory = cache(
  async (category: ProjectCategory): Promise<Project[]> =>
    projects.filter((p) => p.category === category),
);

export const getProject = cache(
  async (slug: string): Promise<Project | undefined> =>
    projects.find((p) => p.slug === slug),
);

export const getProjectSlugs = cache(async (): Promise<string[]> =>
  projects.map((p) => p.slug),
);

/**
 * The 3D models, shown at /3d: those with a render of Sakif's to show them
 * by.
 */
export const getModels = cache(async (): Promise<Project[]> =>
  projects.filter((p) => p.category === "3d" && p.cover),
);

/** The garden's places, figures and machines, in the second half of /3d. */
export const getRenders = cache(async (): Promise<RenderSet[]> => renders);

/** What the front page shows of them, under "After work". */
export const getWall = cache(async (): Promise<WallRow[]> => wall);

/** The projects with a full write-up; each has a page at /work/[slug]. */
export const getCaseStudies = cache(async (): Promise<Project[]> =>
  projects.filter((p) => p.caseStudy),
);

/** The write-up after this one, round to the first; none if it's the only one. */
export const getNextCaseStudy = cache(
  async (slug: string): Promise<Project | undefined> => {
    const studies = await getCaseStudies();
    const i = studies.findIndex((p) => p.slug === slug);
    const next = studies[(i + 1) % studies.length];
    return next?.slug === slug ? undefined : next;
  },
);
