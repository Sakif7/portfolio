import type { SVGProps } from "react";

// Blender's four viewport shading spheres, drawn with 1.5px strokes in
// currentColor so the selected state can color them.

type IconProps = SVGProps<SVGSVGElement>;

function Sphere({ children, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      aria-hidden
      {...props}
    >
      {children}
    </svg>
  );
}

export function WireframeIcon(props: IconProps) {
  return (
    <Sphere {...props}>
      <circle cx="10" cy="10" r="7" />
      <ellipse cx="10" cy="10" rx="7" ry="2.75" />
      <ellipse cx="10" cy="10" rx="2.75" ry="7" />
    </Sphere>
  );
}

export function SolidIcon(props: IconProps) {
  return (
    <Sphere {...props}>
      <circle cx="10" cy="10" r="7" fill="currentColor" fillOpacity={0.3} />
    </Sphere>
  );
}

export function MaterialIcon(props: IconProps) {
  return (
    <Sphere {...props}>
      <circle cx="10" cy="10" r="7" />
      <path d="M3 10a7 7 0 0 0 14 0Z" fill="currentColor" stroke="none" />
    </Sphere>
  );
}

export function RenderedIcon(props: IconProps) {
  return (
    <Sphere {...props}>
      {/* A filled sphere with a specular highlight cut out of it. */}
      <path
        d="M10 3a7 7 0 1 1 0 14 7 7 0 0 1 0-14Zm-2.25 3.5a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5Z"
        fill="currentColor"
        fillRule="evenodd"
        stroke="none"
      />
    </Sphere>
  );
}
