"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";

import { toSideQuest } from "@/components/hud/content";
import { gsap } from "@/lib/gsap";
import type { Project } from "@/lib/content";
import { cn } from "@/lib/utils";

/**
 * Projects as rows of words. Beside them a leaning window keeps level with
 * the pointer and shows the row it's on; each picture is cut in over the one
 * before. The pictures only show what the words say, so they're for the eye.
 */
export function ProjectRows({
  title,
  projects,
}: {
  title: string;
  projects: Project[];
}) {
  const titleId = useId();
  const box = useRef<HTMLDivElement>(null);
  const window_ = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<{ now: number; before: number }>({
    now: -1,
    before: -1,
  });

  useEffect(() => {
    const frame = window_.current;
    return () => gsap.killTweensOf(frame);
  }, []);

  const leave = () => setActive((was) => ({ now: -1, before: was.now }));
  const look = (index: number, row: HTMLElement) => {
    const frame = window_.current;
    if (!frame || !projects[index].cover) return leave();
    setActive((was) =>
      was.now === index ? was : { now: index, before: was.now },
    );
    const y = row.offsetTop + row.offsetHeight / 2 - frame.offsetHeight / 2;
    const room = (box.current?.offsetHeight ?? 0) - frame.offsetHeight;
    gsap.to(frame, {
      y: Math.max(0, Math.min(room, y)),
      duration: active.now < 0 ? 0 : 0.7,
      ease: "out-expo",
      overwrite: true,
    });
  };

  return (
    <section aria-labelledby={titleId}>
      <h3 id={titleId} className="text-large">
        {title}
      </h3>
      <div
        ref={box}
        className="rows mt-6"
        onPointerLeave={leave}
        data-open={active.now >= 0 || undefined}
      >
        <ul>
          {projects.map((project, i) => {
            const quest = toSideQuest(project);
            return (
              <li
                key={project.slug}
                className="row"
                onPointerEnter={(event) => look(i, event.currentTarget)}
              >
                <p className="row-name text-large">{project.title}</p>
                <div className="row-words">
                  <p className="text-plain">
                    {project.summary}
                    {quest.inProgress ? " In progress." : null}
                  </p>
                  {quest.links.length ? (
                    <p className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
                      {quest.links.map((link) => (
                        <a
                          key={link.url}
                          href={link.url}
                          target="_blank"
                          rel="noreferrer"
                          className="act text-small"
                        >
                          {link.label}
                          <span className="sr-only"> of {project.title}</span>
                        </a>
                      ))}
                    </p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
        <div ref={window_} aria-hidden className="rows-window">
          {projects.map((project, i) =>
            project.cover ? (
              <Image
                key={project.slug}
                src={project.cover.src}
                alt=""
                width={project.cover.width}
                height={project.cover.height}
                sizes="28vw"
                className={cn(
                  "rows-picture",
                  i === active.now && "rows-picture-now",
                  i === active.before && "rows-picture-before",
                )}
              />
            ) : null,
          )}
        </div>
      </div>
    </section>
  );
}
