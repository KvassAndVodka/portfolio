import { geoContains, geoNaturalEarth1, geoPath } from "d3-geo";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { alpha2ToNumeric } from "i18n-iso-countries";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import worldAtlas from "world-atlas/countries-110m.json";
import DotsReveal from "@/components/admin/DotsReveal";

interface CountryStat {
  countryCode: string;
  views: number;
  visitors: number;
}

interface CountryProperties {
  name: string;
}

type CountryFeature = Feature<Geometry, CountryProperties>;

const MAP_WIDTH = 960;
const MAP_HEIGHT = 500;
const regionNames = new Intl.DisplayNames(["en"], { type: "region" });

const atlas = worldAtlas as unknown as Topology<{
  countries: GeometryCollection<CountryProperties>;
}>;

const countryFeatures = (
  feature(atlas, atlas.objects.countries) as FeatureCollection<Geometry, CountryProperties>
).features.filter((country) => String(country.id).padStart(3, "0") !== "010");

const countryCollection: FeatureCollection<Geometry, CountryProperties> = {
  type: "FeatureCollection",
  features: countryFeatures,
};

const projection = geoNaturalEarth1().fitExtent(
  [[10, 10], [MAP_WIDTH - 10, MAP_HEIGHT - 10]],
  countryCollection,
);
const mapPath = geoPath(projection);

function countryName(countryCode: string) {
  try {
    return regionNames.of(countryCode) || countryCode;
  } catch {
    return countryCode;
  }
}

function numericCountryCode(countryCode: string) {
  return alpha2ToNumeric(countryCode)?.padStart(3, "0");
}

// The world as a dot screen: each cell holds the numeric code of the country under it, or null for sea.
// Sampled once per server process; only the visitor counts change per request.
const COLS = 132;
const ROWS = 68;
const CELL_W = MAP_WIDTH / COLS;
const CELL_H = MAP_HEIGHT / ROWS;
const countryBoxes = countryFeatures.map((country) => ({ country, box: mapPath.bounds(country), code: String(country.id).padStart(3, "0") }));
const landCells = Array.from({ length: ROWS * COLS }, (_, index) => {
  const x = ((index % COLS) + 0.5) * CELL_W;
  const y = (Math.floor(index / COLS) + 0.5) * CELL_H;
  const lonLat = projection.invert?.([x, y]);
  if (!lonLat) return null;
  const hit = countryBoxes.find(({ country, box }) => x >= box[0][0] && x <= box[1][0] && y >= box[0][1] && y <= box[1][1] && geoContains(country, lonLat));
  return hit ? { x, y, code: hit.code } : null;
}).filter((cell) => cell !== null);
// Small countries (the Philippines) can fall between grid points, so each country with readers also gets a dot at its centre.
const centres = new Map(countryFeatures.map((country) => [String(country.id).padStart(3, "0"), mapPath.centroid(country)]));
const home = projection([124.65, 8.48]) ?? [0, 0]; // Cagayan de Oro

