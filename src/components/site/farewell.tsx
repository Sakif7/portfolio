import type { Profile } from "@/lib/content";

import { EnterGarden } from "./enter-garden";
import { SiteLink } from "./site-link";

/**
 * The way out, laid out as the way in: a side for each of him, and the cut
 * back between them, this time through his address.
 */
export function FarewellDay({
  profile,
  level = 2,
}: {
  profile: Profile;
  level?: 1 | 2;
}) {
  const Title = level === 1 ? "h1" : "h2";
  return (
    <div className="farewell">
      <Title className="sr-only">Contact</Title>
      <p className="farewell-line text-say">{profile.availability}</p>
      <a href={`mailto:${profile.email}`} className="farewell-mail">
        <Address email={profile.email} />
      </a>
      <div className="farewell-first text-say">
        <ul className="grid gap-1.5">
          {profile.phones.map((phone) => (
            <li key={phone.tel}>
              <a href={`tel:${phone.tel}`} className="link tabular-nums">
                {phone.display}
              </a>{" "}
              <span className="text-soft">{phone.label}</span>
            </li>
          ))}
        </ul>
        <ul className="mt-5 flex flex-wrap gap-x-7 gap-y-2">
          {profile.socials.map((social) => (
            <li key={social.url}>
              <a
                href={social.url}
                target="_blank"
                rel="noreferrer"
                className="act"
              >
                {social.label}
              </a>
            </li>
          ))}
          <li>
            <a href={profile.resume.src} className="act">
              {profile.resume.label}
            </a>
          </li>
        </ul>
      </div>
    </div>
  );
}

export function FarewellNight({ profile }: { profile: Profile }) {
  return (
    <div className="farewell">
      <p aria-hidden className="farewell-mail">
        <Address email={profile.email} />
      </p>
      <div className="farewell-last text-say">
        <p>Or come and find me at home.</p>
        <EnterGarden className="act mt-3" />
        <p className="mt-3 lg:hidden">
          <SiteLink href="/3d" className="act">
            See the models
          </SiteLink>
        </p>
      </div>
    </div>
  );
}

/** If the address ever has to wrap, it wraps after the @. */
function Address({ email }: { email: string }) {
  const [name, host] = email.split("@");
  return (
    <>
      {name}@<wbr />
      {host}
    </>
  );
}
