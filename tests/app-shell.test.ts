import assert from 'node:assert/strict';
import test from 'node:test';
import { isPortraitViewport, resolveOrientation } from '../lib/app-shell';

test('isPortraitViewport rileva correttamente orientamento verticale vs orizzontale', () => {
  assert.equal(isPortraitViewport(390, 844), true);
  assert.equal(isPortraitViewport(375, 667), true);
  assert.equal(isPortraitViewport(768, 1024), true);
  assert.equal(isPortraitViewport(844, 390), false);
  assert.equal(isPortraitViewport(667, 375), false);
  assert.equal(isPortraitViewport(1280, 800), false);
  assert.equal(isPortraitViewport(800, 800), false);
  assert.equal(isPortraitViewport(0, 0), false);
  assert.equal(isPortraitViewport(Number.NaN, 800), false);
});

test('resolveOrientation restituisce portrait o landscape', () => {
  assert.equal(resolveOrientation(390, 844), 'portrait');
  assert.equal(resolveOrientation(844, 390), 'landscape');
  assert.equal(resolveOrientation(1280, 800), 'landscape');
});
