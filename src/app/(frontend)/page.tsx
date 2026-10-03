import { toModels } from "@/components/hud/content";
import { Loader } from "@/components/layout/loader";
import { QuickView } from "@/components/sections/quick-view";
import { env } from "@/env";
import {
  getFeaturedProjects,
  getModels,
  getProfile,
  getProjectIndex,
  type Profile,
} from "@/lib/content";

// The loader panel is the first screen and the page's hero; the quick view
// follows it in the same document, so the content is there before the world.
export default async function HomePage() {
  const [profile, work, index, models] = await Promise.all([
    getProfile(),
    getFeaturedProjects(),
    getProjectIndex(),
    getModels(),
  ]);

  return (
    <>
      <PersonJsonLd profile={profile} />
      <Loader
        quickViewHref="#work"
        title={
          <h1
            className="font-display font-medium tracking-[0.14em] uppercase"
            // Classical capitals, spaced wide in the painting's sky; never
            // taller than a short landscape screen allows.
            style={{
              fontSize: "min(clamp(2.25rem, 1rem + 4.6vw, 6rem), 11cqh)",
              lineHeight: 1,
            }}
          >
            {profile.name}
          </h1>
        }
        lede={
          <p className="text-body text-paper/85 sm:text-lead">
            {profile.tagline.split(/(?<=\.)\s+/).map((sentence, i) => (
              <span key={sentence} className="block">
                {i > 0 ? " " : null}
                {sentence}
              </span>
            ))}
          </p>
        }
      />
      <QuickView
        profile={profile}
        work={work}
        index={index}
        models={toModels(models)}
      />
    </>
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
