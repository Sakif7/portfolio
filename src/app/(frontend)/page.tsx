import { profile } from "@/content/profile";

// Placeholder until the home page is built.
export default function HomePage() {
  return (
    <main className="grid min-h-svh place-items-center p-6">
      <div className="max-w-2xl">
        <h1 className="font-display text-5xl font-extrabold tracking-tight [font-stretch:125%] sm:text-7xl">
          {profile.name}
        </h1>
        <p className="mt-4 text-lg text-muted">
          {profile.role} in {profile.location}. The new site is being built.
        </p>
      </div>
    </main>
  );
}
