export type GitHubCalendar = {
  contributions: Array<{ date: string; count: number }>;
  totalContributions: number;
  updatedAt: string;
};

export type GitHubCalendarResponse = GitHubCalendar & { stale: boolean };

export function isGitHubCalendar(value: unknown): value is GitHubCalendar {
  if (!value || typeof value !== "object") return false;

  const { contributions, totalContributions, updatedAt } = value as Partial<GitHubCalendar>;
  if (
    !Array.isArray(contributions) ||
    contributions.length < 365 ||
    contributions.length > 371 ||
    typeof totalContributions !== "number" ||
    !Number.isSafeInteger(totalContributions) ||
    totalContributions < 0 ||
    typeof updatedAt !== "string" ||
    !Number.isFinite(Date.parse(updatedAt)) ||
    new Date(updatedAt).toISOString() !== updatedAt
  ) return false;

  let previousDate: number | undefined;
  return contributions.every((day) => {
    if (
      !day ||
      typeof day.date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(day.date) ||
      !Number.isSafeInteger(day.count) ||
      day.count < 0
    ) return false;

    const date = Date.parse(day.date);
    if (
      !Number.isFinite(date) ||
      new Date(date).toISOString().slice(0, 10) !== day.date ||
      (previousDate !== undefined && date - previousDate !== 86_400_000)
    ) return false;

    previousDate = date;
    return true;
  });
}
