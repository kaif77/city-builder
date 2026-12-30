// Generate dist/sw.js with this build's own file list (pwa-release.md §2a).
// Run by `npm run build` after Vite. The build id is the one Vite injected into the app.
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { renderServiceWorker } from './sw-template.mjs';

const DIST = path.resolve('dist');
/** Where the game sits on its site, the same setting as in vite.config.ts. */
const BASE = process.env.TERRA_NOVA_BASE || '/';

async function walk(dir, base = DIST) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full, base)));
    else out.push('/' + path.relative(base, full).split(path.sep).join('/'));
  }
  return out;
}

/** Everything the offline app needs: the page, its scripts, the pictures and the manifest. */
export function precacheList(files) {
  return files
    .filter((file) => !file.endsWith('/sw.js') && !file.endsWith('.map'))
    .sort((a, b) => (a === '/index.html' ? -1 : b === '/index.html' ? 1 : a.localeCompare(b)));
}

const packageJson = JSON.parse(await readFile(path.resolve('package.json'), 'utf8'));
const build = process.env.TERRA_NOVA_BUILD || `${packageJson.version}-${Date.now().toString(36)}`;
const files = precacheList(await walk(DIST));
if (!files.includes('/index.html')) {
  console.error('[build-sw] dist/index.html is missing: run this after vite build');
  process.exit(1);
}
const prefix = JSON.parse(await readFile(path.resolve('src/data/release.json'), 'utf8')).cachePrefix;
const source = renderServiceWorker({ build, prefix, base: BASE, precache: files.map((file) => BASE + file.slice(1)) });
await writeFile(path.join(DIST, 'sw.js'), source, 'utf8');
// The app reads its own build id from the injected constant; this file is the same value for tools.
await writeFile(path.join(DIST, 'release.json'), JSON.stringify({ build, prefix, files: files.length }, null, 2));
const total = (await Promise.all(files.map(async (file) => (await stat(path.join(DIST, file))).size))).reduce((a, b) => a + b, 0);
console.log(`[build-sw] sw.js for ${build}: ${files.length} files, ${(total / (1024 * 1024)).toFixed(2)} MB precached`);
