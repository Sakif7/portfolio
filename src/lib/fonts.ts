import { Hubot_Sans, Mona_Sans } from "next/font/google";

/**
 * The site's two families, as CSS variables on <html>: Hubot Sans for
 * display, Mona Sans for reading, both with their width axis. Shared by the
 * layout and the 404, which bypasses the layout.
 */
export const hubotSans = Hubot_Sans({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-hubot-sans",
});

export const monaSans = Mona_Sans({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-mona-sans",
});
