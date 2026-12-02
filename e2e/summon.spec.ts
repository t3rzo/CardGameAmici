import { expect, test } from '@playwright/test';
import { closeSummonReveal, gotoHub, openSummonFromHub, summonOne } from './helpers';

test('evoca una carta e la conserva dopo il reload', async ({ page }) => {
  await gotoHub(page);
  await openSummonFromHub(page);
  await expect(page.getByLabel('Saldo 100 Fragment')).toBeVisible();

  const dialog = await summonOne(page);
  const cardName = (await dialog.locator('.rs-reveal-copy h3').innerText()).trim();
  expect(cardName.length).toBeGreaterThan(0);

  await closeSummonReveal(page, dialog);
  await expect(page.getByLabel('Saldo 50 Fragment')).toBeVisible();

  await page.reload();
  await expect(page).toHaveURL(/\/hub$/);
  await expect(page.getByRole('heading', { name: 'Bentornato, evocatore.' })).toBeVisible();
  await expect(page.getByLabel('Saldo 50 Fragment')).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Completamento collezione' })).toHaveAttribute('aria-valuenow', '1');
});
