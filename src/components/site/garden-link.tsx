"use client";

import type { ComponentProps, MouseEvent } from "react";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { useIsPhone } from "@/hooks/use-is-phone";

import { crossOver } from "./cross-over";

const GARDEN = "/garden";

/**
 * The way to the garden. The cut sweeps the page away first; the garden has
 * a document of its own, so this is a plain link under it. It asks for a
 * keyboard and a graphics card: on a phone there's no such door.
 */
export function GardenLink({
  children = "The garden",
  ...props
}: Omit<ComponentProps<"a">, "href">) {
  const phone = useIsPhone();
  const reducedMotion = useReducedMotion();
  if (phone) return null;
  const go = (event: MouseEvent<HTMLAnchorElement>) => {
    // Opening it in a new tab stays the browser's business.
    if (
      reducedMotion ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.button !== 0
    )
      return;
    event.preventDefault();
    const { href } = event.currentTarget;
    crossOver(() => {
      window.location.href = href;
    });
  };
  return (
    <a href={GARDEN} onClick={go} {...props}>
      {children}
    </a>
  );
}
