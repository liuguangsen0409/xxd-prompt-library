import { Buffer } from 'node:buffer';

export const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const RATIOS = new Set(['1:1', '3:4', '4:3', '4:5', '5:4', '2:3', '3:2', '9:16', '16:9', '21:9']);
const MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export interface GenerationInput {
  requestId: string;
  prompt: string;
  image: string;
  mimeType: string;
  aspectRatio: string;
  resolution: '1K' | '2K';
}

export function parseGenerationInput(raw: unknown): GenerationInput {
  if (!raw || typeof raw !== 'object')
    throw new Error('请上传图片并检查生成设置。');
  const value = raw as Record<string, unknown>;
  if (typeof value.requestId !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value.requestId))
    throw new Error('请求标识无效，请刷新后再试。');
  if (typeof value.prompt !== 'string' || !value.prompt.trim() || value.prompt.length > 50000)
    throw new Error('提示词为空或过长，请检查设置。');
  if (typeof value.mimeType !== 'string' || !MIME_TYPES.has(value.mimeType))
    throw new Error('请使用 JPG、PNG 或 WebP 图片。');
  if (typeof value.image !== 'string' || !value.image || value.image.length > Math.ceil(MAX_IMAGE_BYTES / 3) * 4
    || value.image.length % 4 !== 0 || !/^[A-Z\d+/]+={0,2}$/i.test(value.image)
    || Buffer.byteLength(value.image, 'base64') > MAX_IMAGE_BYTES) {
    throw new Error('图片无效或超过 3 MB，请更换图片。');
  }
  if (typeof value.aspectRatio !== 'string' || !RATIOS.has(value.aspectRatio))
    throw new Error('在线生成暂不支持这个比例，请修改上方画布尺寸。');
  if (value.resolution !== '1K' && value.resolution !== '2K')
    throw new Error('请选择 1K 或 2K 清晰度。');
  return value as unknown as GenerationInput;
}

export function buildGenerationBody(input: GenerationInput) {
  return {
    contents: [{ role: 'user', parts: [
      { text: input.prompt },
      { inlineData: { mimeType: input.mimeType, data: input.image } },
    ] }],
    generationConfig: {
      responseModalities: ['TEXT', 'IMAGE'],
      candidateCount: 1,
      imageConfig: { aspectRatio: input.aspectRatio, imageSize: input.resolution },
    },
  };
}

export interface GeminiResponse {
  promptFeedback?: { blockReason?: string };
  candidates?: { finishReason?: string; content?: { parts?: { thought?: boolean; text?: string; inlineData?: { mimeType: string; data: string } }[] } }[];
}

export function extractGeneratedImage(response: GeminiResponse) {
  const candidate = response.candidates?.[0];
  if (response.promptFeedback?.blockReason || ['SAFETY', 'IMAGE_SAFETY', 'PROHIBITED_CONTENT', 'RECITATION'].includes(candidate?.finishReason || ''))
    throw new Error('这张图片或提示词无法生成，请更换照片或调整要求。');
  const image = candidate?.content?.parts?.find(part => !part.thought && part.inlineData && MIME_TYPES.has(part.inlineData.mimeType))?.inlineData;
  if (!image?.data)
    throw new Error('模型没有返回图片，请调整要求后再试。');
  return image;
}

// One atomic reservation across replicas: replay, cooldown and both trial caps.
// Attempts are charged before dispatch; uncertain upstream failures are not refunded.
export const reserveGenerationScript = `
if redis.call('EXISTS', KEYS[1]) == 1 then return 'duplicate' end
if redis.call('EXISTS', KEYS[2]) == 1 then return 'busy' end
if tonumber(redis.call('GET', KEYS[3]) or '0') >= tonumber(ARGV[1]) then return 'user_limit' end
if tonumber(redis.call('GET', KEYS[4]) or '0') >= tonumber(ARGV[2]) then return 'global_limit' end
redis.call('SET', KEYS[1], '1', 'EX', 86400)
redis.call('SET', KEYS[2], '1', 'EX', 180)
redis.call('INCR', KEYS[3])
redis.call('EXPIRE', KEYS[3], 172800)
redis.call('INCR', KEYS[4])
redis.call('EXPIRE', KEYS[4], 172800)
return 'ok'
`;
