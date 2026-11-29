import { Redis, type RedisConfigNodejs } from '@upstash/redis'

export function createRedis(options?: Pick<RedisConfigNodejs, 'signal' | 'retry'>) {
  return new Redis({
    url: process.env.REDIS_KV_REST_API_URL,
    token: process.env.REDIS_KV_REST_API_TOKEN,
    ...options,
  })
}

export const redis = createRedis()
