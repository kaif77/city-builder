import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, startCity } from './helpers';

type Terra = {
  world: {
    start: { x: number; z: number };
    size: number;
    isWater: (x: number, z: number) => boolean;
    slopePercent: (x: number, z: number) => number;
    occupantAt: (x: number, z: number) => unknown;
  };
};

/** A clear, flat, dry row near the start, so a straight street is legal there. */
async function freeRow(page: Page, length = 10) {
  return page.evaluate((len) => {
    const world = (window as unknown as { __terra: Terra }).__terra.world;
    const range = 30;
    for (let dz = 0; dz < range; dz += 1) {
      for (let dx = -range; dx < range; dx += 1) {
        const z = world.start.z + dz - 5;
        const x = world.start.x + dx;
        let ok = true;
        for (let i = 0; i < len && ok; i += 1) {
          for (const row of [z, z + 1]) {
            if (x + i < 0 || x + i >= world.size || row >= world.size) ok = false;
            else if (world.isWater(x + i, row) || world.occupantAt(x + i, row) || world.slopePercent(x + i, row) > 4) ok = false;
          }
        }
        if (ok) return { x, z };
      }
    }
    return null;
  }, length);
}

async function drag(page: Page, a: { x: number; y: number }, b: { x: number; y: number }) {
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 5 });
  await page.mouse.move(b.x, b.y, { steps: 5 });
  await page.mouse.up();
}

async function growDays(page: Page, days: number) {
  await page.evaluate((n) => (window as unknown as { __terraLots: { grow: (d: number) => void } }).__terraLots.grow(n), days);
}

async function clickCell(page: Page, x: number, z: number) {
  const point = await cellPoint(page, x, z);
  await page.mouse.click(point.x, point.y);
  await page.waitForTimeout(120);
}

