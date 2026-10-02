"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

import { focusWorld } from "@/components/hud/input-layer";
import { useWipe, WIPE_CLIP } from "@/hooks/use-wipe";
import * as sfx from "@/lib/sfx";
import { useGame } from "@/stores/game";

/**
 * A page opened from inside the site (a case study, the character sheet),
 * over the paused world or the page. A modal panel: it opens with the cut's
 * diagonal wipe, scrolls on its own, and closes on Esc, its Close button or
 * the browser's back, returning to where the player was.
 */
export function PageOverlay({
  title,
  documentTitle,
  href,
  children,
}: {
  title: string;
  /** The tab's title while it's open, as its own page has it. */
  documentTitle: string;
  /** The case study's own URL; the links that open it point here. */
  href: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const wipeOut = useWipe(panel);

  // The server sends this route's title, but the client keeps the head of
  // the page underneath, which didn't change. So the tab, the history list
  // and the route announcer would all still name the home page.
  useEffect(() => {
    const previous = document.title;
    document.title = documentTitle;
    return () => {
      document.title = previous;
    };
  }, [documentTitle]);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    sfx.uiOpen();
    useGame.getState().setOverlay(true);
    return () => {
      useGame.getState().setOverlay(false);
      // Unmounting removes the dialog without closing it, so the browser
      // doesn't hand focus back. It goes to the link that opened this page:
      // the one in an open board or menu, else the one on the page. Opened
      // by a key in the world (C), there's no link, so the world gets it.
      const links = [
        ...document.querySelectorAll<HTMLElement>(`a[href="${href}"]`),
      ];
      const link =
        links.find((el) => el.closest("dialog[open]")) ??
        links.find((el) => el.offsetParent !== null);
      if (link) link.focus({ preventScroll: true });
      else focusWorld();
    };
  }, [href]);

  // Back to a history entry Next didn't make (a plain #anchor link) brings
  // the URL back but not the page, and the overlay would stay. Send the
  // router there properly; the slot's home page then closes it.
  useEffect(() => {
    const onPop = (event: PopStateEvent) => {
      if (event.state !== null) return;
      const { pathname, search, hash } = window.location;
      router.replace(`${pathname}${search}${hash}`, { scroll: false });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [router]);

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    sfx.uiClose();
    wipeOut(() => router.back());
  };

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(event) => {
        // Esc: wipe out first, then go back.
        event.preventDefault();
        close();
      }}
      // Lenis smooths the page's scroll; the panel scrolls natively.
      data-lenis-prevent
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none [scrollbar-color:var(--color-raised)_transparent] overflow-y-auto overscroll-contain bg-transparent p-0 text-paper backdrop:bg-deep/75 backdrop:backdrop-blur-[3px] md:p-8"
    >
      <div
        ref={panel}
        style={{ clipPath: WIPE_CLIP }}
        className="cut-corner mx-auto min-h-full w-full max-w-[76rem] px-page pt-6 pb-16 [--cut-fill:var(--color-dusk)] [--cut:12px] md:min-h-0 md:px-14 md:pb-20"
      >
        <div className="pointer-events-none sticky top-6 z-10 flex justify-end">
          <button
            type="button"
            onClick={close}
            className="cut-corner pointer-events-auto px-4 py-2.5 text-meta text-paper hover:[--cut-line:var(--color-muted)]"
          >
            Close
          </button>
        </div>
        <div className="-mt-6 md:-mt-2">{children}</div>
      </div>
    </dialog>
  );
}
