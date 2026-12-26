"use client";

import Image from "next/image";
import {
  type MutableRefObject,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { FaArrowUpRightFromSquare, FaChevronLeft, FaChevronRight, FaXmark } from "react-icons/fa6";

import ScrollReveal from "@/components/ScrollReveal";
import { gsap, prefersReducedMotion, ScrollTrigger, useGSAP } from "@/lib/gsap";

const label = "font-mono text-[0.6875rem] font-semibold uppercase tracking-[0.1em]";
const pad = (n: number) => String(n).padStart(2, "0");

const details = [
  { term: "Degree", value: "BS Computer Science, Magna Cum Laude" },
  {
    term: "University",
    value: "University of Science and Technology of Southern Philippines",
    href: "https://www.ustp.edu.ph/",
  },
  { term: "Honors", value: "DOST-SEI JLSS Scholar · Alan Turing Award" },
  {
    term: "Leadership",
    value: "Founding Vice President — Internal, Computer Science Student Society (Kahamili 2024 Gold Unit Org)",
  },
  { term: "Mentoring", value: "CS311 Automata Theory Mentor · CS Research Bootcamp 2024" },
  { term: "Based in", value: "Cagayan de Oro, Philippines" },
] as const;

type PhotoItem = Readonly<{
  id: string;
  src: string;
  alt: string;
  short: string;
  title: string;
  date: string;
  caption: string;
  kind: "photo" | "exhibit";
  aspectClass: string;
}>;

const ALL_PHOTOS: readonly PhotoItem[] = [
  {
    id: "dost-sei-medal",
    src: "/images/gallery/dost-sei-medal.jpg",
    alt: "Javier Raut holding the DOST-SEI Academic Excellence medal and Certificate of Completion in front of DOST Northern Mindanao",
    short: "DOST-SEI JLSS",
    title: "DOST-SEI JLSS Scholar Graduate",
    date: "Aug 2026",
    caption: "Academic Excellence medal and completion certificate at the Exit Conference.",
    kind: "photo",
    aspectClass: "aspect-[4/5]",
  },
  {
    id: "research-bootcamp-2024",
    src: "/images/gallery/research-bootcamp-2024.jpg",
    alt: "Javier Raut presenting data collection procedures during CS Research Bootcamp 2024",
    short: "Research Mentor",
    title: "CS Research Bootcamp",
    date: "Jul 2024",
    caption: "Walking fellow CS students through operationalization and data collection.",
    kind: "photo",
    aspectClass: "aspect-[3/2]",
  },
  {
    id: "meldcx-yolo",
    src: "/images/gallery/meldcx-yolo.jpg",
    alt: "Laptop running YOLO vehicle and license plate detection on road footage",
    short: "meldCX Fig 1.",
    title: "Initial YOLO Object Detection Implementation",
    date: "Jun 2025",
    caption: "Real-time vehicle and license plate bounding boxes running locally at meldCX.",
    kind: "photo",
    aspectClass: "aspect-[3/2]",
  },
  {
    id: "ustp-db-lab",
    src: "/images/gallery/ustp-db-lab.jpg",
    alt: "Students taking the CS214 Fundamentals of Database Systems removal examination at USTP",
    short: "CS214 Instructor",
    title: "Fundamentals of Database Systems Removal Examination",
    date: "Aug 2026",
    caption: "Proctoring the CS214 Fundamentals of Database Systems removal examination at USTP.",
    kind: "photo",
    aspectClass: "aspect-[3/2]",
  },
  {
    id: "meldcx-paddleocr",
    src: "/images/gallery/meldcx-paddleocr.jpg",
    alt: "PaddleOCR training metrics and configuration running in the terminal",
    short: "meldCX Fig 2.",
    title: "PaddleOCR Model Training",
    date: "Jul 2025",
    caption: "Benchmarking plate recognition configs before OpenVINO and Docker packaging.",
    kind: "photo",
    aspectClass: "aspect-[3/2]",
  },
  {
    id: "meldcx-team",
    src: "/images/gallery/meldcx-team.jpg",
    alt: "Group photo with the meldCX intern cohort at the office",
    short: "meldCX Fig 3.",
    title: "meldCX Intern Cohort",
    date: "Jul 2025",
    caption: "Wrap-up table snapshot with the summer intern team in Uptown CDO.",
    kind: "photo",
    aspectClass: "aspect-[3/2]",
  },
  {
    id: "cs-free-breakfast-2023",
    src: "/images/gallery/cs-free-breakfast-2023.jpg",
    alt: "Candid photo from CS Free Breakfast 2023 beside the USTP Department of Computer Science banner",
    short: "CS³ Duties",
    title: "CS Free Breakfast",
    date: "Mar 2023",
    caption: "Early-morning student society run in the ICT Building.",
    kind: "photo",
    aspectClass: "aspect-[3/2]",
  },
  {
    id: "meldcx-mural",
    src: "/images/gallery/meldcx-mural.jpg",
    alt: "Selfie in front of the meldCX office mural",
    short: "meldCX Fig 4.",
    title: "meldCX PH Office",
    date: "Jun 2025",
    caption: "Outside the painted glass wall at meldCX Uptown Cagayan de Oro.",
    kind: "photo",
    aspectClass: "aspect-[3/2]",
  },
  {
    id: "magna-cum-laude",
    src: "/images/gallery/magna-cum-laude.jpg",
    alt: "USTP Department of Computer Science Batch 2026 Magna Cum Laude announcement",
    short: "MAGNA CUM LAUDE",
    title: "Magna Cum Laude — Batch 2026",
    date: "2026",
    caption: "Department announcement for BS Computer Science Batch 2026.",
    kind: "exhibit",
    aspectClass: "aspect-square",
  },
  {
    id: "alan-turing-award",
    src: "/images/gallery/alan-turing-award.jpg",
    alt: "USTP Alan Turing Award announcement honoring Javier Raut",
    short: "ALAN TURING AWARD",
    title: "Alan Turing Award — Batch 2026",
    date: "2026",
    caption: "Recognized as one of the department's outstanding CS graduates.",
    kind: "exhibit",
    aspectClass: "aspect-square",
  },
  {
    id: "cs3-vp-internal",
    src: "/images/gallery/cs3-vp-internal.jpg",
    alt: "Computer Science Student Society officer portrait naming Javier Raut as Vice President Internal",
    short: "CS³ VP INTERNAL",
    title: "CS³ Vice President — Internal",
    date: "2023 – 2024",
    caption: "Founding executive officer shaping internal operations for CS³.",
    kind: "exhibit",
    aspectClass: "aspect-square",
  },
  {
    id: "kahamili-gold-2024",
    src: "/images/gallery/kahamili-gold-2024.jpg",
    alt: "Computer Science Student Society receiving the Kahamili 2024 Gold Unit Organization Award",
    short: "KAHAMILI AWARDS",
    title: "CS³ Awarded with Gold Rating for A.Y. 2023–2024",
    date: "2024",
    caption: "Computer Science Student Society awarded Gold Unit Organization.",
    kind: "exhibit",
    aspectClass: "aspect-square",
  },
  {
    id: "automata-mentoring",
    src: "/images/gallery/automata-mentoring.jpg",
    alt: "Student-to-student mentoring announcement for CS311 Automata Theory",
    short: "CS311 MENTOR",
    title: "CS311 Automata Theory Mentor",
    date: "2024",
    caption: "Student-to-student mentoring for Automata Theory and Formal Languages.",
    kind: "exhibit",
    aspectClass: "aspect-square",
  },
];

const CANDID_PHOTOS = ALL_PHOTOS.filter((item) => item.kind === "photo");
const EXHIBIT_PHOTOS = ALL_PHOTOS.filter((item) => item.kind === "exhibit");
const PHOTO_INDEX = Object.fromEntries(ALL_PHOTOS.map((item, index) => [item.id, index])) as Record<string, number>;

const TYPE_ROW_BASE =
  "text-[clamp(4.25rem,10.5vw,9rem)] uppercase leading-[0.88] tracking-[-0.045em] whitespace-nowrap will-change-transform";

function TypographicBackdrop({ hoveredShort }: Readonly<{ hoveredShort: string | null }>) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      <div
        className={`flex h-full flex-col justify-between py-6 transition-opacity duration-300 sm:py-8 ${
          hoveredShort ? "opacity-35" : "opacity-100"
        }`}
      >
        <p data-type-row="0" className={`${TYPE_ROW_BASE} font-sans font-bold text-[var(--foreground)] opacity-[0.045] dark:opacity-[0.06]`}>
          SOFTWARE · INFRASTRUCTURE · SYSTEMS · MAPS · SOFTWARE · INFRASTRUCTURE ·
        </p>
        <p data-type-row="1" className={`${TYPE_ROW_BASE} font-mono font-medium text-[var(--foreground)] opacity-[0.055] dark:opacity-[0.075]`}>
          CAGAYAN DE ORO · USTP · MAGNA CUM LAUDE · CAGAYAN DE ORO · USTP ·
        </p>
        <p data-type-row="2" className={`${TYPE_ROW_BASE} font-sans font-bold text-[var(--foreground)] opacity-[0.045] dark:opacity-[0.06]`}>
          <span className="text-[var(--accent)] opacity-80">YOLO</span> · PADDLEOCR ·{" "}
          <span className="text-[var(--accent)] opacity-80">POSTGRESQL</span> · LINUX · DOCKER ·{" "}
          <span className="text-[var(--accent)] opacity-80">YOLO</span> · PADDLEOCR ·
        </p>
        <p data-type-row="3" className={`${TYPE_ROW_BASE} font-mono font-medium text-[var(--foreground)] opacity-[0.055] dark:opacity-[0.075]`}>
          DOST-SEI JLSS · ALAN TURING · CS214 · MELDCX · DOST-SEI JLSS · ALAN TURING ·
        </p>
      </div>

      {/* Reactive rust-orange solid echo of whichever frame is hovered */}
      <div className="absolute inset-0 flex items-center justify-center overflow-hidden px-4">
        <p
          className={`font-sans text-[clamp(4.5rem,12vw,10.5rem)] font-bold uppercase leading-none tracking-[-0.05em] whitespace-nowrap text-[var(--accent)] transition-opacity duration-300 ${
            hoveredShort ? "opacity-[0.13]" : "opacity-0"
          }`}
        >
          {hoveredShort ?? ""}
        </p>
      </div>
    </div>
  );
}

