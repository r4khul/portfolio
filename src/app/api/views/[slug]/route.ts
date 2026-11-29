import { NextResponse } from 'next/server';
import { redis } from '@/lib/redis';
import { getBlog } from '@/lib/blogs';
import { getStory } from '@/lib/stories';
import { getViewClientIp, limitViewRequests, recordView } from '@/lib/page-views';

// Only real posts get a counter. Without this check any string becomes a new
// Redis key, so a script could fill the store with junk counters.
function isTrackedSlug(slug: string): boolean {
  return Boolean(getBlog(slug) ?? getStory(slug));
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    if (!isTrackedSlug(slug)) return new NextResponse('Not found', { status: 404 });
    return recordView(request, `pageviews:blog:${slug}`, 'ratelimit:views');
  } catch (error) {
    console.error('Failed to resolve post for view counter:', error);
    return NextResponse.json({ views: 0 }, { status: 500 });
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    if (!isTrackedSlug(slug)) return new NextResponse('Not found', { status: 404 });

    const rejection = await limitViewRequests('ratelimit:views_get', getViewClientIp(request));
    if (rejection) return rejection;

    const views = await redis.get<number>(`pageviews:blog:${slug}`);
    return NextResponse.json(
      { views: views || 0 },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=30',
        },
      }
    );
  } catch (error) {
    console.error('Failed to get views:', error);
    return NextResponse.json({ views: 0 }, { status: 500 });
  }
}
