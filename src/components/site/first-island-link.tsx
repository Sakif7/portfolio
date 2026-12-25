"use client";

import { useIsPhone } from "@/hooks/use-is-phone";
import { useGame } from "@/stores/game";

/**
 * A way back to the first island while the new one is being built. It loads
 * on asking, and says how far it is.
 */
export function FirstIslandLink() {
  const phone = useIsPhone();
  const wanted = useGame((s) => s.wanted);
  const phase = useGame((s) => s.phase);
  const share = useGame((s) => Math.round(s.progress * 100));
  const noWorld = useGame((s) => s.noWorld);
  if (phone) return null;
  if (noWorld || phase === "failed")
    return <p>The first island can’t open here.</p>;
  return (
    <button
      type="button"
      disabled={wanted}
      onClick={() => useGame.getState().want()}
      className="link cursor-pointer text-fore tabular-nums disabled:cursor-default"
    >
      {wanted
        ? `Opening the first island, ${share}%`
        : "Visit the first island"}
    </button>
  );
}
