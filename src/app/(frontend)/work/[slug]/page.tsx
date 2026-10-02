import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SiteHeader } from "@/components/layout/site-header";
import { CaseStudyArticle } from "@/components/work/case-study";
import { EnterWorldLink } from "@/components/work/enter-world-link";
import { getCaseStudies, getProject } from "@/lib/content";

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
  const project = await getProject(slug);
  if (!project) return {};
  return {
    title: project.title,
    description: project.summary,
    alternates: { canonical: `/work/${project.slug}` },
    openGraph: {
      url: `/work/${project.slug}`,
      images: project.cover
        ? [
            {
              url: project.cover.src,
              width: project.cover.width,
              height: project.cover.height,
              alt: project.cover.alt,
            },
          ]
        : undefined,
    },
  };
}

/**
 * A case study on its own, for a shared link or a refresh. Opened from the
 * quest board, the same route shows as an overlay over the world instead
 * (see the @overlay slot).
 */
export default async function CaseStudyPage({
  params,
}: PageProps<"/work/[slug]">) {
  const { slug } = await params;
  const project = await getProject(slug);
  if (!project?.caseStudy) notFound();

  return (
    <>
      <SiteHeader />
      <div className="bg-deep px-page">
        <div className="mx-auto max-w-content pt-28 pb-section md:pt-40">
          <CaseStudyArticle
            project={project}
            level={1}
            priorityCover
            footer={<EnterWorldLink />}
          />
        </div>
      </div>
    </>
  );
}
