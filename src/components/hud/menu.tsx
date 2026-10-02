"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react";

import { isMuted, onMuteChange } from "@/lib/audio";
import type { Profile } from "@/lib/content";
import * as sfx from "@/lib/sfx";
import { cn } from "@/lib/utils";
import { useGame } from "@/stores/game";

import type { Quest, SideQuest } from "./content";
import { QuestList } from "./quest-list";
import { SideQuestList } from "./side-quest-list";

const KEYBOARD_CONTROLS = [
  ["Move", "WASD or the arrow keys"],
  ["Walk somewhere", "Click the ground"],
  ["Sprint", "Shift"],
  ["Jump", "Space"],
  ["Cut", "F"],
  ["Interact", "E"],
  ["Turn the camera", "Drag with the right mouse button"],
  ["Zoom", "Scroll"],
  ["Sound on or off", "L"],
  ["Menu", "Esc or M"],
] as const;

const TOUCH_CONTROLS = [
  ["Move", "Drag on the left half"],
  ["Sprint", "Push the stick to its edge"],
  ["Walk somewhere", "Tap the ground"],
  ["Cut", "Tap Cut"],
  ["Turn the camera", "Drag on the right half"],
  ["Zoom", "Pinch"],
] as const;

const TABS = ["Work", "About", "Contact", "Controls"] as const;
type Tab = (typeof TABS)[number];

/**
 * The pause menu, which holds the whole site: the work, the bio, the ways to
 * get in touch and the controls, plus Resume and the quick view.
 */
export function Menu({
  open,
  touch,
  profile,
  quests,
  sideQuests,
  onClose,
}: {
  open: boolean;
  touch: boolean;
  profile: Profile;
  quests: Quest[];
  sideQuests: SideQuest[];
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const tabsId = useId();
  const [tab, setTab] = useState<Tab>("Work");
  const tabRefs = useRef(new Map<Tab, HTMLButtonElement>());
  const muted = useSyncExternalStore(onMuteChange, isMuted, () => false);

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
    // The cut shape sits on an inner wrapper: cut-corner sets position:
    // relative, which would pull a modal dialog out of its centred place.
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-auto max-h-[min(46rem,calc(100dvh-2rem))] w-[min(42rem,calc(100%-2*var(--spacing-page)))] max-w-none border-0 bg-transparent p-0 text-paper backdrop:bg-deep/60"
    >
      {/* A fixed height, so switching tabs never moves the header. */}
      <div className="cut-corner flex h-[min(46rem,calc(100dvh-2rem))] flex-col p-6 [--cut-fill:var(--color-dusk)] [--cut:12px] md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
          <h2
            id={titleId}
            className="font-display text-heading font-stretch-110%"
          >
            Menu
          </h2>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <button
              type="button"
              aria-pressed={!muted}
              onClick={sfx.toggleSound}
              className="link-underline whitespace-nowrap text-paper"
            >
              Sound
              <span aria-hidden className="ml-2 text-muted">
                {muted ? "off" : "on"}
              </span>
            </button>
            <button
              type="button"
              onClick={toQuickView}
              className="link-underline whitespace-nowrap text-paper"
            >
              Quick view
            </button>
            <button
              type="button"
              onClick={onClose}
              className="cut-corner px-5 py-3 font-medium text-paper hover:[--cut-line:var(--color-muted)]"
            >
              Resume
            </button>
          </div>
        </div>

        <div className="mt-6 shrink-0 border-b border-raised">
          {/* Pulled out by the tabs' padding, so their words line up with
              the content and their focus rings have room. */}
          <div
            role="tablist"
            aria-label="Sections"
            className="-mx-2 flex [scrollbar-width:none] gap-x-1 overflow-x-auto overflow-y-hidden sm:gap-x-4"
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
                  "relative shrink-0 px-2 pt-2 pb-3 text-meta transition-colors duration-(--duration-fast) focus-visible:outline-offset-[-2px]",
                  // The selected tab's underline, as wide as its word.
                  tab === name
                    ? "text-paper after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:bg-amber"
                    : "text-muted hover:text-paper",
                )}
              >
                {name}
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
          className="relative min-h-0 [scrollbar-color:var(--color-raised)_transparent] overflow-y-auto overscroll-contain pt-6 focus-visible:outline-offset-[-2px]"
        >
          {tab === "Work" ? (
            <Work quests={quests} sideQuests={sideQuests} />
          ) : null}
          {tab === "About" ? <About profile={profile} /> : null}
          {tab === "Contact" ? <Contact profile={profile} /> : null}
          {tab === "Controls" ? <Controls touch={touch} /> : null}
        </div>
      </div>
    </dialog>
  );
}

