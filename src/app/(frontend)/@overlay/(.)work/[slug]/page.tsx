import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CaseStudyArticle } from "@/components/work/case-study";
import { PageOverlay } from "@/components/layout/page-overlay";
import { caseStudyMetadata } from "@/lib/case-study-metadata";
import {
  getCaseStudies,
  getNextCaseStudy,
  getProfile,
  getProject,
} from "@/lib/content";

export const dynamicParams = false;

export async function generateStaticParams() {
  const studies = await getCaseStudies();
  return studies.map((project) => ({ slug: project.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return caseStudyMetadata(slug);
}

/**
 * /work/[slug] opened from inside the site (the quest board, the menu): the
 * case study over the paused world, with the URL of its own page.
 */
export default async function CaseStudyOverlayPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [project, profile, next] = await Promise.all([
    getProject(slug),
    getProfile(),
    getNextCaseStudy(slug),
  ]);
  if (!project?.caseStudy) notFound();

  return (
    <PageOverlay
      title={project.title}
      // The layout's title template, applied by hand (see the overlay).
      documentTitle={`${project.title} | ${profile.name}`}
      href={`/work/${project.slug}`}
    >
      <CaseStudyArticle project={project} level={2} next={next} />
    </PageOverlay>
  );
}
