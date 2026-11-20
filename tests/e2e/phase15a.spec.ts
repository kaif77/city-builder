import { expect, test } from '@playwright/test';
import { collectErrors } from './helpers';

/**
 * Phase 15A step 1 — Settings (graphics-settings.md §2, accessibility.md §2).
 *
 * Title → Settings → the UI scale slider moves the root font size and the graphics presets save. A
 * reload keeps both. A city started afterwards draws with the chosen preset (`data-quality` on the
 * scene's mount), which is the renderer's own record of what it built.
 */

test.describe('Phase 15A — settings, UI scale and graphics presets', () => {
  test('the scale and the preset stick, and the city draws at the chosen preset', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors = collectErrors(page);

    await page.goto('/');
    await page.getByTestId('open-settings').click();
    await expect(page.getByTestId('settings-modal')).toBeVisible();

    // The slider starts at the saved default and moves on its 5% steps.
    const slider = page.getByTestId('settings-ui-scale');
    await expect(slider).toHaveValue('100');
    await slider.focus();
    await page.keyboard.press('ArrowRight');
    await expect(slider).toHaveValue('105');
    await page.keyboard.press('End');
    await expect(slider).toHaveValue('130');

    // The interface grows from the root; the 3D view is not part of this.
    const rootFont = await page.evaluate(() => getComputedStyle(document.documentElement).fontSize);
    expect(rootFont).toBe('20.8px');
    const savedScale = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('terra-nova.preferences') ?? '{}').uiScale,
    );
    expect(savedScale).toBe(130);

    // The first launch already picked a preset from this machine; exactly one chip is on.
    const picked = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('terra-nova.preferences') ?? '{}').graphics,
    );
    expect(['low', 'medium', 'high']).toContain(picked);
    await expect(page.getByTestId(`settings-graphics-${picked}`)).toHaveAttribute('aria-pressed', 'true');
    // Medium can only come from a player's choice, so it proves the choice reaches the renderer.
    await page.getByTestId('settings-graphics-medium').click();
    await expect(page.getByTestId('settings-graphics-medium')).toHaveAttribute('aria-pressed', 'true');
    const savedGraphics = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('terra-nova.preferences') ?? '{}').graphics,
    );
    expect(savedGraphics).toBe('medium');

    // Both survive a reload.
    await page.reload();
    await page.getByTestId('open-settings').click();
    await expect(page.getByTestId('settings-ui-scale')).toHaveValue('130');
    await expect(page.getByTestId('settings-graphics-medium')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('settings-close').click();
    await expect(page.getByTestId('settings-modal')).toBeHidden();

    // A city built now uses the chosen preset.
    await page.getByTestId('new-city').click();
    await page.getByTestId('wizard-next').click();
    await page.getByTestId('wizard-next').click();
    await page.getByTestId('wizard-build').click();
    const scene = page.locator('[data-quality]');
    await expect(scene).toHaveAttribute('data-quality', 'medium', { timeout: 30_000 });

    // F2 mutes the four channels (M is Budget, Shift+M is road side) and says so.
    await page.keyboard.press('F2');
    await expect(page.getByText('Sound off')).toBeVisible();
    expect(
      await page.evaluate(() => JSON.parse(localStorage.getItem('terra-nova.preferences') ?? '{}').audio.muted),
    ).toBe(true);
    await page.keyboard.press('F2');
    await expect(page.getByText('Sound on')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('the dialog fits a phone and the scale does not push the page sideways', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 780 });
    const errors = collectErrors(page);
    await page.goto('/');
    await page.getByTestId('open-settings').click();
    const dialog = page.getByTestId('settings-modal');
    await expect(dialog).toBeVisible();

    const box = await dialog.locator('.modal').boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);

    // The tallest scale still fits the phone and can be closed.
    const slider = page.getByTestId('settings-ui-scale');
    await slider.focus();
    await page.keyboard.press('End');
    await expect(slider).toHaveValue('130');
    await expect(page.getByTestId('settings-graphics-high')).toBeVisible();
    await page.getByTestId('settings-close').click();
    await expect(dialog).toBeHidden();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
});
