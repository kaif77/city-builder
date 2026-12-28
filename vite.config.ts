/// <reference types="vitest" />
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const packageJson = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
const buildId = process.env.NODE_ENV === 'production' ? `${packageJson.version}-${Date.now().toString(36)}` : 'dev';
process.env.TERRA_NOVA_BUILD = buildId;

/** The `_note` lines in the data files are for people who change the numbers; players need not download them. */
function dropDataNotes(): Plugin {
  const strip = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(strip);
    if (!value || typeof value !== 'object') return value;
    return Object.fromEntries(Object.entries(value).filter(([key]) => !key.startsWith('_')).map(([key, item]) => [key, strip(item)]));
  };
  return {
    name: 'drop-data-notes',
    apply: 'build',
    enforce: 'pre',
    transform: (code, id) => (/\/src\/data\/[^/]+\.json$/.test(id) ? { code: JSON.stringify(strip(JSON.parse(code))), map: null } : null),
  };
}

export default defineConfig({
  plugins: [dropDataNotes(), react()],
  // The offline update flow compares this id with the id baked into the service worker.
  define: { __BUILD_ID__: JSON.stringify(buildId) },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    exclude: ['tests/e2e/**'],
  },
});
