"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Bug, FileDiff, GitMerge, GitPullRequest, Sparkles, Wrench, type LucideIcon } from "lucide-react";
import { type OssContribution, type OssPr } from "@/data/profile";
import { OpenSourceList } from "@/components/open-source/open-source-list";
import { compact, prStats, type PrForStats } from "@/lib/pr-kinds";
import saved from "@/data/ente-pr-snapshot.json";

// What the page counts from until GitHub answers: every pull request as of the
// last snapshot (scripts/snapshot_ente_prs.sh), and the lines each one changed.
const snapshot = saved as PrForStats[];
const savedLines = new Map(snapshot.map((pr) => [pr.number, { additions: pr.additions ?? 0, deletions: pr.deletions ?? 0 }]));

function forStats(pr: OssPr): PrForStats {
  return { ...pr, number: Number(pr.url.match(/\/pull\/(\d+)/)?.[1]), title: pr.fullTitle };
}

const REFRESH_INTERVAL = 15 * 60 * 1000;

export function EntePullRequests({ contribution }: { contribution: OssContribution }) {
  const [pullRequests, setPullRequests] = useState(contribution.prs);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const savedByUrl = new Map(contribution.prs.map((pr) => [pr.url, pr]));

    async function refresh() {
      try {
        const response = await fetch(`/api/open-source/${contribution.slug}`, { signal: controller.signal });
        if (!response.ok) return;

        const { pullRequests: latest } = (await response.json()) as { pullRequests: OssPr[] };
        if (!Array.isArray(latest) || latest.length === 0 || controller.signal.aborted) return;

        setPullRequests(latest.map((pr) => ({
          ...pr,
          description: savedByUrl.get(pr.url)?.description || pr.description,
        })));
        setLive(true);
      } catch {
        // Keep the pull requests already on the page when a refresh fails.
      }
    }

    void refresh();
    const interval = window.setInterval(() => void refresh(), REFRESH_INTERVAL);
    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, [contribution.prs, contribution.slug]);

  const contributions = useMemo(
    () => [{ ...contribution, prs: pullRequests }],
    [contribution, pullRequests],
  );
  const stats = useMemo(
    () => prStats(live ? pullRequests.map(forStats) : snapshot, savedLines),
    [live, pullRequests],
  );
  const kinds = [
    { label: "Features", value: stats.feature, Icon: Sparkles },
    { label: "Bug fixes", value: stats.fix, Icon: Bug },
    { label: "Improvements", value: stats.improvement, Icon: Wrench },
  ];

  return (
    <section aria-labelledby="ente-pull-requests" className="space-y-4">
      <h2 id="ente-pull-requests" className="font-serif text-2xl font-semibold tracking-tight sm:text-[28px]">
        Pull requests
      </h2>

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
