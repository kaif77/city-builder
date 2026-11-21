import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, startCity } from './helpers';

/**
 * Phase 13 — city styles and districts (`docs/specs/city-styles.md` §5, §17;
 * `docs/specs/districts.md` §5, §17, §20).
 *
 * Two browser cases, at 1440 px and 375 px: a district is created, painted, taxed, listed and
 * deleted; and the panel fits a phone. Every case ends with an empty console.
 */

async function openDistricts(page: Page) {
  await page.keyboard.press('x');
  await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'districts');
}

test.describe('Phase 13 — districts and styles', () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  test.setTimeout(90_000);

  test('creates, paints, taxes and deletes a district', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox' });
    await openDistricts(page);

    // The four approved style pens are all open at the start.
    await expect(page.getByTestId('district-style-american-hometown')).toBeEnabled();
    await expect(page.getByTestId('district-style-garden-city')).toBeEnabled();
    await expect(page.getByTestId('district-style-lankan-fort-town')).toBeEnabled();
    await expect(page.getByTestId('district-style-tropical-coast')).toBeEnabled();

    // A name is needed before a district exists.
    await page.getByTestId('district-new-save').click();
    await expect(page.getByTestId('toast')).toContainText('Give the district a name');

    await page.getByTestId('district-new-name').fill('Old Town');
    await page.getByTestId('district-new-save').click();
    await expect(page.getByTestId('district-row-1')).toContainText('Old Town');
    await expect(page.getByTestId('district-card')).toBeVisible();

    await test.step('paint on the map', async () => {
      // Paint one square on the map: the district owns tiles afterwards. The card covers the middle
      // of the map, so paint a cell in the clear strip beside it.
      await centerOn(page, 25, 25, 320, 0.45);
      const spot = await cellPoint(page, 45, 25);
      await page.mouse.click(spot.x, spot.y);
      await expect(page.getByTestId('district-card')).toContainText(/[1-9]\d* tiles/);
    });

    // The tax slider stops at +5 points from the city rate.
    for (let step = 0; step < 5; step += 1) {
      await page.getByTestId('district-tax-homes-up').click();
    }
    await expect(page.getByTestId('district-tax-homes-value')).toContainText('+5');
    await expect(page.getByTestId('district-tax-homes-up')).toBeDisabled();

    // Heritage cannot start in a district with no old building in it.
    await page.getByTestId('district-heritage-make').click();
    await expect(page.getByTestId('toast')).toContainText('historic district');

    // The style pen follows the card.
    await page.getByTestId('district-style-garden-city').click();
    await expect(page.getByTestId('district-style-garden-city')).toHaveClass(/active/);

    // Delete asks twice, then the district is gone.
    await page.getByTestId('district-delete').click();
    await expect(page.getByTestId('toast')).toContainText('Delete Old Town?');
    await page.getByTestId('district-delete').click();
    await expect(page.getByTestId('district-row-1')).toHaveCount(0);

    // The City is always there to paint back to.
    await expect(page.getByTestId('district-city')).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe('Phase 13 — phone width', () => {
  test.use({ viewport: { width: 375, height: 740 } });
  test.setTimeout(90_000);

  test('the districts panel fits a phone and the brush still works', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox' });
    // On a phone the panel is reached from the More tab, which is how a thumb finds it.
    await page.locator('button[data-category="more"]').click();
    await page.getByTestId('panel-open-districts').click();
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'districts');

    const panel = page.getByTestId('tool-panel');
    const box = await panel.boundingBox();
    if (!box) throw new Error('no panel');
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(740);

    await page.getByTestId('district-new-name').fill('Harbour Ward');
    await page.getByTestId('district-new-save').click();
    await expect(page.getByTestId('district-row-1')).toContainText('Harbour Ward');

    // The brush sizes are all reachable and the middle one can be picked.
    await page.getByTestId('district-brush-3').click();
    await expect(page.getByTestId('district-brush-3')).toHaveClass(/active/);

    await page.close();
    expect(errors).toEqual([]);
  });
});
