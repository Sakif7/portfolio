// The site's sections, in page order, shared by the header and the footer.
// Work and Contact are still the quick view's sections; About is its page.
export const primaryNav = [
  { label: "Work", href: "/#work" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/#contact" },
] as const;
