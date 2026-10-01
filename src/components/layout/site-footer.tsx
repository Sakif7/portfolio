import Link from "next/link";

import { env } from "@/env";
import { getProfile } from "@/lib/content";
import { primaryNav } from "@/lib/nav";

import { StatusBar } from "./status-bar";

export async function SiteFooter() {
  const profile = await getProfile();

  return (
    <footer className="bg-dusk px-page">
      <div className="mx-auto max-w-content pt-16 pb-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-10 gap-y-6">
          <Link
            href="/"
            className="font-display text-body font-bold font-stretch-110%"
          >
            {profile.name}
          </Link>
          <nav aria-label="Footer">
            <ul className="flex flex-wrap gap-x-8 gap-y-2">
              {primaryNav.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="link-underline text-meta text-paper"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <ul className="flex gap-x-8">
            {profile.socials.map((social) => (
              <li key={social.url}>
                <a
                  href={social.url}
                  target="_blank"
                  rel="noreferrer"
                  className="link-underline text-meta text-paper"
                >
                  {social.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <StatusBar
          buildSha={env.NEXT_PUBLIC_BUILD_SHA}
          buildDate={env.NEXT_PUBLIC_BUILD_DATE}
          repoUrl={env.NEXT_PUBLIC_REPO_URL}
          className="mt-16 border-t border-raised pt-4"
        />
      </div>
    </footer>
  );
}
