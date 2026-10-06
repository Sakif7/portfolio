"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react";

import { ContactDetails } from "@/components/contact/contact-details";
import { ModelList } from "@/components/models/model-list";
import { InkStroke } from "@/components/ui/ink-stroke";
import { Keycap } from "@/components/ui/keycap";
import { SakuraMark } from "@/components/ui/sakura-mark";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { WIPE_CLIP } from "@/hooks/use-wipe";
import { isMuted, onMuteChange } from "@/lib/audio";
import type { Profile } from "@/lib/content";
import { span } from "@/lib/dates";
import { gsap, useGSAP } from "@/lib/gsap";
import * as sfx from "@/lib/sfx";
import { cn } from "@/lib/utils";
import { useGame } from "@/stores/game";

import type { Model, Quest, SideQuest } from "./content";
import { WorkList } from "./work-list";

/** An action, and the keys for it (any one of them) or what to do. */
interface Control {
  action: string;
  keys?: string[];
  then?: string;
}

const KEYBOARD_CONTROLS: Control[] = [
  { action: "Move", keys: ["W", "A", "S", "D"], then: "or the arrow keys" },
  { action: "Walk somewhere", then: "Click the ground" },
  { action: "Sprint", keys: ["Shift"] },
  { action: "Jump", keys: ["Space"] },
  { action: "Cut", keys: ["F"] },
  { action: "Interact", keys: ["E"] },
  { action: "Character sheet", keys: ["C"] },
  { action: "3D work", keys: ["I"] },
  { action: "Turn the camera", then: "Drag with the right mouse button" },
  { action: "Zoom", then: "Scroll" },
  { action: "Sound on or off", keys: ["L"] },
  { action: "Menu", keys: ["Esc"], then: "or M" },
];

const TOUCH_CONTROLS: Control[] = [
  { action: "Move", then: "Drag on the left half" },
  { action: "Sprint", then: "Push the stick to its edge" },
  { action: "Walk somewhere", then: "Tap the ground" },
  { action: "Cut", then: "Tap Cut" },
  { action: "Turn the camera", then: "Drag on the right half" },
  { action: "Zoom", then: "Pinch" },
];

const TABS = ["Work", "About", "3D", "Contact", "Controls"] as const;
type Tab = (typeof TABS)[number];

/**
 * The pause menu, which holds the whole site: the work, the bio, the 3D
 * models, the ways to get in touch and the controls, plus Resume, Sound and
 * the quick view. A tall sheet of washi over the world, which blurs behind
 * it; an ink-wash landscape fades in under the tabs' content, above the
 * buttons.
 */
