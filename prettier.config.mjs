/** @type {import("prettier").Config} */
const config = {
  plugins: ["prettier-plugin-tailwindcss"],
  // Tailwind v4 has no JS config; the plugin reads the theme from the entry stylesheet.
  tailwindStylesheet: "./src/styles/globals.css",
  tailwindFunctions: ["cn", "clsx", "cva"],
};

export default config;
