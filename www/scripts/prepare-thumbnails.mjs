import { mkdir, readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { collectImages, downloadImage, readJson, RECIPE, runBatch, syncImage } from './thumbnails-lib.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const { values, positionals } = parseArgs({
  options: {
    'check': { type: 'boolean' },
    'all': { type: 'boolean' },
    'limit': { type: 'string', default: '50' },
    'interval-seconds': { type: 'string', default: '0' },
  },
  allowPositionals: true,
});
const check = values.check;
const slug = positionals[0];
const limit = Number(values.limit);
const intervalMs = Number(values['interval-seconds']) * 1000;
if (positionals.length > 1 || (slug && !/^xxd-panel-\d+$/.test(slug)) || (slug && values.all) || (!values.all && !slug && !check)
  || !Number.isInteger(limit) || limit < 1 || limit > 2000 || !Number.isFinite(intervalMs) || intervalMs < 0 || intervalMs > 60000) {
  console.error('Usage: pnpm thumbnails <xxd-panel-NNN|--all> [--check] [--limit 50] [--interval-seconds 0]');
  process.exit(1);
}
const contentDir = join(root, 'www/content/2.prompts');
const files = (await readdir(contentDir)).filter(file => /\.xxd-panel-\d+\.md$/.test(file) && (!slug || file.endsWith(`.${slug}.md`))).sort((a, b) => Number.parseInt(a) - Number.parseInt(b));
if (!files.length)
  throw new Error('No matching articles');
const urls = [...new Set((await Promise.all(files.map(async file => collectImages(await readFile(join(contentDir, file), 'utf8'))))).flat())];
const publicPath = join(root, 'www/data/style-thumbnails.json');
const publicThumbnailsDir = join(root, 'www/public/thumbnails');
const mapping = await readJson(publicPath);
const missing = urls.filter(url => mapping[url]?.recipe !== RECIPE || !mapping[url]?.src);
console.log(`${files.length} articles, ${urls.length} images, ${missing.length} missing thumbnails`);
if (check) {
  process.exitCode = missing.length ? 1 : 0;
} else if (missing.length) {
  await mkdir(join(root, 'www/data'), { recursive: true });
  await mkdir(publicThumbnailsDir, { recursive: true });
  let complete = 0;
  const targetCount = Math.min(limit, missing.length);
  console.log(`Generating up to ${targetCount} local WebP thumbnails into www/public/thumbnails/...`);
  await runBatch(missing, async (url) => {
    const status = await syncImage(url, { publicPath, publicThumbnailsDir, download: downloadImage });
    console.log(`${++complete}/${targetCount} ${status}`);
  }, { limit, intervalMs });
  console.log(`Batch complete; ${missing.length - complete} thumbnails still missing.`);
}
