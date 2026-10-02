import { notFound } from "next/navigation";

import { CaseStudyArticle } from "@/components/work/case-study";
import { CaseStudyOverlay } from "@/components/work/case-study-overlay";
import { getCaseStudies, getProject } from "@/lib/content";

export const dynamicParams = false;

export async function generateStaticParams() {
  const studies = await getCaseStudies();
  return studies.map((project) => ({ slug: project.slug }));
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
  const project = await getProject(slug);
  if (!project?.caseStudy) notFound();

  return (
    <CaseStudyOverlay title={project.title} href={`/work/${project.slug}`}>
      <CaseStudyArticle project={project} level={2} />
    </CaseStudyOverlay>
  );
}
