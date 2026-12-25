import type { Profile } from "@/lib/content";
import { span } from "@/lib/dates";

interface Entry {
  key: string;
  when: string;
  what: string;
  where: string;
  more?: string;
  url?: string;
}

/** His jobs, or his degrees and the award, newest first, a line each. */
export function Timeline({
  profile,
  jobs = false,
}: {
  profile: Profile;
  jobs?: boolean;
}) {
  const entries: Entry[] = jobs
    ? profile.experience.map((job) => ({
        key: job.organization,
        when: span(job.start, job.end),
        what: job.organization,
        where: `${job.role}, ${job.location}`,
        more: job.summary,
      }))
    : [
        ...profile.education.map((school) => ({
          key: school.institution,
          when: span(school.start, school.end),
          what: school.degree,
          where: school.institution,
          more: school.note,
        })),
        ...profile.awards.map((award) => ({
          key: award.title,
          when: String(award.year),
          what: award.title,
          where: award.detail ?? "",
          url: award.url,
        })),
      ];
  return (
    <ul className="ruled">
      {entries.map((entry) => (
        <li
          key={entry.key}
          className="grid gap-x-gutter gap-y-1.5 py-5 md:grid-cols-12 md:py-6"
        >
          <p className="text-plain text-soft tabular-nums md:col-span-3 md:pt-1.5">
            {entry.when}
          </p>
          <div className="md:col-span-4">
            <p className="text-large text-balance">{entry.what}</p>
            <p className="mt-1.5 text-plain text-soft">{entry.where}</p>
          </div>
          <div className="text-plain md:col-span-5 md:pt-1.5">
            {entry.more ? <p className="max-w-[46ch]">{entry.more}</p> : null}
            {entry.url ? (
              <a
                href={entry.url}
                target="_blank"
                rel="noreferrer"
                className="act"
              >
                See the project
              </a>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
