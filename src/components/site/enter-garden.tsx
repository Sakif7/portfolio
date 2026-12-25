"use client";

import { useIsPhone } from "@/hooks/use-is-phone";

import { GardenLink } from "./garden-link";

/** The front's call to the garden, or on a phone, where to find it. */
export function EnterGarden({ className }: { className?: string }) {
  const phone = useIsPhone();
  if (phone)
    return (
      <p className="mt-2 text-small text-soft">
        The garden opens on a computer.
      </p>
    );
  return <GardenLink className={className}>Enter the garden</GardenLink>;
}
