import { NextResponse } from "next/server";
import { getPullRequests, isRepositorySlug } from "@/lib/oss-pull-requests";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  if (!isRepositorySlug(slug)) {
    return NextResponse.json({ error: "No pull requests are available for this project." }, { status: 404 });
  }

  try {
    const result = await getPullRequests(slug);
    return NextResponse.json(result, {
      headers: {
        // The CDN answers visitors for 30 seconds, then serves its copy while it asks again.
        "Cache-Control": result.stale
          ? "public, s-maxage=15"
          : "public, s-maxage=30, stale-while-revalidate=60",
      },
    });
  } catch (error) {
    console.error("Could not load GitHub pull requests:", error);
    return NextResponse.json({ error: "GitHub pull requests are temporarily unavailable." }, { status: 502 });
  }
}
