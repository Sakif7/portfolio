import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Register the custom tokens from globals.css. Without this, tailwind-merge
// reads text-front as a color and drops a real text color that follows it.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: [
        "body",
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
      ease: ["out-expo", "in-out-quart"],
      font: ["site"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
