import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './helpers';

/**
 * Phase 15B — seasons and weather (`seasons-weather.md` §5, §6, §12).
 *
 * The Weather & Time panel sets the season and the weather; the scene draws the rain and the snow
 * for real (particles, wet roads, snow on the roofs) and the CSS layer is only the tint. Low graphics
 * and reduced motion keep the tint only. The effects switch lives in Settings (§2). The weather is
 * part of the city, so it comes back with a save and a reload. Checked at a desktop width and on a
 * phone, where the panel must still fit.
 */

async function startCity(page: Page, path = '/') {
  await page.goto(path);
  await page.getByTestId('new-city').click();
  await page.getByTestId('wizard-next').click();
  await page.getByTestId('wizard-next').click();
  await page.getByTestId('wizard-build').click();
  await expect(page.locator('.city-canvas')).toBeVisible({ timeout: 30_000 });
}

/** The preset this machine picked; the scene's look follows it (Low is tint only, §12). */
async function savedPreset(page: Page): Promise<string | null> {
  return page.evaluate(() => JSON.parse(localStorage.getItem('terra-nova.preferences') ?? '{}').graphics ?? null);
}

function weatherOf(page: Page) {
  return page.evaluate(() => {
    const world = (window as unknown as { __terra?: { world: { weather?: { state?: string; seed?: number } } } }).__terra?.world;
    return world?.weather ?? null;
  });
}

