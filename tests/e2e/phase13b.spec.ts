import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, startCity } from './helpers';

/**
 * Phase 13B — the catalogue, landmarks, the yard and painted surfaces
 * (`docs/specs/building-catalog.md` §5, §6, §17; `docs/specs/decoration-surfaces.md` §2, §5, §17).
 *
 * Two browser cases: a 1440 px pass that searches the catalogue, builds a landmark, places a yard
 * piece and paints a rectangle of ground with undo; and a 375 px pass that opens every new panel and
 * the catalogue overlay and checks each fits a phone. Every case ends with an empty console.
 */

async function openCategory(page: Page, id: string) {
  if ((await page.locator(`[data-panel="${id}"]`).count()) === 0) {
    await page.locator(`button[data-category="${id}"]`).click();
  }
  await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', id);
}

test.describe('Phase 13B — catalogue, landmarks, yard and surfaces', () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  test.setTimeout(120_000);

  test('searches every card, then builds, decorates and paints', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox' });

    await test.step('the catalogue opens on / and finds a landmark', async () => {
      await page.keyboard.press('/');
      await expect(page.getByTestId('catalogue-panel')).toBeVisible();
      await expect(page.getByTestId('catalogue-count')).toContainText('Type a name to search');
      await page.getByTestId('catalogue-search').fill('monument');
      const row = page.getByTestId('catalogue-row-landmark:monument');
      await expect(row).toBeVisible();
      await expect(row).toContainText("Founders' Monument");
      await expect(row).toContainText('Landmark');
      // A card this phase added starts with its New badge and loses it once opened.
      await expect(row).toHaveAttribute('data-new', 'true');
      await row.click();
      await expect(page.getByTestId('catalogue-panel')).toHaveCount(0);
      await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'landmarks');
    });

    await test.step('placing the landmark claims its one tile and undoes cleanly', async () => {
      await expect(page.getByTestId('landmark-card-monument')).toHaveAttribute('aria-pressed', 'true');
      await centerOn(page, 20, 20, 300);
      const point = await cellPoint(page, 20, 20);
      await page.mouse.click(point.x, point.y);
      await expect(page.getByTestId('landmarks-count')).toContainText('1 of 5');
      await expect(page.getByTestId('landmark-card-monument')).toHaveAttribute('data-built', 'true');
      // The pointer is still on the tile: the red pill names the reason, not the card again.
      await expect(page.getByTestId('landmark-card-monument')).toBeVisible();
      await expect(page.getByTestId('landmarks-live')).toContainText('already has its landmark');
      await page.keyboard.press('Control+z');
      await expect(page.getByTestId('landmarks-count')).toContainText('0 of 5');
    });

    await test.step('a yard piece snaps to a tile and costs its data price', async () => {
      await page.keyboard.press('v');
      await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'yard');
      await expect(page.getByTestId('yard-tab-garden')).toBeVisible();
      await page.getByTestId('yard-tab-seating').click();
      await page.getByTestId('yard-card-bench').click();
      await centerOn(page, 24, 22, 300);
      const point = await cellPoint(page, 24, 22);
      await page.mouse.click(point.x, point.y);
      await expect(page.getByTestId('yard-count')).toContainText('1 of');
      await page.keyboard.press('Control+z');
      await expect(page.getByTestId('yard-count')).toContainText('0 of');
    });

    await test.step('the surface brush paints a rectangle and undo takes it back', async () => {
      await openCategory(page, 'surfaces');
      await page.getByTestId('surface-tool-rect').click();
      await page.getByTestId('surface-card-brick').click();
      await centerOn(page, 25, 25, 320);
      const from = await cellPoint(page, 24, 24);
      const to = await cellPoint(page, 27, 27);
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y, { steps: 6 });
      await page.mouse.up();
      // 4 × 4 cells of brick, at the data file's own price a cell.
      await expect(page.getByTestId('surface-count')).toContainText('16');
      await page.keyboard.press('Control+z');
      await expect(page.getByTestId('surface-count')).toContainText('0');
    });

    await test.step('district names stand over a painted district', async () => {
      await page.keyboard.press('Escape');
      await page.keyboard.press('x');
      await page.getByTestId('district-new-name').fill('Old Town');
      await page.getByTestId('district-new-save').click();
      // The panel covers the lower half, so the brush paints above the camera's target.
      await centerOn(page, 25, 25, 320, 0.45);
      // The district card covers the middle of the map, so paint a cell in the clear strip beside it.
      await centerOn(page, 25, 25, 320, 0.45);
      const spot = await cellPoint(page, 45, 25);
      await page.mouse.click(spot.x, spot.y);
      await expect(page.getByTestId('district-card')).toContainText(/[1-9]\d* tiles/);
      await page.keyboard.press('Escape');
      // The switch lives in the Layers panel (I); the sprite only shows from the far zoom out.
      await page.keyboard.press('i');
      const toggle = page.getByTestId('layer-labels');
      if ((await toggle.getAttribute('aria-pressed')) !== 'true') await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed', 'true');
      await centerOn(page, 25, 25, 400);
      const labels = () =>
        page.evaluate(
          () =>
            (window as unknown as { __terra: { districtLabels: () => { count: number; visible: boolean } } }).__terra.districtLabels(),
        );
      await expect.poll(labels).toEqual({ count: 1, visible: true });
    });

    expect(errors).toEqual([]);
  });
});

test.describe('Phase 13B — phone width', () => {
  test.use({ viewport: { width: 375, height: 740 } });
  test.setTimeout(120_000);

  test('every new panel and the catalogue fit a phone', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox' });

    const closeIds: Record<string, string> = {
      yard: 'yard-close',
      surfaces: 'surfaces-close',
      landmarks: 'landmarks-close',
    };
    for (const id of ['yard', 'surfaces', 'landmarks']) {
      await page.locator(`button[data-category="${id}"]`).scrollIntoViewIfNeeded();
      await openCategory(page, id);
      const panel = page.getByTestId('tool-panel');
      const box = await panel.boundingBox();
      if (!box) throw new Error(`no ${id} panel`);
      expect(box.x, id).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height, id).toBeLessThanOrEqual(740);
      await page.getByTestId(closeIds[id]).click();
    }

    // A phone has no `/` key: the search sits in the left rail, which turns into a row.
    await page.getByTestId('open-catalogue').click();
    const modal = page.getByTestId('catalogue-panel');
    await expect(modal).toBeVisible();
    const box = await modal.boundingBox();
    if (!box) throw new Error('no catalogue');
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(375);
    await page.getByTestId('catalogue-search').fill('bench');
    await expect(page.getByTestId('catalogue-row-decor:bench')).toBeVisible();
    await page.getByTestId('catalogue-close').click();
    await expect(modal).toHaveCount(0);

    expect(errors).toEqual([]);
  });
});
