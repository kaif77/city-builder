import { expect, test } from '@playwright/test';

async function openStyleTest(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.getByTestId('style-test-open').click();
  await expect(page.getByTestId('style-test')).toBeVisible();
  await expect(page.locator('[data-testid="style-stage"] canvas')).toBeVisible();
}

test('style test opens on American Hometown and flips through all four looks', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await openStyleTest(page);

  const caption = page.getByTestId('style-caption');
  await expect(caption.getByRole('heading', { name: 'American Hometown' })).toBeVisible();
  await expect(page.getByTestId('style-tab-american-hometown')).toHaveAttribute('aria-selected', 'true');
  await expect(caption.getByText('Hilltop Water Tank', { exact: true })).toBeVisible();

  await page.getByTestId('style-tab-garden-city').click();
  await expect(caption.getByRole('heading', { name: 'Garden City' })).toBeVisible();
  await expect(page.getByTestId('style-tab-garden-city')).toHaveAttribute('aria-selected', 'true');

  await page.getByTestId('style-tab-lankan-fort-town').click();
  await expect(caption.getByRole('heading', { name: 'Lankan Fort Town' })).toBeVisible();
  await expect(page.getByTestId('style-tab-lankan-fort-town')).toHaveAttribute('aria-selected', 'true');
  await expect(caption.getByText('Fort Clock Tower')).toBeVisible();

  await page.getByTestId('style-tab-tropical-coast').click();
  await expect(caption.getByRole('heading', { name: 'Tropical Coast' })).toBeVisible();
  await expect(caption.getByText('Coast Lighthouse')).toBeVisible();

  await expect(page.locator('[data-testid="style-stage"] canvas')).toBeVisible();
  expect(errors).toEqual([]);
});

test('side-by-side view shows all four blocks and switches back', async ({ page }) => {
  await openStyleTest(page);

  await page.getByTestId('view-side').click();
  await expect(page.getByTestId('view-side')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('style-grid')).toBeVisible();
  await expect(page.locator('[data-testid="style-grid"] canvas')).toHaveCount(4);
  for (const id of ['american-hometown', 'garden-city', 'lankan-fort-town', 'tropical-coast']) {
    await expect(page.getByTestId(`style-panel-${id}`)).toBeVisible();
  }

  await page.getByTestId('view-tabs').click();
  await expect(page.getByTestId('style-stage')).toBeVisible();
  await expect(page.locator('[data-testid="style-stage"] canvas')).toHaveCount(1);
});

test('style test has no missing translation keys or console errors', async ({ page }) => {
  const missing: string[] = [];
  const errors: string[] = [];
  page.on('console', (message) => {
    const text = message.text();
    if (message.type() === 'error') errors.push(text);
    if (text.includes('[i18n]')) missing.push(text);
  });

  await openStyleTest(page);
  await page.getByTestId('style-tab-lankan-fort-town').click();
  await page.getByTestId('style-tab-tropical-coast').click();
  await page.getByTestId('view-side').click();
  await page.getByTestId('view-tabs').click();

  expect(missing).toEqual([]);
  expect(errors).toEqual([]);
});

test('Back returns to the title screen', async ({ page }) => {
  await openStyleTest(page);
  await page.getByTestId('style-test-back').click();
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await expect(page.getByTestId('style-test')).toHaveCount(0);
});

test('style test fits a 375 px phone without clipping', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await openStyleTest(page);
  const fits = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth + 1,
  );
  expect(fits).toBe(true);
  await expect(page.locator('[data-testid="style-stage"] canvas')).toBeVisible();
});