/** Click candidate cells until the plant appears (the terrain rules can refuse a spot). */
async function placeUtility(page: Page, cardId: string, cells: Array<{ x: number; z: number }>) {
  for (const cell of cells) {
    await centerOn(page, cell.x + 1, cell.z + 1, 240);
    await page.getByTestId(`utility-card-${cardId}`).click();
    await clickCell(page, cell.x, cell.z);
    const placed = await page.evaluate(
      ([card]) =>
        (window as unknown as { __terra: { world: { utilities: Array<{ cardId: string }> } } }).__terra.world.utilities.some(
          (record) => record.cardId === card,
        ),
      [cardId],
    );
    if (placed) return cell;
  }
  return null;
}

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
    // Since Phase 8 City Hall posts the day's books in the feed rather than in a second toast.
    await page.getByTestId('rail-feed').click();
    await expect(page.getByTestId('feed-history')).toContainText('◉');
    expect(errors).toEqual([]);
  });

  test('the money stat opens the tax sliders and a high rate warns', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', map: 'green-valley' });
    await page.getByTestId('speed-pause').click();

    await page.getByTestId('money').click();
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'budget');
    await page.getByTestId('budget-tab-taxes').click();
    expect(await page.getByRole('slider').count()).toBe(4);
    await expect(page.getByTestId('tax-rate-homes')).toHaveText('5%');
    await expect(page.getByTestId('tax-income-homes')).toHaveText('Free in Sandbox');

    await page.getByTestId('tax-slider-homes').fill('20');
    await expect(page.getByTestId('tax-rate-homes')).toHaveText('20%');
    // Owner, 2026-12-28 (play-test 20k: 115): each tax step changes approval more, so 20 % costs 28 points.
    await expect(page.getByTestId('tax-approval-homes')).toContainText('-28');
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

  test('approval shows a dash when nobody lives here, then the real mood', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', map: 'green-valley' });
    await page.getByTestId('speed-pause').click();

    // A new city has nobody to ask (approval.md §4).
    await expect(page.getByTestId('approval-value')).toHaveText('—');
    await expect(page.getByTestId('approval')).toHaveAttribute('title', 'Nobody lives here yet');

    const row = await freeRow(page, 10);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 4, row.z + 2, 230, 0.36);
    await page.keyboard.press('t');
    await page.getByTestId('road-card-street').click();
    await drag(page, await cellPoint(page, row.x, row.z), await cellPoint(page, row.x + 9, row.z));
    await page.keyboard.press('Escape');

    // Power and water beside the street: since Phase 4 a finished home stays empty without them.
    await page.keyboard.press('l');
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'utilities');
    const spots = [
      { x: row.x + 2, z: row.z - 2 },
      { x: row.x + 5, z: row.z - 2 },
      { x: row.x + 8, z: row.z - 2 },
      { x: row.x + 2, z: row.z + 5 },
    ];
    const turbine = await placeUtility(page, 'windTurbine', spots);
    expect(turbine).not.toBeNull();
    await page.getByTestId('utility-tab-water').click();
    const tower = await placeUtility(page, 'waterTower', spots.filter((spot) => spot !== turbine));
    expect(tower).not.toBeNull();
    await growDays(page, 2);
    await page.keyboard.press('Escape');

    await page.keyboard.press('z');
    await page.getByTestId('zone-card-homes').click();
    // The open panel stands over this part of the street: fold it away, as a player does.
    await page.getByTestId('panel-fold').click();
    await drag(page, await cellPoint(page, row.x + 1, row.z + 1), await cellPoint(page, row.x + 4, row.z + 3));
    await page.keyboard.press('Escape');

    // Build a few houses and let the people move in (the real day path, no shortcut numbers).
    await growDays(page, 1);
    await growDays(page, 4);
    await growDays(page, 4);
    await expect(page.getByTestId('population')).not.toContainText('0', { timeout: 20_000 });

    // Base 50, plus the 5 % tax curve's +4, minus 10 for a city with no sewage works yet
    // (sewage.md §2), plus the +3 land value a quiet street earns (approval.md §19, Phase 7).
    // A quiet street is not pollution.
    await expect(page.getByTestId('approval-value')).toHaveText('47%');
    const title = await page.getByTestId('approval').getAttribute('title');
    expect(title ?? '').toContain('Sewage is not treated');

    // Raise homes tax to 20 %: the HUD number follows the slider (base 50 − 28 − 10 + 3 land value).
    await page.getByTestId('money').click();
    await page.getByTestId('budget-tab-taxes').click();
    await page.getByTestId('tax-slider-homes').fill('20');
    await expect(page.getByTestId('approval-value')).toHaveText('15%');
    await expect(page.getByTestId('approval')).toHaveAttribute('title', /Taxes are too high/);

    await page.keyboard.press('m');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: 'docs/reviews/img/ui-approval-1440.png' });
    await page.setViewportSize({ width: 375, height: 780 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: 'docs/reviews/img/ui-approval-375.png' });
    expect(errors).toEqual([]);
  });

  test('the loans tab lends the money, refuses a fourth loan, and pays one off', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic', map: 'green-valley' });
    await page.getByTestId('speed-pause').click();

    const treasury = () =>
      page.evaluate(
        () => (window as unknown as { __terra: { world: { treasury: number } } }).__terra.world.treasury,
      );

    await page.getByTestId('money').click();
    await page.getByTestId('budget-tab-overview').click();
    await expect(page.getByTestId('credit-rating-value')).toHaveText('A');
    await expect(page.getByTestId('credit-rating-word')).toHaveText('Good');
    await expect(page.getByTestId('loan-count')).toHaveText('0 of 3 loans');
    await expect(page.getByTestId('loans-empty')).toBeVisible();

    const before = await treasury();
    await page.getByTestId('loan-take-small').click();
    expect(await treasury()).toBe(before + 25000);
    await expect(page.getByTestId('loan-count')).toHaveText('1 of 3 loans');
    await expect(page.getByTestId('toast')).toContainText('The bank lent you');

    // Two more, then the bank says no (loans-credit §3).
    await page.getByTestId('loan-take-small').click();
    await page.getByTestId('loan-take-small').click();
    await expect(page.getByTestId('loan-count')).toHaveText('3 of 3 loans');
    await expect(page.getByTestId('loan-take-small')).toBeDisabled();
    await expect(page.getByTestId('loan-locked-small')).toContainText('You already have 3 loans');

    // A phone has to fit the offer card too.
    await page.setViewportSize({ width: 375, height: 780 });
    await page.waitForTimeout(250);
    const box = await page.getByTestId('loan-offer-small').boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: 'docs/reviews/img/ui-loans-1440.png' });
    await page.setViewportSize({ width: 375, height: 780 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: 'docs/reviews/img/ui-loans-375.png' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(250);

    // Pay one off early: the principal plus the 2 % fee, and the interest it saved.
    const loanId = await page.evaluate(
      () =>
        (window as unknown as { __terra: { world: { economy: { loans: Array<{ id: string }> } } } }).__terra.world
          .economy.loans[0].id,
    );
    const owedBefore = await treasury();
    await page.getByTestId(`loan-payoff-${loanId}`).click();
    expect(await treasury()).toBe(owedBefore - 25500);
    await expect(page.getByTestId('loan-count')).toHaveText('2 of 3 loans');
    await expect(page.getByTestId('toast')).toContainText('Loan paid off');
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
    // Every Phase 6 service can be funded now; with no station yet its charge is zero (P-6.2).
    await expect(page.getByTestId('funding-slider-police')).toBeEnabled();
    await expect(page.getByTestId('funding-cost-police')).toHaveText('Free in Sandbox');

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

  test('the policies tab uses a decree and then shows its cooldown', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic', map: 'green-valley' });
    await page.getByTestId('speed-pause').click();

    const treasury = () =>
      page.evaluate(
        () => (window as unknown as { __terra: { world: { treasury: number } } }).__terra.world.treasury,
      );

    await page.getByTestId('money').click();
    await page.getByTestId('budget-tab-policies').click();
    await expect(page.getByTestId('policy-row-recycling')).toBeVisible();
    // A city of nobody cannot afford the population the policy needs.
    await expect(page.getByTestId('policy-locked-recycling')).toContainText('2000 residents');
    await expect(page.getByTestId('policy-effect-smokeDetectors')).toContainText('fewer fires');
    await expect(page.getByTestId('decree-ready-cleanupDay')).toContainText('Ready to use');

    // Cleanup Day is paid once, at the moment it is used.
    const before = await treasury();
    await page.getByTestId('decree-use-cleanupDay').click();
    expect(await treasury()).toBe(before - 1000);
    await expect(page.getByTestId('toast')).toContainText('Cleanup Day');
    await expect(page.getByTestId('decree-active-cleanupDay')).toContainText('In force today');
    await expect(page.getByTestId('decree-use-cleanupDay')).toBeDisabled();

    // A policy row has to fit a phone.
    await page.setViewportSize({ width: 375, height: 780 });
    await page.waitForTimeout(250);
    const box = await page.getByTestId('policy-row-recycling').boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: 'docs/reviews/img/ui-policies-1440.png' });
    await page.setViewportSize({ width: 375, height: 780 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: 'docs/reviews/img/ui-policies-375.png' });
    expect(errors).toEqual([]);
  });
});

