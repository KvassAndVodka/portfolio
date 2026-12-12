"use client";

import { useEffect, useMemo, useRef } from "react";
import DotsReveal from "@/components/admin/DotsReveal";
import { gsap, prefersReducedMotion, useGSAP } from "@/lib/gsap";
import { monotoneSlopes } from "@/lib/monotone";

export interface DailyVisit {
  isoDate: string;
  label: string;
  views: number;
  visitors: number;
}

type Series = "views" | "visitors";

const W = 960;
const H = 300;
const LEFT = 48;
const RIGHT = 16;
const TOP = 34;
const BOTTOM = 40;
const BASE = H - BOTTOM;
const SPAN = W - LEFT - RIGHT;
const RIGHT_EDGE = W - RIGHT;
const PLOT_H = BASE - TOP;

function niceCeiling(max: number): number {
  if (max <= 2) return 2;
  let step = 100;
  if (max <= 10) step = 2;
  else if (max <= 50) step = 10;
  else if (max <= 200) step = 20;
  return Math.ceil(max / step) * step;
}

function buildPath(
  values: number[],
  slopes: number[],
  startIdx: number,
  maxVal: number,
  last: number,
): string {
  if (last < 1) {
    const y = BASE - (Math.max(0, values[0] ?? 0) / maxVal) * PLOT_H;
    return `M${LEFT},${y.toFixed(1)}H${RIGHT_EDGE}`;
  }
  const winSpan = Math.max(last - startIdx, 1);
  const xOf = (i: number) => LEFT + ((i - startIdx) / winSpan) * SPAN;
  const yOf = (v: number) => BASE - (Math.max(0, v) / maxVal) * PLOT_H;
  const from = Math.max(0, Math.floor(startIdx) - 1);
  const third = 1 / 3;

  let d = `M${xOf(from).toFixed(1)},${yOf(values[from]).toFixed(1)}`;
  for (let i = from + 1; i <= last; i++) {
    const dx = (xOf(i) - xOf(i - 1)) * third;
    const c1x = (xOf(i - 1) + dx).toFixed(1);
    const c1y = yOf(values[i - 1] + slopes[i - 1] * third).toFixed(1);
    const c2x = (xOf(i) - dx).toFixed(1);
    const c2y = yOf(values[i] - slopes[i] * third).toFixed(1);
    d += `C${c1x},${c1y} ${c2x},${c2y} ${xOf(i).toFixed(1)},${yOf(values[i]).toFixed(1)}`;
  }
  return d;
}

function computeFrame(
  data: DailyVisit[],
  curves: Record<Series, { values: number[]; slopes: number[] }>,
  startIdx: number,
  maxVal: number,
  peakIdx: number,
) {
  const last = Math.max(0, data.length - 1);
  const winSpan = Math.max(last - startIdx, 1);
  const xOf = (i: number) => (last > 0 ? LEFT + ((i - startIdx) / winSpan) * SPAN : LEFT + SPAN / 2);
  const yOf = (v: number) => BASE - (Math.max(0, v) / maxVal) * PLOT_H;

  const viewsD = buildPath(curves.views.values, curves.views.slopes, startIdx, maxVal, last);
  const visitorsD = buildPath(curves.visitors.values, curves.visitors.slopes, startIdx, maxVal, last);
  const firstX = xOf(Math.max(0, Math.floor(startIdx) - 1));
  const areaD = `${viewsD}L${RIGHT_EDGE},${BASE}L${firstX.toFixed(1)},${BASE}Z`;

  const todayY = yOf(curves.views.values[last] ?? 0);
  const peakX = xOf(peakIdx);
  const peakY = yOf(curves.views.values[peakIdx] ?? 0) - 12;

  return { viewsD, visitorsD, areaD, todayY, peakX, peakY };
}

/** Sets the peak label right of the marker, or left of it when it would run past the chart's right edge. */
function placePeakLabel(text: SVGTextElement | null, peakX: number) {
  if (!text) return;
  const flip = peakX + 10 + text.getComputedTextLength() > W;
  text.setAttribute("x", flip ? "-10" : "10");
  text.setAttribute("text-anchor", flip ? "end" : "start");
}

/**
 * Single mounted 90-day chart whose camera glides smoothly to focus on the last 7d, 30d, or 90d,
 * paired with a 90-day mini-scrubber showing the active window's position in history.
 */
