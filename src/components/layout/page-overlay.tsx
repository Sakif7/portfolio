"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

import { measure, place, toX } from "@/components/site/cut";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { gsap, useGSAP } from "@/lib/gsap";

/**
 * A page opened from inside the site (a project, about, contact), over the
 * page it was opened from. It comes in behind the cut, which sweeps the old
 * page away; closing sweeps it back, and the page underneath is where it was
 * left. A modal page: it scrolls on its own and closes on Esc, its Close
 * button or the browser's back.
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
  /** The page's own URL; the links that open it point here. */
  href: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const reducedMotion = useReducedMotion();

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

  // Unmounting removes the dialog without closing it, so the browser doesn't
  // hand focus back. It goes to the link that opened this page: the one in an
  // open menu, else the one on the page.
  useEffect(
    () => () => {
      const links = [
        ...document.querySelectorAll<HTMLElement>(`a[href="${href}"]`),
      ];
      const link =
        links.find((el) => el.closest("dialog[open]")) ??
        links.find((el) => el.offsetParent !== null);
      // A frame later, once the router has finished with the page it's back on.
      requestAnimationFrame(() => link?.focus({ preventScroll: true }));
    },
    [href],
  );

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

  useGSAP(() => {
    // Open before it's measured, and before it's painted.
    const root = dialog.current;
    if (!root) return;
    if (!root.open) root.showModal();
    if (!reducedMotion) sweep(root, page.current, line.current, "right", 0.85);
  });

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    const back = () => router.back();
    if (reducedMotion) back();
    else sweep(dialog.current, page.current, line.current, "left", 0.65, back);
  };

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={(event) => {
        // A dialog inside it, such as an opened picture, closes on its own.
        if (event.target !== event.currentTarget) return;
        // Esc: sweep it away first, then go back.
        event.preventDefault();
        close();
      }}
      className="site page-overlay"
    >
      {/* Lenis smooths the page's scroll; this one scrolls natively. */}
      <div ref={page} data-lenis-prevent className="page-overlay-page">
        {children}
      </div>
      <div ref={line} aria-hidden className="cut-line" />
      <button type="button" onClick={close} className="page-overlay-close">
        Close
      </button>
    </dialog>
  );
}

/** Sweeps the cut over the screen with this page behind it, or away again. */
function sweep(
  root: HTMLElement | null,
  page: HTMLElement | null,
  line: HTMLElement | null,
  from: "left" | "right",
  duration: number,
  done?: () => void,
) {
  if (!root || !page || !line) {
    done?.();
    return;
  }
  const to = from === "right" ? "left" : "right";
  const screen = measure(root);
  const at = { x: toX(from, screen) };
  const draw = () => place(at.x, screen, [page], [line]);
  draw();
  gsap.to(at, {
    x: toX(to, screen),
    duration,
    ease: "in-out-quart",
    onUpdate: draw,
    onComplete: () => {
      // Whole again: nothing to clip while it's read.
      if (to === "left") page.style.clipPath = "";
      done?.();
    },
  });
}