export default function VisitorCountryMap({ countries }: Readonly<{ countries: CountryStat[] }>) {
  const maximumVisitors = Math.max(...countries.map((country) => country.visitors), 1);
  const countriesByNumericCode = new Map(
    countries.flatMap((country) => {
      const numericCode = numericCountryCode(country.countryCode);
      return numericCode ? [[numericCode, country] as const] : [];
    }),
  );

  return (
    <section className="admin-panel overflow-hidden" aria-labelledby="countries-heading">
      <div className="border-b border-[var(--admin-border)] p-5 md:px-6">
        <h2 id="countries-heading" className="admin-section-title" title="Country-level estimates from aggregated IP data">Visitors by country</h2>
      </div>

      {/* The dot world spans full width; country ranking sits in a 2-column grid underneath. */}
      <div>
        <figure className="min-w-0 p-3 sm:p-5 md:p-6">
          <DotsReveal>
            <svg
              className="visitor-map-svg block h-auto w-full"
              viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
              role="img"
              aria-labelledby="visitor-map-title visitor-map-description"
            >
              <title id="visitor-map-title">Estimated visitors by country</title>
              <desc id="visitor-map-description">
                A dot screen of the world. Countries with more estimated visitors print larger orange dots. Exact values are available by focusing a country with visitors and in the ranking beside the map.
              </desc>
              {landCells.map((cell) => {
                const stat = countriesByNumericCode.get(cell.code);
                const intensity = stat ? Math.log1p(stat.visitors) / Math.log1p(maximumVisitors) : 0;
                return (
                  <circle
                    
                    key={`${cell.x}-${cell.y}`}
                    cx={cell.x}
                    cy={cell.y}
                    r={stat ? 1.7 + intensity * 2.2 : 1.15}
                    fill={stat ? "var(--accent)" : "color-mix(in srgb, var(--muted) 75%, var(--background))"}
                  />
                );
              })}
              {countries.map((country) => {
                const code = numericCountryCode(country.countryCode);
                const centre = code ? centres.get(code) : undefined;
                if (!centre) return null;
                const intensity = Math.log1p(country.visitors) / Math.log1p(maximumVisitors);
                return <circle key={country.countryCode} cx={centre[0]} cy={centre[1]} r={2.2 + intensity * 2.6} fill="var(--accent)" />;
              })}
              {countryFeatures.map((country) => {
                const numericCode = String(country.id).padStart(3, "0");
                const countryStat = countriesByNumericCode.get(numericCode);
                const path = countryStat ? mapPath(country as CountryFeature) : null;
                if (!path || !countryStat) return null;

                const label = `${countryName(countryStat.countryCode)}: ${countryStat.visitors.toLocaleString()} estimated visitors and ${countryStat.views.toLocaleString()} page views`;

                return (
                  <path
                    key={numericCode}
                    d={path}
                    fill="transparent"
                    className="visitor-country"
                    tabIndex={0}
                    aria-label={label}
                  >
                    <title>{label}</title>
                  </path>
                );
              })}
              <circle cx={home[0]} cy={home[1]} r="7" fill="none" stroke="var(--foreground)" strokeWidth="1.5" />
              <text x={home[0] + 11} y={home[1] + 4} className="fill-[var(--foreground)] font-mono text-[12px] font-semibold">CDO</text>
            </svg>
            </DotsReveal>

            <figcaption className="mt-2 flex flex-col gap-2 text-xs admin-muted sm:flex-row sm:items-center sm:justify-between">
              <span>Estimates · CDO marked</span>
              <span className="flex items-center gap-1.5" aria-label="Dot size scale from fewer to more visitors">
                <span>Fewer</span>
                {[1.7, 2.6, 3.9].map((r) => (
                  <svg key={r} width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><circle cx="5" cy="5" r={r} fill="var(--accent)" /></svg>
                ))}
                <span>More</span>
              </span>
            </figcaption>
          </figure>

        {countries.length > 0 ? (
          <ol className="grid border-t border-[var(--admin-border)] sm:grid-cols-2">
            {countries.slice(0, 8).map((country, index) => (
              <li
                key={country.countryCode}
                className="grid min-h-16 grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-[var(--admin-border)] px-5 py-3 sm:odd:border-r"
              >
                <span className="text-xs tabular-nums admin-muted">{index + 1}</span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{countryName(country.countryCode)}</p>
                  <p className="mt-0.5 text-xs admin-muted">
                    <span data-count={country.views} data-count-key={`country-p-${country.countryCode}`}>
                      {country.views.toLocaleString()}
                    </span>{" "}
                    views
                  </p>
                </div>
                <div className="text-right">
                  <strong
                    data-count={country.visitors}
                    data-count-key={`country-v-${country.countryCode}`}
                    className="block text-sm tabular-nums"
                  >
                    {country.visitors.toLocaleString()}
                  </strong>
                  <span className="text-[0.6875rem] admin-muted">visitors</span>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <div className="border-t border-[var(--admin-border)] px-5 py-4 md:px-6">
            <p className="text-sm font-medium">No visitor countries yet</p>
            <p className="mt-0.5 text-xs admin-muted">
              Local and private-network traffic cannot be geolocated. Countries appear after public visits are resolved.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
