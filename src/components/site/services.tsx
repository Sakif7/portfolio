import type { Service } from "@/lib/content";

/** What he does: the claim large, what stands behind it beside it. */
export function Services({ services }: { services: Service[] }) {
  return (
    <ul className="ruled">
      {services.map((service) => (
        <li
          key={service.title}
          className="grid gap-x-gutter gap-y-3 py-7 md:grid-cols-12 md:py-9"
        >
          <h3 className="max-w-[14ch] text-statement md:col-span-7">
            {service.title}
          </h3>
          <p className="max-w-[42ch] text-say md:col-span-5 md:pt-2">
            {service.body}
          </p>
        </li>
      ))}
    </ul>
  );
}
