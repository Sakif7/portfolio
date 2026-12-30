import { AfterWork } from "@/components/site/after-work";
import { CutStage } from "@/components/site/cut-stage";
import { DaySections } from "@/components/site/day-sections";
import { FarewellDay, FarewellNight } from "@/components/site/farewell";
import { FrontDay, FrontNight } from "@/components/site/front";
import { Header } from "@/components/site/header";
import { AboutDay, GardenNight } from "@/components/site/garden-scene";
import { ProjectDay, ProjectNight } from "@/components/site/project-scene";
import { env } from "@/env";
import {
  getFeaturedProjects,
  getModels,
  getProfile,
  getProjectIndex,
  getRenders,
  getWall,
  type Profile,
} from "@/lib/content";

/**
 * The front page, day and night by turns, with one cut between them all the
 * way down: the front and his products, then what he makes after work, the
 * garden, who he is and the rest of his work, and how to reach him.
 */
export default async function HomePage() {
  const [profile, work, index, models, wall, renders] = await Promise.all([
    getProfile(),
    getFeaturedProjects(),
    getProjectIndex(),
    getModels(),
    getWall(),
    getRenders(),
  ]);
  // The mascot is no sword: he stands further down, on his own.
  const guest = models.find((model) => model.slug === "telimedo-buddy");
  const games = index.filter((project) => project.category === "game");
  const rest = index.filter((project) => project.category !== "game");

  return (
    // The opening stroke runs from the first paint, over the header too.
    <div data-opening>
      <PersonJsonLd profile={profile} />
      <Header />
      <CutStage
        play="front"
        scenes={[
          {
            id: "top",
            label: profile.name,
            day: <FrontDay profile={profile} />,
            night: <FrontNight profile={profile} />,
          },
          ...work.map((project) => ({
            id: project.slug,
            label: project.title,
            day: <ProjectDay project={project} />,
            night: <ProjectNight project={project} />,
          })),
        ]}
      />
      <AfterWork
        line={profile.bio[2]}
        models={models.filter((model) => model !== guest)}
        guest={guest}
        wall={wall}
        renders={renders}
        games={games}
      />
      <CutStage
        play="garden"
        scenes={[
          {
            id: "about",
            label: "The garden, and about Sakif",
            day: <AboutDay profile={profile} />,
            night: <GardenNight />,
            nightFirst: true,
          },
        ]}
      />
      <DaySections profile={profile} projects={rest} />
      <CutStage
        play="farewell"
        scenes={[
          {
            id: "contact",
            label: "Contact",
            day: <FarewellDay profile={profile} />,
            night: <FarewellNight profile={profile} />,
          },
        ]}
      />
    </div>
  );
}

/** schema.org Person, so search engines know whose site this is. */
function PersonJsonLd({ profile }: { profile: Profile }) {
  const site = env.NEXT_PUBLIC_SITE_URL;
  const [city, country] = profile.location.split(", ");
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: profile.name,
    alternateName: profile.shortName,
    url: site,
    image: new URL(profile.portrait.src, site).toString(),
    jobTitle: profile.role,
    description: profile.description,
    email: `mailto:${profile.email}`,
    telephone: profile.phones.map((p) => p.tel),
    address: {
      "@type": "PostalAddress",
      addressLocality: city,
      addressCountry: country,
    },
    worksFor: profile.experience
      .filter((e) => !e.end)
      .map((e) => ({ "@type": "Organization", name: e.organization })),
    alumniOf: profile.education.map((e) => ({
      "@type": "CollegeOrUniversity",
      name: e.institution,
    })),
    award: profile.awards.map((a) => `${a.title} (${a.year})`),
    knowsAbout: profile.capabilities.flatMap((c) => c.skills),
    sameAs: profile.socials.map((s) => s.url),
  };

  return (
    <script
      type="application/ld+json"
      // Escape "<" so no string in the data can close the script tag.
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
      }}
    />
  );
}
