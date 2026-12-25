// What the garden shows on its pages, filled in on the server from the content.

export type PlaceId =
  "garden" | "house" | "workshop" | "pier" | "road" | "bamboo" | "shrine";

export interface GardenLink {
  label: string;
  href: string;
}

/** A stone on the road: the year cut into it, and what began that year. */
export interface RoadStone {
  year: string;
  title: string;
  lines: string[];
}

/** What the film at the end says about him. */
export interface Ending {
  lines: string[];
  availability: string;
  email: string;
}

/** One page of the stamp book. */
export interface GardenPage {
  id: PlaceId;
  /** The place, as the garden calls it. */
  place: string;
  title: string;
  text: string;
  /** What Enter does. */
  open: GardenLink;
  /** Further ways on, such as mail and phone. */
  links?: GardenLink[];
}
