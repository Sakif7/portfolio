/** A spot to stand at, facing something: where a link into the world starts. */
export interface Place {
  x: number;
  /** The ground's height there (the shrine stands on the hill). */
  y: number;
  z: number;
  /** Heading in radians, as the player's facing (0 looks toward +Z). */
  facing: number;
}

const places = new Map<string, Place>();

/** Named from the gate's markers as the world loads ("quest-board"). */
export function setPlace(name: string, place: Place) {
  places.set(name, place);
}

export function getPlace(name: string) {
  return places.get(name);
}
