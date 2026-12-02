import { expect, type Locator, type Page } from '@playwright/test';

export async function gotoHub(page: Page) {
  await page.goto('/');
  await expect(page).toHaveURL(/\/hub$/);
  await expect(page.getByRole('heading', { name: 'Bentornato, evocatore.' })).toBeVisible();
}

export async function openSummonFromHub(page: Page) {
  await page.getByRole('navigation', { name: 'Schermate principali' }).getByRole('button', { name: 'Evocazioni' }).click();
  await expect(page).toHaveURL(/\/summon$/);
  await expect(page.getByRole('heading', { name: 'Camera delle risonanze' })).toBeVisible();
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
