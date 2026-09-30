import Link from "next/link";

import { getProfile } from "@/lib/content";
import { primaryNav } from "@/lib/nav";

import { MobileMenu } from "./mobile-menu";
import { ShadingSwitcher } from "./shading-switcher";

export async function SiteHeader() {
  const profile = await getProfile();

  return (
    <header className="absolute inset-x-0 top-0 z-10 px-page">
      <div className="mx-auto flex h-16 max-w-content items-center justify-between gap-6 md:h-20">
        <Link
          href="/"
          className="font-display text-body font-bold font-stretch-110%"
        >
          {profile.name}
        </Link>
        <nav aria-label="Primary" className="max-md:hidden">
          <ul className="flex gap-8">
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
        <div className="flex items-center gap-2">
          <ShadingSwitcher />
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}
