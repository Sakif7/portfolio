"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

import { InkStroke } from "@/components/ui/ink-stroke";
import { SakuraMark } from "@/components/ui/sakura-mark";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { unlockAudio } from "@/lib/audio";
import { gsap, useGSAP } from "@/lib/gsap";
import * as sfx from "@/lib/sfx";
import { cn } from "@/lib/utils";
import { useGame, type NoWorldReason } from "@/stores/game";

import { cutOpen } from "./cut-open";
import { HeroInk } from "./hero-ink";

const NO_WORLD: Record<NoWorldReason, string> = {
  webgl: "This browser can't run the 3D world.",
  "save-data": "Data saver is on, so the 3D world stays off.",
  gpu: "This device's graphics can't run the 3D world smoothly.",
};

interface LoaderProps {
  /** The name, as the page's h1; rendered on the server. */
  title: ReactNode;
  /** The role and the line under it; rendered on the server. */
  lede: ReactNode;
  /** Where "View my work" goes: the content below the panel. */
  quickViewHref: string;
}

/**
 * The first screen: the name, set large over ink on water, with the role,
 * the line and the actions under it. The sakura above the name fills as the
 * first scene downloads; when the world is ready, "Click to draw" cuts the
 * panel open along its diagonal, through the name, into the 3D world.
 */
export function Loader({ title, lede, quickViewHref }: LoaderProps) {
  const panel = useRef<HTMLElement>(null);
  const bloom = useRef<HTMLDivElement>(null);
  const drawButton = useRef<HTMLButtonElement>(null);
  const phase = useGame((s) => s.phase);
  const noWorld = useGame((s) => s.noWorld);
  const reducedMotion = useReducedMotion();
  const ready = phase === "ready" && !noWorld;
  const loading = !noWorld && phase === "loading";

  // The world's sounds decode while the panel waits, so the draw rings on the
  // click itself.
  useEffect(() => {
    if (ready) void sfx.loadSounds();
  }, [ready]);

  // The sakura blooms with the download: a sweep round from the top petal,
  // easing toward each real value as the bytes arrive in bursts. Written
  // straight to the element, so React doesn't render per chunk.
  useGSAP(
    () => {
      const show = (share: number) => {
        bloom.current?.setAttribute(
          "aria-valuenow",
          String(Math.round(share * 100)),
        );
        gsap.to(bloom.current, {
          "--bloom": `${share * 360}deg`,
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
    "cut-corner px-4 py-3 text-body font-semibold whitespace-nowrap font-stretch-semi-expanded transition-transform duration-(--duration-fast) ease-out-expo active:scale-[0.97] min-[380px]:px-5 sm:px-6";
  // The main action in the cut's red, paper on ember.
  const primary = cn(
    action,
    "text-paper [--cut-fill:var(--color-ember)] [--cut-line:var(--color-ember)] hover:[--cut-fill:color-mix(in_oklch,var(--color-ember),var(--color-energy)_35%)]",
  );
  const secondary = cn(
    action,
    "text-paper [--cut-fill:var(--color-deep)] [--cut-line:color-mix(in_oklch,var(--color-paper),transparent_45%)] hover:[--cut-line:var(--color-paper)]",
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
      <HeroInk />
      {/* A red ensō from Sakif's brush sheet, painting itself round as the
          page opens (in CSS, so it runs from the first paint): a brushed sun
          behind the name. */}
      <InkStroke
        stroke="enso"
        sweep
        className="pointer-events-none absolute top-[max(4rem,8cqh)] -right-[12cqw] aspect-square w-[min(92cqw,60cqh)] animate-ink-draw text-ember opacity-90 motion-reduce:animate-none md:top-[6cqh] md:right-[4cqw] md:w-[min(46cqw,70cqh)]"
        style={{ "--from": "125deg" } as CSSProperties}
      />

      <div className="relative mx-auto flex h-full max-w-content flex-col justify-end px-page pt-24 pb-[max(2.5rem,9cqh)]">
        {/* The emblem, which fills as the world downloads. Without a world
            there's nothing to wait for: it's simply whole. */}
        <div
          ref={bloom}
          {...(noWorld
            ? { "aria-hidden": true }
            : {
                role: "progressbar",
                "aria-label": "Loading the world",
                "aria-valuemin": 0,
                "aria-valuemax": 100,
                "aria-valuenow": 0,
              })}
          className="relative size-12 sm:size-16"
          style={{ "--bloom": noWorld ? "360deg" : "0deg" } as CSSProperties}
        >
          <SakuraMark className="absolute inset-0 size-full opacity-25" />
          <SakuraMark className="absolute inset-0 size-full [mask-image:conic-gradient(#000_var(--bloom),transparent_0)]" />
        </div>

        <div className="mt-[max(1.25rem,3.5cqh)]">{title}</div>

        <div className="mt-[max(1.75rem,5cqh)] grid gap-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-end md:gap-gutter">
          {lede}
          {/* As tall as the buttons whatever happens, so nothing moves when
              the world turns out to be missing or arrives. */}
          <div className="flex min-h-12 flex-wrap items-center gap-3 sm:gap-4">
            {noWorld ? null : phase === "failed" ? (
              <button
                type="button"
                onClick={() => window.location.reload()}
                className={primary}
              >
                Reload
              </button>
            ) : (
              // The note and the button share a cell: the note waits where
              // the button will appear.
              <span className="grid">
                <button
                  ref={drawButton}
                  type="button"
                  onClick={draw}
                  disabled={!ready}
                  className={cn(
                    primary,
                    "[grid-area:1/1]",
                    !ready && "invisible",
                  )}
                >
                  Click to draw
                </button>
                {loading ? (
                  <span
                    aria-hidden
                    className="self-center text-meta text-muted [grid-area:1/1]"
                  >
                    Loading the world
                  </span>
                ) : null}
              </span>
            )}
            <a href={quickViewHref} className={secondary}>
              View my work
            </a>
          </div>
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
