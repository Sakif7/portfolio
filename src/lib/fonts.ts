import {
  Hanken_Grotesk,
  Marcellus,
  Mona_Sans,
  Shippori_Mincho,
} from "next/font/google";

/**
 * The 2D site's one family: Hanken Grotesk, from quiet text to a name across
 * the screen.
 */
export const hankenGrotesk = Hanken_Grotesk({
  subsets: ["latin"],
  variable: "--font-hanken-grotesk",
});

/**
 * The island's two families, as CSS variables on <html>: Shippori Mincho for
 * display (the name, titles and headings: wide classical capitals from a
 * Japanese Mincho, sturdy enough for small bold labels, with lining figures),
 * Mona Sans for reading, with its width axis. Shared by the layout and the
 * 404, which bypasses the layout.
 */
export const shipporiMincho = Shippori_Mincho({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-shippori-mincho",
});

export const monaSans = Mona_Sans({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-mona-sans",
});

/** The garden's one typeface: the quiet capitals of a film title. */
export const marcellus = Marcellus({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-marcellus",
});
