import "server-only";

import { cache } from "react";

import type {
  Ending,
  GardenPage,
  PlaceId,
  RoadStone,
} from "@/components/garden/types";
import { getProfile, getProjects } from "@/lib/content";
import { during } from "@/lib/dates";

// Which place in the garden holds what. The words come from the content, so
// a change there shows on the page of the stamp book too.
const HOLDS: Partial<Record<PlaceId, string>> = {
  garden: "zenhcare",
  house: "telimedo",
  pier: "spiber-med",
  bamboo: "crown-and-capture",
};

export const getGardenPages = cache(async (): Promise<GardenPage[]> => {
  const [profile, projects] = await Promise.all([getProfile(), getProjects()]);
  const project = (id: PlaceId, place: string): GardenPage => {
    const found = projects.find((p) => p.slug === HOLDS[id]);
    if (!found) throw new Error(`No project for the garden's "${id}"`);
    const live = found.links.find(
      (l) => l.kind === "live" || l.kind === "demo",
    );
    // Case studies have a page of their own; the rest is found live, or on
    // the front page.
    const open = found.caseStudy
      ? { label: "Open the project", href: `/work/${found.slug}` }
      : live
        ? {
            label: found.category === "game" ? "Play it" : "Visit it",
            href: live.url,
          }
        : { label: "See it on the site", href: `/#${found.slug}` };
    return { id, place, title: found.title, text: found.summary, open };
  };
  const models = projects.filter((p) => p.category === "3d");
  return [
    project("garden", "The garden"),
    project("house", "The house"),
    {
      id: "workshop",
      place: "The workshop",
      title: "Made in Blender",
      text: `${new Intl.ListFormat("en", { type: "conjunction" }).format(models.map((m) => m.title))}: modeled, textured and rendered in Blender.`,
      open: { label: "See the 3D work", href: "/3d" },
    },
    project("pier", "The pier"),
    {
      id: "road",
      place: "The road",
      title: "The way here",
      text: "",
      open: { label: "Read about me", href: "/about" },
    },
    project("bamboo", "The bamboo"),
    {
      id: "shrine",
      place: "The shrine",
      title: "Say hello",
      text: profile.availability,
      open: { label: profile.email, href: `mailto:${profile.email}` },
      links: [
        ...profile.phones.map((p) => ({
          label: `${p.label} ${p.display}`,
          href: `tel:${p.tel}`,
        })),
        ...profile.socials.map((s) => ({ label: s.label, href: s.url })),
      ],
    },
  ];
});

/** Who he is, a sentence at a time, for the film when the book is full. */
export const getEnding = cache(async (): Promise<Ending> => {
  const { tagline, availability, email } = await getProfile();
  const sentences = new Intl.Segmenter("en", { granularity: "sentence" });
  return {
    lines: Array.from(sentences.segment(tagline), (s) => s.segment.trim()),
    availability,
    email,
  };
});

/**
 * The seven stones between the gate and the workshop: the degrees, the award
 * and the jobs, oldest first, each at the year it began. A stone names the
 * place, then says what and when; a job adds what he did there.
 */
export const getRoadStones = cache(async (): Promise<RoadStone[]> => {
  const { education, awards, experience } = await getProfile();
  const entries = [
    ...education.map((school) => ({
      start: school.start,
      title: school.institution,
      lines: [
        `${school.degree}${school.note ? ` (${school.note})` : ""}, ${during(school.start, school.end)}.`,
      ],
    })),
    ...awards.map((award) => ({
      start: String(award.year),
      title: award.title,
      lines: [
        award.detail ? `${award.detail}, ${award.year}.` : `${award.year}.`,
      ],
    })),
    ...experience.map((job) => ({
      start: job.start,
      title: job.organization,
      lines: [
        `${job.role} in ${job.location}, ${during(job.start, job.end)}.`,
        job.summary,
      ],
    })),
  ];
  return entries
    .sort((a, b) => a.start.localeCompare(b.start))
    .map(({ start, title, lines }) => ({
      year: start.slice(0, 4),
      title,
      lines,
    }));
});
