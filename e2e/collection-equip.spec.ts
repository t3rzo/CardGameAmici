import { expect, test } from '@playwright/test';
import { closeSummonReveal, gotoHub, openSummonFromHub, summonOne } from './helpers';

test('apre dettaglio carta, modale equipaggiamento e pannello task giornalieri', async ({ page }) => {
  await gotoHub(page);
  await openSummonFromHub(page);
  const dialog = await summonOne(page);
  const cardName = (await dialog.locator('.rs-reveal-copy h3').innerText()).trim();
  await closeSummonReveal(page, dialog);

  await page.getByRole('navigation', { name: 'Schermate principali' }).getByRole('button', { name: 'Collezione' }).click();
  await expect(page).toHaveURL(/\/collection$/);
  await expect(page.getByRole('heading', { name: 'La tua collezione' })).toBeVisible();

  await page.getByRole('button', { name: /Task giornalieri/ }).click();
  const tasksDialog = page.getByRole('dialog');
  await expect(tasksDialog).toBeVisible();
  await expect(tasksDialog.getByRole('heading', { name: 'Task giornalieri' })).toBeVisible();
  await tasksDialog.getByRole('button', { name: 'Chiudi pannello' }).click();
  await expect(tasksDialog).toBeHidden();

  await page.locator('.rs-company-card', { hasText: cardName }).first().click();
  await expect(page).toHaveURL(/\/gallery\?author=/);
  await expect(page.getByRole('heading', { name: cardName })).toBeVisible();

  await page.getByRole('button', { name: 'Scegli arma', exact: true }).click();
  const equipDialog = page.getByRole('dialog', { name: new RegExp(`Equipaggia ${cardName}`) });
  await expect(equipDialog).toBeVisible();
  await expect(equipDialog.getByText(/Nessun equipaggiamento posseduto per questo slot\./)).toBeVisible();
  await equipDialog.getByRole('button', { name: 'Chiudi', exact: true }).first().click();
  await expect(equipDialog).toBeHidden();
});
