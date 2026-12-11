import { contourLevels } from "@/lib/contours";

// One hill off the right edge, so the rings read as the corner of a survey sheet behind the title.
const HILLS = [
  { x: 520, y: 150, height: 300, spread: 150, stretch: 1.3 },
  { x: 250, y: 330, height: 140, spread: 90 },
];
const TERRAIN = contourLevels(HILLS, { width: 640, height: 420, step: 22 });

type PageHeadProps = Readonly<{
  title: string;
  lead: string;
  meta: string;
}>;

/** Split broadsheet index header: title left, summary + count meta right, contours clipped inside the band. */
export default function PageHead({ title, lead, meta }: PageHeadProps) {
  return (
    <div className="page-head">
      <svg
        className="page-head-contours"
        width={640}
        height={420}
        viewBox="0 0 640 420"
        preserveAspectRatio="xMaxYMin slice"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="page-head-fade" cx="92%" cy="38%" r="72%" fx="92%" fy="38%">
            <stop offset="0%" stopColor="white" stopOpacity={1} />
            <stop offset="45%" stopColor="white" stopOpacity={0.85} />
            <stop offset="100%" stopColor="white" stopOpacity={0} />
          </radialGradient>
          <mask id="page-head-mask">
            <rect width="640" height="420" fill="url(#page-head-fade)" />
          </mask>
        </defs>
        <g mask="url(#page-head-mask)">
          {TERRAIN.map((level) => (
            <path className={level.index ? "is-index" : undefined} d={level.d} key={level.elevation} />
          ))}
        </g>
      </svg>
      <div className="site-shell">
        <div className="page-head-band">
          <h1 className="page-title">
            {title}
            <span className="title-dot">.</span>
          </h1>
          <div className="page-head-aside">
            <p className="page-head-lead">{lead}</p>
            <p className="page-head-meta">{meta}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
