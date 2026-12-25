import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Register the custom tokens from globals.css. Without this, tailwind-merge
// reads text-display as a color and drops a real text color that follows it.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: [
        "display",
        "title",
        "heading",
        "lead",
        "body",
        "meta",
        "front",
        "name",
        "statement",
        "large",
        "say",
        "plain",
        "small",
      ],
      spacing: ["page", "gutter", "section"],
      container: ["content"],
      radius: ["control"],
      ease: ["out-expo", "in-out-quart"],
      font: ["display", "site"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
