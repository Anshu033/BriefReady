import { Redis } from 'ioredis';
import { env } from './env.js';

// Redis when REDIS_URL is set, otherwise a small in-process map. Cache errors never break a request.
const memory = new Map<string, { value: string; expires: number }>();
const redis = env.redisUrl ? new Redis(env.redisUrl, { maxRetriesPerRequest: 1, enableOfflineQueue: false }) : null;
redis?.on('error', (e: Error) => console.warn('[redis]', e.message));

export async function cacheGet(key: string): Promise<string | null> {
  if (redis) { try { return await redis.get(key); } catch { return null; } }
  const hit = memory.get(key);
  return hit && hit.expires > Date.now() ? hit.value : null;
}
export async function cacheSet(key: string, value: string, seconds = 3600): Promise<void> {
  if (redis) { try { await redis.set(key, value, 'EX', seconds); } catch { /* optional */ } return; }
  if (memory.size > 200) memory.delete(memory.keys().next().value!);
  memory.set(key, { value, expires: Date.now() + seconds * 1000 });
}
export async function cacheClose() { redis?.disconnect(); }