export function Menu({
  open,
  touch,
  profile,
  quests,
  sideQuests,
  models,
  onClose,
}: {
  open: boolean;
  touch: boolean;
  profile: Profile;
  quests: Quest[];
  sideQuests: SideQuest[];
  models: Model[];
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const titleId = useId();
  const tabsId = useId();
  const [tab, setTab] = useState<Tab>("Work");
  const tabRefs = useRef(new Map<Tab, HTMLButtonElement>());
  const muted = useSyncExternalStore(onMuteChange, isMuted, () => false);

  // Each time it opens, the sheet opens along the diagonal, as panels do.
  useGSAP(
    () => {
      if (!open || reducedMotion) return;
      gsap.fromTo(
        sheet.current,
        { "--wipe": "0%" },
        { "--wipe": "100%", duration: 0.36, ease: "out-expo" },
      );
    },
    { scope: sheet, dependencies: [open, reducedMotion] },
  );

  const choose = (next: Tab) => {
    if (next !== tab) sfx.uiTick();
    setTab(next);
  };

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      element.showModal();
      // Start on the open tab, by the content, rather than on the Sound
      // toggle that a stray Space would flip.
      element
        .querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
        ?.focus();
    }
    if (!open && element.open) element.close();
  }, [open]);

  const toQuickView = () => {
    onClose();
    useGame.getState().setPhase("ready");
    // The page is back once React has rendered it.
    requestAnimationFrame(() =>
      document.getElementById("work")?.scrollIntoView({ block: "start" }),
    );
  };

  // Arrow keys, Home and End move between tabs, and select as they go.
  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const index = TABS.indexOf(tab);
    const next =
      event.key === "ArrowRight"
        ? (index + 1) % TABS.length
        : event.key === "ArrowLeft"
          ? (index - 1 + TABS.length) % TABS.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? TABS.length - 1
              : null;
    if (next === null) return;
    event.preventDefault();
    choose(TABS[next]);
    tabRefs.current.get(TABS[next])?.focus();
  };

  return (
    // The sheet sits on an inner wrapper: washi sets position: relative,
    // which would pull a modal dialog out of its centred place.
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-auto max-h-[min(48rem,calc(100dvh-2rem))] w-[min(40rem,calc(100%-2*var(--spacing-page)))] max-w-none overflow-visible border-0 bg-transparent p-0 text-paper backdrop:bg-deep/45 backdrop:backdrop-blur-[3px]"
    >
      {/* A fixed height, so switching tabs never moves the header. */}
      <div
        ref={sheet}
        style={{ clipPath: WIPE_CLIP }}
        className="washi flex h-[min(48rem,calc(100dvh-2rem))] flex-col px-5 pt-6 pb-6 [--cut:18px] sm:px-6 md:px-9 md:pt-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
          <h2
            id={titleId}
            className="flex items-center gap-2.5 font-display text-meta font-semibold tracking-[0.32em] uppercase"
          >
            <SakuraMark className="size-5 shrink-0" />
            Menu
          </h2>
          <button
            type="button"
            onClick={toQuickView}
            className="link-underline text-meta font-medium whitespace-nowrap"
          >
            Exit to the site
          </button>
        </div>

        <div className="mt-5 shrink-0 border-b border-raised">
          {/* Pulled out by the tabs' padding, so their words line up with
              the content and their focus rings have room. On a phone the
              five tabs sit closer, to fit across a 360 px screen. */}
          <div
            role="tablist"
            aria-label="Sections"
            className="-mx-1 flex [scrollbar-width:none] overflow-x-auto overflow-y-hidden sm:-mx-2 sm:gap-x-5"
          >
            {TABS.map((name) => (
              <button
                key={name}
                ref={(element) => {
                  if (element) tabRefs.current.set(name, element);
                }}
                type="button"
                role="tab"
                id={`${tabsId}-${name}`}
                aria-selected={tab === name}
                aria-controls={`${tabsId}-${name}-panel`}
                tabIndex={tab === name ? 0 : -1}
                onClick={() => choose(name)}
                onKeyDown={onTabKey}
                className={cn(
                  // An inset focus ring: the row scrolls sideways and would clip one outside.
                  "relative shrink-0 px-1 pt-2 pb-3.5 font-display text-body transition-colors duration-(--duration-fast) focus-visible:outline-offset-[-2px] sm:px-2",
                  tab === name
                    ? "font-semibold"
                    : "text-muted hover:text-paper",
                )}
              >
                {name}
                {/* The selected tab's underline: a stroke of the brush. */}
                {tab === name ? (
                  <InkStroke
                    stroke="sweep"
                    className="absolute inset-x-0 -bottom-px h-1.5 text-ink"
                  />
                ) : null}
              </button>
            ))}
          </div>
        </div>

        <div
          role="tabpanel"
          id={`${tabsId}-${tab}-panel`}
          aria-labelledby={`${tabsId}-${tab}`}
          tabIndex={0}
          data-lenis-prevent
          // Positioned, so screen-reader text in it scrolls with it.
          className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain pt-6 pb-4 focus-visible:outline-offset-[-2px]"
        >
          {tab === "Work" ? (
            <WorkList quests={quests} sideQuests={sideQuests} />
          ) : null}
          {tab === "About" ? <About profile={profile} /> : null}
          {tab === "3D" ? <Models models={models} /> : null}
          {tab === "Contact" ? <ContactDetails profile={profile} /> : null}
          {tab === "Controls" ? <Controls touch={touch} /> : null}
        </div>

        <div className="relative shrink-0 pt-2">
          {/* The landscape, below the list, its misty foot under the
              buttons; left out where the screen is too short to spare it. */}
          <div className="-mx-5 flex justify-center overflow-hidden sm:-mx-6 md:-mx-9 [@media(max-height:44rem)]:hidden">
            <Image
              src="/images/ui/landscape.webp"
              alt=""
              width={960}
              height={312}
              className="pointer-events-none h-[clamp(7rem,19dvh,11rem)] w-auto max-w-none object-contain opacity-85 select-none"
            />
          </div>
          <div className="absolute inset-x-0 bottom-0 flex gap-3 [@media(max-height:44rem)]:static">
            <button
              type="button"
              onClick={onClose}
              className="cut-corner flex-1 px-6 py-3 font-display text-body font-semibold text-washi [--cut-fill:var(--color-ink)] [--cut-line:var(--color-ink)] hover:[--cut-fill:color-mix(in_oklch,var(--color-ink),var(--color-washi)_14%)] active:scale-[0.98]"
            >
              Resume
            </button>
            <button
              type="button"
              aria-pressed={!muted}
              onClick={sfx.toggleSound}
              className="cut-corner flex-1 px-6 py-3 font-display text-body font-semibold [--cut-fill:var(--color-washi)] [--cut-line:var(--color-ink)] active:scale-[0.98]"
            >
              Sound
              <span aria-hidden className="ml-2 font-sans text-meta text-muted">
                {muted ? "off" : "on"}
              </span>
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}

