import { useSyncExternalStore } from "react";

const QUERY = "(pointer: coarse) and (max-width: 63.99rem)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/**
 * A small touch screen, which gets the pages and the pictures but not the
 * garden. The server can't know, so it says no and the page corrects itself.
 */
export function useIsPhone(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}
