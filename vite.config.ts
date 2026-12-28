/// <reference types="vitest" />
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const packageJson = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
const buildId = process.env.NODE_ENV === 'production' ? `${packageJson.version}-${Date.now().toString(36)}` : 'dev';
process.env.TERRA_NOVA_BUILD = buildId;

export default defineConfig({
  plugins: [react()],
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
