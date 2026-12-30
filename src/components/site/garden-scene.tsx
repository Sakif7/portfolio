import Image from "next/image";

import gardenPicture from "@/assets/site/garden.webp";
import type { Profile } from "@/lib/content";

import { EnterGarden } from "./enter-garden";
import { SiteLink } from "./site-link";

/**
 * The way to the garden. In the dark there's only the cut; it opens, and the
 * garden is inside: the one place on this site that is warm.
 */
export function GardenNight() {
  return (
    <div className="door">
      <p aria-hidden className="door-word text-name">
        The garden
      </p>
      <div data-slit className="door-slit">
        <Image
          src={gardenPicture}
          alt="Sakif's game self from behind, on a stepping stone in a garden: a pond with a red bridge, a house with lit paper windows, a workshop, and cherry trees in the morning haze"
          fill
          quality={90}
          // Covering a tall box, the picture is as wide as the box is high
          // times 16/9.
          sizes="(max-aspect-ratio: 16/9) 164vh, 100vw"
          className="object-cover tall:object-[81%_50%]"
        />
        <div className="door-words">
          <h2 className="text-name">The garden</h2>
          <p className="mt-5 max-w-[30ch] text-say">
            My home, in 3D. Walk around in it, and find the rest of my work on
            the way.
          </p>
          <EnterGarden className="act mt-4 text-say" />
        </div>
        <span data-slit-red aria-hidden className="door-red" />
      </div>
    </div>
  );
}

/** Behind it, back in the day: who he is, in his own words. */
export function AboutDay({ profile }: { profile: Profile }) {
  const [work, part] = profile.bio;
  // His first sentence is the statement; the rest of it is under it.
  const end = work.indexOf(". ") + 1;
  return (
    <div className="about-day">
      <h2 className="sr-only">About</h2>
      <p className="max-w-[17ch] text-statement">{work.slice(0, end)}</p>
      <div className="about-day-words text-say" data-drift>
        <p>{work.slice(end).trim()}</p>
        <div>
          <p>{part}</p>
          <SiteLink href="/about" className="act mt-4">
            More about me
          </SiteLink>
        </div>
      </div>
    </div>
  );
}
