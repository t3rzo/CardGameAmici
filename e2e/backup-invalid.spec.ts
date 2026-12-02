import { writeFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { gotoHub } from './helpers';

test('importazione di JSON malformato mostra errore e preserva il salvataggio', async ({ page }, testInfo) => {
  await gotoHub(page);
  await page.getByRole('navigation', { name: 'Scegli una sezione' }).getByRole('button', { name: /Collezione/ }).click({ force: true });
  await expect(page).toHaveURL(/\/collection$/);
  await expect(page.getByLabel('Saldo 100 Fragment')).toBeVisible();

  const invalidFile = testInfo.outputPath('invalid-backup.json');
  await writeFile(invalidFile, '{ "not": "a-valid-save"', 'utf8');

  await page.locator('#backup-file').setInputFiles(invalidFile);
  await expect(page.locator('.rs-save-message')).toContainText(/incompleto|non validi|Nessun salvataggio modificato/i);
  await expect(page.getByRole('region', { name: 'Conferma importazione' })).toBeHidden();
  await expect(page.getByLabel('Saldo 100 Fragment')).toBeVisible();
});
