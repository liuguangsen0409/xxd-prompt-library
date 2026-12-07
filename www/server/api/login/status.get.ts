export default defineEventHandler(async (event) => {
  try {
    const settings = wechatSettings(event);
    const available = await pingWechatRedis(settings, 3000);
    return { available };
  } catch {
    return { available: false };
  }
});
