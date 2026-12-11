import { contourLevels, seedHills } from "@/lib/contours";

/** Topographic contour lines behind a note or case-study hero, seeded identically to its OpenGraph card. */
export default function HeroContours({ slug }: Readonly<{ slug: string }>) {
  const levels = contourLevels(seedHills(slug), { width: 1200, height: 630, step: 22 });

  return (
    <svg
      aria-hidden="true"
      className="subpage-hero-contours"
      preserveAspectRatio="xMaxYMid slice"
      viewBox="0 0 1200 630"
    >
      {levels.map((level) => (
        <path
          d={level.d}
          fill="none"
          key={level.elevation}
          stroke="var(--accent)"
          strokeOpacity={level.index ? 0.42 : 0.2}
          strokeWidth={level.index ? 2 : 1.15}
        />
      ))}
    </svg>
  );
}
