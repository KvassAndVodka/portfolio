import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { contourLevels, type Hill } from "@/lib/contours";

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_CONTENT_TYPE = "image/png";

const FONTS_DIR = join(process.cwd(), "node_modules/geist/dist/fonts");
const DARK_BG = "#141311";
const PAPER = "#fff8ed";
const INK = "#161616";
const ORANGE = "#ff5a24";
const DARK_MUTED = "#a8a196";

export type PostOgOptions = Readonly<{
  kind: "NOTE" | "CASE STUDY";
  slug: string;
  title: string;
  summary: string;
  kicker: string;
  badge?: string;
  date?: string;
  tags?: readonly string[];
}>;

let fontPromise: Promise<
  Array<{ name: string; data: Buffer; weight: 500 | 600 | 900 }>
> | null = null;

function loadFonts() {
  fontPromise ??= Promise.all([
    readFile(join(FONTS_DIR, "geist-sans/Geist-Black.ttf")),
    readFile(join(FONTS_DIR, "geist-sans/Geist-Medium.ttf")),
    readFile(join(FONTS_DIR, "geist-mono/GeistMono-SemiBold.ttf")),
  ]).then(([black, sans, mono]) => [
    { name: "Geist Black", data: black, weight: 900 as const },
    { name: "Geist", data: sans, weight: 500 as const },
    { name: "Geist Mono", data: mono, weight: 600 as const },
  ]);
  return fontPromise;
}

function hashSlug(slug: string): number {
  let hash = 2166136261;
  for (let i = 0; i < slug.length; i++) {
    hash ^= slug.codePointAt(i) ?? 0;
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function seedHills(slug: string): Hill[] {
  const h = hashSlug(slug || "portfolio");
  const x1 = 880 + (h % 220);
  const y1 = 170 + ((h >>> 8) % 180);
  const x2 = 960 + ((h >>> 16) % 190);
  const y2 = 360 + ((h >>> 24) % 170);
  return [
    { x: x1, y: y1, height: 320, spread: 210, stretch: 1.3 },
    { x: x2, y: y2, height: 210, spread: 150 },
  ];
}

export function truncateSummary(text: string, max = 155): string {
  const clean = text.trim().replaceAll(/\s+/g, " ");
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${space > max * 0.6 ? cut.slice(0, space) : cut}…`;
}

function titleFontSize(title: string): number {
  if (title.length <= 34) return 66;
  if (title.length <= 54) return 56;
  return 46;
}

export async function renderPostOgImage(options: PostOgOptions): Promise<ImageResponse> {
  const [fonts, contours] = await Promise.all([
    loadFonts(),
    Promise.resolve(contourLevels(seedHills(options.slug), { ...OG_SIZE, step: 22 })),
  ]);

  const badgeText = options.badge ? `${options.kind} · ${options.badge.toUpperCase()}` : options.kind;
  const summaryText = truncateSummary(options.summary);
  const tags = (options.tags ?? []).slice(0, 3);

  return new ImageResponse(
    (
      <div
        style={{
          background: DARK_BG,
          color: PAPER,
          display: "flex",
          flexDirection: "column",
          height: "100%",
          justifyContent: "space-between",
          padding: "56px 68px",
          position: "relative",
          width: "100%",
        }}
      >
        <svg aria-hidden="true" width={OG_SIZE.width} height={OG_SIZE.height} style={{ left: 0, position: "absolute", top: 0 }}>
          {contours.map((level) => (
            <path
              d={level.d}
              fill="none"
              key={level.elevation}
              stroke={ORANGE}
              strokeOpacity={level.index ? 0.36 : 0.16}
              strokeWidth={level.index ? 2 : 1.1}
            />
          ))}
        </svg>

        <div style={{ alignItems: "center", display: "flex", justifyContent: "space-between" }}>
          <div
            style={{
              background: ORANGE,
              color: INK,
              display: "flex",
              fontFamily: "Geist Mono",
              fontSize: 15,
              letterSpacing: 2,
              padding: "8px 14px",
            }}
          >
            {badgeText}
          </div>
          {options.date && (
            <span style={{ color: DARK_MUTED, fontFamily: "Geist Mono", fontSize: 15, letterSpacing: 2 }}>
              {options.date.toUpperCase()}
            </span>
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", maxWidth: 880 }}>
          <span style={{ color: ORANGE, fontFamily: "Geist Mono", fontSize: 16, letterSpacing: 2.5 }}>
            {options.kicker.toUpperCase()}
          </span>
          <div
            style={{
              color: PAPER,
              display: "flex",
              fontFamily: "Geist Black",
              fontSize: titleFontSize(options.title),
              letterSpacing: -2.4,
              lineHeight: 1.03,
              marginTop: 18,
            }}
          >
            <span>
              {options.title}
              <span style={{ color: ORANGE }}>.</span>
            </span>
          </div>
          {summaryText && (
            <span style={{ color: DARK_MUTED, fontFamily: "Geist", fontSize: 25, lineHeight: 1.42, marginTop: 22 }}>
              {summaryText}
            </span>
          )}
        </div>

        <div
          style={{
            alignItems: "center",
            borderTop: "1px solid rgba(255,248,237,0.16)",
            display: "flex",
            justifyContent: "space-between",
            paddingTop: 20,
          }}
        >
          <div style={{ alignItems: "center", display: "flex" }}>
            <span style={{ fontFamily: "Geist Black", fontSize: 22, letterSpacing: -1 }}>
              JR<span style={{ color: ORANGE }}>.</span>
            </span>
            <span style={{ color: DARK_MUTED, fontFamily: "Geist Mono", fontSize: 15, letterSpacing: 1.8, marginLeft: 18 }}>
              JAVIER RAUT · SOFTWARE ENGINEER
            </span>
          </div>
          <div style={{ alignItems: "center", display: "flex" }}>
            {tags.map((tag) => (
              <span
                key={tag}
                style={{
                  border: "1px solid rgba(255,248,237,0.22)",
                  color: DARK_MUTED,
                  fontFamily: "Geist Mono",
                  fontSize: 13,
                  letterSpacing: 1.2,
                  marginRight: 10,
                  padding: "4px 10px",
                }}
              >
                {tag.toUpperCase()}
              </span>
            ))}
            <span style={{ color: PAPER, fontFamily: "Geist Mono", fontSize: 15, letterSpacing: 1.5, marginLeft: 6 }}>
              portfolio.jmraut.dev
            </span>
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts },
  );
}
