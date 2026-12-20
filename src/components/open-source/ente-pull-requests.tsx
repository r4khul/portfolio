"use client";

import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { Bug, FileDiff, GitMerge, GitPullRequest, Sparkles, Wrench, type LucideIcon } from "lucide-react";
import { type OssContribution, type OssPr } from "@/data/profile";
import { OpenSourceList } from "@/components/open-source/open-source-list";
import { compact, prStats, type PrForStats } from "@/lib/pr-kinds";
import type { PullRequests } from "@/lib/oss-pull-requests";
import saved from "@/data/ente-pr-snapshot.json";

// What the page counts from if GitHub has never answered: every pull request as
// of the last snapshot (scripts/snapshot_ente_prs.sh), and the lines each one changed.
const snapshot = saved as PrForStats[];
const savedLines = new Map(snapshot.map((pr) => [pr.number, { additions: pr.additions ?? 0, deletions: pr.deletions ?? 0 }]));

function forStats(pr: OssPr): PrForStats {
  return { ...pr, number: Number(pr.url.match(/\/pull\/(\d+)/)?.[1]), title: pr.fullTitle };
}

/** how often an open page asks again while it is in view */
const POLL_INTERVAL = 60_000;
/** a page coming back into view asks again if its last ask is older than this */
const REFOCUS_AFTER = 30_000;

type Feed = { pullRequests: OssPr[]; syncedAt: string; stale: boolean };

