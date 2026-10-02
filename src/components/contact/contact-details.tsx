import type { Profile } from "@/lib/content";
import { cn } from "@/lib/utils";

/**
 * How to reach Sakif: the email first and largest, both phones, then GitHub
 * and LinkedIn. In a panel (the menu's Contact tab, the shrine's) or on a
 * page (the quick view, /contact), where the email is larger still.
 */
export function ContactDetails({
  profile,
  size = "panel",
}: {
  profile: Profile;
  size?: "panel" | "page";
}) {
  return (
    <div className={cn("grid", size === "page" ? "gap-8" : "gap-6")}>
      <a
        href={`mailto:${profile.email}`}
        className={cn(
          "justify-self-start link-underline font-display text-lead font-bold break-words",
          size === "page" && "sm:text-heading",
        )}
      >
        {/* If it ever has to wrap, it wraps after the @. */}
        {profile.email.split("@").map((part, i) => (
          <span key={part}>
            {i > 0 ? (
              <>
                @<wbr />
              </>
            ) : null}
            {part}
          </span>
        ))}
      </a>
      <ul className="grid gap-2">
        {profile.phones.map((phone) => (
          <li key={phone.tel}>
            <a
              href={`tel:${phone.tel}`}
              className="link-underline tabular-nums"
            >
              {phone.display}
            </a>{" "}
            <span className="text-muted">({phone.label})</span>
          </li>
        ))}
      </ul>
      <ul className="flex flex-wrap gap-x-8 gap-y-2">
        {profile.socials.map((social) => (
          <li key={social.url}>
            <a
              href={social.url}
              target="_blank"
              rel="noreferrer"
              className="link-underline"
            >
              {social.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
