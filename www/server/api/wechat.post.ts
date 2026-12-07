import { randomBytes } from 'node:crypto';
import { decryptMessage, encryptMessage, parseMessage, signatureFor, verifySignature, xmlMessage } from '../lib/wechat';

const LOGIN_KEYWORDS = new Set(['登录', '登陆', '验证码']);

export default defineEventHandler(async (event) => {
  const settings = wechatSettings(event);
  const query = getQuery(event);
  const value = (name: string) => typeof query[name] === 'string' ? query[name] as string : '';
  const body = await smallRequestBody(event, 16384);
  const isEncrypted = value('encrypt_type') === 'aes';
  let message: Record<string, string>;
  try {
    const envelope = parseMessage(body);
    if (isEncrypted) {
      if (!envelope.Encrypt || !verifySignature(settings.token, value('timestamp'), value('nonce'), value('msg_signature'), envelope.Encrypt))
        throw new Error('Invalid signature');
      message = parseMessage(decryptMessage(envelope.Encrypt, settings.encodingAesKey, settings.appId));
      if (!message.FromUserName || !message.ToUserName || envelope.ToUserName !== message.ToUserName)
        throw new Error('Invalid sender');
    } else {
      if (!verifySignature(settings.token, value('timestamp'), value('nonce'), value('signature')))
        throw new Error('Invalid signature');
      message = envelope;
      if (!message.FromUserName || !message.ToUserName)
        throw new Error('Invalid sender');
    }
  } catch {
    throw createError({ statusCode: 403, statusMessage: 'Invalid WeChat message' });
  }

  let content: string | null = null;
  if (message.MsgType === 'event' && message.Event === 'subscribe') {
    content = '欢迎关注！发送「登录」即可获取网站 6 位登录验证码。';
  } else if (message.MsgType === 'text') {
    const keyword = message.Content?.trim() ?? '';
    if (keyword === '测试') {
      content = '消息接收正常';
      // eslint-disable-next-line no-console -- Explicit diagnostic keyword; never log message contents or credentials.
      console.info('[wechat] diagnostic reply prepared');
    } else if (LOGIN_KEYWORDS.has(keyword)) {
      if (!message.MsgId || !/^\d+$/.test(message.MsgId))
        throw createError({ statusCode: 400, statusMessage: 'Invalid message ID' });
      try {
        const store = wechatStore(settings);
        const limited = await withTimeout(store.limited(`issue:${message.FromUserName}`, 10, 300), 4200);
        if (limited) {
          content = '获取验证码过于频繁，请 5 分钟后再试。';
        } else {
          const code = await withTimeout(store.issue(message.FromUserName, message.MsgId), 4200);
          content = `你的登录验证码：${code}\n验证码自生成起 5 分钟内有效，只能使用一次，请勿转发。\n请回到提示词网站输入验证码，完成登录。\n如果不是你本人操作，请忽略本消息。`;
        }
      } catch {
        // Always return a friendly XML reply within WeChat's 5s window instead of HTTP 503.
        content = '登录服务当前响应超时或暂时不可用，暂时无法生成验证码，请稍后再发送「登录」重试。';
      }
    }
  }

  if (!content)
    return 'success';

  const timestamp = String(Math.floor(Date.now() / 1000));
  const nonce = randomBytes(12).toString('hex');
  const reply = xmlMessage({ ToUserName: message.FromUserName, FromUserName: message.ToUserName, CreateTime: timestamp, MsgType: 'text', Content: content });
  setHeader(event, 'content-type', 'application/xml; charset=utf-8');
  if (!isEncrypted)
    return reply;
  const encrypted = encryptMessage(reply, settings.encodingAesKey, settings.appId);
  return xmlMessage({ Encrypt: encrypted, MsgSignature: signatureFor(settings.token, timestamp, nonce, encrypted), TimeStamp: timestamp, Nonce: nonce });
});
