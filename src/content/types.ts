// Content shapes for the site. The CMS collections should mirror these so the
// seed data in this folder can be imported into the CMS as-is.

export interface ImageAsset {
  /** Path under /public, or an absolute URL once media lives in the CMS. */
  src: string;
  alt: string;
  width: number;
  height: number;
}

export interface FileAsset {
  /** Path under /public, or an absolute URL once media lives in the CMS. */
  src: string;
  label: string;
}

export interface Link {
  label: string;
  url: string;
}

export type ProjectCategory = "web" | "game" | "3d" | "mobile" | "software";

export type ProjectStatus = "live" | "in-progress" | "archived";

export interface ProjectLink {
  kind: "live" | "repo" | "video" | "demo";
  url: string;
}

export interface Project {
  slug: string;
  title: string;
  category: ProjectCategory;
  /** One line for lists. */
  summary: string;
  /** A short paragraph; case studies get their full write-up later. */
  description: string;
  stack: string[];
  /** Required for case studies; the project index shows no images. */
  cover?: ImageAsset;
  links: ProjectLink[];
  /** Featured projects are the case studies shown in Selected work. */
  featured: boolean;
  status: ProjectStatus;
  /** The company the work belongs to, when it can be named. Clients never are. */
  organization?: string;
  /** The year the work started. */
  year?: number;
  role?: string;
}

export interface Capability {
  name: string;
  skills: string[];
}

export interface PhoneNumber {
  /** The country, shown next to the number. */
  label: string;
  /** Human-readable form shown on the page. */
  display: string;
  /** E.164 form for `tel:` links. */
  tel: string;
}

export interface ExperienceEntry {
  role: string;
  organization: string;
  location: string;
  /** ISO year and month, e.g. "2025-09". */
  start: string;
  /** Leave out while the role is current. */
  end?: string;
  summary: string;
}

export interface EducationEntry {
  degree: string;
  institution: string;
  start: string;
  end: string;
  /** e.g. the classification. */
  note?: string;
}

export interface Award {
  title: string;
  year: number;
  detail?: string;
  url?: string;
}

export interface Profile {
  name: string;
  shortName: string;
  handle: string;
  role: string;
  /** The line under the name in the hero. */
  tagline: string;
  availability: string;
  location: string;
  email: string;
  phones: PhoneNumber[];
  /** Used for metadata and link previews. */
  description: string;
  portrait: ImageAsset;
  bio: string[];
  experience: ExperienceEntry[];
  education: EducationEntry[];
  awards: Award[];
  resume: FileAsset;
  capabilities: Capability[];
  socials: Link[];
}