test('the overview shows the day\'s money and waits seven days for its chart', async ({ page }) => {
  const errors = collectErrors(page);
  await startCity(page, { mode: 'classic', map: 'green-valley', keepStartingRoad: true });
  await page.getByTestId('speed-pause').click();

  await page.getByTestId('money').click();
  // The panel opens on the summary (P-5.7): tiles, money lines, the bank and the charts.
  await expect(page.getByTestId('budget-tab-overview')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('overview-income')).toContainText('Money in');
  await expect(page.getByTestId('overview-expenses')).toContainText('Money out');
  await expect(page.getByTestId('overview-out-roads')).toBeVisible();
  await expect(page.getByTestId('overview-out-loans')).toBeVisible();
  await expect(page.getByTestId('credit-rating')).toBeVisible();

  // A new city has not closed seven days yet, so it says so instead of drawing an empty chart.
  await expect(page.getByTestId('chart-waiting')).toContainText('0 of 7');
  await expect(page.getByTestId('months-waiting')).toBeVisible();

  // Seven real closed days: the close records them, and the chart appears (the panel reads the world).
  await page.evaluate(() => {
    const world = (window as unknown as { __terra: { world: { economy: { history: unknown[] } } } }).__terra.world;
    for (let day = 1; day <= 7; day += 1) {
      world.economy.history.push({ day, income: 120 + day, expenses: 90, net: 30 + day, treasury: 100000 + day });
    }
  });
  await page.getByTestId('panel-close').click();
  await page.getByTestId('money').click();
  await expect(page.getByTestId('chart-7')).toBeVisible();
  await expect(page.getByTestId('chart-waiting')).toHaveCount(0);

  // A phone has to fit the tiles and the chart.
  await page.setViewportSize({ width: 375, height: 780 });
  await page.waitForTimeout(250);
  const box = await page.getByTestId('overview-income').boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(375);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'docs/reviews/img/ui-overview-1440.png' });
  await page.setViewportSize({ width: 375, height: 780 });
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'docs/reviews/img/ui-overview-375.png' });
  expect(errors).toEqual([]);
});

