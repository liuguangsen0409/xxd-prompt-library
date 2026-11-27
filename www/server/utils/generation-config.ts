import type { H3Event } from 'h3';
import process from 'node:process';

export function generationSettings(event: H3Event) {
  const config = useRuntimeConfig(event);
  const settings = config.generation;
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '';
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
  const userLimit = Number(settings.userDailyLimit);
  const globalLimit = Number(settings.globalDailyLimit);
  const available = Boolean(settings.apiKey && /^[\w.-]+$/.test(settings.model)
    && redisUrl.startsWith('https://') && redisToken && String(config.session.password).length >= 32
    && Number.isInteger(userLimit) && userLimit > 0 && Number.isInteger(globalLimit) && globalLimit > 0);
  return { ...settings, available, redisUrl, redisToken, userLimit, globalLimit };
}
