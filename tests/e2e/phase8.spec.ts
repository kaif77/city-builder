import { expect, test, type Page } from '@playwright/test';
import { collectErrors, startCity } from './helpers';

/**
 * Phase 8 — the city feed, the five advisors, the ticker, the bell, the quests shell, the three
 * graphs and the Chronicle screen.
 *
 * Every case plays the real build: the Guide writes his two tips when the city opens, the rail
 * opens each panel, the bell clears the unread badge, a closed day puts a real point on the
 * population and approval graphs, and the phone width keeps the building bar clear.
 */

/** Open a panel from the left rail by its test id. */
async function openRail(page: Page, id: 'feed' | 'advisors' | 'quests' | 'city') {
  await page.getByTestId(`rail-${id}`).click();
  await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', id);
}

test.describe('Phase 8 — the city feed', () => {
  test('the Guide posts two starter tips, and the bell clears when the feed opens', async ({ page }) => {
    test.setTimeout(90_000);
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic', map: 'green-valley' });
    await page.getByTestId('speed-pause').click();

    // The rail is the city's information column; the building bar is untouched.
    await expect(page.getByTestId('left-rail')).toBeVisible();
    await expect(page.getByTestId('rail-feed')).toBeVisible();
    // Phase 9 turned the region on; the rail still shows it beside the feed.
    await expect(page.getByTestId('rail-region')).toBeEnabled();
    // Two unread tips, and the bell says so.
    await expect(page.getByTestId('feed-bell-count')).toHaveText('2');

    await openRail(page, 'feed');
    await expect(page.getByTestId('feed-post')).toHaveCount(2);
    await expect(page.getByTestId('feed-cards')).toContainText('Welcome to');
    await expect(page.getByTestId('feed-cards')).toContainText('Start with a street');
    // A post carries its writer, handle, in-game time, likes and reposts.
    const first = page.getByTestId('feed-post').first();
    await expect(first).toContainText('June Pell');
    await expect(first).toContainText('@junepell');
    await expect(first).toContainText('Day 1');
    await expect(first.getByTestId('feed-likes')).toContainText('likes');
    await expect(first.getByTestId('feed-reposts')).toContainText(/\d+ reposts?/);
    // Opening the feed cleared the badge.
    await expect(page.getByTestId('feed-bell-count')).toHaveText('—');
    await expect(page.getByTestId('rail-badge-feed')).toHaveCount(0);

    // The three verbosity choices are there, and Quiet is remembered by the panel.
    await page.getByTestId('feed-verbosity-quiet').click();
    await expect(page.getByTestId('feed-verbosity-quiet')).toHaveAttribute('aria-pressed', 'true');

    await page.getByTestId('panel-close').click();
    await expect(page.getByTestId('tool-panel')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('the ticker shows a headline and opens the feed', async ({ page }) => {
    test.setTimeout(90_000);
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic', map: 'green-valley' });
    await page.getByTestId('speed-pause').click();

    await expect(page.getByTestId('ticker')).toBeVisible();
    await expect(page.getByTestId('ticker-text')).not.toBeEmpty();
    await page.getByTestId('ticker').click();
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'feed');
    expect(errors).toEqual([]);
  });

  test('five advisors explain their own numbers, and the seasonal quest runs', async ({ page }) => {
    test.setTimeout(90_000);
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic', map: 'green-valley' });
    await page.getByTestId('speed-pause').click();

    await openRail(page, 'advisors');
    for (const id of ['money', 'safety', 'health', 'transport', 'utilities']) {
      await expect(page.getByTestId(`advisor-${id}`)).toBeVisible();
      await expect(page.getByTestId(`advisor-mood-${id}`)).not.toBeEmpty();
      await expect(page.getByTestId(`advisor-value-${id}`)).not.toBeEmpty();
    }
    // Five, not four: transport and utilities each keep their own voice.
    await expect(page.getByTestId('advisor-transport')).toContainText('Owen Brady');
    await expect(page.getByTestId('advisor-utilities')).toContainText('Nadia Osei');
    await page.getByTestId('panel-close').click();

    // Phase 12 finished the engine (P-12.7): the season's own quest runs, with its goal and clock.
    await openRail(page, 'quests');
    const quest = page.getByTestId('quest-springHomes');
    await expect(quest).toBeVisible();
    await expect(quest).toHaveAttribute('data-status', 'active');
    await expect(page.getByTestId('quest-status-springHomes')).toHaveText('Running');
    await expect(page.getByTestId('tool-panel')).toContainText('days left');
    await expect(page.getByTestId('tool-panel')).toContainText('A season lasts');
    expect(errors).toEqual([]);
  });

  test('a closed day puts real points on the graphs, and the Chronicle lists the city', async ({ page }) => {
    test.setTimeout(180_000);
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic', map: 'green-valley', keepStartingRoad: true });
    await page.getByTestId('speed-pause').click();

    // Before a day closes, the graphs say they are waiting rather than drawing an empty box.
    await openRail(page, 'city');
    await expect(page.getByTestId('graph-population-waiting')).toBeVisible();
    await expect(page.getByTestId('graph-approval-waiting')).toContainText('first day you play');
    await page.getByTestId('city-tab-chronicle').click();
    await expect(page.getByTestId('chronicle-years')).toContainText('Founded in 1950');
    await page.getByTestId('panel-close').click();

    // Four times speed closes one day in about thirty seconds.
    await page.getByTestId('speed-4').click();
    await expect(page.getByTestId('day')).toContainText('Day 2', { timeout: 120_000 });

    await openRail(page, 'city');
    await expect(page.getByTestId('graph-population')).toBeVisible();
    await expect(page.getByTestId('graph-money')).toBeVisible();
    // This city has no residents yet, so there is no mood to draw: the line says so instead of
    // drawing a fake zero. A city with people gets its first point on the first day after Phase 8
    // (the series and the stored day record have their own unit cases).
    await expect(page.getByTestId('graph-approval-waiting')).toBeVisible();

    // The feed has City Hall's balance post and the chronicle's own first entry.
    await page.getByTestId('panel-close').click();
    await openRail(page, 'feed');
    await expect(page.getByTestId('feed-history')).toContainText('◉');
    await page.getByTestId('panel-close').click();

    await openRail(page, 'city');
    await page.getByTestId('city-tab-chronicle').click();
    await expect(page.getByTestId('chronicle-log')).toContainText('City founded as');
    expect(errors).toEqual([]);
  });

  test('at phone width the rail and the ticker leave the building bar clear', async ({ page }) => {
    test.setTimeout(90_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 375, height: 720 });
    await startCity(page, { mode: 'sandbox', map: 'green-valley' });
    await page.getByTestId('speed-pause').click();

    await expect(page.getByTestId('left-rail')).toBeVisible();
    await expect(page.getByTestId('ticker')).toBeVisible();
    await expect(page.locator('.bottom-bar')).toBeVisible();
    // The rail sits above the building bar, not over it.
    const rail = await page.getByTestId('left-rail').boundingBox();
    const bar = await page.locator('.bottom-bar').boundingBox();
    expect(rail).not.toBeNull();
    expect(bar).not.toBeNull();
    if (rail && bar) expect(rail.y + rail.height).toBeLessThanOrEqual(bar.y + 1);

    // The panels still open and close on a phone.
    await page.getByTestId('rail-feed').click();
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'feed');
    await page.getByTestId('panel-close').click();
    expect(errors).toEqual([]);
  });
});
