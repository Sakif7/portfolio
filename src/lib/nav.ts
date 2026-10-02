// The site's sections, in page order, shared by the header and the footer.
// Work is still the quick view's section; About and Contact are pages.
export const primaryNav = [
  { label: "Work", href: "/#work" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
] as const;