test.describe('Phase 15B — seasons and weather', () => {
  test('the panel sets the weather, the scene draws it, and Settings turns its effects off', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors = collectErrors(page);
    await startCity(page);

    // The panel starts clear, with the weather changing on its own.
    await page.getByTestId('time-menu-button').click();
    const block = page.getByTestId('weather-block');
    await expect(block).toBeVisible();
    await expect(block).toHaveAttribute('data-weather', 'clear');
    await expect(page.getByTestId('weather-auto')).toBeChecked();
    // §2: the effects switch is in Settings now, not in this panel.
    await expect(page.getByTestId('weather-cosmetic')).toHaveCount(0);

    const preset = await savedPreset(page);
    const tintOnly = preset === 'low';
    const layer = page.getByTestId('weather-layer');
    const scene = page.locator('[data-quality]');

    // Rain: the state, the layer's mode and the scene's own record of what it drew (§6).
    await page.getByTestId('weather-state-rain').click();
    await expect(block).toHaveAttribute('data-weather', 'rain');
    await expect(layer).toHaveAttribute('data-weather', 'rain');
    await expect(layer).toHaveAttribute('data-mode', tintOnly ? 'tint' : 'full');
    await expect(scene).toHaveAttribute('data-precipitation', tintOnly ? 'none' : 'rain');
    await expect(scene).toHaveAttribute('data-wet', tintOnly ? 'off' : 'on');

    // Snow falls and lies on the roofs, on dry roads.
    await page.getByTestId('weather-state-snow').click();
    await expect(layer).toHaveAttribute('data-weather', 'snow');
    await expect(scene).toHaveAttribute('data-precipitation', tintOnly ? 'none' : 'snow');
    await expect(scene).toHaveAttribute('data-snow', tintOnly ? '0.0' : '1.0');
    await expect(scene).toHaveAttribute('data-wet', 'off');

    // The season chips and the auto switch.
    await page.getByTestId('weather-season-summer').click();
    await expect(block).toHaveAttribute('data-season', 'summer');
    await page.getByTestId('weather-auto').uncheck();
    await expect(page.getByTestId('weather-auto')).not.toBeChecked();

    // The weather is part of the city, not a session setting.
    expect(await weatherOf(page)).toMatchObject({ state: 'snow', season: 'summer', auto: false });

    // Settings → Graphics: the effects switch. Cosmetics only keeps the look, drops the maths.
    await page.getByTestId('time-menu-button').click();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('pause-menu')).toBeVisible();
    await page.getByTestId('pause-menu').getByRole('button', { name: 'Settings' }).click();
    const effects = page.getByTestId('settings-weather-effects');
    await expect(effects).toBeChecked();
    await effects.uncheck();
    await page.getByTestId('settings-close').click();
    expect(
      await page.evaluate(() =>
        (window as unknown as { __terra?: { world: { weather?: { cosmetic?: boolean } } } }).__terra?.world.weather?.cosmetic,
      ),
    ).toBe(true);
    // The visuals stay either way.
    await expect(layer).toHaveAttribute('data-weather', 'snow');

    await expect(errors).toEqual([]);
  });

  test('on High graphics the scene builds the rain and the snow itself (§6)', async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors = collectErrors(page);
    // The preset flag is the tester's override (quality.ts), so this machine's own pick cannot send
    // the case down the tint-only path.
    await startCity(page, '/?quality=high');
    const scene = page.locator('[data-quality]');
    await expect(scene).toHaveAttribute('data-quality', 'high');
    const layer = page.getByTestId('weather-layer');
    await expect(layer).toHaveAttribute('data-mode', 'full');

    await page.getByTestId('time-menu-button').click();
    await page.getByTestId('weather-state-rain').click();
    await expect(scene).toHaveAttribute('data-precipitation', 'rain');
    await expect(scene).toHaveAttribute('data-wet', 'on');
    await expect(scene).toHaveAttribute('data-snow', '0.0');

    await page.getByTestId('weather-state-snow').click();
    await expect(scene).toHaveAttribute('data-precipitation', 'snow');
    await expect(scene).toHaveAttribute('data-snow', '1.0');
    await expect(scene).toHaveAttribute('data-wet', 'off');
    expect(errors).toEqual([]);
  });

  test('the weather panel fits a phone without pushing the page sideways', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    const errors = collectErrors(page);
    await startCity(page);
    await page.getByTestId('time-menu-button').click();
    await expect(page.getByTestId('weather-block')).toBeVisible();
    await page.getByTestId('weather-state-storm').click();
    await expect(page.getByTestId('weather-layer')).toHaveAttribute('data-weather', 'storm');
    await expect(page.getByTestId('weather-auto')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });

  test('a saved rainy city comes back raining, with the scene drawing it again', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors = collectErrors(page);
    await startCity(page);
    const preset = await savedPreset(page);
    const tintOnly = preset === 'low';

    // Set the weather, then save for real.
    await page.getByTestId('time-menu-button').click();
    await page.getByTestId('weather-state-rain').click();
    await expect(page.getByTestId('weather-layer')).toHaveAttribute('data-weather', 'rain');
    await page.getByTestId('weather-auto').uncheck();
    await page.getByTestId('time-menu-button').click();
    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-chip')).toBeVisible({ timeout: 10_000 });

    // Back to the title, then into the same city from the album.
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('pause-menu')).toBeVisible();
    await page.getByTestId('pause-main-menu').click();
    await expect(page.getByTestId('title-screen')).toBeVisible();
    await page.getByTestId('title-continue').click();
    await expect(page.getByTestId('album-screen')).toBeVisible();
    await page.getByTestId('album-play').first().click();
    await expect(page.getByTestId('game-screen')).toBeVisible({ timeout: 20_000 });

    // The weather block came back with the city, not with the session.
    expect(await weatherOf(page)).toMatchObject({ state: 'rain', auto: false });
    await expect(page.getByTestId('weather-layer')).toHaveAttribute('data-weather', 'rain');
    await expect(page.locator('[data-quality]')).toHaveAttribute('data-precipitation', tintOnly ? 'none' : 'rain');
    await expect(page.locator('[data-quality]')).toHaveAttribute('data-wet', tintOnly ? 'off' : 'on');

    // And the panel agrees after the reload.
    await page.getByTestId('time-menu-button').click();
    await expect(page.getByTestId('weather-block')).toHaveAttribute('data-weather', 'rain');
    await expect(page.getByTestId('weather-auto')).not.toBeChecked();
    await expect(page.getByTestId('weather-state-rain')).toHaveAttribute('aria-pressed', 'true');
    expect(errors).toEqual([]);
  });
});
