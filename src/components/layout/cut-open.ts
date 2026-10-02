import { gsap } from "@/lib/gsap";

interface CutOptions {
  reducedMotion: boolean;
  /** The overlay covers the screen: hand the page over to the world. */
  onOpen: () => void;
  /** The panel is gone. */
  onDone: () => void;
}

/**
 * Cuts the loader panel open along its diagonal, bottom-left to top-right.
 * A bright edge runs down the line from the top-right (120 ms), then the two
 * halves part perpendicular to it with a slight turn (800 ms, out-expo).
 * Copies of the panel do the moving, so the page underneath can hide at once
 * and the server's markup is never duplicated. Reduced motion: a 320 ms fade.
 */
export function cutOpen(panel: HTMLElement, options: CutOptions) {
  const rect = panel.getBoundingClientRect();
  const overlay = document.createElement("div");
  overlay.setAttribute("aria-hidden", "true");
  overlay.inert = true;
  Object.assign(overlay.style, {
    position: "fixed",
    inset: "0",
    zIndex: "50",
    pointerEvents: "none",
    overflow: "hidden",
  });

  const canvases = [...panel.querySelectorAll("canvas")];
  const copy = (clipPath: string) => {
    const element = panel.cloneNode(true) as HTMLElement;
    element.removeAttribute("id");
    for (const node of element.querySelectorAll("[id]"))
      node.removeAttribute("id");
    // A cloned canvas is blank: paint the live one's frame into it (the
    // title's painting keeps its drawing buffer for this).
    element.querySelectorAll("canvas").forEach((clone, i) => {
      const source = canvases[i];
      if (!source || source.width === 0) return;
      clone.width = source.width;
      clone.height = source.height;
      clone.getContext("2d")?.drawImage(source, 0, 0);
    });
    Object.assign(element.style, {
      position: "absolute",
      left: `${rect.left}px`,
      top: `${rect.top}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
      margin: "0",
      clipPath,
    });
    overlay.append(element);
    return element;
  };

  const finish = () => {
    overlay.remove();
    options.onDone();
  };

  if (options.reducedMotion) {
    const whole = copy("none");
    document.body.append(overlay);
    options.onOpen();
    gsap.to(whole, {
      opacity: 0,
      duration: 0.32,
      ease: "power1.out",
      onComplete: finish,
    });
    return;
  }

  const upper = copy("polygon(0 0, 100% 0, 0 100%)");
  const lower = copy("polygon(100% 0, 100% 100%, 0 100%)");

  const { width: w, height: h } = rect;
  const length = Math.hypot(w, h);
  // The diagonal, pivoting on the panel's bottom-left corner.
  const edge = document.createElement("div");
  Object.assign(edge.style, {
    position: "absolute",
    left: `${rect.left}px`,
    top: `${rect.bottom - 1.5}px`,
    width: `${length}px`,
    height: "3px",
    transformOrigin: "0 50%",
    transform: `rotate(${-Math.atan2(h, w)}rad)`,
  });
  // A white-hot core in the energy red, glowing. It scales from its right
  // end, so it runs down from the top-right corner.
  const line = document.createElement("div");
  Object.assign(line.style, {
    position: "absolute",
    inset: "0",
    transformOrigin: "100% 50%",
    background:
      "linear-gradient(var(--color-energy), #fff 50%, var(--color-energy))",
    boxShadow:
      "0 0 6px 1px color-mix(in oklch, var(--color-energy), transparent 25%), 0 0 28px 6px color-mix(in oklch, var(--color-energy), transparent 70%)",
  });
  edge.append(line);
  overlay.append(edge);

  document.body.append(overlay);
  options.onOpen();

  // Far enough that each half clears the screen: the distance from the
  // diagonal to the far corner, plus what the turn swings back in.
  const reach = (w * h) / length + length * 0.02 + 8;
  // Unit normal pointing into the upper-left half.
  const nx = -h / length;
  const ny = -w / length;

  gsap
    .timeline({ onComplete: finish })
    .fromTo(
      line,
      { scaleX: 0 },
      { scaleX: 1, duration: 0.12, ease: "power2.in" },
    )
    .to(edge, { opacity: 0, duration: 0.24, ease: "power1.out" }, 0.14)
    .to(
      upper,
      {
        x: nx * reach,
        y: ny * reach,
        rotation: -2,
        duration: 0.8,
        ease: "out-expo",
      },
      0.1,
    )
    .to(
      lower,
      {
        x: -nx * reach,
        y: -ny * reach,
        rotation: 2,
        duration: 0.8,
        ease: "out-expo",
      },
      0.1,
    );
}
