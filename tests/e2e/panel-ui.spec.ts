import { expect, test } from '@playwright/test';
import { collectErrors, startCity } from './helpers';

const thumbs: Record<string, string> = {
  housing: 'us-clapboard-home',
  shops: 'us-corner-diner',
  offices: 'us-main-street-office',
  industry: 'us-plowland-farm',
};

test.describe('Buildings and Utilities panel look (wide bar, thumbnails and help)', () => {
  test('the panel is wide, every card shows its baked model, and help opens on demand', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'classic', path: '/?quality=high' });
    await page.getByTestId('speed-pause').click();
    await page.keyboard.press('y');

    const panel = page.getByTestId('tool-panel');
    await expect(panel).toHaveAttribute('data-panel', 'housing');
    const box = await panel.boundingBox();
    expect(box?.width).toBeGreaterThan(700);

    for (const [category, model] of Object.entries(thumbs)) {
      if (category !== 'housing') await page.getByTestId(`place-category-${category}`).click();
      await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', category);
      const card = page.locator('.place-card').first();
      const image = card.locator('img');
      await expect(image).toHaveAttribute('src', `/thumbs/${model}.png`);
      await page.waitForFunction(() => {
        const element = document.querySelector('.place-card img') as HTMLImageElement | null;
        return Boolean(element?.complete && element.naturalWidth > 0);
      });
    }

    await expect(page.getByTestId('place-help')).toBeHidden();
    await page.getByTestId('place-help-toggle').click();
    await expect(page.getByTestId('place-help')).toBeVisible();
    await expect(page.getByTestId('place-help')).toContainText('price is charged once');
    await expect(page.getByTestId('place-help')).toContainText('finished model');
    await page.getByTestId('place-help-toggle').click();
    await expect(page.getByTestId('place-help')).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('the Utilities panel is wide, every card shows its own art, and help opens on demand', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'classic', path: '/?quality=high' });
    await page.getByTestId('speed-pause').click();
    await page.keyboard.press('l');

    const panel = page.getByTestId('tool-panel');
    await expect(panel).toHaveAttribute('data-panel', 'utilities');
    const box = await panel.boundingBox();
    expect(box?.width).toBeGreaterThan(700);

    const first: Record<string, string> = {
      power: 'windTurbine',
      water: 'waterTower',
      sewage: 'sewageOutfall',
      garbage: 'landfill',
    };
    for (const [tab, card] of Object.entries(first)) {
      if (tab !== 'power') await page.getByTestId(`utility-tab-${tab}`).click();
      await expect(page.getByTestId(`utility-card-${card}`).locator('img')).toHaveAttribute(
        'src',
        `/thumbs/${card}.png`,
      );
      await page.waitForFunction(
        (id) => {
          const image = document.querySelector(`[data-testid="utility-card-${id}"] img`) as HTMLImageElement | null;
          return Boolean(image?.complete && image.naturalWidth > 0);
        },
        card,
      );
    }

    await expect(page.getByTestId('utility-help')).toBeHidden();
    await page.getByTestId('utility-help-toggle').click();
    await expect(page.getByTestId('utility-help')).toBeVisible();
    await expect(page.getByTestId('utility-help')).toContainText('never blocked');
    await page.getByTestId('utility-help-toggle').click();
    await expect(page.getByTestId('utility-help')).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('Buildings at phone width: the bar fits the screen and the cards scroll sideways', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 375, height: 780 });
    await startCity(page, { mode: 'classic', path: '/?quality=high' });
    await page.getByTestId('speed-pause').click();
    await page.keyboard.press('y');

    const box = await page.getByTestId('tool-panel').boundingBox();
    expect(box?.x).toBeGreaterThanOrEqual(0);
    expect(box?.width ?? 999).toBeLessThanOrEqual(375);
    await expect(page.locator('nav.bottom-bar')).toBeVisible();

    const overflow = await page.evaluate(() => {
      const strip = document.querySelector('.place-cards') as HTMLElement | null;
      return strip ? strip.scrollWidth > strip.clientWidth : false;
    });
    expect(overflow).toBe(true);

    await page.getByTestId('place-help-toggle').click();
    await expect(page.getByTestId('place-help')).toBeVisible();
    await page.getByTestId('panel-close').click();
    await expect(page.getByTestId('tool-panel')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('Utilities at phone width: the bar fits the screen and the cards scroll sideways', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 375, height: 780 });
    await startCity(page, { mode: 'classic', path: '/?quality=high' });
    await page.getByTestId('speed-pause').click();
    await page.keyboard.press('l');

    const box = await page.getByTestId('tool-panel').boundingBox();
    expect(box?.x).toBeGreaterThanOrEqual(0);
    expect(box?.width ?? 999).toBeLessThanOrEqual(375);
    await expect(page.locator('nav.bottom-bar')).toBeVisible();

    const overflow = await page.evaluate(() => {
      const strip = document.querySelector('.place-cards') as HTMLElement | null;
      return strip ? strip.scrollWidth > strip.clientWidth : false;
    });
    expect(overflow).toBe(true);

    await page.getByTestId('utility-help-toggle').click();
    await expect(page.getByTestId('utility-help')).toBeVisible();
    await page.getByTestId('panel-close').click();
    await expect(page.getByTestId('tool-panel')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('the Services panel is wide, every card shows its own art, and help opens on demand', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'classic', path: '/?quality=high' });
    await page.getByTestId('speed-pause').click();
    await page.keyboard.press('c');

    const panel = page.getByTestId('tool-panel');
    await expect(panel).toHaveAttribute('data-panel', 'services');
    const box = await panel.boundingBox();
    expect(box?.width).toBeGreaterThan(700);

    const first: Record<string, string> = {
      education: 'kindergarten',
      health: 'clinic',
      police: 'policePost',
      fire: 'volunteerFireHouse',
      deathcare: 'cemetery',
      parks: 'pocketPark',
    };
    for (const [tab, card] of Object.entries(first)) {
      await page.getByTestId(`service-tab-${tab}`).click();
      await expect(page.getByTestId(`service-card-${card}`).locator('img')).toHaveAttribute(
        'src',
        `/thumbs/${card}.png`,
      );
      await page.waitForFunction(
        (id) => {
          const image = document.querySelector(`[data-testid="service-card-${id}"] img`) as HTMLImageElement | null;
          return Boolean(image?.complete && image.naturalWidth > 0);
        },
        card,
      );
    }

    await expect(page.getByTestId('services-help')).toBeHidden();
    await page.getByTestId('services-help-toggle').click();
    await expect(page.getByTestId('services-help')).toBeVisible();
    await page.getByTestId('services-help-toggle').click();
    await expect(page.getByTestId('services-help')).toBeHidden();

    await page.getByTestId('parks-fill-area').click();
    await expect(page.getByTestId('service-card-pocketPark')).toBeHidden();
    await expect(page.getByTestId('parks-fill-area')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('Services at phone width: the bar fits the screen and the cards scroll sideways', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 375, height: 780 });
    await startCity(page, { mode: 'classic', path: '/?quality=high' });
    await page.getByTestId('speed-pause').click();
    await page.keyboard.press('c');

    const box = await page.getByTestId('tool-panel').boundingBox();
    expect(box?.x).toBeGreaterThanOrEqual(0);
    expect(box?.width ?? 999).toBeLessThanOrEqual(375);
    await expect(page.locator('nav.bottom-bar')).toBeVisible();

    const overflow = await page.evaluate(() => {
      const strip = document.querySelector('.services-panel .place-cards') as HTMLElement | null;
      return strip ? strip.scrollWidth > strip.clientWidth : false;
    });
    expect(overflow).toBe(true);

    await page.getByTestId('panel-close').click();
    await expect(page.getByTestId('tool-panel')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('Roads, Terrain and Zones share the header layout, hotkey chip and help toggle', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'classic', path: '/?quality=high' });
    await page.getByTestId('speed-pause').click();

    for (const panel of ['roads', 'terrain', 'zones']) {
      await page.locator(`[data-category="${panel}"]`).click();
      const tool = page.getByTestId('tool-panel');
      await expect(tool).toHaveAttribute('data-panel', panel);
      await expect(tool.locator('.place-hotkey')).not.toBeEmpty();
      const helpId = `${panel === 'roads' ? 'road' : panel === 'terrain' ? 'terrain' : 'zone'}-help`;
      await expect(page.getByTestId(helpId)).toBeHidden();
      await page.getByTestId(`${helpId}-toggle`).click();
      await expect(page.getByTestId(helpId)).toBeVisible();
      await expect(page.getByTestId(helpId)).toContainText('How');
      await page.getByTestId(`${helpId}-toggle`).click();
      await expect(page.getByTestId(helpId)).toBeHidden();
    }
    expect(errors).toEqual([]);
  });

  test('Roads, Terrain and Zones fit a 375 px phone', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 375, height: 780 });
    await startCity(page, { mode: 'classic', path: '/?quality=high' });
    await page.getByTestId('speed-pause').click();

    for (const panel of ['roads', 'terrain', 'zones']) {
      await page.locator(`[data-category="${panel}"]`).click();
      const box = await page.getByTestId('tool-panel').boundingBox();
      expect(box?.x).toBeGreaterThanOrEqual(0);
      expect(box?.width ?? 999).toBeLessThanOrEqual(375);
      await expect(page.locator('nav.bottom-bar')).toBeVisible();
      await page.getByTestId('panel-close').click();
      await expect(page.getByTestId('tool-panel')).toHaveCount(0);
    }
    expect(errors).toEqual([]);
  });
});
