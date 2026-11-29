import { NextResponse } from 'next/server';
import { redis } from '@/lib/redis';
import { recordView } from '@/lib/page-views';

export async function GET() {
  try {
    const views = await redis.get<number>('pageviews:total');
    return NextResponse.json(
      { views: views || 0 },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=30',
        },
      }
    );
  } catch (error) {
    console.error('Failed to get total views:', error);
    return NextResponse.json({ views: 0 }, { status: 500 });
  }
}

export function POST(request: Request) {
  return recordView(request, 'pageviews:total', 'ratelimit:total_views');
}
