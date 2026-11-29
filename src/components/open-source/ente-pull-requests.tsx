"use client";

import { useEffect, useMemo, useState } from "react";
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
  const open = pullRequests.filter((pr) => pr.status === "review").length;

  return (
    <section aria-labelledby="ente-pull-requests" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="ente-pull-requests" className="font-serif text-2xl font-semibold tracking-tight sm:text-[28px]">
          Pull requests
        </h2>
        <p className="font-mono text-xs text-muted">
          {pullRequests.length - open} merged <span aria-hidden="true">·</span> {open} open
        </p>
      </div>
      <OpenSourceList contributions={contributions} limitPrsPerCard={false} compact />
    </section>
  );
}
