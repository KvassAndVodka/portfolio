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
      commitContributionsByRepository(maxRepositories: 100) {
        repository { isPrivate }
        contributions { totalCount }
      }
      pullRequestContributionsByRepository(maxRepositories: 100) {
        repository { isPrivate }
        contributions { totalCount }
      }
      issueContributionsByRepository(maxRepositories: 100) {
        repository { isPrivate }
        contributions { totalCount }
      }
      pullRequestReviewContributionsByRepository(maxRepositories: 100) {
        repository { isPrivate }
        contributions { totalCount }
      }
      repositoryContributions(first: 100) {
        nodes {
          repository { isPrivate }
        }
      }
    }
  }
}`;

interface GraphQlDay {
  date: string;
  contributionCount: number;
}

export interface GraphQlRepoContribution {
  repository?: { isPrivate?: boolean } | null;
  contributions?: { totalCount?: number } | null;
}

export interface GraphQlCollection {
  restrictedContributionsCount?: number;
  totalRepositoriesWithContributedCommits?: number;
  contributionCalendar?: {
    totalContributions?: number;
    weeks?: Array<{ contributionDays?: GraphQlDay[] }>;
  };
  commitContributionsByRepository?: GraphQlRepoContribution[];
  pullRequestContributionsByRepository?: GraphQlRepoContribution[];
  issueContributionsByRepository?: GraphQlRepoContribution[];
  pullRequestReviewContributionsByRepository?: GraphQlRepoContribution[];
  repositoryContributions?: {
    nodes?: Array<{ repository?: { isPrivate?: boolean } | null } | null>;
  };
}

interface GraphQlResponse {
  data?: {
    viewer?: {
      contributionsCollection?: GraphQlCollection;
    };
  };
}

function sumPublicContributions(entries?: GraphQlRepoContribution[]): number {
  if (!entries) return 0;
  let sum = 0;
  for (const entry of entries) {
    if (entry.repository?.isPrivate === false) {
      sum += entry.contributions?.totalCount ?? 0;
    }
  }
  return sum;
}

/**
 * Derive private contribution count as `total - publicCount` because a `read:user`-only
 * token reports `restrictedContributionsCount: 0` while still including private activity
 * inside `contributionCalendar.totalContributions`.
 */
export function computePrivateCount(total: number, collection: GraphQlCollection): number {
  if (!Array.isArray(collection.commitContributionsByRepository)) {
    return collection.restrictedContributionsCount ?? 0;
  }

  const publicReposCreated = (collection.repositoryContributions?.nodes ?? []).filter(
    (node) => node?.repository?.isPrivate === false,
  ).length;

  const publicCount =
    sumPublicContributions(collection.commitContributionsByRepository) +
    sumPublicContributions(collection.pullRequestContributionsByRepository) +
    sumPublicContributions(collection.issueContributionsByRepository) +
    sumPublicContributions(collection.pullRequestReviewContributionsByRepository) +
    publicReposCreated;

  return Math.max(0, Math.min(total, total - publicCount));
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
    privateCount: computePrivateCount(total, collection ?? {}),
    repos: collection?.totalRepositoriesWithContributedCommits ?? fallbackActivity.repos,
  };
}

const getCachedGitActivity = unstable_cache(fetchLiveGitActivity, ["git-activity-live-v2"], { revalidate: 86_400 });

export async function getGitActivity(): Promise<GitActivitySnapshot> {
  try {
    return await getCachedGitActivity();
  } catch {
    return fallbackActivity;
  }
}
