import { expect, test } from '@playwright/test';
import { gotoHub } from './helpers';

test("un documento nuovo parte dall'hub senza errori", async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await gotoHub(page);
  await expect(page.getByRole('navigation', { name: 'Scegli una sezione' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Evocazioni/ })).toBeVisible();

  expect(errors).toEqual([]);
});
