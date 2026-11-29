import { NextResponse } from "next/server";
import { isGitHubCalendar, type GitHubCalendar, type GitHubCalendarResponse } from "@/lib/github-calendar";
import bundledCalendar from "@/lib/github-calendar-snapshot.json";
import { createRedis } from "@/lib/redis";

const snapshotKey = "github:r4khul:contribution-calendar:v1";
const snapshotStore = process.env.REDIS_KV_REST_API_URL && process.env.REDIS_KV_REST_API_TOKEN
  ? createRedis({ signal: () => AbortSignal.timeout(2_000), retry: false })
  : null;

let lastSuccessful: GitHubCalendar = bundledCalendar;
let refreshInFlight: Promise<GitHubCalendarResponse> | undefined;

// A slower refresh can finish after a newer one in another server instance.
const saveSnapshot = `
  local current = redis.call('GET', KEYS[1])
  if current then
    local ok, snapshot = pcall(cjson.decode, current)
    if ok and type(snapshot) == 'table' and type(snapshot.updatedAt) == 'string'
      and snapshot.updatedAt > ARGV[1] then
      return 0
    end
  end
  redis.call('SET', KEYS[1], ARGV[2])
  return 1
`;

function attribute(tag: string, name: string): string | undefined {
  return tag.match(new RegExp(`\\b${name}="([^"]+)"`))?.[1];
}

function parseGitHubCalendar(html: string, updatedAt: string): GitHubCalendar {
  const labels = new Map<string, number>();

  for (const match of html.matchAll(/<tool-tip\b[^>]*>[\s\S]*?<\/tool-tip>/g)) {
    const tag = match[0];
    const id = attribute(tag, "for");
    const label = tag.replace(/<[^>]+>/g, "").trim();
    const count = label.match(/^(\d[\d,]*) contributions?\b/);

    if (id && (count || /^No contributions\b/.test(label))) {
      labels.set(id, count ? Number(count[1].replaceAll(",", "")) : 0);
    }
  }

  const contributions: GitHubCalendar["contributions"] = [];

  for (const match of html.matchAll(/<td\b[^>]*>/g)) {
    const tag = match[0];
    const date = attribute(tag, "data-date");
    if (!date) continue;

    const id = attribute(tag, "id");
    const count = id === undefined ? undefined : labels.get(id);
    if (count === undefined) {
      throw new Error("GitHub contribution calendar has an invalid day");
    }

    contributions.push({ date, count });
  }

  const heading = html.match(/<h2\b[^>]*\bid="js-contribution-activity-description"[^>]*>([\s\S]*?)<\/h2>/);
  const headingText = heading?.[1].replace(/<[^>]+>/g, "").trim();
  const headingCount = headingText?.match(/^(\d[\d,]*)\s+contributions?\b/);

  contributions.sort((a, b) => a.date.localeCompare(b.date));
  // GitHub's headline can include contributions outside the visible squares.
  const totalContributions = headingCount ? Number(headingCount[1].replaceAll(",", "")) : NaN;
  const calendar = { contributions, totalContributions, updatedAt };
  if (!isGitHubCalendar(calendar)) {
    throw new Error("GitHub contribution calendar is incomplete");
  }
  return calendar;
}

async function refreshCalendar(): Promise<GitHubCalendarResponse> {
  const updatedAt = new Date().toISOString();
  try {
    // GitHub's public profile calendar includes the visible private contribution
    // counts and uses the same day boundaries visitors see on github.com.
    const response = await fetch("https://github.com/users/r4khul/contributions", {
      headers: { Accept: "text/html" },
      cache: "no-store",
      signal: AbortSignal.timeout(4_000),
    });

    if (!response.ok) {
      throw new Error(`GitHub calendar request failed: ${response.status}`);
    }

    const calendar = parseGitHubCalendar(await response.text(), updatedAt);
    lastSuccessful = calendar;
    await snapshotStore?.eval(saveSnapshot, [snapshotKey], [updatedAt, JSON.stringify(calendar)]).catch((error) => {
      console.error("Failed to save GitHub contribution calendar:", error);
    });
    return { ...calendar, stale: false };
  } catch (error) {
    console.error("Failed to load GitHub contribution calendar:", error);
    const saved: unknown = await snapshotStore?.get(snapshotKey).catch((error) => {
      console.error("Failed to read saved GitHub contribution calendar:", error);
    });
    if (isGitHubCalendar(saved) && saved.updatedAt > lastSuccessful.updatedAt) {
      lastSuccessful = saved;
    }
    return { ...lastSuccessful, stale: true };
  }
}

export async function GET() {
  refreshInFlight ??= refreshCalendar().finally(() => {
    refreshInFlight = undefined;
  });
  const calendar = await refreshInFlight;
  return NextResponse.json(calendar, {
    headers: {
      "Cache-Control": calendar.stale
        ? "public, s-maxage=30"
        : "public, s-maxage=60, stale-while-revalidate=60",
    },
  });
}
