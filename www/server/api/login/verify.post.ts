import process from 'node:process';
import { defaultNickname } from '../../../../lib/identity';
import { normalizeCode } from '../../lib/wechat';

export default defineEventHandler(async (event) => {
  const settings = wechatSettings(event);
  if (!isAllowedLoginOrigin(event, settings))
    throw createError({ statusCode: 403, statusMessage: 'Invalid origin', data: { message: '登录请求来源校验失败，请刷新页面后重试。' } });
  if (!getHeader(event, 'content-type')?.startsWith('application/json'))
    throw createError({ statusCode: 415, statusMessage: 'JSON required' });
  let code: string | null = null;
  try {
    code = normalizeCode(JSON.parse(await smallRequestBody(event, 1024))?.code);
  } catch {
    throw createError({ statusCode: 400, statusMessage: 'Invalid input' });
  }
  if (!code)
    throw createError({ statusCode: 400, statusMessage: 'Invalid code', data: { message: '请输入 6 位数字验证码。' } });
  // Vercel overwrites x-forwarded-for with the connecting client's IP.
  const ip = process.env.VERCEL ? getRequestIP(event, { xForwardedFor: true }) : getRequestIP(event);
  const store = wechatStore(settings);
  let limited: boolean;
  try {
    limited = await withTimeout(
      store.limited(`verify:${ip || 'unknown'}`, 10, 300).then(async hit => hit || await store.limited('verify:global', 200, 60)),
      8000,
    );
  } catch {
    throw createError({
      statusCode: 503,
      statusMessage: 'Login temporarily unavailable',
      data: { message: '登录服务响应超时或暂不可用，请稍后再试；若持续失败，请联系管理员检查验证码存储服务。' },
    });
  }
  if (limited) {
    setHeader(event, 'retry-after', 300);
    throw createError({ statusCode: 429, statusMessage: 'Too many attempts', data: { message: '尝试次数过多，请 5 分钟后再试。' } });
  }
  let id: string;
  try {
    id = await withTimeout(store.consume(code), 8000);
  } catch {
    throw createError({
      statusCode: 503,
      statusMessage: 'Login temporarily unavailable',
      data: { message: '登录服务响应超时或暂不可用，请稍后再试；若持续失败，请联系管理员检查验证码存储服务。' },
    });
  }
  if (!id)
    throw createError({ statusCode: 400, statusMessage: 'Invalid code', data: { message: '验证码不正确、已过期或已使用，请向公众号重新发送「登录」。' } });
  // 读不到已保存的昵称就回落到派生短码，档案读取失败不应阻断登录。
  const saved = await withTimeout(store.profile(id), 4000).catch(() => null);
  const nickname = typeof saved === 'string' && saved ? saved : defaultNickname(id);
  await replaceUserSession(event, { user: { id, nickname }, loggedInAt: new Date().toISOString() });
  return { ok: true };
});
