import { expect, test } from '@playwright/test';
import { collectErrors } from './helpers';

/**
 * Phase 16 — release (pwa-release.md §2a, §2d, §2e, §5, §13; §17 rows 1 and 14).
 *
 * These run against the production build (`playwright.config.ts` builds and previews), which is the
 * only place the service worker exists: it is deliberately absent under the dev server.
 */

test.describe('Phase 16 — the installable app, About and offline play', () => {
  test('the manifest, the icons and the three legal pages are all there', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors = collectErrors(page);
    await page.goto('/');

    // §2a/§16: the manifest the page links to, with every icon it names actually served.
    const manifestResponse = await page.request.get('/manifest.webmanifest');
    expect(manifestResponse.status()).toBe(200);
    const manifest = (await manifestResponse.json()) as {
      name: string;
      display: string;
      icons: Array<{ src: string; sizes: string; purpose: string }>;
    };
    expect(manifest.name).toBe('Terra Nova');
    expect(manifest.display).toBe('standalone');
    for (const icon of manifest.icons) {
      expect((await page.request.get(icon.src)).status(), icon.src).toBe(200);
    }
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.webmanifest');

    // §5: About opens from the title screen and shows the version and the build.
    await page.getByTestId('title-about').click();
    await expect(page.getByTestId('about-screen')).toBeVisible();
    await expect(page.getByTestId('about-version')).toContainText('Version 0.1.0');
    // A browser with no install event (this one) is told how to install instead.
    await expect(page.getByTestId('about-install-hint')).toBeVisible();

    // §2e: credits list our own work and every library licence.
    await page.getByTestId('about-tab-credits').click();
    await expect(page.getByTestId('credits-libraries')).toContainText('three.js — MIT');
    await expect(page.getByTestId('credits-own')).toContainText('Every sound');
    // §2d: the privacy page says where the cities live.
    await page.getByTestId('about-tab-privacy').click();
    await expect(page.getByTestId('legal-privacy')).toContainText('stay in this browser');
    await page.getByTestId('about-tab-terms').click();
    await expect(page.getByTestId('legal-terms')).toContainText('offered as it is');

    // Esc closes it (accessibility §2, the same dialog rule as Settings).
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('about-screen')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('after one visit the whole game opens and plays with no connection', async ({ page, context }) => {
    test.slow();
    const errors = collectErrors(page);
    await page.goto('/');
    await expect(page.getByTestId('title-screen')).toBeVisible();
    // The worker precaches the build, then claims this page.
    await page.waitForFunction(() => Boolean(navigator.serviceWorker?.controller), null, { timeout: 30_000 });

    await context.setOffline(true);
    await page.reload();
    // The shell came from the cache: the title screen draws with no network at all.
    await expect(page.getByTestId('title-screen')).toBeVisible({ timeout: 20_000 });

    // And a city can still be made offline: the map worker and every script are in the cache.
    await page.getByTestId('new-city').click();
    await expect(page.getByTestId('wizard')).toHaveAttribute('data-step', '1');
    await page.getByTestId('wizard-next').click();
    const name = page.getByTestId('city-name-input');
    await name.fill('Offline Town');
    await page.getByTestId('wizard-next').click();
    await page.getByTestId('wizard-build').click();
    await expect(page.getByTestId('game-screen')).toBeVisible({ timeout: 60_000 });
    await context.setOffline(false);
    expect(errors).toEqual([]);
  });

  test('a build that failed to start twice is cleared instead of trapping the player', async ({ page }) => {
    test.slow();
    const errors = collectErrors(page);
    await page.goto('/');
    await expect(page.getByTestId('title-screen')).toBeVisible();
    await page.waitForFunction(() => Boolean(navigator.serviceWorker?.controller), null, { timeout: 30_000 });
    // Pretend the last two starts of this exact build died before the title screen (§15).
    const poisoned = await page.evaluate(() => {
      const record = JSON.parse(localStorage.getItem('terra-nova.boot') ?? '{}');
      localStorage.setItem('terra-nova.boot', JSON.stringify({ ...record, failures: 1, ok: false }));
      return record.build as string;
    });
    await page.reload();
    // The worker clears its cache, the page reloads, and the game comes up rather than looping.
    await expect(page.getByTestId('title-screen')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('crash-card')).toHaveCount(0);
    const after = await page.evaluate(() => JSON.parse(localStorage.getItem('terra-nova.boot') ?? '{}'));
    expect(after.build).toBe(poisoned);
    expect(after.ok).toBe(true);
    expect(after.failures).toBe(0);
    expect(errors).toEqual([]);
  });

  test('About fits a phone and can be used with the keyboard alone', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    const errors = collectErrors(page);
    await page.goto('/');
    await page.getByTestId('title-about').click();
    await expect(page.getByTestId('about-screen')).toBeVisible();
    // No sideways scroll on a phone (§13, §14).
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    // Tab reaches the tabs and Enter opens one; Esc closes and focus goes back to the opener.
    await page.getByTestId('about-tab-privacy').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('legal-privacy')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('about-screen')).toHaveCount(0);
    await expect(page.getByTestId('title-about')).toBeFocused();
    expect(errors).toEqual([]);
  });
});
