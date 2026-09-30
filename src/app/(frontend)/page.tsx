import { getProfile } from "@/lib/content";

// Placeholder until the home page is built.
export default async function HomePage() {
  const profile = await getProfile();

  return (
    <main className="grid min-h-svh items-center px-page">
      <div className="mx-auto w-full max-w-content">
        <h1 className="font-display text-display font-stretch-125%">
          {profile.name}
        </h1>
        <p className="mt-6 max-w-prose text-lead">{profile.tagline}</p>
        <p className="mt-2 text-meta text-muted">{profile.availability}</p>
      </div>
    </main>
  );
}
