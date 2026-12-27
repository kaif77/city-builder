import { expect, test, type Page } from '@playwright/test';
import { startCity } from './helpers';

interface Terra {
  world: {
    heights: Float32Array;
    size: number;
    meta: { cityName: string; mode: string };
  };
}

function terra(page: Page) {
  return page.evaluate(() => {
    const hook = window as unknown as { __terra: Terra };
    return { name: hook.__terra.world.meta.cityName, size: hook.__terra.world.size };
  });
}

test.describe('Phase 14 — saves, the album and the profile', () => {
  test('saves a city, finds it in the album and loads its ground back', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });

    await page.goto('/');
    // The two buttons that were placeholders are real now, and the profile is reachable.
    // Nothing to continue yet: the button waits for the first save.
    await expect(page.getByTestId('title-continue')).toBeDisabled();
    await expect(page.getByTestId('title-load')).toBeEnabled();
    await page.getByTestId('title-profile').click();
    await expect(page.getByTestId('profile-screen')).toBeVisible();
    await expect(page.getByTestId('badge-grid').locator('[data-testid="badge-card"]')).toHaveCount(14);
    await page.getByTestId('profile-close').click();

    await startCity(page, { name: 'Album Test' });
    const before = await terra(page);
    expect(before.name).toBe('Album Test');

    // A terrain edit through the world the game is playing, then a real Ctrl+S.
    const raised = await page.evaluate(() => {
      const hook = window as unknown as { __terra: Terra };
      const index = 20 * (hook.__terra.world.size + 1) + 20;
      hook.__terra.world.heights[index] += 6.5;
      return { index, value: hook.__terra.world.heights[index] };
    });
    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-chip')).toBeVisible({ timeout: 10_000 });

    // Leave for the menu: the city was just saved, so no prompt stands in the way.
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('pause-menu')).toBeVisible();
    await page.getByTestId('pause-main-menu').click();
    await expect(page.getByTestId('title-screen')).toBeVisible();

    // Continue opens the album with the saved city in it.
    await page.getByTestId('title-continue').click();
    await expect(page.getByTestId('album-screen')).toBeVisible();
    await expect(page.getByTestId('album-card-name').first()).toHaveText('Album Test');
    await expect(page.getByTestId('album-card').first().locator('img')).toBeVisible();

    await page.getByTestId('album-play').first().click();
    await expect(page.getByTestId('game-screen')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('city-name')).toHaveText('Album Test');

    // The ground came back exactly: the raised corner is still raised.
    const after = await page.evaluate((index) => {
      const hook = window as unknown as { __terra: Terra };
      return hook.__terra.world.heights[index];
    }, raised.index);
    expect(after).toBeCloseTo(raised.value, 1);
    expect(errors).toEqual([]);
  });

  test('renames, duplicates and deletes an album city', async ({ page }) => {
    await startCity(page, { name: 'Album Ops' });
    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-chip')).toBeVisible({ timeout: 10_000 });
    await page.keyboard.press('Escape');
    await page.getByTestId('pause-main-menu').click();
    await page.getByTestId('title-load').click();
    await expect(page.getByTestId('album-card')).toHaveCount(1);

    await page.getByTestId('album-rename').click();
    await page.getByTestId('album-rename-input').fill('Renamed City');
    await page.getByTestId('album-rename-save').click();
    await expect(page.getByTestId('album-card-name').first()).toHaveText('Renamed City');

    await page.getByTestId('album-duplicate').click();
    await expect(page.getByTestId('album-card')).toHaveCount(2);
    await expect(page.getByTestId('album-card-name').first()).toContainText('(copy)');

    await page.getByTestId('album-delete').first().click();
    await expect(page.getByTestId('album-delete-confirm')).toBeVisible();
    await page.getByTestId('album-delete-yes').click();
    await expect(page.getByTestId('album-card')).toHaveCount(1);
  });

  test('the phone album and profile fit 375 px', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    await page.goto('/');
    await page.getByTestId('title-profile').click();
    const box = await page.getByTestId('profile-screen').boundingBox();
    expect(box?.width ?? 0).toBeLessThanOrEqual(375);
    await page.getByTestId('profile-close').click();
    await page.getByTestId('title-load').click();
    await expect(page.getByTestId('album-screen')).toBeVisible();
    const album = await page.getByTestId('album-screen').boundingBox();
    expect(album?.width ?? 0).toBeLessThanOrEqual(375);
  });
});