type TrackId = "top" | "bottom";

function MarqueeCard({
  item,
  trackId,
  copyIndex,
  variant,
  isActive,
  isDimmed,
  onHover,
  onInspect,
}: Readonly<{
  item: PhotoItem;
  trackId: TrackId;
  copyIndex: number;
  variant: "photo" | "exhibit";
  isActive: boolean;
  isDimmed: boolean;
  onHover: (item: PhotoItem | null) => void;
  onInspect: (id: string) => void;
}>) {
  const isClone = copyIndex > 0;
  const dimClass = isDimmed ? "brightness-[0.65]" : "brightness-100";
  const commonProps = {
    type: "button" as const,
    tabIndex: isClone ? -1 : undefined,
    "data-strip-frame": isClone ? undefined : item.id,
    onMouseEnter: () => onHover(item),
    onFocus: isClone ? undefined : () => onHover(item),
    onBlur: isClone ? undefined : () => onHover(null),
    onClick: () => onInspect(item.id),
  };

  if (variant === "photo") {
    return (
      <button
        key={`${trackId}-${copyIndex}-${item.id}`}
        {...commonProps}
        className={`group shrink-0 text-left transition-[filter] duration-300 ${dimClass}`}
      >
        <div
          className={`h-[14.5rem] overflow-hidden rounded-[2px] border bg-[var(--postcard-paper)] transition-colors duration-200 sm:h-[17.5rem] ${item.aspectClass} ${
            isActive ? "border-[var(--accent)]" : "border-[var(--line-strong)]"
          }`}
        >
          <Image
            src={item.src}
            alt={isClone ? "" : item.alt}
            width={960}
            height={720}
            sizes="(max-width: 640px) 80vw, 440px"
            draggable={false}
            className="h-full w-full object-cover"
          />
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-3 font-mono text-[0.625rem] font-semibold uppercase tracking-[0.08em]">
          <span className="truncate">
            <span className="text-[var(--accent)]">{pad(PHOTO_INDEX[item.id] + 1)}</span>
            <span className="mx-1.5 text-[var(--line-strong)]">·</span>
            <span>{item.short}</span>
          </span>
          <span className="shrink-0 text-[var(--muted)]">{item.date.split(" ").at(-1)}</span>
        </div>
      </button>
    );
  }

  return (
    <button
      key={`${trackId}-${copyIndex}-${item.id}`}
      {...commonProps}
      className={`group flex shrink-0 flex-col rounded-[2px] border bg-[var(--postcard-paper)] p-2.5 text-left text-[var(--postcard-ink)] transition-[filter,border-color] duration-300 ${
        isActive ? "border-[var(--accent)]" : "border-[var(--line)]"
      } ${dimClass}`}
    >
      <div className="h-[11rem] aspect-square overflow-hidden bg-[var(--surface-subtle)] sm:h-[13rem]">
        <Image
          src={item.src}
          alt={isClone ? "" : item.alt}
          width={520}
          height={520}
          sizes="220px"
          draggable={false}
          className="h-full w-full object-contain dark:brightness-95"
        />
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-2 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.07em]">
        <span className="truncate">{item.short}</span>
        <span className="shrink-0 text-[var(--postcard-rust)]">{item.date.split(" ").at(-1)}</span>
      </div>
    </button>
  );
}

