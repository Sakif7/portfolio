import type { Capability } from "@/lib/content";

/** What he works with, as three plain lists. */
export function Tools({ capabilities }: { capabilities: Capability[] }) {
  return (
    <div className="ruled">
      <div className="grid gap-x-gutter gap-y-10 py-7 md:grid-cols-3">
        {capabilities.map((group) => (
          <section key={group.name}>
            <h3 className="text-plain text-soft">{group.name}</h3>
            <ul className="mt-3 text-say max-md:columns-2 max-md:gap-x-6">
              {group.skills.map((skill) => (
                <li key={skill} className="break-inside-avoid pb-0.5">
                  {skill}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
