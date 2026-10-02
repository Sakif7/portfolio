/**
 * The filter that tears a washi sheet's edges (see the washi utility): noise
 * pushes the sheet's outline a few pixels either way, so it reads as deckled
 * paper at any size, the aged rim with it. Rendered once, in the layout; a
 * filter that isn't in the document would hide whatever asks for it.
 */
export function PaperFilters() {
  return (
    <svg aria-hidden width="0" height="0" className="absolute">
      <filter
        id="deckle"
        x="-10%"
        y="-10%"
        width="120%"
        height="120%"
        colorInterpolationFilters="sRGB"
      >
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.05"
          numOctaves="4"
          seed="7"
          result="noise"
        />
        <feDisplacementMap
          in="SourceGraphic"
          in2="noise"
          scale="8"
          xChannelSelector="R"
          yChannelSelector="G"
        />
      </filter>
    </svg>
  );
}
