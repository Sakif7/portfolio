import { Hanken_Grotesk, Marcellus } from "next/font/google";

/**
 * The 2D site's one family: Hanken Grotesk, from quiet text to a name across
 * the screen.
 */
export const hankenGrotesk = Hanken_Grotesk({
  subsets: ["latin"],
  variable: "--font-hanken-grotesk",
});

/** The garden's one typeface: the quiet capitals of a film title. */
export const marcellus = Marcellus({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-marcellus",
});
