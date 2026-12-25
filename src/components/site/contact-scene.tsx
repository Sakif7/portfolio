import type { Profile } from "@/lib/content";

import { CutStage } from "./cut-stage";
import { FarewellDay, FarewellNight } from "./farewell";

/** How to reach him: the front page's last screen, standing still. */
export function ContactScene({
  profile,
  level,
}: {
  profile: Profile;
  level: 1 | 2;
}) {
  return (
    <CutStage
      play="still"
      scenes={[
        {
          id: "reach",
          label: "Contact",
          day: <FarewellDay profile={profile} level={level} />,
          night: <FarewellNight profile={profile} />,
        },
      ]}
    />
  );
}
