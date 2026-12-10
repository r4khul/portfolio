import { NextResponse } from "next/server";
import savedEnte from "@/data/ente-pr-snapshot.json";

const REPOSITORIES = {
  ente: {
    repository: "ente/ente",
    author: "r4khul",
  },
  "traccar-client": {
    repository: "traccar/traccar-client",
    author: "r4khul",
  },
  "lichess-mobile": {
    repository: "lichess-org/mobile",
    author: "r4khul",
  },
} as const;

type RepositorySlug = keyof typeof REPOSITORIES;

type GitHubSearchItem = {
  number: number;
  title: string;
  html_url: string;
  state: "open" | "closed";
  body: string | null;
  updated_at: string;
  pull_request?: {
    merged_at: string | null;
  };
};

type GitHubSearchResponse = {
  total_count: number;
  incomplete_results: boolean;
  items: GitHubSearchItem[];
};

function isRepositorySlug(slug: string): slug is RepositorySlug {
  return Object.hasOwn(REPOSITORIES, slug);
}

const MAX_DESCRIPTION_LENGTH = 1_600;
const PAGE_SIZE = 100;
const MAX_RESULTS = 1_000;

function preview(body: string | null, status: "merged" | "review") {
  const markdown = body?.trim();
  if (markdown) {
    if (markdown.length <= MAX_DESCRIPTION_LENGTH) return markdown;

    const truncated = markdown.slice(0, MAX_DESCRIPTION_LENGTH).replace(/\s+\S*$/, "").trimEnd();
    return `${truncated}\n\n…`;
  }

  return status === "merged"
    ? "Merged contribution. Open the pull request on GitHub for the full change set."
    : "Open pull request, currently under review.";
}

type Lines = { additions: number; deletions: number };

type GitHubLinesResponse = {
  data?: {
    search?: {
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
      nodes: Array<{ number?: number; additions?: number; deletions?: number }>;
    };
  };
};

/**
 * The lines each merged pull request changed. Search does not carry them and
 * GraphQL needs a token, so without one, or if this fails, there are none and
 * the page counts from its saved copy.
 */
async function fetchLines(
  project: (typeof REPOSITORIES)[RepositorySlug],
  token: string,
  signal: AbortSignal,
): Promise<Map<number, Lines>> {
  const lines = new Map<number, Lines>();
  const query = `query($q: String!, $after: String) {
    search(query: $q, type: ISSUE, first: 100, after: $after) {
      pageInfo { hasNextPage endCursor }
      nodes { ... on PullRequest { number additions deletions } }
    }
  }`;
  const q = `repo:${project.repository} author:${project.author} is:pr is:public is:merged`;

  try {
    let after: string | null = null;
    for (let page = 0; page < MAX_RESULTS / PAGE_SIZE; page++) {
      const response: Response = await fetch("https://api.github.com/graphql", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "User-Agent": "Portfolio-App" },
        body: JSON.stringify({ query, variables: { q, after } }),
        signal,
      });
      if (!response.ok) break;
      const search: NonNullable<GitHubLinesResponse["data"]>["search"] = ((await response.json()) as GitHubLinesResponse).data?.search;
      if (!search) break;
      for (const node of search.nodes) {
        if (Number.isInteger(node.number) && Number.isInteger(node.additions) && Number.isInteger(node.deletions)) {
          lines.set(node.number!, { additions: node.additions!, deletions: node.deletions! });
        }
      }
      if (!search.pageInfo.hasNextPage) break;
      after = search.pageInfo.endCursor;
    }
  } catch {
    // The list still loads; its lines come from the saved copy.
  }
  return lines;
}

/** pull requests whose lines the Ente page already has, from its saved copy */
const savedEnteNumbers = new Set(savedEnte.map((pr) => pr.number));
/** at most this many pull requests are looked up one by one per refresh */
const MAX_LOOKUPS = 25;

/**
 * Lines for merged pull requests newer than the saved copy, looked up one by
 * one. A merged pull request never changes, so each answer is kept for a day,
 * and this works without a token, so the totals stay current either way.
 */