function MarqueeTrack({
  trackId,
  number,
  title,
  items,
  copies = 3,
  alignClass = "items-end",
  className = "",
  offsetsRef,
  pausedTrackRef,
  draggingTrackRef,
  hoveredId,
  onHover,
  onInspect,
  variant,
}: Readonly<{
  trackId: TrackId;
  number: string;
  title: string;
  items: readonly PhotoItem[];
  copies?: number;
  alignClass?: string;
  className?: string;
  offsetsRef: MutableRefObject<{ top: number; bottom: number }>;
  pausedTrackRef: MutableRefObject<TrackId | null>;
  draggingTrackRef: MutableRefObject<TrackId | null>;
  hoveredId: string | null;
  onHover: (item: PhotoItem | null) => void;
  onInspect: (id: string) => void;
  variant: "photo" | "exhibit";
}>) {
  const dragRef = useRef<{ lastX: number; totalDx: number; moved: boolean } | null>(null);
  const isDimmed = (id: string) => hoveredId !== null && hoveredId !== id;

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    dragRef.current = { lastX: event.clientX, totalDx: 0, moved: false };
    draggingTrackRef.current = trackId;
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = event.clientX - drag.lastX;
    drag.lastX = event.clientX;
    drag.totalDx += Math.abs(dx);
    if (!drag.moved && drag.totalDx > 6) {
      drag.moved = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    if (drag.moved) {
      offsetsRef.current[trackId] += dx;
    }
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    draggingTrackRef.current = null;
    if (!drag) return;
    if (!drag.moved) {
      dragRef.current = null;
      return;
    }
    window.setTimeout(() => {
      dragRef.current = null;
    }, 0);
  };

  const handleClickCapture = (event: React.MouseEvent<HTMLDivElement>) => {
    if (dragRef.current?.moved) {
      event.preventDefault();
      event.stopPropagation();
      dragRef.current = null;
    }
  };

  const renderGroup = (copyIndex: number) => {
    const isClone = copyIndex > 0;
    return (
      <div
        key={`${trackId}-group-${copyIndex}`}
        aria-hidden={isClone || undefined}
        className={`flex shrink-0 gap-6 pr-6 ${alignClass} ${isClone ? "motion-reduce:hidden" : ""}`}
      >
        {items.map((item) => (
          <MarqueeCard
            key={`${trackId}-${copyIndex}-${item.id}`}
            item={item}
            trackId={trackId}
            copyIndex={copyIndex}
            variant={variant}
            isActive={hoveredId === item.id}
            isDimmed={isDimmed(item.id)}
            onHover={onHover}
            onInspect={onInspect}
          />
        ))}
      </div>
    );
  };

  return (
    <div className={className}>
      <div className="site-shell mb-5 sm:mb-6">
        <p className="font-mono text-[0.625rem] font-semibold uppercase tracking-[0.1em] text-[var(--muted)]">
          <span className="text-[var(--accent)]">{number}</span>
          <span className="mx-2 text-[var(--line-strong)]">·</span>
          {title} ({pad(items.length)})
        </p>
      </div>

      <div
        onMouseEnter={() => {
          pausedTrackRef.current = trackId;
        }}
        onMouseLeave={() => {
          if (pausedTrackRef.current === trackId) pausedTrackRef.current = null;
          onHover(null);
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onClickCapture={handleClickCapture}
        className="overflow-hidden select-none touch-pan-y cursor-grab active:cursor-grabbing motion-reduce:overflow-x-auto"
      >
        <div
          data-marquee-track={trackId}
          className={`flex w-max will-change-transform motion-reduce:px-6 ${alignClass}`}
        >
          {Array.from({ length: copies }, (_, copyIndex) => renderGroup(copyIndex))}
        </div>
      </div>
    </div>
  );
}

function StripModal({
  items,
  index,
  onChange,
  onClose,
}: Readonly<{
  items: readonly PhotoItem[];
  index: number | null;
  onChange: (nextIndex: number) => void;
  onClose: () => void;
}>) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isOpen = index !== null && items[index] !== undefined;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !isOpen || index === null) return;

    if (!dialog.open) dialog.showModal();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") onChange((index - 1 + items.length) % items.length);
      else if (event.key === "ArrowRight") onChange((index + 1) % items.length);
    };
    const onBackdropClick = (event: MouseEvent) => {
      if (event.target === dialog) onClose();
    };

    window.addEventListener("keydown", onKey);
    dialog.addEventListener("click", onBackdropClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      dialog.removeEventListener("click", onBackdropClick);
      document.body.style.overflow = prevOverflow;
      if (dialog.open) dialog.close();
    };
  }, [isOpen, index, items.length, onChange, onClose]);

  if (!isOpen || index === null || typeof document === "undefined") return null;
  const item = items[index];

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-label={item.title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto w-[min(92vw,58rem)] max-w-none rounded-[2px] border border-[var(--line-strong)] bg-[var(--postcard-paper)] p-3 text-[var(--postcard-ink)] backdrop:bg-black/84 backdrop:backdrop-blur-sm sm:p-4"
    >
      <div className="flex justify-center overflow-hidden bg-[var(--surface-subtle)]">
        <Image
          src={item.src}
          alt={item.alt}
          width={1600}
          height={1200}
          sizes="(max-width: 768px) 92vw, 56rem"
          className="max-h-[72vh] w-auto object-contain"
        />
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-3">
        <div className="min-w-0">
          <p className={`${label} text-[var(--postcard-rust)]`}>
            {pad(index + 1)} / {pad(items.length)} · {item.short} · {item.date}
          </p>
          <p className="mt-0.5 text-[0.95rem] font-semibold">{item.title}</p>
          <p className="mt-0.5 max-w-[60ch] text-sm text-[var(--postcard-muted)]">{item.caption}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Previous photo"
            onClick={() => onChange((index - 1 + items.length) % items.length)}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[2px] border border-[var(--line)] transition-colors hover:border-[var(--postcard-rust)] hover:text-[var(--postcard-rust)]"
          >
            <FaChevronLeft aria-hidden="true" className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label="Next photo"
            onClick={() => onChange((index + 1) % items.length)}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[2px] border border-[var(--line)] transition-colors hover:border-[var(--postcard-rust)] hover:text-[var(--postcard-rust)]"
          >
            <FaChevronRight aria-hidden="true" className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label="Close viewer"
            onClick={onClose}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[2px] border border-[var(--line)] transition-colors hover:border-[var(--postcard-rust)] hover:text-[var(--postcard-rust)]"
          >
            <FaXmark aria-hidden="true" className="size-4" />
          </button>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}

