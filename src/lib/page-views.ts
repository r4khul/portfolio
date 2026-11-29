import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import { Ratelimit } from '@upstash/ratelimit';
import { NextResponse } from 'next/server';
import { redis } from '@/lib/redis';

class RateLimitCache extends Map<string, number> {
  override set(key: string, reset: number) {
    if (!this.has(key) && this.size >= 512) {
      const oldest = this.keys().next();
      if (!oldest.done) this.delete(oldest.value);
    }
    return super.set(key, reset);
  }
}

const rateLimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(10, '10 s'),
  ephemeralCache: new RateLimitCache(),
  analytics: true,
});

export function getViewClientIp(request: Request) {
  // Vercel supplies the client address in this header.
  const ip = request.headers.get('x-forwarded-for')?.trim();
  return ip && isIP(ip) ? ip : '127.0.0.1';
}

export async function limitViewRequests(scope: string, ip: string) {
  const { success, reason } = await rateLimit.limit(`${scope}:${ip}`);
  if (reason === 'timeout') {
    return new NextResponse('View counter temporarily unavailable', { status: 503 });
  }
  return success ? null : new NextResponse('Too many requests', { status: 429 });
}

// Use one expiring marker per counter and IP. Update it atomically with the count.
const incrementOnce = `
  if redis.call('EXISTS', KEYS[1]) == 1 then
    return tonumber(redis.call('GET', KEYS[2])) or 0
  end
  local views = redis.call('INCR', KEYS[2])
  redis.call('SET', KEYS[1], '1', 'EX', 86400)
  return views
`;

export async function recordView(request: Request, counterKey: string, scope: string) {
  try {
    const ip = getViewClientIp(request);
    const rejection = await limitViewRequests(scope, ip);
    if (rejection) return rejection;

    const ipHash = createHash('sha256').update(ip).digest('hex');
    const markerKey = `pageview-duplicate:v2:${counterKey}:${ipHash}`;
    const views = await redis.eval<[], number>(incrementOnce, [markerKey, counterKey], []);
    return NextResponse.json({ views });
  } catch (error) {
    console.error('Failed to increment views:', error);
    return NextResponse.json({ views: 0 }, { status: 500 });
  }
}
