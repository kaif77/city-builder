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

  test('the money stat opens the tax sliders and a high rate warns', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', map: 'green-valley' });
    await page.getByTestId('speed-pause').click();

    await page.getByTestId('money').click();
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'budget');
    expect(await page.getByRole('slider').count()).toBe(4);
    await expect(page.getByTestId('tax-rate-homes')).toHaveText('5%');
    await expect(page.getByTestId('tax-income-homes')).toHaveText('Free in Sandbox');

    await page.getByTestId('tax-slider-homes').fill('20');
    await expect(page.getByTestId('tax-rate-homes')).toHaveText('20%');
    await expect(page.getByTestId('tax-approval-homes')).toContainText('-14');
    await expect(page.getByTestId('tax-angry')).toBeVisible();

    // The panel has to fit a phone too.
    await page.setViewportSize({ width: 375, height: 780 });
    await page.waitForTimeout(250);
    const box = await page.getByTestId('tax-row-homes').boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);
    expect(errors).toEqual([]);
  });

  test('the funding tab cuts a service and says it is grumbling', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', map: 'green-valley' });
    await page.getByTestId('speed-pause').click();

    await page.getByTestId('money').click();
    await page.getByTestId('budget-tab-funding').click();
    await expect(page.getByTestId('funding-level-utilities')).toHaveText('100%');
    await expect(page.getByTestId('funding-cost-utilities')).toHaveText('Free in Sandbox');
    // Police has no buildings yet, so its slider is there but cannot move.
    await expect(page.getByTestId('funding-slider-police')).toBeDisabled();
    await expect(page.getByTestId('funding-cost-police')).toHaveText('Not built yet');

    await page.getByTestId('funding-slider-utilities').fill('50');
    await expect(page.getByTestId('funding-level-utilities')).toHaveText('50%');
    await expect(page.getByTestId('funding-grumble')).toBeVisible();

    await page.setViewportSize({ width: 375, height: 780 });
    await page.waitForTimeout(250);
    const box = await page.getByTestId('funding-row-utilities').boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);
    expect(errors).toEqual([]);
  });
});
