import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Header } from "@/components/site/header";
import { CaseStudyArticle } from "@/components/work/case-study";
import { caseStudyMetadata } from "@/lib/case-study-metadata";
import { getCaseStudies, getNextCaseStudy, getProject } from "@/lib/content";

// Only the projects with a write-up have a page; any other slug is a 404.
export const dynamicParams = false;

export async function generateStaticParams() {
  const studies = await getCaseStudies();
  return studies.map((project) => ({ slug: project.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/work/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return caseStudyMetadata(slug);
}

/**
 * A case study on its own, for a shared link or a refresh. Opened from inside
 * the site, the same route comes in over the page instead (see the @overlay
 * slot).
 */
export default async function CaseStudyPage({
  params,
}: PageProps<"/work/[slug]">) {
  const { slug } = await params;
  const [project, next] = await Promise.all([
    getProject(slug),
    getNextCaseStudy(slug),
  ]);
  if (!project?.caseStudy) notFound();

  return (
    <>
      <Header />
      <CaseStudyArticle project={project} level={1} next={next} />
    </>
  );
}
