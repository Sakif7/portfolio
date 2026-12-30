import Image from "next/image";

// Imported, not named by their place in /public: this way their address changes
// with what's in them, and nobody is shown an old one from a cache.
import dayPictureTall from "@/assets/site/front-photo-tall.webp";
import dayPicture from "@/assets/site/front-photo.webp";
import nightDaylight from "@/assets/site/lake-night-day.webp";
import nightRed from "@/assets/site/lake-night-red.webp";
import nightPictureTall from "@/assets/site/lake-night-tall.webp";
import nightPicture from "@/assets/site/lake-night.webp";
import type { Profile } from "@/lib/content";

import { EnterGarden } from "./enter-garden";
import { SiteLink } from "./site-link";

/**
 * The front's day side: his photograph in ice grey, and who he is at work.
 * Both sides carry the whole name in the same place, so the cut runs through
 * it and each half takes its side's colour. What stands under the far half is
 * for whoever pulls the cut that way.
 */
export function FrontDay({ profile }: { profile: Profile }) {
  const [first, last] = profile.name.split(" ");
  return (
    <>
      <div className="front-picture">
        <Image
          src={dayPicture}
          alt={profile.portrait.alt}
          fill
          priority
          quality={90}
          sizes="(max-aspect-ratio: 1/1) 1px, 100vw"
          className="object-cover object-[50%_40%] tall:hidden"
        />
        <Image
          src={dayPictureTall}
          alt={profile.portrait.alt}
          fill
          priority
          quality={90}
          sizes="(max-aspect-ratio: 1/1) 100vw, 1px"
          className="hidden object-cover tall:block"
        />
      </div>
      <FrontCopy
        // One heading for the page, though each word stands at its own side.
        name={
          <h1 className="contents">
            <span className="front-first text-front tall:text-[clamp(4.25rem,19vw,11rem)]">
              {first}
            </span>{" "}
            <span className="front-last text-front tall:text-[clamp(4.25rem,19vw,11rem)]">
              {last}
            </span>
          </h1>
        }
        first={
          <>
            <p>{profile.role}. Founder of Zenhcare and CTO at Spiber Med.</p>
            <SiteLink href="#zenhcare" className="act mt-3">
              See the work
            </SiteLink>
          </>
        }
        last={
          <>
            <p>
              Based in {profile.location}. {profile.availability}
            </p>
            <SiteLink href="/contact" className="act mt-3">
              Get in touch
            </SiteLink>
          </>
        }
      />
    </>
  );
}

/**
 * The front's night side: the same bench by the same lake, and on it the one
 * he plays as, low poly as in the game. He sits as in the photograph and
 * looks at the small machine on his hand where the other looks at his phone.
 * Everything lies where it lies in the photograph, so the cut runs from the
 * one into the other. Three pictures of the same moment, one for each light,
 * added together: the moon's, the daylight that falls on him across the cut,
 * and the red. The stage dims the last two as the cut moves.
 */
export function FrontNight({ profile }: { profile: Profile }) {
  const [first, last] = profile.name.split(" ");
  const sizes = "(max-aspect-ratio: 1/1) 1px, 135vw";
  const light = "mix-blend-plus-lighter tall:hidden";
  return (
    <>
      <div className="front-picture">
        <div className="front-beyond isolate">
          <Image
            src={nightPicture}
            alt="The same bench by the same lake at night. On it, in the same pose, his low poly game character: spiked hair, glasses, a red and black coat and a metal arm. He looks at a small black and red robot standing on his metal hand, the moon behind him"
            fill
            priority
            quality={90}
            sizes={sizes}
            className="tall:hidden"
          />
          <Image
            data-light="day"
            src={nightDaylight}
            alt=""
            fill
            priority
            quality={90}
            sizes={sizes}
            className={light}
            style={{ opacity: 0.82 }}
          />
          <Image
            data-light="red"
            src={nightRed}
            alt=""
            fill
            priority
            quality={90}
            sizes={sizes}
            className={light}
            style={{ opacity: 0.71 }}
          />
        </div>
        <Image
          src={nightPictureTall}
          alt=""
          fill
          priority
          quality={90}
          sizes="(max-aspect-ratio: 1/1) 100vw, 1px"
          className="hidden object-cover tall:block"
        />
      </div>
      <FrontCopy
        name={
          // The heading is on the day side; this is the cut going through it.
          <div aria-hidden className="contents">
            <span className="front-first text-front tall:text-[clamp(4.25rem,19vw,11rem)]">
              {first}
            </span>
            <span className="front-last text-front tall:text-[clamp(4.25rem,19vw,11rem)]">
              {last}
            </span>
          </div>
        }
        first={
          <>
            <p>
              The other me. Blades, a robot and a house by a pond, all made in
              Blender.
            </p>
            <SiteLink href="/3d" className="act mt-3">
              See the models
            </SiteLink>
          </>
        }
        last={
          <>
            <p>After work I make games and model in Blender.</p>
            <EnterGarden className="act mt-3" />
          </>
        }
      />
    </>
  );
}

function FrontCopy({
  name,
  first,
  last,
}: {
  name: React.ReactNode;
  first: React.ReactNode;
  last: React.ReactNode;
}) {
  return (
    <div className="front-copy px-page">
      {name}
      <div className="front-first-copy text-say tall:text-[clamp(0.9375rem,2.6vw,1.5rem)]">
        {first}
      </div>
      <div className="front-last-copy text-say tall:text-[clamp(0.9375rem,2.6vw,1.5rem)]">
        {last}
      </div>
    </div>
  );
}