export default function AboutSection() {
  const stripRef = useRef<HTMLDivElement>(null);
  const offsetsRef = useRef({ top: 0, bottom: 0 });
  const pausedTrackRef = useRef<TrackId | null>(null);
  const draggingTrackRef = useRef<TrackId | null>(null);
  const [hovered, setHovered] = useState<PhotoItem | null>(null);
  const [inspectIndex, setInspectIndex] = useState<number | null>(null);

  useGSAP(
    () => {
      const container = stripRef.current;
      if (!container || prefersReducedMotion()) return;
      const topTrack = container.querySelector<HTMLElement>('[data-marquee-track="top"]');
      const bottomTrack = container.querySelector<HTMLElement>('[data-marquee-track="bottom"]');
      if (!topTrack || !bottomTrack) return;

      container.querySelectorAll<HTMLElement>("[data-type-row]").forEach((row) => {
        const index = Number(row.dataset.typeRow);
        const isEven = index % 2 === 0;
        gsap.fromTo(
          row,
          { xPercent: isEven ? 0 : -16 },
          {
            xPercent: isEven ? -16 : 0,
            ease: "none",
            scrollTrigger: { trigger: container, start: "top bottom", end: "bottom top", scrub: 0.7 },
          },
        );
      });

      let scrollBoost = 0;
      const hoverFactor = { top: 1, bottom: 1 };

      const velocityTrigger = ScrollTrigger.create({
        trigger: container,
        start: "top bottom",
        end: "bottom top",
        onUpdate(self) {
          scrollBoost = gsap.utils.clamp(-1800, 1800, self.getVelocity() * 0.55);
        },
      });

      const wrap = (value: number, halfWidth: number) =>
        halfWidth > 0 ? (((value % halfWidth) + halfWidth) % halfWidth) - halfWidth : value;

      const tick = () => {
        const dt = Math.min(gsap.ticker.deltaRatio(60) / 60, 0.05);
        const lerpRate = 1 - Math.pow(0.004, dt);
        const topTarget = pausedTrackRef.current === "top" || draggingTrackRef.current === "top" ? 0 : 1;
        const bottomTarget = pausedTrackRef.current === "bottom" || draggingTrackRef.current === "bottom" ? 0 : 1;

        hoverFactor.top += (topTarget - hoverFactor.top) * lerpRate;
        hoverFactor.bottom += (bottomTarget - hoverFactor.bottom) * lerpRate;
        scrollBoost *= Math.pow(0.06, dt);

        if (draggingTrackRef.current !== "top") {
          offsetsRef.current.top += (-44 - scrollBoost) * dt * hoverFactor.top;
        }
        if (draggingTrackRef.current !== "bottom") {
          offsetsRef.current.bottom += (36 + scrollBoost * 0.85) * dt * hoverFactor.bottom;
        }

        const topGroupWidth = (topTrack.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0;
        const bottomGroupWidth = (bottomTrack.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0;
        offsetsRef.current.top = wrap(offsetsRef.current.top, topGroupWidth);
        offsetsRef.current.bottom = wrap(offsetsRef.current.bottom, bottomGroupWidth);

        gsap.set(topTrack, { x: offsetsRef.current.top });
        gsap.set(bottomTrack, { x: offsetsRef.current.bottom });
      };

      gsap.ticker.add(tick);

      return () => {
        gsap.ticker.remove(tick);
        velocityTrigger.kill();
      };
    },
    { scope: stripRef },
  );

  const activeNumber = hovered ? pad(PHOTO_INDEX[hovered.id] + 1) : "";

  return (
    <section id="about" className="overflow-x-clip py-[clamp(5.5rem,10vw,8rem)]" aria-labelledby="about-heading">
      <div className="site-shell">
        <div className="grid items-end gap-x-12 gap-y-5 lg:grid-cols-[auto_minmax(0,30rem)] lg:justify-between">
          <div>
            <h2 className="section-title" id="about-heading">
              About me<span className="title-dot">.</span>
            </h2>
            <p className={`${label} site-muted mt-4`}>Background · Education · Honors</p>
          </div>
          <p className="body-large site-muted">
            Where I studied, what shaped how I work, and the communities I helped build along the way.
          </p>
        </div>

        <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-start">
          <ScrollReveal variant="slide">
            <div className="max-w-[65ch] space-y-5 text-[1.0625rem] leading-[1.7] site-muted">
              <p>
                I studied Computer Science at the University of Science and Technology of Southern Philippines in
                Cagayan de Oro, graduating magna cum laude under a DOST-SEI JLSS scholarship. Alongside coursework, I
                helped found the Computer Science Student Society as Vice President — Internal, shaping how a brand-new
                student organization ran day to day.
              </p>
              <p>
                I like understanding systems from software down to infrastructure — shipping GIS and mapping
                platforms, local-first AI and speech pipelines, and self-hosted Linux and Docker setups. I later
                returned to USTP as part-time faculty to teach Fundamentals of Database Systems to 91 students and
                advise 17 student teams building PostgreSQL applications for local businesses.
              </p>
            </div>
          </ScrollReveal>

          <ScrollReveal variant="slide" delay={80}>
            <article className="rounded-[2px] border border-[var(--line)] bg-[var(--postcard-paper)] text-[var(--postcard-ink)]">
              <header className={`${label} flex h-11 items-stretch border-b border-[var(--line)]`}>
                <span className="flex items-center border-r border-[var(--line)] px-5 text-[var(--postcard-rust)]">
                  01
                </span>
                <h3 className="flex min-w-0 items-center truncate px-5">Education &amp; background</h3>
                <span className="ml-auto flex items-center whitespace-nowrap px-5 text-[var(--postcard-muted)]">
                  2022 – 2026
                </span>
              </header>
              <dl>
                {details.map((item) => (
                  <div
                    key={item.term}
                    className="grid gap-1 border-b border-[var(--line)] px-5 py-4 last:border-b-0 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-x-6"
                  >
                    <dt className={`${label} pt-0.5 text-[var(--postcard-rust)]`}>{item.term}</dt>
                    <dd className="text-[0.9375rem] leading-[1.55]">
                      {"href" in item ? (
                        <a
                          href={item.href}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-baseline gap-1.5 underline-offset-4 hover:text-[var(--postcard-rust)] hover:underline"
                        >
                          <span>{item.value}</span>
                          <FaArrowUpRightFromSquare
                            aria-hidden="true"
                            className="size-3 shrink-0 translate-y-[-0.05em]"
                          />
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      ) : (
                        item.value
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </article>
          </ScrollReveal>
        </div>
      </div>

      {/* Kinetic strip with opposing parallax display type backdrop */}
      <div
        ref={stripRef}
        className="relative mt-16 overflow-hidden border-y border-[var(--line)] bg-[var(--surface-subtle)]/35"
        onMouseLeave={() => setHovered(null)}
      >
        <TypographicBackdrop hoveredShort={hovered?.short ?? null} />

        {/* Soft edge fades so frames emerge smoothly from the page background */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-20 w-10 bg-gradient-to-r from-[var(--background)] to-transparent sm:w-20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-20 w-10 bg-gradient-to-l from-[var(--background)] to-transparent sm:w-20"
        />

        <div className="relative z-10 py-14 sm:py-20">
          <MarqueeTrack
            trackId="top"
            number="01"
            title="Field & campus"
            items={CANDID_PHOTOS}
            alignClass="items-end"
            variant="photo"
            offsetsRef={offsetsRef}
            pausedTrackRef={pausedTrackRef}
            draggingTrackRef={draggingTrackRef}
            hoveredId={hovered?.id ?? null}
            onHover={setHovered}
            onInspect={(id) => setInspectIndex(PHOTO_INDEX[id])}
          />

          <MarqueeTrack
            trackId="bottom"
            number="02"
            title="Honors & society"
            items={EXHIBIT_PHOTOS}
            copies={4}
            alignClass="items-stretch"
            className="mt-16 sm:mt-20"
            variant="exhibit"
            offsetsRef={offsetsRef}
            pausedTrackRef={pausedTrackRef}
            draggingTrackRef={draggingTrackRef}
            hoveredId={hovered?.id ?? null}
            onHover={setHovered}
            onInspect={(id) => setInspectIndex(PHOTO_INDEX[id])}
          />
        </div>

        {/* Bottom survey readout bar */}
        <div className="relative z-20 border-t border-[var(--line)] bg-[var(--background)]/80 backdrop-blur-[2px]">
          <div className="site-shell">
            <div
              aria-live="polite"
              className="flex min-h-10 flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2 text-xs"
            >
              {hovered ? (
                <>
                  <p className="min-w-0 truncate">
                    <span className="font-mono font-semibold text-[var(--accent)]">
                      {activeNumber} / {pad(ALL_PHOTOS.length)}
                    </span>
                    <span className="mx-2 text-[var(--line-strong)]">·</span>
                    <span className="font-semibold text-[var(--foreground)]">{hovered.title}</span>
                    <span className="mx-2 hidden text-[var(--muted)] sm:inline">—</span>
                    <span className="hidden text-[var(--muted)] sm:inline">{hovered.caption}</span>
                  </p>
                  <span className={`${label} shrink-0 text-[var(--muted)]`}>{hovered.date}</span>
                </>
              ) : (
                <>
                  <span className={`${label} site-muted`}>
                    {pad(ALL_PHOTOS.length)} records · 2023 – 2026
                  </span>
                  <span className={`${label} site-muted hidden sm:inline`}>Cagayan de Oro, Philippines</span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <StripModal
        items={ALL_PHOTOS}
        index={inspectIndex}
        onChange={setInspectIndex}
        onClose={() => setInspectIndex(null)}
      />
    </section>
  );
}
