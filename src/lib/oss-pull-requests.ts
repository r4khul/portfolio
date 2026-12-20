/*
 * My pull requests to a project, kept current without a schedule. GitHub
 * cannot tell this site when a pull request changes (that would take a webhook
 * on a repository I do not own), so each visit asks: at most every 30 seconds,
 * and only for what changed since the last ask, which is one small search.
 * Every few hours a full search starts over, for anything a quick one missed.
 * The list is kept in Redis so every server instance shares it and a cold one
 * answers at once; without Redis it lives in memory.
 */

import type { OssPr } from "@/data/profile";
import { createRedis } from "@/lib/redis";

export const REPOSITORIES = {
  ente: { repository: "ente/ente", author: "r4khul" },
  "traccar-client": { repository: "traccar/traccar-client", author: "r4khul" },
  "lichess-mobile": { repository: "lichess-org/mobile", author: "r4khul" },
} as const;

export type RepositorySlug = keyof typeof REPOSITORIES;
type Project = (typeof REPOSITORIES)[RepositorySlug];

export function isRepositorySlug(slug: string): slug is RepositorySlug {
  return Object.hasOwn(REPOSITORIES, slug);
}

export type LivePr = OssPr & { number: number; updatedAt: string };

export type PullRequests = {
  pullRequests: LivePr[];
  /** when GitHub was last asked */
  syncedAt: string;
  /** true when GitHub could not be asked just now, so this is the last answer */
  stale: boolean;
};

type Stored = {
  syncedAt: string;
  /** when the last full search ran */
  fullAt: string;
  prs: LivePr[];
};

/** how long an answer stands before the next visit asks GitHub again */
const FRESH_FOR = 30_000;
/** how far behind the last ask a quick search reaches, since GitHub's search index can lag */
const OVERLAP = 10 * 60_000;
/** how often the whole list is searched again */
const FULL_EVERY = 6 * 60 * 60_000;
const PAGE_SIZE = 100;
const MAX_PAGES = 10;
const MAX_DESCRIPTION_LENGTH = 1_600;
/** merged pull requests whose lines are looked up one by one, per sync, when GraphQL is unavailable */
const MAX_LOOKUPS = 25;

const store = process.env.REDIS_KV_REST_API_URL && process.env.REDIS_KV_REST_API_TOKEN
  ? createRedis({ signal: () => AbortSignal.timeout(2_000), retry: false })
  : null;
const memory = new Map<RepositorySlug, Stored>();
const inFlight = new Map<RepositorySlug, Promise<PullRequests>>();

const key = (slug: RepositorySlug) => `github:r4khul:pull-requests:${slug}:v1`;

// Another instance may finish a slower sync after a newer one; the newer list wins.
const saveIfNewer = `
  local current = redis.call('GET', KEYS[1])
  if current then
    local ok, stored = pcall(cjson.decode, current)
    if ok and type(stored) == 'table' and type(stored.syncedAt) == 'string'
      and stored.syncedAt > ARGV[1] then
      return 0
    end
  end
  redis.call('SET', KEYS[1], ARGV[2])
  return 1
`;

function isStored(value: unknown): value is Stored {
  const stored = value as Stored;
  return Boolean(stored) && typeof stored.syncedAt === "string" && typeof stored.fullAt === "string" && Array.isArray(stored.prs);
}

async function load(slug: RepositorySlug): Promise<Stored | undefined> {
  const saved: unknown = await store?.get(key(slug)).catch((error) => {
    console.error("Could not read saved pull requests:", error);
  });
  const known = memory.get(slug);
  if (isStored(saved) && (!known || saved.syncedAt > known.syncedAt)) memory.set(slug, saved);
  return memory.get(slug);
}

async function save(slug: RepositorySlug, next: Stored) {
  const known = memory.get(slug);
  if (!known || next.syncedAt >= known.syncedAt) memory.set(slug, next);
  await store?.eval(saveIfNewer, [key(slug)], [next.syncedAt, JSON.stringify(next)]).catch((error) => {
    console.error("Could not save pull requests:", error);
  });
}

/** a pull request as either GitHub API gives it */
type Found = {
  number: number;
  title: string;
  url: string;
  state: "OPEN" | "MERGED" | "CLOSED";
  body: string | null;
  updatedAt: string;
  additions?: number;
  deletions?: number;
};

function query(project: Project, since: string | null) {
  // Seconds only: GitHub's search reads 2026-12-20T10:00:00Z, not milliseconds.
  const updated = since ? ` updated:>=${since.replace(/\.\d+Z$/, "Z")}` : "";
  return `repo:${project.repository} author:${project.author} is:pr is:public${updated}`;
}

class Unauthorized extends Error {}

async function searchGraphQL(q: string, token: string, signal: AbortSignal): Promise<Found[]> {
  const graphql = `query($q: String!, $after: String) {
    search(query: $q, type: ISSUE, first: ${PAGE_SIZE}, after: $after) {
      pageInfo { hasNextPage endCursor }
      nodes { ... on PullRequest { number title url state body updatedAt additions deletions } }
    }
  }`;
  const found: Found[] = [];
  let after: string | null = null;
  for (let page = 0; page < MAX_PAGES; page++) {
    const response: Response = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "User-Agent": "Portfolio-App" },
      body: JSON.stringify({ query: graphql, variables: { q, after } }),
      cache: "no-store",
      signal,
    });
    if (response.status === 401) throw new Unauthorized();
    if (!response.ok) throw new Error(`GitHub GraphQL search failed: ${response.status}`);
    const { data, errors } = (await response.json()) as {
      data?: { search?: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: Found[] } };
      errors?: unknown[];
    };
    const search = data?.search;
    if (!search || errors?.length) throw new Error("GitHub GraphQL search returned no result");
    found.push(...search.nodes.filter((node) => Number.isInteger(node.number)));
    if (!search.pageInfo.hasNextPage) return found;
    after = search.pageInfo.endCursor;
  }
  throw new Error("GitHub GraphQL search had more pages than expected");
}