async function fetchNewLines(
  project: (typeof REPOSITORIES)[RepositorySlug],
  numbers: number[],
  headers: HeadersInit,
  signal: AbortSignal,
): Promise<Map<number, Lines>> {
  const found = await Promise.all(
    numbers.slice(0, MAX_LOOKUPS).map(async (number) => {
      try {
        const response = await fetch(`https://api.github.com/repos/${project.repository}/pulls/${number}`, {
          headers,
          signal,
          next: { revalidate: 86_400 },
        });
        if (!response.ok) return null;
        const { additions, deletions } = (await response.json()) as Partial<Lines>;
        return Number.isInteger(additions) && Number.isInteger(deletions)
          ? ([number, { additions: additions!, deletions: deletions! }] as const)
          : null;
      } catch {
        return null;
      }
    }),
  );
  return new Map(found.filter((entry) => entry !== null));
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  if (!isRepositorySlug(slug)) {
    return NextResponse.json({ error: "No pull requests are available for this project." }, { status: 404 });
  }

  const project = REPOSITORIES[slug];
  const endpoint = new URL("https://api.github.com/search/issues");
  // This response is public even when GitHub authenticates the search.
  endpoint.searchParams.set("q", `repo:${project.repository} author:${project.author} is:pr is:public AND (is:open OR is:merged)`);
  endpoint.searchParams.set("advanced_search", "true");
  endpoint.searchParams.set("sort", "updated");
  endpoint.searchParams.set("order", "desc");
  endpoint.searchParams.set("per_page", String(PAGE_SIZE));

  const publicHeaders = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "Portfolio-App",
  };
  const token = process.env.GITHUB_PAT;
  const headers = token ? { ...publicHeaders, Authorization: `Bearer ${token}` } : publicHeaders;
  const signal = AbortSignal.timeout(7_000);

  async function fetchPage(page: number) {
    const url = new URL(endpoint);
    url.searchParams.set("page", String(page));
    const options = { headers, signal, next: { revalidate: 900 } };
    let response = await fetch(url, options);
    if (token && response.status === 401) {
      response = await fetch(url, { ...options, headers: publicHeaders });
    }
    if (!response.ok) throw new Error(`GitHub search failed: ${response.status}`);

    const result = (await response.json()) as GitHubSearchResponse;
    if (
      result.incomplete_results ||
      !Number.isInteger(result.total_count) ||
      result.total_count < 0 ||
      result.total_count > MAX_RESULTS ||
      !Array.isArray(result.items)
    ) {
      throw new Error("GitHub search did not return a complete result set");
    }
    return result;
  }

  try {
    const [first, lines] = await Promise.all([fetchPage(1), token ? fetchLines(project, token, signal) : new Map()]);
    const remainingPages = Math.max(0, Math.ceil(first.total_count / PAGE_SIZE) - 1);
    const rest = await Promise.all(Array.from({ length: remainingPages }, (_, index) => fetchPage(index + 2)));
    const items = [first, ...rest].flatMap((page) => page.items);
    const uniqueItems = new Map(items.map((item) => [item.number, item]));
    if (uniqueItems.size < first.total_count) {
      throw new Error("GitHub search ended before all results were returned");
    }

    const kept = [...uniqueItems.values()]
      // Closed PRs are deliberately excluded unless GitHub marks them as merged.
      .filter((item) => item.state === "open" || Boolean(item.pull_request?.merged_at));

    // Only the Ente page counts lines; fill in any merged pull request that neither GitHub's
    // answer above nor the page's saved copy covers.
    if (slug === "ente") {
      const missing = kept
        .filter((item) => item.state !== "open" && !lines.has(item.number) && !savedEnteNumbers.has(item.number))
        .map((item) => item.number);
      if (missing.length) {
        for (const [number, found] of await fetchNewLines(project, missing, headers, signal)) lines.set(number, found);
      }
    }

    const pullRequests = kept
      .map((item) => {
        const status = item.state === "open" ? "review" : "merged";

        return {
          number: item.number,
          title: `PR #${item.number}`,
          fullTitle: item.title,
          url: item.html_url,
          status,
          description: preview(item.body, status),
          updatedAt: item.updated_at,
          ...lines.get(item.number),
        };
      });

    return NextResponse.json(
      {
        pullRequests,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=60",
        },
      },
    );
  } catch (error) {
    console.error("Could not load GitHub pull requests:", error);
    return NextResponse.json({ error: "GitHub pull requests are temporarily unavailable." }, { status: 502 });
  }
}
