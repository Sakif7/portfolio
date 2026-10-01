import { SceneAnchor } from "@/components/canvas/scene-anchor";
import { env } from "@/env";
import { getProfile, type Profile } from "@/lib/content";

// Placeholder until the home page is built.
export default async function HomePage() {
  const profile = await getProfile();

  return (
    <section className="grid min-h-svh items-center px-page pt-16 md:pt-20">
      <PersonJsonLd profile={profile} />
      <div className="mx-auto grid w-full max-w-content items-center gap-gutter lg:grid-cols-12">
        <SceneAnchor
          id="hero"
          className="h-[45svh] w-full lg:order-2 lg:col-span-4 lg:col-start-9 lg:aspect-square lg:h-auto"
        />
        <div className="lg:order-1 lg:col-span-7">
          <h1 className="font-display text-display font-stretch-125%">
            {profile.name}
          </h1>
          <p className="mt-6 max-w-prose text-lead">{profile.tagline}</p>
          <p className="mt-2 text-meta text-muted">{profile.availability}</p>
        </div>
      </div>
    </section>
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
