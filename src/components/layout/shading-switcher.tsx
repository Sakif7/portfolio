"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentType,
  type SVGProps,
} from "react";

import {
  MaterialIcon,
  RenderedIcon,
  SolidIcon,
  WireframeIcon,
} from "@/components/ui/shading-icons";
import { cn } from "@/lib/utils";
import { useViewport, type Shading } from "@/stores/viewport";

const MODES: {
  value: Shading;
  label: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
}[] = [
  { value: "wireframe", label: "Wireframe", Icon: WireframeIcon },
  { value: "solid", label: "Solid", Icon: SolidIcon },
  { value: "material", label: "Material", Icon: MaterialIcon },
  { value: "rendered", label: "Rendered", Icon: RenderedIcon },
];

/**
 * The viewport shading modes as a radio group, like Blender's header buttons.
 * Native radios give arrow-key selection for free. On small screens the group
 * collapses to a button showing the current mode.
 */
export function ShadingSwitcher({ className }: { className?: string }) {
  const shading = useViewport((s) => s.shading);
  const setShading = useViewport((s) => s.setShading);
  const [open, setOpen] = useState(false);
  const groupId = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const current = MODES.find((m) => m.value === shading) ?? MODES[3];

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className={cn("relative flex items-center", className)}>
      <button
        ref={toggle}
        type="button"
        aria-expanded={open}
        aria-controls={groupId}
        onClick={() => setOpen((o) => !o)}
        className="grid size-10 place-items-center rounded-full text-select md:hidden"
      >
        <current.Icon className="size-5" />
        <span className="sr-only">Shading: {current.label}</span>
      </button>
      {/* Inline from md up; a popover under the button on small screens. */}
      <fieldset
        id={groupId}
        className={cn(
          "items-center gap-0.5 rounded-full border border-grid p-0.5 max-md:absolute max-md:top-full max-md:right-0 max-md:mt-2 max-md:bg-void md:flex",
          open ? "flex" : "hidden",
        )}
      >
        <legend className="sr-only">Shading</legend>
        {MODES.map(({ value, label, Icon }) => (
          <label
            key={value}
            className="group relative grid size-9 cursor-pointer place-items-center rounded-full text-muted transition-colors duration-(--duration-fast) hover:text-paper has-checked:text-select has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-select"
          >
            <input
              type="radio"
              name="shading"
              value={value}
              checked={shading === value}
              onChange={() => {
                setShading(value);
                setOpen(false);
              }}
              className="sr-only"
            />
            <Icon className="size-[1.125rem]" />
            <span className="sr-only">{label}</span>
            <span
              aria-hidden
              className="pointer-events-none absolute top-full left-1/2 mt-2 -translate-x-1/2 rounded-control bg-void px-2 py-1 text-meta whitespace-nowrap text-paper opacity-0 transition-opacity duration-(--duration-fast) group-hover:opacity-100 group-has-focus-visible:opacity-100"
            >
              {label}
            </span>
          </label>
        ))}
      </fieldset>
    </div>
  );
}
