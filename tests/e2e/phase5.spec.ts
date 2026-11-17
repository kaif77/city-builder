import { expect, test } from '@playwright/test';
import { collectErrors, startCity } from './helpers';

test.describe('Phase 5 — the money close', () => {
  test('a Classic day takes its upkeep and posts the balance', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = collectErrors(page);
    // The city's own starting road is kept: it is the upkeep the first close has to pay.
    await startCity(page, { mode: 'classic', map: 'green-valley', keepStartingRoad: true });
    await page.getByTestId('speed-pause').click();

    await page.evaluate(() => {
      const holder = window as unknown as { __toastLog?: string[] };
      holder.__toastLog = [];
      setInterval(() => {
        const element = document.querySelector('[data-testid="toast"]');
        const text = element?.textContent?.trim();
        if (text && holder.__toastLog && !holder.__toastLog.includes(text)) holder.__toastLog.push(text);
      }, 60);
    });

    const moneyBefore = await page.getByTestId('money-value').textContent();
    expect(moneyBefore).toContain('◉');

    // Two real minutes make a game day, so four times speed closes a day in about thirty seconds.
    await page.getByTestId('speed-4').click();
    await expect(page.getByTestId('day')).toContainText('Day 2', { timeout: 90_000 });

    await expect(page.getByTestId('money-value')).not.toHaveText(moneyBefore ?? '', { timeout: 10_000 });
    const toasts = await page.evaluate(() => (window as unknown as { __toastLog?: string[] }).__toastLog ?? []);
    expect(toasts.some((text) => text.includes("Yesterday's balance"))).toBe(true);
    expect(errors).toEqual([]);
  });
});
