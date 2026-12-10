/*
 * Sorts pull requests into features, bug fixes and improvements by how their
 * titles read, and adds up the lines they changed. Ente titles are plain
 * sentences after the area tags ("[mobile][photos] Fix …"), so the first verb
 * says most of it.
 */

export type PrKind = "feature" | "fix" | "improvement";

const FIX = /^(fix|fixes|fixed|prevent|recover|preserve|restore|resolve|stop|avoid|correct|repair|keep|pad|wait|handle)\b/i;
const FIX_ANYWHERE = /\b(crash|crashes|stuck|bug|broken|regression)\b/i;
const FEATURE =
  /^(add|adds|show|extend|support|enable|allow|share|explore|turn|introduce|implement|create|open|retake|warn|accept|animate|let|email-first)\b/i;

/** the title without its leading area tags */
function sentence(title: string) {
  return title.replace(/^(\s*\[[^\]]*\])+\s*/, "").trim();
}

export function prKind(title: string): PrKind {
  const s = sentence(title);
  if (FIX.test(s) || FIX_ANYWHERE.test(s)) return "fix";
  if (FEATURE.test(s)) return "feature";
  return "improvement";
}

export type PrForStats = {
  number: number;
  title: string;
  status?: "merged" | "review";
  additions?: number;
  deletions?: number;
};

export type PrStats = Record<PrKind, number> & {
  merged: number;
  open: number;
  additions: number;
  deletions: number;
};

/**
 * Counts merged work only: open pull requests are counted as open, but their
 * kinds and lines wait until they land. Lines a pull request does not carry
 * are taken from `lines`, by number.
 */
export function prStats(prs: PrForStats[], lines: ReadonlyMap<number, { additions: number; deletions: number }>): PrStats {
  const stats: PrStats = { feature: 0, fix: 0, improvement: 0, merged: 0, open: 0, additions: 0, deletions: 0 };
  for (const pr of prs) {
    if (pr.status === "review") {
      stats.open += 1;
      continue;
    }
    stats.merged += 1;
    stats[prKind(pr.title)] += 1;
    const saved = lines.get(pr.number);
    stats.additions += pr.additions ?? saved?.additions ?? 0;
    stats.deletions += pr.deletions ?? saved?.deletions ?? 0;
  }
  return stats;
}

/** 70,218 → "70.2k" */
export function compact(n: number) {
  if (n < 1000) return String(n);
  return `${(n / 1000).toFixed(n < 100_000 ? 1 : 0).replace(/\.0$/, "")}k`;
}
