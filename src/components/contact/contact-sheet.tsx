import { useId, type ReactNode } from "react";

import { InkStroke } from "@/components/ui/ink-stroke";
import type { Profile } from "@/lib/content";

import { ContactDetails } from "./contact-details";

/**
 * How to get in touch, on a page of its own: what Sakif is open to, then the
 * email, the phones and his profiles. In the world, the shrine's bell opens
 * the same details. (A message form comes with the mail service.)
 */
export function ContactSheet({
  profile,
  level,
  footer,
}: {
  profile: Profile;
  /** h1 on its own page; h2 inside the overlay, under the page's own h1. */
  level: 1 | 2;
  /** Under the details: into the world, or nothing in the overlay. */
  footer?: ReactNode;
}) {
  const Title = level === 1 ? "h1" : "h2";
  const titleId = useId();

  return (
    <article aria-labelledby={titleId}>
      <header className="grid gap-5 border-b border-raised pb-12">
        <Title id={titleId} className="font-display text-title">
          Contact
        </Title>
        <InkStroke
          stroke="sweep"
          className="h-3 w-40 text-energy md:h-4 md:w-56"
        />
        <p className="max-w-prose text-lead">{profile.availability}</p>
      </header>
      <div className="mt-12">
        <ContactDetails profile={profile} size="page" />
      </div>
      {footer ? (
        <div className="mt-16 border-t border-raised pt-8 md:mt-24">
          {footer}
        </div>
      ) : null}
    </article>
  );
}
