import type { GeminiResponse } from '../../lib/image-generation';
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { Redis } from '@upstash/redis';
import sharp from 'sharp';
import { buildGenerationBody, extractGeneratedImage, parseGenerationInput, reserveGenerationScript } from '../../lib/image-generation';

function failure(statusCode: number, message: string) {
  return createError({ statusCode, statusMessage: 'Image generation failed', data: { message } });
}

export default defineEventHandler(async (event) => {
  setHeader(event, 'cache-control', 'no-store');
  const settings = generationSettings(event);
  const expectedOrigin = import.meta.dev ? getRequestURL(event).origin : useRuntimeConfig(event).wechat.origin;
  if (getHeader(event, 'origin') !== expectedOrigin)
    throw failure(403, '请求来源无效，请从本站重试。');
  const session = await getUserSession(event);
  if (!session.user?.id)
    throw failure(401, '请先登录，再尝试生成图片。');
  if (!settings.available)
    throw failure(503, '在线生图正在准备中，请稍后再试。');
  if (!getHeader(event, 'content-type')?.startsWith('application/json'))
    throw failure(415, '请求格式不正确。');
  const raw = await smallRequestBody(event, 4.2 * 1024 * 1024);
  let input;
  try {
    input = parseGenerationInput(JSON.parse(raw));
  } catch (error) {
    const message = error instanceof Error && !error.message.startsWith('Unexpected') ? error.message : '';
    throw failure(400, message.includes('请') ? message : '无法读取图片，请使用有效的 JPG、PNG 或 WebP 图片。');
  }
  const redis = new Redis({ url: settings.redisUrl, token: settings.redisToken, retry: false });
  const user = createHash('sha256').update(session.user.id).digest('hex');
  const day = new Date().toISOString().slice(0, 10);
  const prefix = 'xxd:generation';
  let reserved: string;
  try {
    reserved = await redis.eval(reserveGenerationScript, [
      `${prefix}:request:${user}:${input.requestId}`,
      `${prefix}:busy:${user}`,
      `${prefix}:user:${user}:${day}`,
      `${prefix}:global:${day}`,
    ], [settings.userLimit, settings.globalLimit]);
  } catch {
    throw failure(503, '暂时无法检查试用额度，请稍后再试。');
  }
  if (reserved !== 'ok') {
    const messages: Record<string, string> = {
      duplicate: '这次请求已提交，请勿重复生成。',
      busy: '上一张图片仍在处理或冷却中，请在 3 分钟后再试。',
      user_limit: '你今天的试用次数已用完，请明天再来。',
      global_limit: '今日体验额度已用完，请明天再来。',
    };
    throw failure(429, messages[reserved] || '暂时无法生成，请稍后再试。');
  }
  try {
    // Fully decode and re-encode to reject corrupt/decompression-bomb inputs and strip metadata.
    const bytes = await sharp(Buffer.from(input.image, 'base64'), { limitInputPixels: 40000000, animated: false })
      .rotate()
      .resize({ width: 2048, height: 2048, fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 90 })
      .toBuffer();
    input.image = bytes.toString('base64');
    input.mimeType = 'image/jpeg';
  } catch {
    throw failure(400, '无法读取图片，请使用有效且不超过 4000 万像素的 JPG、PNG 或 WebP 图片。');
  }
  let response: GeminiResponse;
  try {
    response = await $fetch<GeminiResponse>(`https://generativelanguage.googleapis.com/v1beta/models/${settings.model}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': settings.apiKey },
      body: buildGenerationBody(input),
      timeout: 120000,
      retry: 0,
    });
  } catch {
    // Never forward Google's errors: they may include request metadata or credentials.
    throw failure(502, '生成服务暂时不可用或等待超时，本次未自动重试。请稍后再试。');
  }
  try {
    const image = extractGeneratedImage(response);
    const output = await sharp(Buffer.from(image.data, 'base64'), { limitInputPixels: 40000000 })
      .rotate()
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 92 })
      .toBuffer();
    if (output.length > 3 * 1024 * 1024)
      throw new Error('图片过大，请选择 1K 清晰度后再试。');
    return { image: `data:image/jpeg;base64,${output.toString('base64')}`, requestId: input.requestId };
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    throw failure(422, message.includes('请') ? message : '生成结果无法读取，请稍后再试。');
  }
});
