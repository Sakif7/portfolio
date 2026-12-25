"use client";

import { useRef } from "react";

import { primaryNav } from "@/lib/nav";

import { SiteLink } from "./site-link";

/**
 * The menu on a phone: the night side over the whole screen, with the pages
 * set large. A real dialog, so Escape, the back gesture's focus and the page
 * behind it behave.
 */
export function MenuSheet({ copy = false }: { copy?: boolean }) {
  const sheet = useRef<HTMLDialogElement>(null);
  const open = () => {
    // Both copies of the header's word open the same sheet, the first one's.
    document
      .querySelector<HTMLDialogElement>("dialog[data-menu-sheet]")
      ?.showModal();
  };
  return (
    <>
      <button
        type="button"
        onClick={open}
        tabIndex={copy ? -1 : undefined}
        aria-haspopup="dialog"
        className="site-header-word -m-3 p-3"
      >
        Menu
      </button>
      {copy ? null : (
        <dialog
          ref={sheet}
          data-menu-sheet
          aria-label="Menu"
          className="menu-sheet night"
          onClick={(event) => {
            if ((event.target as HTMLElement).closest("a, [data-close]"))
              sheet.current?.close();
          }}
        >
          <div className="flex h-full flex-col justify-between px-page pt-7 pb-10">
            <button
              type="button"
              data-close
              className="site-header-word -m-3 self-start p-3"
            >
              Close
            </button>
            <ul className="grid gap-2">
              {primaryNav.map((item) => (
                <li key={item.href}>
                  <SiteLink href={item.href} className="text-statement">
                    {item.label}
                  </SiteLink>
                </li>
              ))}
            </ul>
          </div>
        </dialog>
      )}
    </>
  );
}
