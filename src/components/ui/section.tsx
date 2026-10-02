import { useId, type ReactNode } from "react";

/**
 * A heading in the left column, held while its section scrolls past, and
 * the content beside it; stacked on small screens. `level` is the heading's
 * own level, one below the page's title.
 */
export function Section({
  heading,
  level,
  children,
}: {
  heading: string;
  level: 2 | 3;
  children: ReactNode;
}) {
  const headingId = useId();
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <section
      aria-labelledby={headingId}
      className="grid gap-6 md:grid-cols-12 md:gap-x-gutter"
    >
      <Heading
        id={headingId}
        className="font-display text-lead font-bold font-stretch-110% md:sticky md:top-8 md:col-span-4 md:self-start md:pr-8"
      >
        {heading}
      </Heading>
      <div className="md:col-span-8 lg:col-span-7">{children}</div>
    </section>
  );
}
