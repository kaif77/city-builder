// The download budget check (pwa-release.md §12, owner answer 19).
// Runs after `vite build` and `build-sw.mjs`; fails the build if the game grows past its budgets.
import { gzipSync } from 'node:zlib';
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';

const DIST = path.resolve('dist');
const release = JSON.parse(await readFile(path.resolve('src/data/release.json'), 'utf8'));
const budgets = release.budgets;
const MB = 1024 * 1024;

async function walk(dir, base = DIST) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full, base)));
    else if (!entry.name.endsWith('/sw.js') && !full.endsWith('/sw.js') && !full.endsWith('.map')) out.push(full);
  }
  return out;
}

const files = await walk(DIST);
let raw = 0;
let gzip = 0;
let shellRaw = 0;
let shellGzip = 0;
for (const file of files) {
  const size = (await stat(file)).size;
  raw += size;
  const body = await readFile(file);
  gzip += gzipSync(body, { level: 9 }).length;
  // The shell is everything the first paint needs: HTML, JS, CSS, worker and manifest.
  if (/\.(html|js|css|webmanifest)$/.test(file)) {
    shellRaw += size;
    shellGzip += gzipSync(body, { level: 9 }).length;
  }
}

const checks = [
  { name: 'first load', value: raw, limit: 25 * MB, unit: 'MB', kind: 'hard' },
  { name: 'shell raw', value: shellRaw, limit: budgets.shellMb * MB, unit: 'MB', kind: 'budget' },
  { name: 'shell gzipped', value: shellGzip, limit: budgets.shellGzipMb * MB, unit: 'MB', kind: 'budget' },
  { name: 'offline cache', value: raw, limit: budgets.precacheMb * MB, unit: 'MB', kind: 'budget' },
];
let failed = false;
for (const check of checks) {
  const value = check.value / MB;
  const over = check.value > check.limit;
  if (over) failed = true;
  console.log(
    `[sizes] ${check.name}: ${value.toFixed(2)} MB ${over ? 'OVER' : 'within'} ${(check.limit / MB).toFixed(2)} MB`,
  );
}
if (failed) {
  console.error('[sizes] the build is over its download budget (pwa-release.md §12)');
  process.exit(1);
}
