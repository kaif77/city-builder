import { expect, test, type Page } from '@playwright/test';
import { collectErrors, startCity, openRail } from './helpers';

/**
 * Phase 9 — the region: neighbour towns, their deals, the player's trade contracts and the
 * industry chain report.
 *
 * The cases play the real build: the rail's Region button is live now, the Towns tab shows one card
 * per neighbour with a mood and a score, the Deals tab shows the four resources with their steppers,
 * the Industry tab reads the five chains, and the phone width keeps the panel inside the screen.
 */

async function openRegion(page: Page) {
  await openRail(page, 'rail-region');
  await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'region');
}

test.describe('Phase 9 — the region', () => {
  test('the Towns tab names the neighbours, their mood and their score', async ({ page }) => {
    test.setTimeout(90_000);
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic', map: 'green-valley' });
    await page.getByTestId('speed-pause').click();

    // The rail button is no longer greyed.
    await expect(page.getByTestId('rail-region')).toBeEnabled();
    await openRegion(page);

    // One card per town, each with a mood badge and a score.
    const towns = page.locator('.region-town');
    await expect(towns).toHaveCount(3);
    await expect(page.locator('.region-mood').first()).toContainText('Neutral');
    await expect(page.locator('[data-testid^="town-score-"]').first()).toContainText('Score 0');
    await expect(page.locator('[data-testid^="town-commute-"]').first()).not.toBeEmpty();
    // No request on day one: the panel says so rather than showing an empty card.
    await expect(page.getByTestId('region-no-deals')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('Deals, Industry and the locked Manager tab all read the engine', async ({ page }) => {
    test.setTimeout(90_000);
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic', map: 'green-valley' });
    await page.getByTestId('speed-pause').click();
    await openRegion(page);

    await page.getByTestId('region-tab-deals').click();
    for (const resource of ['power', 'water', 'sewage', 'garbage']) {
      await expect(page.getByTestId(`contract-${resource}`)).toBeVisible();
      // Four steppers and two actions per resource.
      await expect(page.getByTestId(`contract-${resource}`).locator('button')).toHaveCount(6);
    }
    // A young city is unlinked, but the tab still explains that the town deals work without a road out.
    await expect(page.getByTestId('deals-edge')).toContainText('Deals and contracts with the towns work without one');

    await page.getByTestId('region-tab-industry').click();
    for (const chain of ['farming', 'forestry', 'ore', 'oil', 'general']) {
      await expect(page.getByTestId(`chain-${chain}`)).toBeVisible();
    }
    await expect(page.getByTestId('industry-stock')).toContainText('0');
    await expect(page.getByTestId('industry-shelves')).toContainText('full');

    await page.getByTestId('region-tab-manager').click();
    await expect(page.getByTestId('manager-locked')).toContainText('6,000');

    await page.getByTestId('region-close').click();
    await expect(page.getByTestId('tool-panel')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('the region panel fits a phone without a sideways scroll', async ({ page }) => {
    test.setTimeout(90_000);
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic', map: 'green-valley' });
    await page.getByTestId('speed-pause').click();
    await page.setViewportSize({ width: 375, height: 720 });

    await openRegion(page);
    for (const tab of ['towns', 'deals', 'industry', 'manager']) {
      await expect(page.getByTestId(`region-tab-${tab}`)).toBeVisible();
    }
    const panel = await page.getByTestId('tool-panel').boundingBox();
    expect(panel).not.toBeNull();
    expect(panel!.width).toBeLessThanOrEqual(375);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });
});