/** The main quests, then everything else, by kind of work. */
function Work({
  quests,
  sideQuests,
}: {
  quests: Quest[];
  sideQuests: SideQuest[];
}) {
  return (
    <div className="grid gap-12">
      <QuestList quests={quests} />
      {sideQuests.length > 0 ? (
        <section className="grid gap-6 border-t border-raised pt-8">
          <h3 className="font-display text-lead font-bold font-stretch-110%">
            Everything else
          </h3>
          <SideQuestList quests={sideQuests} headingLevel={4} labels />
        </section>
      ) : null}
    </div>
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
        <h3 className="font-display text-lead font-bold font-stretch-110%">
          Experience
        </h3>
        <ul className="grid gap-4">
          {profile.experience.map((job) => (
            <li key={`${job.organization}-${job.start}`} className="grid gap-1">
              <p>
                <span className="font-semibold">{job.role}</span>,{" "}
                {job.organization}
              </p>
              <p className="text-meta text-muted">
                {job.end
                  ? `${month(job.start)} to ${month(job.end)}`
                  : `Since ${month(job.start)}`}
                , {job.location}
              </p>
            </li>
          ))}
        </ul>
      </section>
      <section className="grid gap-4">
        <h3 className="font-display text-lead font-bold font-stretch-110%">
          Education
        </h3>
        <ul className="grid gap-4">
          {profile.education.map((school) => (
            <li key={school.degree} className="grid gap-1">
              <p>
                <span className="font-semibold">{school.degree}</span>
                {school.note ? `, ${school.note}` : null}
              </p>
              <p className="text-meta text-muted">
                {school.institution}, {month(school.start)} to{" "}
                {month(school.end)}
              </p>
            </li>
          ))}
        </ul>
      </section>
      <section className="grid gap-4">
        <h3 className="font-display text-lead font-bold font-stretch-110%">
          Award
        </h3>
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
      <a
        href={profile.resume.src}
        download
        className="justify-self-start link-underline font-medium text-paper"
      >
        {profile.resume.label}
      </a>
    </div>
  );
}

function Contact({ profile }: { profile: Profile }) {
  return (
    <div className="grid gap-6">
      <a
        href={`mailto:${profile.email}`}
        className="justify-self-start link-underline font-display text-lead font-bold break-words"
      >
        {/* If it ever has to wrap, it wraps after the @. */}
        {profile.email.split("@").map((part, i) => (
          <span key={part}>
            {i > 0 ? (
              <>
                @<wbr />
              </>
            ) : null}
            {part}
          </span>
        ))}
      </a>
      <ul className="grid gap-2">
        {profile.phones.map((phone) => (
          <li key={phone.tel}>
            <a
              href={`tel:${phone.tel}`}
              className="link-underline tabular-nums"
            >
              {phone.display}
            </a>{" "}
            <span className="text-muted">({phone.label})</span>
          </li>
        ))}
      </ul>
      <ul className="flex flex-wrap gap-x-8 gap-y-2">
        {profile.socials.map((social) => (
          <li key={social.url}>
            <a
              href={social.url}
              target="_blank"
              rel="noreferrer"
              className="link-underline"
            >
              {social.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Controls({ touch }: { touch: boolean }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-meta">
      {(touch ? TOUCH_CONTROLS : KEYBOARD_CONTROLS).map(([action, keys]) => (
        <div key={action} className="contents">
          <dt className="text-muted">{action}</dt>
          <dd>{keys}</dd>
        </div>
      ))}
    </dl>
  );
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** "2025-09" as "September 2025". */
function month(iso: string) {
  const [year, monthNumber] = iso.split("-");
  return `${MONTHS[Number(monthNumber) - 1]} ${year}`;
}
