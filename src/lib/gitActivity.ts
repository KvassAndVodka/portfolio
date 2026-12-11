import { unstable_cache } from "next/cache";
import fallbackActivity from "@/lib/gitActivity.json";

export interface GitActivitySnapshot {
  asOf: string;
  start: string;
  counts: number[];
  total: number;
  privateCount: number;
  repos: number;
}

const QUERY = `query {
  viewer {
    contributionsCollection {
      restrictedContributionsCount
      totalRepositoriesWithContributedCommits
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
          }
        }
      }
    }
  }
}`;

interface GraphQlDay {
  date: string;
  contributionCount: number;
}

interface GraphQlResponse {
  data?: {
    viewer?: {
      contributionsCollection?: {
        restrictedContributionsCount?: number;
        totalRepositoriesWithContributedCommits?: number;
        contributionCalendar?: {
          totalContributions?: number;
          weeks?: Array<{ contributionDays?: GraphQlDay[] }>;
        };
      };
    };
  };
}

async function fetchLiveGitActivity(): Promise<GitActivitySnapshot> {
  const token = process.env.GITHUB_STATS_TOKEN?.trim();
  if (!token) throw new Error("GITHUB_STATS_TOKEN is not set");

  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "portfolio.jmraut.dev",
    },
    body: JSON.stringify({ query: QUERY }),
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`GitHub GraphQL returned HTTP ${res.status}`);

  const json = (await res.json()) as GraphQlResponse;
  const collection = json.data?.viewer?.contributionsCollection;
  const calendar = collection?.contributionCalendar;
  const days = calendar?.weeks?.flatMap((week) => week.contributionDays ?? []) ?? [];
  const total = calendar?.totalContributions;

  if (days.length < 365 || typeof total !== "number" || !Number.isInteger(total)) {
    throw new Error("GitHub returned an incomplete contribution calendar");
  }

  return {
    asOf: new Date().toISOString().slice(0, 10),
    start: days[0].date,
    counts: days.map((day) => day.contributionCount),
    total,
    privateCount: collection?.restrictedContributionsCount ?? 0,
    repos: collection?.totalRepositoriesWithContributedCommits ?? fallbackActivity.repos,
  };
}

const getCachedGitActivity = unstable_cache(fetchLiveGitActivity, ["git-activity-live"], { revalidate: 86_400 });

export async function getGitActivity(): Promise<GitActivitySnapshot> {
  try {
    return await getCachedGitActivity();
  } catch {
    return fallbackActivity;
  }
}
