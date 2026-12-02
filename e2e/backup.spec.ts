import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { closeSummonReveal, gotoHub, summonOne } from './helpers';

test('esporta e reimporta il backup del salvataggio', async ({ page }, testInfo) => {
  await gotoHub(page);
  await page.getByRole('navigation', { name: 'Schermate principali' }).getByRole('button', { name: 'Collezione' }).click();
  await expect(page).toHaveURL(/\/collection$/);
  await expect(page.getByRole('heading', { name: 'La tua compagnia.' })).toBeVisible();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Scarica backup' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^cardgameamici-backup-.*\.json$/);

  const file = testInfo.outputPath('backup.json');
  await download.saveAs(file);
  const backup = JSON.parse(await readFile(file, 'utf8')) as {
    version: number;
    currency: { fragments: number };
    collection: Record<string, unknown>;
  };
  expect(backup.version).toBe(1);
  expect(backup.currency.fragments).toBe(100);
  expect(Object.keys(backup.collection)).toHaveLength(0);

  await page.getByRole('navigation', { name: 'Schermate principali' }).getByRole('link', { name: 'Evocazioni' }).click();
  await expect(page).toHaveURL(/\/summon$/);
  const dialog = await summonOne(page);
  await closeSummonReveal(page, dialog);
  await expect(page.getByLabel('Saldo 50 Fragment')).toBeVisible();

  await page.getByRole('navigation', { name: 'Schermate principali' }).getByRole('button', { name: 'Collezione' }).click();
  await expect(page).toHaveURL(/\/collection$/);
  await expect(page.getByRole('heading', { name: 'La tua compagnia.' })).toBeVisible();

  await page.locator('#backup-file').setInputFiles(file);
  const confirmation = page.getByRole('region', { name: 'Conferma importazione' });
  await expect(confirmation).toBeVisible();
  await expect(confirmation).toContainText('100 Fragment');
  await page.getByRole('button', { name: 'Importa e sostituisci il salvataggio' }).click();
  await expect(page.getByText(/Salvataggio importato\./)).toBeVisible();
  await expect(page).toHaveURL(/\/hub$/);
  await expect(page.getByLabel('Saldo 100 Fragment')).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Completamento collezione' })).toHaveAttribute('aria-valuenow', '0');
});
