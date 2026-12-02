import { expect, test } from '@playwright/test';
import { gotoHub } from './helpers';

test('hub mobile 390x844 senza overflow orizzontale', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await gotoHub(page);
  await expect(page.getByRole('heading', { name: 'Bentornato, evocatore.' })).toBeVisible();

  const layout = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.clientWidth + 1);
});
