import { cn } from "@/lib/utils";

// One petal pointing up: broad and round, its tip notched, as on a sakura crest.
const PETAL =
  "M50 53C36 47 28 35 32 23C35 15 42 12 47 16L50 21L53 16C58 12 65 15 68 23C72 35 64 47 50 53Z";

/**
 * The site's emblem: a cherry blossom, five notched petals in the cut's red
 * with a pale heart. Decorative: it says nothing a screen reader needs.
 */
export function SakuraMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden
      className={cn("fill-energy", className)}
    >
      {[0, 72, 144, 216, 288].map((turn) => (
        <path key={turn} d={PETAL} transform={`rotate(${turn} 50 50)`} />
      ))}
      <circle cx="50" cy="50" r="5" className="fill-paper" />
    </svg>
  );
}