type RestItem = {
  number: number;
  title: string;
  html_url: string;
  state: "open" | "closed";
  body: string | null;
  updated_at: string;
  pull_request?: { merged_at: string | null };
};

const publicHeaders = {
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "Portfolio-App",
};

/** the same search without a token: no lines, and GitHub allows ten a minute */
async function searchRest(q: string, signal: AbortSignal): Promise<Found[]> {
  const found: Found[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const url = new URL("https://api.github.com/search/issues");
    url.searchParams.set("q", q);
    url.searchParams.set("per_page", String(PAGE_SIZE));
    url.searchParams.set("page", String(page));
    const response = await fetch(url, { headers: publicHeaders, cache: "no-store", signal });
    if (!response.ok) throw new Error(`GitHub search failed: ${response.status}`);
    const result = (await response.json()) as { total_count: number; incomplete_results: boolean; items: RestItem[] };
    if (result.incomplete_results || !Array.isArray(result.items)) {
      throw new Error("GitHub search did not return a complete result set");
    }
    for (const item of result.items) {
      found.push({
        number: item.number,
        title: item.title,
        url: item.html_url,
        state: item.state === "open" ? "OPEN" : item.pull_request?.merged_at ? "MERGED" : "CLOSED",
        body: item.body,
        updatedAt: item.updated_at,
      });
    }
    if (page * PAGE_SIZE >= result.total_count) return found;
  }
  throw new Error("GitHub search had more pages than expected");
}

/** lines for merged pull requests the token-free search left without them; a merged one never changes */
async function lookUpLines(project: Project, prs: LivePr[], signal: AbortSignal) {
  const missing = prs.filter((pr) => pr.status === "merged" && pr.additions === undefined).slice(0, MAX_LOOKUPS);
  await Promise.all(
    missing.map(async (pr) => {
      try {
        const response = await fetch(`https://api.github.com/repos/${project.repository}/pulls/${pr.number}`, {
          headers: publicHeaders,
          signal,
          next: { revalidate: 86_400 },
        });
        if (!response.ok) return;
        const { additions, deletions } = (await response.json()) as { additions?: number; deletions?: number };
        if (Number.isInteger(additions) && Number.isInteger(deletions)) Object.assign(pr, { additions, deletions });
      } catch {
        // Counted from the saved copy until a later sync finds them.
      }
    }),
  );
}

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

function toPr(found: Found, before: LivePr | undefined): LivePr {
  const status = found.state === "OPEN" ? "review" : "merged";
  const additions = found.additions ?? before?.additions;
  const deletions = found.deletions ?? before?.deletions;
  return {
    number: found.number,
    title: `PR #${found.number}`,
    fullTitle: found.title,
    url: found.url,
    status,
    description: preview(found.body, status),
    updatedAt: found.updatedAt,
    ...(additions !== undefined && deletions !== undefined && { additions, deletions }),
  };
}

async function sync(slug: RepositorySlug, stored: Stored | undefined): Promise<Stored> {
  const project = REPOSITORIES[slug];
  const startedAt = new Date().toISOString();
  const full = !stored || Date.now() - Date.parse(stored.fullAt) > FULL_EVERY;
  const since = full ? null : new Date(Date.parse(stored.syncedAt) - OVERLAP).toISOString();
  const q = query(project, since);
  const signal = AbortSignal.timeout(9_000);

  const token = process.env.GITHUB_PAT;
  let found: Found[] | undefined;
  if (token) {
    try {
      found = await searchGraphQL(q, token, signal);
    } catch (error) {
      if (!(error instanceof Unauthorized)) throw error;
      console.error("GITHUB_PAT was refused; searching without it");
    }
  }
  const withLines = Boolean(found);
  found ??= await searchRest(q, signal);

  const before = new Map(stored?.prs.map((pr) => [pr.number, pr]));
  const prs = full ? new Map<number, LivePr>() : new Map(before);
  for (const pr of found) {
    // A pull request closed without merging leaves the list.
    if (pr.state === "CLOSED") prs.delete(pr.number);
    else prs.set(pr.number, toPr(pr, before.get(pr.number)));
  }
  const list = [...prs.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  if (!withLines) await lookUpLines(project, list, signal);

  const next = { syncedAt: startedAt, fullAt: full ? startedAt : stored.fullAt, prs: list };
  await save(slug, next);
  return next;
}

/**
 * The pull requests as GitHub has them now, or as of its last answer if it
 * cannot be asked. Throws only when there has never been an answer.
 */
export async function getPullRequests(slug: RepositorySlug): Promise<PullRequests> {
  const running = inFlight.get(slug);
  if (running) return running;

  const refresh = (async () => {
    const stored = await load(slug);
    if (stored && Date.now() - Date.parse(stored.syncedAt) < FRESH_FOR) {
      return { pullRequests: stored.prs, syncedAt: stored.syncedAt, stale: false };
    }
    try {
      const next = await sync(slug, stored);
      return { pullRequests: next.prs, syncedAt: next.syncedAt, stale: false };
    } catch (error) {
      console.error("Could not sync pull requests from GitHub:", error);
      if (!stored) throw error;
      return { pullRequests: stored.prs, syncedAt: stored.syncedAt, stale: true };
    }
  })().finally(() => inFlight.delete(slug));
  inFlight.set(slug, refresh);
  return refresh;
}
