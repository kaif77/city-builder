import { expect, test, type Page } from '@playwright/test';
import { collectErrors, openStory, openTool, setSpeed, startCity } from './helpers';

/** The money button: a coin, first in the row, that says how the money moves (hud-toolbar.md §22, budget-taxes.md §6). */

/* eslint-disable @typescript-eslint/no-explicit-any -- the test sets the city's books by hand */
const setMoney = (page: Page, treasury: number, population: number) =>
  page.evaluate(([money, people]) => {
    const w = (window as any).__terra.world;
    w.meta.difficulty = 'advanced'; // no starter help, so the first road alone makes a loss
    w.treasury = money;
    w.population = people;
  }, [treasury, population]);
const shot = (page: Page, name: string) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }) : null);
const money = (page: Page) => page.getByTestId('money');

for (const [width, height] of [[1440, 900], [1280, 720], [1024, 768], [375, 740]]) {
  test(`money comes first, as a coin, and fits in every state (${width} px)`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width, height });
    await startCity(page, { keepStartingRoad: true });
    const states = [['new', 100_000, 0], ['loss', 1_234_567, 45_678], ['ends', 250, 900], ['debt', -1_250, 900]] as const;
    for (const [name, treasury, population] of states) {
      await setMoney(page, treasury, population);
      await expect(money(page)).toHaveAttribute('data-bad', String(name !== 'new'));
      await expect(money(page).locator('.money-coin')).toBeVisible();
      await expect(page.getByTestId('money-value')).toContainText(name === 'debt' ? '1,250 in debt' : `${treasury.toLocaleString('en-US')} coins`);
      if (name === 'ends') await expect(money(page)).toContainText(/lasts \d+ days?/);
      if (name === 'debt') await expect(money(page)).toContainText('building is stopped');
      await page.waitForTimeout(400);
      await shot(page, `money-${width}-${name}`);
      // Nothing in the top row leaves the screen, touches its neighbour or spills out of its button.
      const problems = await page.evaluate(() => {
        const bad: string[] = [];
        const boxes = [...document.querySelectorAll('.topbar > *')].map((item) => item.getBoundingClientRect());
        for (const box of boxes) if (box.left < 0 || box.right > window.innerWidth + 0.5) bad.push('off the screen');
        const row = document.querySelector('.rings')!.getBoundingClientRect();
        const rings = [...document.querySelectorAll<HTMLElement>('.ring-button')];
        for (const ring of rings) {
          const own = ring.getBoundingClientRect();
          if (own.right > row.right + 0.5) bad.push(`${ring.dataset.testid} leaves the row`);
          for (const text of ring.querySelectorAll('.ring-text, .ring-short')) {
            const at = text.getBoundingClientRect();
            if (at.width > 1 && (at.right > own.right + 0.5 || at.left < own.left - 0.5)) bad.push(`${ring.dataset.testid} text spills`);
          }
        }
        const controls = document.querySelector('.hud-controls')!.getBoundingClientRect();
        if (row.top < controls.bottom && row.right > controls.left) bad.push('row under the speed buttons');
        return bad;
      });
      expect(problems, name).toEqual([]);
      const bar = (await page.locator('header.topbar').boundingBox())!;
      if (width > 900) expect(bar.height).toBeLessThan(90);
      expect((await money(page).boundingBox())!.x).toBeLessThan((await page.getByTestId('population').boundingBox())!.x);
    }
    expect(errors).toEqual([]);
  });
}

test('a day that lost money says why, in red, and the page says what comes next', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await startCity(page, { keepStartingRoad: true });
  await setMoney(page, 700, 900);
  await expect(money(page)).toHaveAttribute('data-bad', 'true');
  // What the player pays is a fact, not bad news.
  await setMoney(page, 200, 900);
  await expect(page.getByTestId('money-delta')).toHaveClass('stat-delta calm');
  await shot(page, 'money-paid');
  await expect(page.getByTestId('money-delta')).toHaveCount(0, { timeout: 8_000 });
  await setSpeed(page, 4);
  await expect(page.getByTestId('money-delta')).toHaveClass('stat-delta down', { timeout: 60_000 });
  await page.waitForTimeout(600);
  await shot(page, 'money-lost');
  await expect(page.getByTestId('ticker-text')).toContainText(/The city lost ◉ \d+ in a day\. Biggest bills: Roads ◉ \d+/, { timeout: 20_000 });
  await openStory(page, 'money');
  await expect(page.getByTestId('story-next')).toContainText('nothing new can be built');
  await shot(page, 'money-page');
  expect(errors).toEqual([]);
});

test('on a phone a payment shows, also with a tool in the hand', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await startCity(page, { keepStartingRoad: true });
  await setMoney(page, 90_000, 0);
  await expect(page.getByTestId('money-delta')).toBeVisible();
  await shot(page, 'money-375-paid');
  await openTool(page, 'roads');
  await expect(page.getByTestId('population')).toBeHidden();
  await expect(money(page).locator('.money-coin')).toBeVisible();
  await expect(page.getByTestId('money-delta')).toHaveCount(0, { timeout: 8_000 });
  await setMoney(page, 80_000, 0);
  await expect(page.getByTestId('money-delta')).toBeVisible();
  await page.waitForTimeout(500);
  await shot(page, 'money-375-tool');
  const box = (await page.getByTestId('money-delta').boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
});

test('a new city is not told off for its first road', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await startCity(page, { keepStartingRoad: true });
  await expect(money(page)).toContainText('−24 a day');
  await openStory(page, 'money');
  await expect(page.getByTestId('story-good')).toBeVisible();
  await expect(page.getByTestId('story-problem')).toHaveCount(0);
  await shot(page, 'money-page-new');
});
