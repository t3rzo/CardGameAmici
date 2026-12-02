import { expect, test } from '@playwright/test';
import { closeSummonReveal, gotoHub, openSummonFromHub, summonOne } from './helpers';

test('evoca una carta e la conserva dopo il reload', async ({ page }) => {
  await gotoHub(page);
  await openSummonFromHub(page);
  await expect(page.getByLabel('Saldo 100 Fragment')).toBeVisible();

  const dialog = await summonOne(page);
  const title = dialog.locator('.rs-reveal-copy h3');
  await expect(title).not.toBeEmpty();
  const cardName = ((await title.textContent()) ?? '').trim();
  expect(cardName.length).toBeGreaterThan(0);

  await closeSummonReveal(page, dialog);
  await expect(page.getByLabel('Saldo 50 Fragment')).toBeVisible();

  await page.reload();
  await expect(page).toHaveURL(/\/summon$/);
  await expect(page.getByRole('heading', { name: 'Evocazioni' })).toBeVisible();
  await expect(page.getByLabel('Saldo 50 Fragment')).toBeVisible();
});
