"use client";

import { useRef, useState, type ReactNode } from "react";
import AnalyticsChart, { type DailyVisit } from "@/components/admin/AnalyticsChart";
import VisitorStatsCards, { type StatsProps } from "@/components/admin/VisitorStatsCards";
import { gsap, prefersReducedMotion, useGSAP } from "@/lib/gsap";

export type RangeDays = 7 | 30 | 90;

export type RangeSlot = Readonly<{
  kpis: StatsProps;
  analytics: ReactNode;
}>;

const RANGE_OPTIONS: readonly RangeDays[] = [7, 30, 90];

/**
 * Swaps pre-rendered server slots for 7d / 30d / 90d in place with zero full-page navigation,
 * keeping the single 90-day AnalyticsChart and KPI odometers mounted so transitions stay fluid.
 */
export default function AdminRangeDeck({
  initialDays,
  dailyVisits90,
  slots,
  editorialRail,
}: Readonly<{
  initialDays: RangeDays;
  dailyVisits90: DailyVisit[];
  slots: Readonly<Record<RangeDays, RangeSlot>>;
  editorialRail: ReactNode;
}>) {
  const [days, setDays] = useState<RangeDays>(initialDays);
  const [hasSwitched, setHasSwitched] = useState(false);
  const prevDaysRef = useRef<RangeDays>(initialDays);
  const prevCountsRef = useRef<Map<string, number>>(new Map());
  const deckRef = useRef<HTMLDivElement>(null);
  const analyticsRef = useRef<HTMLDivElement>(null);

  const selectRange = (next: RangeDays) => {
    if (next === days) return;
    const snapshot = new Map<string, number>();
    analyticsRef.current?.querySelectorAll<HTMLElement>("[data-count]").forEach((el) => {
      const key = el.dataset.countKey;
      const val = Number(el.dataset.count);
      if (key && Number.isFinite(val)) snapshot.set(key, val);
    });
    prevCountsRef.current = snapshot;
    prevDaysRef.current = days;
    setHasSwitched(true);
    setDays(next);
    window.history.replaceState(null, "", next === 30 ? "/admin" : `/admin?days=${next}`);
  };

  useGSAP(
    () => {
      if (!hasSwitched || prefersReducedMotion()) return;
      const prevDays = prevDaysRef.current;
      const expanding = days > prevDays;

      analyticsRef.current?.querySelectorAll<HTMLElement>("[data-count]").forEach((element) => {
        const target = Number(element.dataset.count);
        if (!Number.isFinite(target)) return;
        const key = element.dataset.countKey;
        const start = key ? (prevCountsRef.current.get(key) ?? 0) : 0;
        if (start === target) return;
        const counter = { value: start };
        gsap.to(counter, {
          value: target,
          duration: 0.95,
          ease: "power2.out",
          onUpdate: () => {
            element.textContent = Math.round(counter.value).toLocaleString();
          },
        });
      });

      const map = analyticsRef.current?.querySelector(".visitor-map-svg");
      if (map) {
        gsap.fromTo(
          map,
          { scale: expanding ? 0.97 : 1.03, autoAlpha: 0.45 },
          {
            scale: 1,
            autoAlpha: 1,
            transformOrigin: "center center",
            duration: 0.9,
            ease: "power2.out",
            clearProps: "transform,opacity",
          },
        );
      }

      const rows = analyticsRef.current?.querySelectorAll("ol > li");
      if (rows?.length) {
        gsap.fromTo(
          rows,
          { autoAlpha: 0, y: expanding ? 8 : -8 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.65,
            stagger: 0.05,
            ease: "power2.out",
            clearProps: "transform,opacity",
          },
        );
      }
    },
    { dependencies: [days, hasSwitched], scope: deckRef },
  );

  const activeIndex = RANGE_OPTIONS.indexOf(days);

  return (
    <div ref={deckRef}>
      <section data-reveal aria-label={`Last ${days} days`}>
        <div className="mb-3 flex items-center justify-between gap-4">
          <p className="admin-label site-muted">Last {days} days</p>
          <div
            role="group"
            aria-label="Time range"
            className="relative grid grid-cols-3 border border-[var(--line)] font-mono text-[0.75rem]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-[var(--accent)] transition-transform duration-500 ease-out motion-reduce:transition-none"
              style={{ transform: `translateX(${activeIndex * 100}%)` }}
            />
            {RANGE_OPTIONS.map((option) => {
              const active = option === days;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={active}
                  onClick={() => selectRange(option)}
                  className={`relative z-10 px-3 py-1.5 transition-colors duration-300 ${active ? "font-semibold text-[var(--accent-ink)]" : "site-muted hover:text-[var(--foreground)]"}`}
                >
                  {option}d
                </button>
              );
            })}
          </div>
        </div>

        <VisitorStatsCards {...slots[days].kpis} />
      </section>

      <div className="grid gap-10 py-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start">
        <div className="min-w-0 space-y-10">
          <AnalyticsChart data={dailyVisits90} days={days} />
          <div
            key={days}
            ref={analyticsRef}
            data-range-switched={hasSwitched ? "true" : "false"}
            className="min-w-0 space-y-10 overflow-hidden"
          >
            {slots[days].analytics}
          </div>
        </div>
        <div className="min-w-0 space-y-10">{editorialRail}</div>
      </div>
    </div>
  );
}
