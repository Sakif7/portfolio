// DOM elements the 3D views draw into, by id. Plain module state on purpose:
// the canvas reads their rects every frame, which must not cause React renders.
const anchors = new Map<string, HTMLElement>();

export function registerAnchor(id: string, element: HTMLElement) {
  anchors.set(id, element);
  return () => {
    if (anchors.get(id) === element) anchors.delete(id);
  };
}

export function getAnchor(id: string) {
  return anchors.get(id);
}
