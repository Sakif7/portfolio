import { env } from "@/env";
import { getProfile } from "@/lib/content";

import { FirstIslandLink } from "./first-island-link";

const date = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** One quiet line under everything: whose site it is, and which build. */
export async function Footer() {
  const profile = await getProfile();
  const sha = env.NEXT_PUBLIC_BUILD_SHA;
  const built = env.NEXT_PUBLIC_BUILD_DATE;
  return (
    <footer className="night border-t border-rule px-page py-6 text-small text-soft">
      <div className="flex flex-wrap justify-between gap-x-10 gap-y-2">
        <p>
          {profile.name}, {profile.location}
        </p>
        <FirstIslandLink />
        {sha ? (
          <p>
            Build{" "}
            <a
              href={`${env.NEXT_PUBLIC_REPO_URL}/commit/${sha}`}
              className="link text-fore"
            >
              {sha}
            </a>
            {built ? `, ${date.format(new Date(built))}` : null}
          </p>
        ) : null}
      </div>
    </footer>
  );
}
