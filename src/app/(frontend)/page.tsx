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
            // Pulled left by the capitals' side bearing, so the name lines up
            // with the role under it.
            className="-ml-[0.035em] font-display font-semibold tracking-[0.02em] uppercase"
            // The name is the picture: a word to a line, as wide as the
            // screen allows, never taller than a short landscape screen does.
            style={{ fontSize: "min(16.5cqw, 15rem, 23cqh)", lineHeight: 0.86 }}
          >
            {profile.name.split(" ").map((word, i, words) => (
              <span key={word} className="block">
                {word}
                {/* A real space, so the name reads as two words. */}
                {i < words.length - 1 ? " " : null}
              </span>
            ))}
          </h1>
        }
        lede={
          <div className="grid gap-2">
            <p className="font-display text-heading">{profile.role}</p>
            <p className="max-w-[44ch] text-muted">{profile.tagline}</p>
          </div>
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
