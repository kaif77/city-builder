import { expect, test } from '@playwright/test';
import { collectErrors, startCity, menuItem } from './helpers';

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

    // Accessibility §2: a colour mode saves and its preview follows it.
    await page.getByTestId('settings-color-tritan').click();
    await expect(page.getByTestId('settings-color-preview')).toHaveAttribute('data-mode', 'tritan');
    expect(
      await page.evaluate(() =>
        JSON.parse(localStorage.getItem('terra-nova.preferences') ?? '{}').colorMode,
      ),
    ).toBe('tritan');

    // Both survive a reload.
    await page.reload();
    await page.getByTestId('open-settings').click();
    await expect(page.getByTestId('settings-ui-scale')).toHaveValue('130');
    await expect(page.getByTestId('settings-graphics-medium')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('settings-color-tritan')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('settings-close').click();
    await expect(page.getByTestId('settings-modal')).toBeHidden();

    // A city built now uses the chosen preset.
    await page.getByTestId('new-city').click();
    await page.getByTestId('wizard-next').click();
    await page.getByTestId('wizard-next').click();
    await page.getByTestId('wizard-build').click();
    const scene = page.locator('[data-quality]');
    await expect(scene).toHaveAttribute('data-quality', 'medium', { timeout: 30_000 });
    // The colour mode reaches the renderer's own record of the scene it built.
    await expect(page.getByTestId('city-canvas')).toHaveAttribute('data-color-mode', 'tritan');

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
    // The graphics toggles added with the FPS counter fit the phone too.
    await expect(page.getByTestId('settings-show-fps')).toBeVisible();
    await expect(page.getByTestId('settings-auto-drop')).toBeVisible();
    await page.getByTestId('settings-close').click();
    await expect(dialog).toBeHidden();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });

  test('the guide card walks the first steps, hides and comes back from Settings', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors = collectErrors(page);
    await page.goto('/');
    await page.getByTestId('new-city').click();
    await page.getByTestId('wizard-next').click();
    await page.getByTestId('wizard-next').click();
    await page.getByTestId('wizard-build').click();

    const card = page.getByTestId('tutorial-card');
    await expect(card).toBeVisible({ timeout: 30_000 });
    await expect(card).toHaveAttribute('data-step', 'look');
    await expect(page.getByTestId('tutorial-guide')).toHaveText('June Pell');
    // tutorial.md §16: the guide's own portrait, not a letter.
    await expect(page.getByTestId('guide-portrait')).toBeVisible();

    // Zooming the map counts as looking around, so step one ticks and the card moves on.
    await page.locator('[data-quality]').hover();
    await page.mouse.wheel(0, -400);
    await expect(card).toHaveAttribute('data-step', 'street');

    // Show me opens the step's panel and pulses its button (one level deep).
    await page.getByTestId('tutorial-show').click();
    await expect(page.locator('[data-panel="roads"]')).toBeVisible();
    await expect(page.locator('[data-category="roads"]')).toHaveClass(/tutorial-pulse/);

    // A later step ticks out of order: 2 runs time faster, so step 6 counts while step 2 still shows.
    await page.keyboard.press('2');
    await expect(page.getByTestId('tutorial-progress')).toContainText('2 of 10 done');
    await expect(card).toHaveAttribute('data-step', 'street');

    // "I know this, hide it" takes the card away; Settings → Tutorial brings it back.
    await page.getByTestId('tutorial-hide').click();
    await page.getByTestId('tutorial-hide-confirm').click();
    await expect(card).toBeHidden();
    await menuItem(page, 'menu-button');
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await page.getByTestId('settings-restart-tutorial').click();
    await page.getByTestId('settings-close').click();
    await page.getByTestId('pause-resume').click();
    await expect(card).toBeVisible();
    await expect(card).toHaveAttribute('data-step', 'look');

    expect(errors).toEqual([]);
  });

  test('on a low window the guide never covers the Close button of a tall panel', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 660 });
    await startCity(page, { mode: 'sandbox' });
    await expect(page.getByTestId('tutorial-card')).toHaveAttribute('data-step', 'look');
    await page.keyboard.press('n');
    await page.getByTestId('landmarks-close').click({ timeout: 5000 });
    await expect(page.getByTestId('landmarks-close')).toHaveCount(0);
    // Its own question still goes over a panel.
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.keyboard.press('n');
    await page.getByTestId('tutorial-hide').click({ timeout: 5000 });
    await page.getByTestId('tutorial-hide-confirm').click({ timeout: 5000 });
    await expect(page.getByTestId('tutorial-card')).toHaveCount(0);
  });

  test('every way to look round ticks step one; a click, a tool or a flight to a place does not', async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors = collectErrors(page);
    await page.goto('/');
    await page.getByTestId('new-city').click();
    await page.getByTestId('wizard-next').click();
    await page.getByTestId('wizard-next').click();
    await page.getByTestId('wizard-build').click();
    const card = page.getByTestId('tutorial-card');
    await expect(card).toHaveAttribute('data-step', 'look', { timeout: 30_000 });

    const again = async () => {
      await menuItem(page, 'menu-button');
      await page.getByRole('button', { name: 'Settings', exact: true }).click();
      await page.getByTestId('settings-restart-tutorial').click();
      await page.getByTestId('settings-close').click();
      await page.getByTestId('pause-resume').click();
      await expect(card).toHaveAttribute('data-step', 'look');
    };
    const dragBy = async (button: 'left' | 'right', far: number) => {
      await page.mouse.move(700, 350);
      await page.mouse.down({ button });
      await page.mouse.move(700 + far, 350, { steps: 4 });
      await page.mouse.up({ button });
    };

    // An unsteady click is not a look round, and neither is the game moving the camera by itself.
    await dragBy('left', 2);
    await page.evaluate(() => {
      const terra = (window as unknown as { __terra: { center: (x: number, z: number, zoom: number) => void } }).__terra;
      terra.center(60, 60, 120);
    });
    await page.waitForTimeout(600);
    await expect(card).toHaveAttribute('data-step', 'look');

    const ways: Array<[string, () => Promise<void>]> = [
      ['drag', () => dragBy('left', 80)],
      ['turn', () => dragBy('right', 80)],
      ['key', () => page.keyboard.press('w', { delay: 150 })],
      ['Show me', () => page.getByTestId('tutorial-show').click()],
      ['zoom', () => page.mouse.wheel(0, -400)],
    ];
    for (const [name, way] of ways) {
      await way();
      await expect(card, name).toHaveAttribute('data-step', 'street', { timeout: 10_000 });
      await again();
    }
    // The glide of the last zoom never ticks a guide that was restarted meanwhile.
    await page.waitForTimeout(600);
    await expect(card).toHaveAttribute('data-step', 'look');
    expect(errors).toEqual([]);
  });

  test('a key can be remapped, a collision swaps, and the keyboard alone runs Settings', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors = collectErrors(page);
    await page.goto('/');
    await page.getByTestId('open-settings').click();
    const roads = page.getByTestId('settings-key-tools.roads');
    await expect(roads).toHaveAttribute('data-binding', 't');

    // K belongs to Parks: the conflict asks first, then applies both keys in one swap.
    await roads.click();
    await page.keyboard.press('k');
    await expect(page.getByTestId('settings-key-conflict')).toBeVisible();
    await page.getByTestId('settings-key-swap').click();
    await expect(roads).toHaveAttribute('data-binding', 'k');
    await expect(page.getByTestId('settings-key-tools.parks')).toHaveAttribute('data-binding', 't');

    // Esc only cancels the capture (accessibility.md §4): it is never assigned, and the dialog stays.
    await roads.click();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('settings-modal')).toBeVisible();
    await expect(roads).toHaveAttribute('data-binding', 'k');

    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('terra-nova.preferences') ?? '{}').keymap,
    );
    expect(saved['tools.roads']).toBe('k');
    expect(saved['tools.parks']).toBe('t');

    // Keyboard-only path: Esc closes, focus returns to the opener, Enter reopens, Tab moves inside.
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('settings-modal')).toBeHidden();
    await expect(page.getByTestId('open-settings')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('settings-modal')).toBeVisible();
    await expect(page.getByTestId('settings-close')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('settings-close')).not.toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('settings-modal')).toBeHidden();

    expect(errors).toEqual([]);
  });

  test('the road profile, the road side and the camera read the saved key map', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors = collectErrors(page);
    // A map saved before the first frame: the road keys move off V and M, the camera off W.
    await page.addInitScript(() => {
      localStorage.setItem(
        'terra-nova.preferences',
        JSON.stringify({ keymap: { 'road.profile': '8', 'road.side': '9', 'camera.forward': 'arrowup' } }),
      );
    });
    await page.goto('/');
    await page.getByTestId('new-city').click();
    await page.getByTestId('wizard-next').click();
    await page.getByTestId('wizard-next').click();
    await page.getByTestId('wizard-build').click();
    await expect(page.locator('[data-quality]')).toBeVisible({ timeout: 30_000 });

    // Camera: the remapped key pans and the key it gave up no longer does.
    type Rig = { rig: { targetX: number; targetZ: number } };
    const rig = () =>
      page.evaluate(() => {
        const r = (window as unknown as { __terra: Rig }).__terra.rig;
        return { x: r.targetX, z: r.targetZ };
      });
    const home = await rig();
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(500);
    await page.keyboard.up('ArrowUp');
    await page.waitForTimeout(400);
    const panned = await rig();
    expect(Math.hypot(panned.x - home.x, panned.z - home.z)).toBeGreaterThan(10);
    await page.keyboard.down('w');
    await page.waitForTimeout(500);
    await page.keyboard.up('w');
    const stayed = await rig();
    expect(Math.hypot(stayed.x - panned.x, stayed.z - panned.z)).toBeLessThan(2);

    // Road: the height profile answers to 8 and the side treatment to 9.
    const road = () =>
      page.evaluate(() => {
        const hook = (window as unknown as { __terraRoad: { profile: string; side: string } }).__terraRoad;
        return { profile: hook.profile, side: hook.side };
      });
    await page.keyboard.press('t');
    const before = await road();
    await page.keyboard.press('8');
    await expect.poll(async () => (await road()).profile).not.toBe(before.profile);
    await page.keyboard.press('9');
    await expect.poll(async () => (await road()).side).not.toBe(before.side);

    // V is the Yard panel's own key again and M the Budget panel's: neither touches the road.
    const afterRemap = await road();
    await page.keyboard.press('v');
    expect((await road()).profile).toBe(afterRemap.profile);
    await page.keyboard.press('Escape');
    await page.keyboard.press('t');
    await page.keyboard.press('m');
    await expect(page.locator('[data-panel="budget"]')).toBeVisible();
    expect((await road()).side).toBe(afterRemap.side);

    expect(errors).toEqual([]);
  });

  test('photo mode hides the interface, filters the picture and saves a PNG', async ({ page }) => {
    // A whole city, five filters, a download and the time menu: three times the default budget.
    test.slow();
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors = collectErrors(page);
    await page.goto('/');
    await page.getByTestId('new-city').click();
    await page.getByTestId('wizard-next').click();
    await page.getByTestId('wizard-next').click();
    await page.getByTestId('wizard-build').click();
    await expect(page.locator('.city-canvas')).toBeVisible({ timeout: 30_000 });

    // Shift+P: the HUD goes, the panel comes, the simulation freezes.
    await page.keyboard.press('Shift+P');
    await expect(page.getByTestId('photo-mode')).toBeVisible();
    await expect(page.getByTestId('game-screen')).toHaveAttribute('data-photo', 'true');
    await expect(page.locator('.topbar')).toBeHidden();
    const day = await page.evaluate(() => (window as unknown as { __terra?: { world: { clock?: unknown } } }).__terra !== undefined);

    // A filter reaches the canvas, and the time override changes only the picture.
    await page.getByTestId('photo-filter-mono').click();
    await expect(page.locator('.city-canvas')).toHaveCSS('filter', 'saturate(0)');
    await page.getByTestId('photo-time').evaluate((element) => {
      const input = element as HTMLInputElement;
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(input, '1140');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await expect(page.getByTestId('photo-time-value')).toHaveText('19:00');

    // Saving hands the browser a PNG.
    const saving = page.waitForEvent('download');
    await page.getByTestId('photo-save').click();
    const file = await saving;
    expect(file.suggestedFilename()).toMatch(/\.png$/);

    // Esc leaves photo mode and the HUD comes back; H hides and shows it on its own.
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('photo-mode')).toBeHidden();
    await expect(page.locator('.topbar')).toBeVisible();
    await page.keyboard.press('h');
    await expect(page.locator('.topbar')).toBeHidden();
    await page.keyboard.press('h');
    await expect(page.locator('.topbar')).toBeVisible();

    // The time menu holds a fixed light and can hand the city back to the cycle.
    await page.getByTestId('time-menu-button').click();
    await page.getByTestId('time-preset-evening').click();
    await expect(page.getByTestId('time-preset-evening')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('time-cycle').uncheck();
    await expect(page.getByTestId('time-cycle')).not.toBeChecked();

    expect(day).toBe(true);
    expect(errors).toEqual([]);
  });

  test('the frame-rate counter switches on in Settings, and the auto-drop remembers a no', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors = collectErrors(page);
    await page.goto('/');

    // graphics-settings.md §2: the counter is off by default and the toggle saves the choice.
    await page.getByTestId('open-settings').click();
    await expect(page.getByTestId('settings-show-fps')).not.toBeChecked();
    await page.getByTestId('settings-show-fps').check();
    // §4: the auto-drop is on by default and can be turned off.
    await expect(page.getByTestId('settings-auto-drop')).toBeChecked();
    await page.getByTestId('settings-auto-drop').uncheck();
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('terra-nova.preferences') ?? '{}'),
    );
    expect(saved.showFps).toBe(true);
    expect(saved.autoDropFps).toBe(false);
    await page.getByTestId('settings-close').click();

    // The counter appears in the top bar of a city and reads a real frame rate.
    await page.getByTestId('new-city').click();
    await page.getByTestId('wizard-next').click();
    await page.getByTestId('wizard-next').click();
    await page.getByTestId('wizard-build').click();
    const fps = page.getByTestId('fps');
    await expect(fps).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('fps-value')).toHaveText(/^\d+$/, { timeout: 10_000 });
    await expect.poll(async () => Number(await page.getByTestId('fps-value').textContent()), { timeout: 15_000 }).toBeGreaterThan(0);

    expect(errors).toEqual([]);
  });
});
