import { expect, test } from '@playwright/test';
import { closeSummonReveal, gotoHub, openSummonFromHub, summonOne } from './helpers';

test('avvia una battaglia, esegue un turno e mostra il pulsante pozione', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await gotoHub(page);
  await openSummonFromHub(page);
  const dialog = await summonOne(page);
  const title = dialog.locator('.rs-reveal-copy h3');
  await expect(title).not.toBeEmpty();
  const cardName = ((await title.textContent()) ?? '').trim();
  await closeSummonReveal(page, dialog);

  await page.goto(`/battle?card=${encodeURIComponent(cardName)}&zone=foresta`);
  await expect(page).toHaveURL(/\/battle\?/);
  await expect(page.locator('#rs-combat-title')).toBeVisible();

  const potionBtn = page.getByRole('button', { name: /Pozione \(0\)/ });
  await expect(potionBtn).toBeVisible();
  await expect(potionBtn).toBeDisabled();

  const attackBtn = page.getByRole('button', { name: /Attacca/ });
  await expect(attackBtn).toBeEnabled({ timeout: 10_000 });
  await attackBtn.click();

  await expect(page.locator('.rs-battle-moment')).toContainText(/danni|attacco|Colpo/i, { timeout: 10_000 });
  expect(errors).toEqual([]);
});
