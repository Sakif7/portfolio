import { primaryNav } from "@/lib/nav";

import { HeaderNight } from "./header-night";
import { GardenLink } from "./garden-link";
import { MenuSheet } from "./menu-sheet";
import { SiteLink } from "./site-link";

/**
 * The header, one line of words over whatever is under it: his work on the
 * day side's end, the games and the garden on the night side's. It's there
 * twice, in ink for the day and in ice for the night, and the night copy is a
 * window that follows the page's cut; so as the cut sweeps past a word, the
 * word turns with it.
 */
export function Header() {
  return (
    <header className="site-header">
      <div className="day site-header-pane">
        <Words />
      </div>
      <HeaderNight>
        <Words copy />
      </HeaderNight>
    </header>
  );
}

function Words({ copy = false }: { copy?: boolean }) {
  // The night copy is for the eye and the pointer; it's read and tabbed once.
  const quiet = copy ? { tabIndex: -1 } : {};
  const work = primaryNav.filter((item) => item.href !== "/3d");
  const word = (item: { label: string; href: string }) => (
    <li key={item.href}>
      <SiteLink href={item.href} className="site-header-word" {...quiet}>
        {item.label}
      </SiteLink>
    </li>
  );
  const Bar = copy ? "div" : "nav";
  return (
    <Bar
      {...(copy ? {} : { "aria-label": "Primary" })}
      className="site-header-bar flex items-baseline justify-between px-page"
    >
      <ul className="flex gap-8 max-md:hidden">{work.map(word)}</ul>
      <div className="md:hidden">
        <MenuSheet copy={copy} />
      </div>
      <ul className="flex gap-8 max-md:hidden">
        {word({ label: "3D", href: "/3d" })}
        <li>
          <GardenLink className="site-header-word" {...quiet} />
        </li>
      </ul>
    </Bar>
  );
}
