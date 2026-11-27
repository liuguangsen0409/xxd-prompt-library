export default defineEventHandler((event) => {
  setHeader(event, 'cache-control', 'no-store');
  const settings = generationSettings(event);
  return { available: settings.available, modelLabel: 'Nano Banana 2', userDailyLimit: settings.userLimit };
});
