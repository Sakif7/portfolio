// Content shapes for the site. The CMS collections should mirror these so the
// seed data in this folder can be imported into the CMS as-is.

export interface ImageAsset {
  /** Path under /public, or an absolute URL once media lives in the CMS. */
  src: string;
  alt: string;
  width: number;
  height: number;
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
  /** One line for lists. Condensed from the old site's description. */
  summary: string;
  /** Carried over from the old site; rewrite per project when case studies are written. */
  description: string;
  stack: string[];
  cover: ImageAsset;
  links: ProjectLink[];
  featured: boolean;
  status: ProjectStatus;
  year?: number;
  role?: string;
}

export interface Capability {
  name: string;
  skills: string[];
}

export interface Stat {
  value: string;
  label: string;
}

export interface Profile {
  name: string;
  shortName: string;
  handle: string;
  role: string;
  location: string;
  email: string;
  /** Used for metadata and link previews. */
  description: string;
  portrait: ImageAsset;
  bio: string[];
  stats: Stat[];
  capabilities: Capability[];
  socials: Link[];
}