test('the red treasury shows its warning and refuses a new road (P-5.8)', async ({ page }) => {
  const errors = collectErrors(page);
  await startCity(page, { mode: 'classic', map: 'green-valley', keepStartingRoad: true });
  await page.getByTestId('speed-pause').click();

  // The state a close leaves behind (the engine tests own the transition itself): a treasury in the
  // red on the third day of the first warning.
  await page.evaluate(() => {
    const world = (window as unknown as {
      __terra: { world: { treasury: number; economy: { warning: string; warningDays: number } } };
    }).__terra.world;
    world.treasury = -500;
    world.economy.warning = 'first';
    world.economy.warningDays = 3;
  });

  await page.getByTestId('money').click();
  await expect(page.getByTestId('budget-failure')).toBeVisible();
  await expect(page.getByTestId('budget-failure')).toContainText('Day 3 of 10');
  const box = await page.getByTestId('budget-failure').boundingBox();
  expect(box).not.toBeNull();
  await page.getByTestId('panel-close').click();

  // A new road is refused by the ladder, and the pill says so before the first click.
  const row = await freeRow(page, 6);
  expect(row).not.toBeNull();
  await centerOn(page, row!.x + 3, row!.z, 240);
  await page.keyboard.press('t');
  await page.getByTestId('road-card-street').click();
  const point = await cellPoint(page, row!.x + 2, row!.z);
  await page.mouse.move(point.x, point.y);
  await page.waitForTimeout(150);
  await expect(page.getByTestId('road-live')).toContainText('in the red');

  // The wider warning fits a phone too.
  await page.keyboard.press('Escape');
  await page.getByTestId('money').click();
  await page.setViewportSize({ width: 375, height: 780 });
  await page.waitForTimeout(250);
  const phone = await page.getByTestId('budget-failure').boundingBox();
  expect(phone).not.toBeNull();
  expect(phone!.x).toBeGreaterThanOrEqual(0);
  expect(phone!.x + phone!.width).toBeLessThanOrEqual(375);
  await page.screenshot({ path: 'docs/reviews/img/ui-failure-375.png' });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'docs/reviews/img/ui-failure-1440.png' });
  expect(errors).toEqual([]);
});
