import { expect, type Locator, type Page } from '@playwright/test';

export async function gotoHub(page: Page) {
  await page.goto('/');
  await expect(page).toHaveURL(/\/hub$/);
  await expect(page.getByRole('heading', { name: 'Il rifugio degli Amici' })).toBeVisible();
}

export async function openSummonFromHub(page: Page) {
  await page.getByRole('navigation', { name: 'Scegli una sezione' }).getByRole('button', { name: /Evocazioni/ }).click({ force: true });
  await expect(page).toHaveURL(/\/summon$/);
  await expect(page.getByRole('heading', { name: 'Evocazioni' })).toBeVisible();
}

export async function summonOne(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: /^Evoca ×1\s/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible({ timeout: 10_000 });
  await expect(dialog.getByRole('heading', { name: 'Risonanza stabilita.' })).toBeVisible();
  return dialog;
}

export async function closeSummonReveal(page: Page, dialog: Locator) {
  await dialog.getByRole('button', { name: 'Continua' }).click();
  await expect(dialog).toBeHidden();
}
