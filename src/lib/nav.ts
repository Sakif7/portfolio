// The site's sections, in page order, shared by the header and the footer.
// Work is still the quick view's section; About, 3D and Contact are pages.
export const primaryNav = [
  { label: "Work", href: "/#work" },
  { label: "About", href: "/about" },
  { label: "3D", href: "/3d" },
  { label: "Contact", href: "/contact" },
] as const;
