import { expect, test, type Page } from '@playwright/test';
import { collectErrors, startCity } from './helpers';

/**
 * Phase 12 — scenarios (`docs/specs/game-modes.md` §5, §6, §19, §20).
 *
 * Three browser cases at 1440 px and 375 px: a campaign's briefing, its objective card and its
 * purse; a challenge's rule line and its blocked bank; and the wizard's phone layout with the
 * Daily Challenge and its six days. Every case ends with an empty console.
 */

/** Title → wizard → the Scenarios tab → a card → the other two steps → the game. */
async function startScenario(page: Page, tab: 'scenarios' | 'challenges', cardTestId: string) {
  await page.goto('/');
  await page.getByTestId('new-city').click();
  await expect(page.getByTestId('wizard')).toHaveAttribute('data-step', '1');
  await page.getByTestId(tab === 'scenarios' ? 'tab-scenarios' : 'tab-challenges').click();
  await expect(page.getByTestId('wizard-step-scenario')).toBeVisible();
  await page.getByTestId(cardTestId).click();
  await page.getByTestId('wizard-next').click();
  await expect(page.getByTestId('wizard')).toHaveAttribute('data-step', '2');
  await page.getByTestId('wizard-next').click();
  await expect(page.getByTestId('wizard')).toHaveAttribute('data-step', '3');
  await expect(page.getByTestId('summary-mode')).toContainText('·');
  await page.getByTestId('wizard-build').click();
  await expect(page.getByTestId('game-screen')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('[data-testid="city-canvas"] canvas')).toBeVisible();
  await page.waitForFunction(() => Boolean((window as unknown as { __terra?: unknown }).__terra));
}

test.describe('Phase 12 — scenarios', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('a campaign opens with its briefing and shows the objective card', async ({ page }) => {
    const errors = collectErrors(page);
    await startScenario(page, 'scenarios', 'scenario-river-bend');

    // The stage's story is the first thing the city opens on.
    await expect(page.getByTestId('scenario-popup')).toHaveAttribute('data-popup', 'intro');
    await expect(page.getByTestId('scenario-intro')).toContainText('river');
    await page.getByTestId('scenario-popup-continue').click();
    await expect(page.getByTestId('scenario-popup')).toHaveCount(0);

    // The card carries the stage, its goals and the deadline.
    await expect(page.getByTestId('scenario-card')).toBeVisible();
    await expect(page.getByTestId('scenario-stage')).toContainText('Stage 1 of 3');
    await expect(page.getByTestId('scenario-goal-0')).toContainText('residents');
    await expect(page.getByTestId('scenario-goal-1')).toContainText('black');
    await expect(page.getByTestId('scenario-hours')).toContainText('h left');
    await expect(page.getByTestId('scenario-stars')).toContainText('☆');

    // The purse is the campaign's own 60,000, not the mode's 100,000.
    await expect(page.getByTestId('money-value')).toContainText('60,000');

    // The brief reopens the story.
    await page.getByTestId('scenario-brief').click();
    await expect(page.getByTestId('scenario-popup')).toHaveAttribute('data-popup', 'intro');
    await page.getByTestId('scenario-popup-continue').click();

    expect(errors).toEqual([]);
  });

  test('a challenge shows its rule and the bank refuses a loan', async ({ page }) => {
    const errors = collectErrors(page);
    await startScenario(page, 'challenges', 'scenario-no-credit');

    await page.getByTestId('scenario-popup-continue').click();
    await expect(page.getByTestId('scenario-rule')).toContainText('No loans');
    await expect(page.getByTestId('money-value')).toContainText('45,000');

    // The rule itself (the bank's refusal) is a unit case; here the screen must say the rule is on.
    await page.getByTestId('money').click();
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'budget');
    // Every loan card says the rule's own sentence: the bank is closed in this challenge.
    await expect(page.getByTestId('tool-panel')).toContainText("This scenario doesn't allow that.");
    await page.getByTestId('panel-close').click();
    await expect(page.getByTestId('tool-panel')).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('the Scenarios and Challenges tabs fit a phone, with the daily and its six days', async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 375, height: 740 });
    await page.goto('/');
    await page.getByTestId('new-city').click();
    await page.getByTestId('tab-scenarios').click();
    await expect(page.getByTestId('scenario-river-bend')).toBeVisible();
    const card = await page.getByTestId('scenario-river-bend').boundingBox();
    expect(card).not.toBeNull();
    if (card) {
      expect(card.x).toBeGreaterThanOrEqual(0);
      expect(card.x + card.width).toBeLessThanOrEqual(376);
    }

    await page.getByTestId('tab-challenges').click();
    await expect(page.getByTestId('scenario-no-credit')).toBeVisible();
    await expect(page.getByTestId('scenario-daily')).toBeVisible();
    await expect(page.getByTestId('daily-days').locator('li')).toHaveCount(6);
    await expect(page.getByTestId('daily-streak')).toContainText('Streak');

    // And free play still builds a city with no scenario card at all.
    await page.getByTestId('tab-free').click();
    const free = await startCity(page, { mode: 'sandbox', map: 'green-valley' });
    void free;
    await expect(page.getByTestId('scenario-card')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