export function EntePullRequests({
  contribution,
  initial,
}: {
  contribution: OssContribution;
  /** the pull requests as of the page's last render, if GitHub had answered */
  initial: PullRequests | null;
}) {
  // The descriptions I wrote for some pull requests read better than their GitHub bodies.
  const withMyDescriptions = useMemo(() => {
    const mine = new Map(contribution.prs.map((pr) => [pr.url, pr.description]));
    return (latest: PullRequests): Feed => ({
      ...latest,
      pullRequests: latest.pullRequests.map((pr) => ({ ...pr, description: mine.get(pr.url) || pr.description })),
    });
  }, [contribution.prs]);

  const [feed, setFeed] = useState<Feed | null>(() =>
    initial?.pullRequests.length ? withMyDescriptions(initial) : null,
  );

  useEffect(() => {
    const controller = new AbortController();
    let askedAt = 0;

    async function refresh() {
      if (document.visibilityState !== "visible") return;
      askedAt = Date.now();
      try {
        const response = await fetch(`/api/open-source/${contribution.slug}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!response.ok) return;

        const latest = (await response.json()) as PullRequests;
        if (!Array.isArray(latest.pullRequests) || latest.pullRequests.length === 0 || controller.signal.aborted) return;
        setFeed(withMyDescriptions(latest));
      } catch {
        // Keep the pull requests already on the page when a refresh fails.
      }
    }

    function onVisibilityChange() {
      if (Date.now() - askedAt > REFOCUS_AFTER) void refresh();
    }

    void refresh();
    const interval = window.setInterval(() => void refresh(), POLL_INTERVAL);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      controller.abort();
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [contribution.slug, withMyDescriptions]);

  const pullRequests = feed?.pullRequests ?? contribution.prs;
  const contributions = useMemo(
    () => [{ ...contribution, prs: pullRequests }],
    [contribution, pullRequests],
  );
  const stats = useMemo(
    () => prStats(feed ? feed.pullRequests.map(forStats) : snapshot, savedLines),
    [feed],
  );
  const kinds = [
    { label: "Features", value: stats.feature, Icon: Sparkles },
    { label: "Bug fixes", value: stats.fix, Icon: Bug },
    { label: "Improvements", value: stats.improvement, Icon: Wrench },
  ];

  return (
    <section aria-labelledby="ente-pull-requests" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="ente-pull-requests" className="font-serif text-2xl font-semibold tracking-tight sm:text-[28px]">
          Pull requests
        </h2>
        {feed && <Synced at={feed.syncedAt} stale={feed.stale} />}
      </div>

      {/* one panel: where the pull requests stand, then what the merged ones did */}
      {/* on the narrowest phones the icons step aside, all together, so no label breaks onto a second line */}
      <div className="@container grid gap-px overflow-hidden rounded-lg border border-edge bg-edge">
        <dl className="grid grid-cols-2 gap-px sm:grid-cols-3">
          <Stat label="Merged" Icon={GitMerge} tint="text-purple-600 dark:text-purple-300">
            <span className="text-purple-700 dark:text-purple-300">{stats.merged}</span>
          </Stat>
          <Stat label="Open" Icon={GitPullRequest} tint="text-blue-600 dark:text-blue-300">
            <span className="text-blue-700 dark:text-blue-300">{stats.open}</span>
          </Stat>
          <Stat label="Lines changed" Icon={FileDiff} tint="text-muted" className="col-span-2 sm:col-span-1">
            {compact(stats.additions + stats.deletions)}
            <span className="ml-2.5 font-mono text-[11px] font-normal tracking-normal whitespace-nowrap">
              <span className="text-emerald-600 dark:text-emerald-400">+{compact(stats.additions)}</span>{" "}
              <span className="text-rose-600 dark:text-rose-400">−{compact(stats.deletions)}</span>
            </span>
          </Stat>
        </dl>
        <dl aria-label="What the merged pull requests did" className="grid grid-cols-3 gap-px">
          {kinds.map(({ label, value, Icon }) => {
            const share = stats.merged ? Math.round((value / stats.merged) * 100) : 0;
            return (
              <Stat
                key={label}
                label={label}
                Icon={Icon}
                tint="text-faint"
                small
                footer={
                  <span aria-hidden="true" className="mt-1.5 block h-0.5 basis-full overflow-hidden rounded-full bg-edge">
                    <span className="block h-full rounded-full bg-foreground/55" style={{ width: `${share}%` }} />
                  </span>
                }
              >
                {value}
                <span className="ml-2 font-mono text-[11px] font-normal tracking-normal text-faint">{share}%</span>
              </Stat>
            );
          })}
        </dl>
      </div>

      <OpenSourceList contributions={contributions} limitPrsPerCard={false} compact />
    </section>
  );
}

/** how long ago GitHub was asked, kept current while the page is open */
function Synced({ at, stale }: { at: string; stale: boolean }) {
  const now = useSyncExternalStore(subscribeToClock, clock, () => null);
  // Drawn after hydration, since the server's clock and the visitor's differ.
  if (now === null) return null;

  const age = Math.max(0, now - Date.parse(at));
  const live = !stale && age < 3 * 60_000;
  return (
    <p className="inline-flex items-center gap-1.5 font-mono text-[11px] text-faint">
      <span aria-hidden="true" className="relative flex size-1.5">
        {live && <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500/60 motion-reduce:hidden" />}
        <span className={`relative inline-flex size-1.5 rounded-full ${live ? "bg-emerald-500" : "bg-faint"}`} />
      </span>
      <span>
        Synced with GitHub{" "}
        <time dateTime={at} title={new Date(at).toLocaleString()}>
          {ago(age)}
        </time>
      </span>
    </p>
  );
}

const TICK = 15_000;

function subscribeToClock(onTick: () => void) {
  const interval = window.setInterval(onTick, TICK);
  return () => window.clearInterval(interval);
}

/** now, to the last quarter minute, so it reads the same until the next tick */
function clock() {
  return Math.floor(Date.now() / TICK) * TICK;
}

function ago(ms: number) {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} d ago`;
}

function Stat({
  label,
  Icon,
  tint,
  small = false,
  className = "",
  footer,
  children,
}: {
  label: string;
  Icon?: LucideIcon;
  tint?: string;
  small?: boolean;
  className?: string;
  /** drawn under the label, hidden from screen readers */
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={`flex flex-col gap-2 bg-surface px-2.5 py-3.5 sm:px-4 ${className}`}>
      <dt className="flex flex-wrap items-center gap-1 text-[11px] font-semibold text-muted sm:gap-1.5 sm:text-xs">
        {Icon && <Icon aria-hidden="true" className={`hidden size-3 shrink-0 @min-[21rem]:block sm:size-3.5 ${tint}`} />}
        <span className="whitespace-nowrap">{label}</span>
        {footer}
      </dt>
      <dd
        className={`order-first font-serif leading-none font-semibold tracking-tight tabular-nums ${
          small ? "text-2xl sm:text-[28px]" : "text-3xl sm:text-4xl"
        }`}
      >
        {children}
      </dd>
    </div>
  );
}
