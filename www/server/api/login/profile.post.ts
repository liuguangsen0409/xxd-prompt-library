import process from 'node:process';
import { normalizeNickname } from '../../../../lib/identity';

export default defineEventHandler(async (event) => {
  const settings = wechatSettings(event);
  const origin = getHeader(event, 'origin');
  const expectedOrigin = import.meta.dev ? getRequestURL(event).origin : settings.origin;
  if (origin !== expectedOrigin)
    throw createError({ statusCode: 403, statusMessage: 'Invalid origin' });
  if (!getHeader(event, 'content-type')?.startsWith('application/json'))
    throw createError({ statusCode: 415, statusMessage: 'JSON required' });
  const session = await requireUserSession(event);
  let nickname: string | null = null;
  try {
    nickname = normalizeNickname(JSON.parse(await smallRequestBody(event, 1024))?.nickname);
  } catch {
    throw createError({ statusCode: 400, statusMessage: 'Invalid input' });
  }
  if (!nickname)
    throw createError({ statusCode: 400, statusMessage: 'Invalid nickname', data: { message: `昵称需要 1–16 个字符，且不含特殊符号。` } });
  // Vercel overwrites x-forwarded-for with the connecting client's IP.
  const ip = process.env.VERCEL ? getRequestIP(event, { xForwardedFor: true }) : getRequestIP(event);
  const store = wechatStore(settings);
  try {
    if (await store.limited(`profile:${ip || 'unknown'}`, 20, 300)) {
      setHeader(event, 'retry-after', 300);
      throw createError({ statusCode: 429, statusMessage: 'Too many attempts', data: { message: '修改过于频繁，请 5 分钟后再试。' } });
    }
    await store.saveProfile(session.user.id, nickname);
  } catch (cause: unknown) {
    if (cause && typeof cause === 'object' && 'statusCode' in cause)
      throw cause;
    throw createError({ statusCode: 503, statusMessage: 'Profile temporarily unavailable', data: { message: '昵称保存失败，请稍后再试。' } });
  }
  await replaceUserSession(event, { user: { ...session.user, nickname }, loggedInAt: session.loggedInAt });
  return { ok: true, nickname };
});
