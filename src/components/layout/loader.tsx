"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { SakuraMark } from "@/components/ui/sakura-mark";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { unlockAudio } from "@/lib/audio";
import { gsap, useGSAP } from "@/lib/gsap";
import * as sfx from "@/lib/sfx";
import { cn } from "@/lib/utils";
import { useGame, type NoWorldReason } from "@/stores/game";

import { cutOpen } from "./cut-open";
import { HeroArt } from "./hero-art";

const NO_WORLD: Record<NoWorldReason, string> = {
  webgl: "This browser can't run the 3D world.",
  "save-data": "Data saver is on, so the 3D world stays off.",
  gpu: "This device's graphics can't run the 3D world smoothly.",
};

interface LoaderProps {
  /** The name, as the page's h1; rendered on the server. */
  title: ReactNode;
  /** The hero line; rendered on the server. */
  lede: ReactNode;
  /** Where "Quick view" goes: the content below the panel. */
  quickViewHref: string;
}

/**
 * The first screen: the painted title, alive, with the name, the hero line
 * and the actions centred in its sky. A hairline along the panel's diagonal
 * fills as the first scene downloads; when the world is ready, "Click to
 * draw" cuts the panel open along that line, out of the painting and into
 * the 3D world. The diagonal crosses the name's last letters, as the cut
 * crosses it in the painting it came from.
 */
export function Loader({ title, lede, quickViewHref }: LoaderProps) {
  const panel = useRef<HTMLElement>(null);
  const fill = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const drawButton = useRef<HTMLButtonElement>(null);
  const phase = useGame((s) => s.phase);
  const noWorld = useGame((s) => s.noWorld);
  const reducedMotion = useReducedMotion();
  const ready = phase === "ready" && !noWorld;

  // The world's sounds decode while the panel waits, so the draw rings on the
  // click itself.
  useEffect(() => {
    if (ready) void sfx.loadSounds();
  }, [ready]);

  // Progress arrives in bursts; the fill eases toward each real value. It's
  // written straight to the element so React doesn't render per chunk.
  useGSAP(
    () => {
      const show = (share: number) => {
        bar.current?.setAttribute(
          "aria-valuenow",
          String(Math.round(share * 100)),
        );
        gsap.to(fill.current, {
          scaleX: share,
          duration: reducedMotion ? 0 : 0.4,
          ease: "power1.out",
          overwrite: true,
        });
      };
      show(useGame.getState().progress);
      return useGame.subscribe((state, previous) => {
        if (state.progress !== previous.progress) show(state.progress);
      });
    },
    { scope: panel, dependencies: [reducedMotion] },
  );

  // "Click to draw" materializes once: fade, rise and come into focus.
  useGSAP(
    () => {
      if (!ready || reducedMotion) return;
      gsap.fromTo(
        drawButton.current,
        { opacity: 0, y: 8, filter: "blur(4px)" },
        {
          opacity: 1,
          y: 0,
          filter: "blur(0px)",
          duration: 0.45,
          ease: "out-expo",
        },
      );
    },
    { scope: panel, dependencies: [ready, reducedMotion] },
  );

  const draw = () => {
    const element = panel.current;
    if (!element || useGame.getState().phase !== "ready") return;
    unlockAudio();
    // The blade's ring as the panel splits; he sheathes it a moment later.
    sfx.draw();
    cutOpen(element, {
      reducedMotion,
      onOpen: () => useGame.getState().setPhase("cutting"),
      onDone: () => useGame.getState().setPhase("playing"),
    });
  };

  const action =
    // (Tighter on the narrowest phones, so the pair keeps inside the page's gutter.)
    "cut-corner px-3 py-3 text-meta font-semibold tracking-[0.12em] whitespace-nowrap uppercase transition-transform duration-(--duration-fast) ease-out-expo active:scale-[0.97] min-[380px]:px-4 min-[380px]:tracking-[0.18em] sm:px-6";
  // Paper on the painting's dusk, and a quiet outline beside it.
  const primary = cn(
    action,
    "text-deep [--cut-fill:var(--color-paper)] [--cut-line:var(--color-paper)] hover:[--cut-fill:color-mix(in_oklch,var(--color-paper),var(--color-amber)_18%)]",
  );
  const secondary = cn(
    action,
    "text-paper [--cut-fill:color-mix(in_oklch,var(--color-deep),transparent_40%)] [--cut-line:color-mix(in_oklch,var(--color-paper),transparent_45%)] hover:[--cut-line:var(--color-paper)]",
  );

  const status = noWorld
    ? NO_WORLD[noWorld]
    : phase === "failed"
      ? "The 3D world didn't finish loading. Reload the page to try again."
      : "";

  return (
    <section
      ref={panel}
      className="[container-type:size] relative isolate h-svh min-h-[34rem] overflow-hidden bg-deep"
    >
      <HeroArt />
      {/* A soft dusk behind the name and the line, so they hold over the
          painting's busy parts (the maple's leaves, on phones). */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_75%_42%_at_50%_24%,color-mix(in_oklch,var(--color-deep),transparent_30%),transparent)]"
      />
      {noWorld ? null : (
        <div
          ref={bar}
          role="progressbar"
          aria-label="Loading the world"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={0}
          // The panel's diagonal, from the bottom-left corner to the top-right.
          className="pointer-events-none absolute bottom-0 left-0 h-px w-[hypot(100cqw,100cqh)] origin-left rotate-[atan2(-100cqh,100cqw)]"
        >
          <div className="absolute inset-0 bg-edge opacity-40" />
          {/* An inline transform, not Tailwind's scale-x-0: that sets the
              separate `scale` property, which would multiply with GSAP's. */}
          <div
            ref={fill}
            className="absolute inset-0 origin-left bg-paper"
            style={{ transform: "scaleX(0)" }}
          />
        </div>
      )}

      <div className="relative mx-auto flex h-full max-w-content flex-col items-center px-page pt-[max(3rem,9cqh)] text-center sm:pt-[max(3.5rem,14cqh)]">
        <SakuraMark className="mb-[max(0.75rem,2.5cqh)] size-9 sm:size-11" />
        {title}
        <div className="mt-[max(0.75rem,2.5cqh)]">{lede}</div>
        {/* As tall as the buttons with or without the first, so nothing
            moves when the device turns out to have no world. */}
        <div className="mt-[max(1.5rem,5cqh)] flex min-h-12 items-center justify-center gap-3 sm:gap-4">
          {noWorld ? null : phase === "failed" ? (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className={primary}
            >
              Reload
            </button>
          ) : (
            <button
              ref={drawButton}
              type="button"
              onClick={draw}
              disabled={!ready}
              // Holds its place while loading, so nothing shifts when it appears.
              className={cn(primary, !ready && "invisible")}
            >
              Click to draw
            </button>
          )}
          <a href={quickViewHref} className={secondary}>
            Quick view
          </a>
        </div>

        <p
          aria-live="polite"
          className="mt-4 min-h-[1lh] max-w-[46ch] text-meta text-paper/80"
        >
          {status}
          {ready ? <span className="sr-only">The world is ready.</span> : null}
        </p>
      </div>
    </section>
  );
}
