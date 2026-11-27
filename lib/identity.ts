// 登录身份的展示层：由服务端派生的私有用户 ID 生成默认昵称和头像配色。
// 这里不接触 OpenID，也不含任何真实身份信息——公众号接口已不再返回昵称与头像，
// 而网页授权只对已认证服务号开放，个人订阅号拿不到。
export const NICKNAME_LIMIT = 16;

// 只放文字、数字、组合记号（如拼音声调）和常见的连字符/下划线/空格。
// 不要放宽到 \p{S}——它把尖括号、等号等符号也算进来。
const SAFE_NICKNAME = /^[\p{L}\p{N}\p{M}_\- ]+$/u;

function seedOf(id: string) {
  let hash = 0;
  for (let index = 0; index < id.length; index++)
    hash = (hash * 31 + id.charCodeAt(index)) % 2147483647;
  return hash >>> 0;
}

export function defaultNickname(id: string) {
  return `访客-${seedOf(id).toString(36).slice(0, 4).toUpperCase()}`;
}

// 渐变用 HSL 动态生成，明暗模式下都能保持可读，不写死品牌色。
export function avatarStyle(id: string) {
  const seed = seedOf(id);
  const hue = seed % 360;
  return {
    backgroundImage: `linear-gradient(135deg, hsl(${hue} 62% 54%), hsl(${(hue + 38) % 360} 68% 42%))`,
  };
}

export function avatarInitial(nickname: string) {
  const characters = Array.from((nickname || '').trim());
  return characters[0] || '?';
}

export function normalizeNickname(value: unknown) {
  if (typeof value !== 'string')
    return null;
  const trimmed = value.trim().replace(/\s+/g, ' ');
  if (!trimmed || Array.from(trimmed).length > NICKNAME_LIMIT || !SAFE_NICKNAME.test(trimmed))
    return null;
  return trimmed;
}
