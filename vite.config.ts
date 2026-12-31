/// <reference types="vitest" />
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { trimI18n } from './scripts/trimI18n';
import { tightChunks, trimThree } from './scripts/trimThree';

const packageJson = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
const buildId = process.env.NODE_ENV === 'production' ? `${packageJson.version}-${Date.now().toString(36)}` : 'dev';
process.env.TERRA_NOVA_BUILD = buildId;

/** For the people who look after the models; no code reads them. */
const MODEL_NOTES = new Set(['description', 'triangleBudget', 'approved', 'about']);
/** Limits that only the tests and the size check read, on a developer's computer. */
const CHECKS_ONLY: Record<string, Set<string>> = {
  'perf-budgets.json': new Set(['renderMs', 'targetFps', 'city']),
  'release.json': new Set(['budgets', 'offlineSaves', 'analytics']),
};

/** The `_note` lines in the data files are for people who change the numbers; players need not download them. */
function dropDataNotes(): Plugin {
  const strip = (value: unknown, drop?: Set<string>): unknown => {
    if (Array.isArray(value)) return value.map((item) => strip(item, drop));
    if (!value || typeof value !== 'object') return value;
    return Object.fromEntries(Object.entries(value).filter(([key]) => !key.startsWith('_') && !drop?.has(key)).map(([key, item]) => [key, strip(item, drop)]));
  };
  return {
    name: 'drop-data-notes',
    apply: 'build',
    enforce: 'pre',
    transform: (code, id) => (/\/src\/data\/[^/]+\.json$/.test(id) ? { code: JSON.stringify(strip(JSON.parse(code), id.endsWith('/americanModels.json') ? MODEL_NOTES : CHECKS_ONLY[id.slice(id.lastIndexOf('/') + 1)])), map: null } : null),
  };
}

/** The 3D library's shader texts are indented and explained for reading. The graphics card does not mind, so players need not download it. */
function trimShaders(): Plugin {
  return {
    name: 'trim-shaders',
    apply: 'build',
    transform: (code, id) => (/\/three\/build\/three\.\w+\.js$/.test(id) ? { code: tightChunks(code.replace(/(?:\\n(?:\\t|\\r| |\/\/[^\\"`]*(?=\\n))*)+/g, '\\n')), map: null } : null),
  };
}

/** The same for the shader texts in `src/render`: whole-line comments and indents go, in the build only. */
function trimOwnShaders(): Plugin {
  return {
    name: 'trim-own-shaders',
    apply: 'build',
    enforce: 'pre',
    transform: (code, id) => (/\/src\/render\/\w+\.tsx?$/.test(id) ? { code: code.replace(/\n[ \t]*\/\/[^\n]*/g, '').replace(/\n[ \t]+/g, '\n'), map: null } : null),
  };
}

/**
 * Without a key in release.json the crash service never starts, so its library is not packed at all. With a key it
 * comes back by itself, and then the size check counts its 24 KB again.
 */
function dropIdleCrashService(): Plugin {
  const release = JSON.parse(readFileSync(new URL('./src/data/release.json', import.meta.url), 'utf8')) as { crash: { dsn?: string } };
  return {
    name: 'drop-idle-crash-service',
    apply: 'build',
    load: (id) => (/\/release\/sentryParts\.ts$/.test(id) && !release.crash.dsn?.trim() ? 'export const init = () => undefined;\nexport const captureMessage = () => undefined;' : null),
  };
}

/** Where the game sits on its site: `/` at the top of an address, `/city-builder/` on GitHub Pages. `build-sw.mjs` reads the same setting. */
const base = process.env.TERRA_NOVA_BASE || '/';

export default defineConfig({
  base,
  plugins: [dropDataNotes(), dropIdleCrashService(), trimI18n(), trimThree(), trimShaders(), trimOwnShaders(), react()],
  // Data and text files are always read whole, so no name of its own for every part of them.
  json: { namedExports: false },
  // The browsers the game supports (AGENTS.md: the latest four) need no older spelling, which is a smaller download.
  build: {
    target: 'es2022',
    modulePreload: { polyfill: false },
    rollupOptions: { treeshake: { propertyReadSideEffects: false, tryCatchDeoptimization: false, unknownGlobalSideEffects: false } },
  },
  // The map worker is built apart from the rest. It only makes land, so it leaves out every list it does not use.
  worker: { plugins: () => [dropDataNotes()], rollupOptions: { treeshake: { moduleSideEffects: (id) => id.includes('mapWorker') } } },
  // The offline update flow compares this id with the id baked into the service worker.
  // The error reporter's own debug messages and speed tracing are not used here (its documented size switches).
  define: { __BUILD_ID__: JSON.stringify(buildId), __SENTRY_DEBUG__: 'false', __SENTRY_TRACING__: 'false' },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    exclude: ['tests/e2e/**'],
  },
});
