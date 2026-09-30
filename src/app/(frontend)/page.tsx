import { SceneAnchor } from "@/components/canvas/scene-anchor";
import { getProfile } from "@/lib/content";

// Placeholder until the home page is built.
export default async function HomePage() {
  const profile = await getProfile();

  return (
    <section className="grid min-h-svh items-center px-page pt-16 md:pt-20">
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
