"use client";

import { Fragment, useState, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  GitMerge,
  GitPullRequest,
  Search,
  Filter,
  Users,
  Star
} from "lucide-react";
import { openSource, type OssContribution } from "@/data/profile";
import { Reveal } from "@/components/ui/reveal";
import { useAudioFeedback } from "@/lib/hooks/use-audio-feedback";

interface OpenSourceListProps {
  contributions?: OssContribution[];
  limitPrsPerCard?: boolean;
  compact?: boolean;
}

const PULL_REQUESTS_PER_PAGE = 20;

export function OpenSourceList({
  contributions = openSource,
  limitPrsPerCard = true,
  compact = false,
}: OpenSourceListProps) {
  const { playClick } = useAudioFeedback();
  const [statusFilter, setStatusFilter] = useState<"all" | "merged" | "review">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(PULL_REQUESTS_PER_PAGE);

  // Filter contributions and PRs based on user search and filter tab
  const filteredContributions = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    return contributions
      .map((item) => {
        const matchesRepository = item.repo.toLowerCase().includes(query);
        const matchingPrs = item.prs.filter((pr) => {
          const isReview = pr.status === "review";
          const matchesStatus =
            statusFilter === "all" ||
            (statusFilter === "merged" && !isReview) ||
            (statusFilter === "review" && isReview);

          const matchesQuery =
            matchesRepository ||
            pr.title.toLowerCase().includes(query) ||
            pr.fullTitle.toLowerCase().includes(query) ||
            pr.description.toLowerCase().includes(query);

          return matchesStatus && matchesQuery;
        });

        return { ...item, prs: matchingPrs };
      })
      .filter((item) => item.prs.length > 0);
  }, [contributions, statusFilter, searchQuery]);

  return (
    <div className={compact ? "space-y-3" : "space-y-8"}>
      {/* Controls & Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-faint select-none" />
          <input
            type="text"
            aria-label="Search pull requests"
            placeholder={compact ? "Search pull requests" : "Search PRs, repos, or features..."}
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setVisibleCount(PULL_REQUESTS_PER_PAGE);
            }}
            className="w-full rounded-md border border-edge bg-background py-1.5 pl-9 pr-3 text-[13px] text-foreground placeholder:text-faint focus:border-edge-strong focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0" aria-label="Status filter">
          <Filter className="size-3.5 text-faint shrink-0 mr-1 hidden sm:block" />
          {(["all", "merged", "review"] as const).map((filterKey) => {
            const isActive = statusFilter === filterKey;
            return (
              <button
                key={filterKey}
                type="button"
                aria-pressed={isActive}
                onClick={() => {
                  playClick();
                  setStatusFilter(filterKey);
                  setVisibleCount(PULL_REQUESTS_PER_PAGE);
                }}
                className={`rounded-md px-2.5 py-1 font-mono text-[11px] capitalize transition-colors select-none ${
                  isActive
                    ? "bg-foreground text-background font-medium"
                    : "border border-edge bg-background text-muted hover:border-edge-strong hover:text-foreground"
                }`}
              >
                {compact && filterKey === "review" ? "open" : filterKey}
              </button>
            );
          })}
        </div>
      </div>

      {filteredContributions.length === 0 ? (
        <div className="rounded-lg border border-edge bg-surface p-8 text-center">
          <p className="text-[14px] text-muted">No pull requests matching your filter.</p>
          <button
            onClick={() => {
              playClick();
              setStatusFilter("all");
              setSearchQuery("");
              setVisibleCount(PULL_REQUESTS_PER_PAGE);
            }}
            className="mt-3 font-mono text-[12px] text-accent hover:underline"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {filteredContributions.map((contribution, repoIndex) => {
            const owner = contribution.repo.split("/")[0];
            const avatarUrl = `https://github.com/${owner}.png`;
            const visiblePrs = contribution.prs.slice(0, compact ? visibleCount : limitPrsPerCard ? 4 : undefined);
            const remainingCount = contribution.prs.length - visiblePrs.length;
            const Card = compact ? "div" : "section";
            const Row = compact ? "a" : "div";

            const card = (
              <Card className="rounded-lg border border-edge bg-background overflow-hidden">
                {/* Repository Header */}
                {!compact && <div className="flex flex-wrap items-center justify-between gap-3 border-b border-edge bg-surface/50 px-4 py-3.5 sm:px-5">
                  <div className="flex items-center gap-3">
                    <Image
                      src={avatarUrl}
                      alt={`${owner} logo`}
                      width={24}
                      height={24}
                      className="size-6 rounded-full object-cover shrink-0 border border-edge"
                    />
                    <div>
                      <h2 className="font-mono text-[14px] font-semibold tracking-tight">
                        <Link
                          href={`/open-source/${contribution.slug}`}
                          onClick={playClick}
                          className="inline-flex items-center gap-1.5 hover:underline"
                        >
                          {contribution.repo}
                        </Link>
                        <a
                          href={contribution.repoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={playClick}
                          className="ml-1.5 inline-flex items-center text-faint hover:text-foreground"
                          title="Open on GitHub"
                        >
                          <ArrowUpRight className="size-3" />
                        </a>
                      </h2>
                      <p className="text-[12px] text-faint">{contribution.context}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {contribution.stats?.users && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-edge bg-background px-2.5 py-0.5 font-mono text-[11px] text-accent">
                        <Users className="size-3" />
                        {contribution.stats.users}
                      </span>
                    )}
                    {contribution.stats?.stars && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-edge bg-background px-2.5 py-0.5 font-mono text-[11px] text-accent">
                        <Star className="size-3" />
                        {contribution.stats.stars}
                      </span>
                    )}
                  </div>
                </div>}

                {/* Pull Requests List */}
                <div className="divide-y divide-edge">
                  {visiblePrs.map((pr) => {
                    const isReview = pr.status === "review";

                    return (
                      <Row
                        key={pr.url}
                        className="group block transition-colors hover:bg-surface/40 focus-visible:bg-surface"
                        {...(compact ? { href: pr.url, target: "_blank", rel: "noopener noreferrer", onClick: playClick } : {})}
                      >
                        <div className={`flex items-start justify-between gap-3 ${compact ? "px-3 py-3 sm:px-4" : "p-4 sm:px-5 sm:py-4"}`}>
                          <div className="flex items-start gap-3 flex-1 min-w-0">
                            {/* Status Badge */}
                            <span className="mt-0.5 inline-flex items-center gap-1 shrink-0 rounded px-2 py-0.5 font-mono text-[10.5px]">
                              {isReview ? (
                                <span className="inline-flex items-center gap-1 rounded border border-blue-500/20 bg-blue-500/10 px-1.5 py-0.5 text-blue-600 dark:text-blue-300">
                                  <GitPullRequest className="size-3" />
                                  {compact ? "open" : "review"}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded border border-purple-500/20 bg-purple-500/10 px-1.5 py-0.5 text-purple-600 dark:text-purple-300">
                                  <GitMerge className="size-3" />
                                  merged
                                </span>
                              )}
                            </span>

                            {/* PR Details Summary */}
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                                <span className="font-mono text-[12px] font-medium text-muted shrink-0">
                                  {pr.title}
                                </span>
                                <h3 className={`text-[13.5px] font-medium text-foreground tracking-tight ${compact ? "line-clamp-2" : "line-clamp-1 sm:line-clamp-none"}`}>
                                  {pr.fullTitle}
                                </h3>
                              </div>
                            </div>
                          </div>

                          {/* GitHub Link */}
                          <div className="flex items-center gap-2 shrink-0 pt-0.5">
                            {compact ? <ArrowUpRight className="m-1 size-4 text-faint group-hover:text-foreground" aria-hidden="true" /> : <a
                              href={pr.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={playClick}
                              className="rounded p-1 text-faint transition-colors hover:bg-surface hover:text-foreground"
                              title="Open on GitHub"
                              aria-label={`Open pull request ${pr.title} on GitHub`}
                            >
                              <ArrowUpRight className="size-4" />
                            </a>}
                          </div>
                        </div>
                      </Row>
                    );
                  })}
                </div>

                {/* Card Bottom Footer Bar for Repos with > 4 PRs */}
                {compact && remainingCount > 0 && (
                  <div className="border-t border-edge px-4 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        setVisibleCount((count) => count + PULL_REQUESTS_PER_PAGE);
                      }}
                      className="rounded-md border border-edge px-3 py-1.5 text-xs font-medium text-muted hover:border-edge-strong hover:text-foreground"
                    >
                      Show {Math.min(remainingCount, PULL_REQUESTS_PER_PAGE)} more
                    </button>
                  </div>
                )}
                {!compact && remainingCount > 0 && (
                  <div className="border-t border-edge bg-surface/40 px-4 py-3 sm:px-5">
                    <Link
                      href={`/open-source/${contribution.slug}`}
                      onClick={playClick}
                      className="group flex flex-wrap items-center justify-between gap-2 font-mono text-[12px] text-muted transition-colors hover:text-foreground"
                    >
                      <span className="flex items-center gap-2">
                        <span className="rounded border border-edge bg-surface px-2 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                          +{remainingCount} more
                        </span>
                        <span>View all {contribution.prs.length} pull requests</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-medium text-foreground group-hover:underline">
                        View organization page
                        <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </span>
                    </Link>
                  </div>
                )}
              </Card>
            );
            return compact
              ? <Fragment key={contribution.repo}>{card}</Fragment>
              : <Reveal key={contribution.repo} delay={repoIndex * 0.05}>{card}</Reveal>;
          })}
        </div>
      )}
    </div>
  );
}