function About({ profile }: { profile: Profile }) {
  return (
    <div className="grid gap-10">
      <div className="grid max-w-prose gap-4">
        {profile.bio.map((paragraph) => (
          <p key={paragraph.slice(0, 32)}>{paragraph}</p>
        ))}
        <p className="text-muted">{profile.availability}</p>
      </div>
      <section className="grid gap-4">
        <h3 className="font-display text-lead font-bold">Experience</h3>
        <ul className="grid gap-4">
          {profile.experience.map((job) => (
            <li key={`${job.organization}-${job.start}`} className="grid gap-1">
              <p>
                <span className="font-semibold">{job.role}</span>,{" "}
                {job.organization}
              </p>
              <p className="text-meta text-muted">
                {span(job.start, job.end)}, {job.location}
              </p>
            </li>
          ))}
        </ul>
      </section>
      <section className="grid gap-4">
        <h3 className="font-display text-lead font-bold">Education</h3>
        <ul className="grid gap-4">
          {profile.education.map((school) => (
            <li key={school.degree} className="grid gap-1">
              <p>
                <span className="font-semibold">{school.degree}</span>
                {school.note ? `, ${school.note}` : null}
              </p>
              <p className="text-meta text-muted">
                {school.institution}, {span(school.start, school.end)}
              </p>
            </li>
          ))}
        </ul>
      </section>
      <section className="grid gap-4">
        <h3 className="font-display text-lead font-bold">Award</h3>
        <ul className="grid gap-4">
          {profile.awards.map((award) => (
            <li key={award.title} className="grid gap-1">
              <p>
                {award.url ? (
                  <a
                    href={award.url}
                    target="_blank"
                    rel="noreferrer"
                    className="link-underline font-semibold"
                  >
                    {award.title}
                  </a>
                ) : (
                  <span className="font-semibold">{award.title}</span>
                )}
              </p>
              <p className="text-meta text-muted">
                {award.year}
                {award.detail ? `, ${award.detail}` : null}
              </p>
            </li>
          ))}
        </ul>
      </section>
      <p className="flex flex-wrap gap-x-6 gap-y-2">
        <Link
          href="/about"
          scroll={false}
          className="link-underline font-medium text-paper"
        >
          Open the character sheet
        </Link>
        <a
          href={profile.resume.src}
          download
          className="link-underline text-paper"
        >
          {profile.resume.label}
        </a>
      </p>
    </div>
  );
}

function Models({ models }: { models: Model[] }) {
  return (
    <div className="grid gap-8">
      <ModelList models={models} headingLevel={3} layout="rows" />
      <p>
        <Link
          href="/3d"
          scroll={false}
          className="link-underline font-medium text-paper"
        >
          Open the 3D page
        </Link>
      </p>
    </div>
  );
}

function Controls({ touch }: { touch: boolean }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] items-center gap-x-8 gap-y-3 text-meta">
      {(touch ? TOUCH_CONTROLS : KEYBOARD_CONTROLS).map(
        ({ action, keys, then }) => (
          <div key={action} className="contents">
            <dt className="text-muted">{action}</dt>
            <dd className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {keys ? (
                <span className="flex gap-1">
                  {keys.map((key) => (
                    <Keycap key={key}>{key}</Keycap>
                  ))}
                </span>
              ) : null}
              {then}
            </dd>
          </div>
        ),
      )}
    </dl>
  );
}
