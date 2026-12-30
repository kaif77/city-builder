import { defineConfig, devices } from '@playwright/test';

// E2E_PORT lets a run avoid a dev server another session already has on 4173.
const PORT = Number(process.env.E2E_PORT ?? 4173);
// E2E_GPU=1 draws on this Mac's graphics chip, as a player's browser does: about six times faster than drawing on the processor.
const GPU = process.env.E2E_GPU ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : [];

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    // A player who has seen the quick tour; `quick-tour.spec.ts` starts as a new one.
    storageState: {
      cookies: [],
      origins: [{ origin: `http://localhost:${PORT}`, localStorage: [{ name: 'terranova.profile.v1', value: JSON.stringify({ version: 4, tutorial: { signals: [], hidden: false, tour: true } }) }] }],
    },
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], launchOptions: { args: GPU } } },
  ],
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
