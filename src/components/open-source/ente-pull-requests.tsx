"use client";

import { useEffect, useMemo, useState } from "react";
import { GitMerge, GitPullRequest } from "lucide-react";
import { type OssContribution, type OssPr } from "@/data/profile";
import { OpenSourceList } from "@/components/open-source/open-source-list";

const REFRESH_INTERVAL = 15 * 60 * 1000;

export function EntePullRequests({ contribution }: { contribution: OssContribution }) {
  const [pullRequests, setPullRequests] = useState(contribution.prs);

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
  const openCount = pullRequests.filter((pr) => pr.status === "review").length;
  const mergedCount = pullRequests.length - openCount;

  return (
    <section aria-labelledby="ente-pull-requests" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 id="ente-pull-requests" className="font-serif text-2xl font-semibold tracking-tight sm:text-[28px]">
          Pull requests
        </h2>
        <dl className="grid grid-cols-2 divide-x divide-edge rounded-lg border border-edge bg-surface/60 sm:min-w-72">
          <div className="flex flex-col gap-1.5 px-3.5 py-2.5 sm:px-4">
            <dt className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <GitMerge aria-hidden="true" className="size-3.5 text-purple-600 dark:text-purple-300" />
              Merged
            </dt>
            <dd className="order-first font-serif text-3xl leading-none font-semibold text-purple-700 tabular-nums dark:text-purple-300 sm:text-4xl">
              {mergedCount}
            </dd>
          </div>
          <div className="flex flex-col gap-1.5 px-3.5 py-2.5 sm:px-4">
            <dt className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <GitPullRequest aria-hidden="true" className="size-3.5 text-blue-600 dark:text-blue-300" />
              Open
            </dt>
            <dd className="order-first font-serif text-3xl leading-none font-semibold text-blue-700 tabular-nums dark:text-blue-300 sm:text-4xl">
              {openCount}
            </dd>
          </div>
        </dl>
      </div>
      <OpenSourceList contributions={contributions} limitPrsPerCard={false} compact />
    </section>
  );
}
