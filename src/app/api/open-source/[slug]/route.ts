import { NextResponse } from "next/server";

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
    const first = await fetchPage(1);
    const remainingPages = Math.max(0, Math.ceil(first.total_count / PAGE_SIZE) - 1);
    const rest = await Promise.all(Array.from({ length: remainingPages }, (_, index) => fetchPage(index + 2)));
    const items = [first, ...rest].flatMap((page) => page.items);
    const uniqueItems = new Map(items.map((item) => [item.number, item]));
    if (uniqueItems.size < first.total_count) {
      throw new Error("GitHub search ended before all results were returned");
    }

    const pullRequests = [...uniqueItems.values()]
      // Closed PRs are deliberately excluded unless GitHub marks them as merged.
      .filter((item) => item.state === "open" || Boolean(item.pull_request?.merged_at))
      .map((item) => {
        const status = item.state === "open" ? "review" : "merged";

        return {
          title: `PR #${item.number}`,
          fullTitle: item.title,
          url: item.html_url,
          status,
          description: preview(item.body, status),
          updatedAt: item.updated_at,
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
