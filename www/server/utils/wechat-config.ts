import type { H3Event } from 'h3';
import { Buffer } from 'node:buffer';
import process from 'node:process';
import { Redis } from '@upstash/redis';
import { LoginStore } from '../lib/login-store';

export function wechatSettings(event: H3Event) {
  const runtime = useRuntimeConfig(event);
  const settings = runtime.wechat;
  const secret = String(runtime.session.password || '');
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '';
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
  if (!settings.appId || !/^[a-z0-9]{3,32}$/i.test(settings.token) || !/^[\w+/]{43}$/.test(settings.encodingAesKey) || secret.length < 32 || !redisUrl.startsWith('https://') || !redisToken)
    throw createError({ statusCode: 503, statusMessage: 'Login is not configured', data: { message: '登录功能正在准备中，请稍后再试。你可以继续浏览和复制提示词。' } });
  return { ...settings, secret, redisUrl, redisToken };
}

export function wechatStore(settings: ReturnType<typeof wechatSettings>) {
  const redis = new Redis({ url: settings.redisUrl, token: settings.redisToken, automaticDeserialization: false, retry: false });
  return new LoginStore(redis, settings.secret, settings.appId);
}

export async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Operation timed out after ${timeoutMs}ms`)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer)
      clearTimeout(timer);
  }
}

export function isAllowedLoginOrigin(event: H3Event, settings: ReturnType<typeof wechatSettings>) {
  const origin = getHeader(event, 'origin');
  if (!origin)
    return false;
  const requestOrigin = getRequestURL(event).origin;
  if (import.meta.dev)
    return origin === requestOrigin;
  if (origin === settings.origin)
    return true;
  if (process.env.VERCEL && origin === requestOrigin && /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin))
    return true;
  return false;
}

let pingCache: { at: number; ok: boolean } | undefined;

export async function pingWechatRedis(settings: ReturnType<typeof wechatSettings>, timeoutMs = 3000) {
  const now = Date.now();
  if (pingCache && now - pingCache.at < 15_000)
    return pingCache.ok;
  try {
    const redis = new Redis({ url: settings.redisUrl, token: settings.redisToken, automaticDeserialization: false, retry: false });
    await withTimeout(redis.ping(), timeoutMs);
    pingCache = { at: now, ok: true };
    return true;
  } catch {
    pingCache = { at: now, ok: false };
    return false;
  }
}

export async function smallRequestBody(event: H3Event, maximum: number) {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of event.node.req) {
    const buffer = Buffer.isBuffer(part) ? part : Buffer.from(part);
    size += buffer.length;
    if (size > maximum)
      throw createError({ statusCode: 413, statusMessage: 'Request too large' });
    parts.push(buffer);
  }
  return Buffer.concat(parts).toString('utf8');
}
