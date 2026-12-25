import type { ReactNode } from "react";

import type { Profile, Project } from "@/lib/content";

import { ProjectRows } from "./project-rows";
import { Services } from "./services";
import { Timeline } from "./timeline";
import { Tools } from "./tools";

/** The day side at length: what he does, where he's done it, and the rest. */
export function DaySections({
  profile,
  projects,
}: {
  profile: Profile;
  projects: Project[];
}) {
  return (
    <div className="day grid gap-[clamp(6rem,18vh,11rem)] px-page pt-[clamp(3rem,10vh,7rem)] pb-section">
      <Part title="What I do">
        <Services services={profile.services} />
      </Part>
      <Part title="Where I’ve worked">
        <Timeline profile={profile} jobs />
      </Part>
      <Part title="Tools">
        <Tools capabilities={profile.capabilities} />
      </Part>
      <ProjectRows title="More projects" projects={projects} />
    </div>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-large">{title}</h2>
      <div className="mt-6">{children}</div>
    </section>
  );
}