export default function AnalyticsChart({ data, days }: Readonly<{ data: DailyVisit[]; days?: number }>) {
  const activeDays = Math.min(days ?? data.length, data.length);
  const targetStart = Math.max(0, data.length - activeDays);
  const visible = useMemo(() => data.slice(targetStart), [data, targetStart]);

  const curves = useMemo(
    () => ({
      views: { values: data.map((d) => d.views), slopes: monotoneSlopes(data.map((d) => d.views)) },
      visitors: { values: data.map((d) => d.visitors), slopes: monotoneSlopes(data.map((d) => d.visitors)) },
    }),
    [data],
  );

  const rawMax = useMemo(() => Math.max(...visible.map((d) => d.views), 0), [visible]);
  const targetMax = useMemo(() => niceCeiling(rawMax), [rawMax]);
  const empty = visible.every((d) => d.views === 0);
  const peakOffset = visible.findIndex((d) => d.views === rawMax);
  const peakIdx = peakOffset >= 0 ? targetStart + peakOffset : targetStart;

  const camRef = useRef({ startIdx: targetStart, maxVal: targetMax });

  const viewsPathRef = useRef<SVGPathElement>(null);
  const visitorsPathRef = useRef<SVGPathElement>(null);
  const areaClipRef = useRef<SVGPathElement>(null);
  const todayDotRef = useRef<SVGCircleElement>(null);
  const peakGroupRef = useRef<SVGGElement>(null);
  const peakTextRef = useRef<SVGTextElement>(null);
  const peakXRef = useRef(0);
  const hasMountedRef = useRef(false);

  useGSAP(
    () => {
      const applyFrame = () => {
        const frame = computeFrame(data, curves, camRef.current.startIdx, camRef.current.maxVal, peakIdx);
        viewsPathRef.current?.setAttribute("d", frame.viewsD);
        visitorsPathRef.current?.setAttribute("d", frame.visitorsD);
        areaClipRef.current?.setAttribute("d", frame.areaD);
        todayDotRef.current?.setAttribute("cy", frame.todayY.toFixed(1));
        peakGroupRef.current?.setAttribute("transform", `translate(${frame.peakX.toFixed(1)},${frame.peakY.toFixed(1)})`);
        peakXRef.current = frame.peakX;
        placePeakLabel(peakTextRef.current, frame.peakX);
      };

      if (!hasMountedRef.current) {
        hasMountedRef.current = true;
        applyFrame();
        return;
      }

      if (prefersReducedMotion()) {
        camRef.current = { startIdx: targetStart, maxVal: targetMax };
        applyFrame();
        return;
      }

      gsap.to(camRef.current, {
        startIdx: targetStart,
        maxVal: targetMax,
        duration: 1.15,
        ease: "power3.inOut",
        overwrite: "auto",
        onUpdate: applyFrame,
      });
    },
    { dependencies: [targetStart, targetMax, peakIdx, data] },
  );

  // The label's width changes with the phone font size and once the web font loads, so place it again then.
  useEffect(() => {
    const replace = () => placePeakLabel(peakTextRef.current, peakXRef.current);
    const phone = window.matchMedia("(max-width: 640px)");
    phone.addEventListener("change", replace);
    document.fonts.addEventListener("loadingdone", replace);
    return () => {
      phone.removeEventListener("change", replace);
      document.fonts.removeEventListener("loadingdone", replace);
    };
  }, []);

  const initial = useMemo(
    () => computeFrame(data, curves, targetStart, targetMax, peakIdx),
    [data, curves, targetStart, targetMax, peakIdx],
  );

  const last = Math.max(0, data.length - 1);
  const winSpan = Math.max(last - targetStart, 1);
  const xTick = (i: number) => (last > 0 ? LEFT + ((i - targetStart) / winSpan) * SPAN : LEFT + SPAN / 2);
  let labelStep = 15;
  if (activeDays <= 10) labelStep = 1;
  else if (activeDays <= 35) labelStep = 5;
  const yTicks = [
    { value: targetMax, y: TOP },
    { value: targetMax / 2, y: TOP + PLOT_H / 2 },
    { value: 0, y: BASE },
  ];

  return (
    <section className="admin-panel min-w-0 p-5 md:p-6" aria-labelledby="traffic-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 id="traffic-heading" className="admin-section-title">Traffic</h2>
        <p className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[0.75rem] admin-muted" aria-hidden="true">
          <span className="flex items-center gap-1.5"><svg width="10" height="10"><circle cx="5" cy="5" r="4" fill="var(--line-strong)" /></svg>views</span>
          <span className="flex items-center gap-1.5"><svg width="18" height="10"><path d="M0 5h18" stroke="var(--foreground)" strokeWidth="1.5" strokeDasharray="4 3" /></svg>visitors</span>
          <span className="flex items-center gap-1.5"><svg width="10" height="10"><circle cx="5" cy="5" r="4" fill="var(--postcard-orange)" /></svg>today</span>
        </p>
      </div>

      <DotsReveal className="mt-6 min-w-0">
        <svg className="traffic-chart block h-auto w-full overflow-visible" viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby="traffic-title traffic-description">
          <title id="traffic-title">Daily portfolio traffic</title>
          <desc id="traffic-description">Halftone elevation profile of daily page views over the last {visible.length} days, with estimated visitors as a dashed line. Every value is also available below the chart.</desc>
          <defs>
            <pattern id="traffic-halftone" width="9" height="9" patternUnits="userSpaceOnUse">
              <circle cx="4.5" cy="4.5" r="1.55" fill="var(--line-strong)" />
            </pattern>
            <clipPath id="traffic-plot-clip">
              <rect x={LEFT} y={0} width={SPAN + 4} height={BASE + 2} />
            </clipPath>
            <clipPath id="traffic-area-clip">
              <path ref={areaClipRef} d={initial.areaD} />
            </clipPath>
          </defs>

          <g clipPath="url(#traffic-plot-clip)">
            {!empty && yTicks.slice(0, 2).map((tick) => (
              <line
                key={tick.value}
                x1={LEFT}
                x2={RIGHT_EDGE}
                y1={tick.y}
                y2={tick.y}
                stroke="var(--line)"
                strokeWidth="1"
                strokeDasharray="2 4"
              />
            ))}
            {!empty && (
              <>
                <rect x={LEFT} y={TOP} width={SPAN} height={PLOT_H} fill="url(#traffic-halftone)" clipPath="url(#traffic-area-clip)" />
                <path ref={viewsPathRef} d={initial.viewsD} fill="none" stroke="var(--foreground)" strokeWidth="1.5" strokeLinejoin="round" />
                <path ref={visitorsPathRef} d={initial.visitorsD} fill="none" stroke="var(--foreground)" strokeWidth="1.5" strokeLinejoin="round" strokeDasharray="5 4" />
              </>
            )}
          </g>

          {empty && (
            <text x={LEFT + SPAN / 2} y={BASE - 70} textAnchor="middle" className="chart-text fill-[var(--muted)] font-mono text-[13px]">
              No views in the last {visible.length} days
            </text>
          )}

          <line x1={LEFT} x2={RIGHT_EDGE} y1={BASE} y2={BASE} stroke="var(--foreground)" strokeWidth="1.5" />

          {visible.map((d, offset) => {
            const i = targetStart + offset;
            const cx = xTick(i);
            const showLabel = (last - i) % labelStep === 0;
            return (
              <g key={d.isoDate} tabIndex={0} className="traffic-point" aria-label={`${d.label}: ${d.views} views, ${d.visitors} estimated visitors`}>
                <rect x={cx - SPAN / Math.max(visible.length - 1, 1) / 2} y={TOP} width={SPAN / Math.max(visible.length - 1, 1)} height={PLOT_H} fill="transparent" />
                <line x1={cx} x2={cx} y1={BASE} y2={BASE + 6} stroke="var(--foreground)" />
                {showLabel && <text x={cx} y={BASE + 22} textAnchor="middle" className="chart-text fill-[var(--muted)] font-mono text-[11px]">{d.label}</text>}
                <title>{`${d.label}: ${d.views} views, ${d.visitors} visitors`}</title>
              </g>
            );
          })}

          {!empty && (
            <>
              <circle ref={todayDotRef} cx={RIGHT_EDGE} cy={initial.todayY} r="5" fill="var(--postcard-orange)" stroke="var(--background)" strokeWidth="2" />
              <g ref={peakGroupRef} transform={`translate(${initial.peakX},${initial.peakY})`}>
                <path d="M-6 0L0 -10L6 0Z" fill="var(--foreground)" />
                <text ref={peakTextRef} x="10" y="-1" className="chart-text fill-[var(--foreground)] font-mono text-[12px] font-semibold">{rawMax} · {data[peakIdx]?.label}</text>
              </g>
            </>
          )}

          <g className="font-mono text-[11px]" visibility={empty ? "hidden" : undefined}>
            {yTicks.map((tick) => (
              <text key={tick.value} x={LEFT - 10} y={tick.y + 4} textAnchor="end" className="chart-text fill-[var(--muted)]">
                {tick.value}
              </text>
            ))}
          </g>
        </svg>
      </DotsReveal>

      <details className="mt-4 text-sm">
        <summary className="flex min-h-11 cursor-pointer items-center font-medium text-[var(--accent-hover)]">View daily values</summary>

        <dl className="mt-2 divide-y divide-[var(--admin-border)] border-y border-[var(--admin-border)] sm:hidden">
          {visible.map((item) => (
            <div key={item.isoDate} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-4 py-3">
              <dt className="font-medium">{item.label}</dt>
              <dd className="text-right"><strong className="block tabular-nums">{item.views}</strong><span className="text-xs admin-muted">views</span></dd>
              <dd className="text-right"><strong className="block tabular-nums">{item.visitors}</strong><span className="text-xs admin-muted">visitors</span></dd>
            </div>
          ))}
        </dl>

        <div className="mt-2 hidden sm:block">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--admin-border)]">
                <th className="py-2 font-medium">Date</th>
                <th className="py-2 text-right font-medium">Views</th>
                <th className="py-2 text-right font-medium">Visitors</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((item) => (
                <tr key={item.isoDate} className="border-b border-[var(--admin-border)]">
                  <td className="py-2">{item.label}</td>
                  <td className="py-2 text-right tabular-nums">{item.views}</td>
                  <td className="py-2 text-right tabular-nums">{item.visitors}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
