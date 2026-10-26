import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyImageFallback } from '../components/SafeImg';

function failedImage(src: string, srcset?: string) {
  const attributes = new Map<string, string>();
  if (srcset) {
    attributes.set('srcset', srcset);
    attributes.set('sizes', '(max-width: 580px) 100vw, 600px');
  }
  return { src, attributes, removeAttribute(name: string) { attributes.delete(name); } };
}

test('fallback immagine: scarta le sorgenti responsive rotte prima del segnaposto', () => {
  for (const candidates of ['missing.png 1x, missing-2x.png 2x', 'missing.png 400w, missing-wide.png 800w']) {
    const image = failedImage('https://qa.invalid/missing.png', candidates);
    applyImageFallback(image);
    assert.equal(image.src, '/placeholder.svg');
    assert.equal(image.attributes.has('srcset'), false);
    assert.equal(image.attributes.has('sizes'), false);
  }
});

test('fallback immagine: funziona anche senza sorgenti responsive', () => {
  const image = failedImage('https://qa.invalid/missing.png');
  applyImageFallback(image);
  assert.equal(image.src, '/placeholder.svg');
});

test('fallback immagine: non ritenta se fallisce anche il segnaposto', () => {
  let writes = 0;
  const image = { get src() { return 'https://qa.invalid/placeholder.svg'; }, set src(_value: string) { writes++; }, removeAttribute(_name: string) {} };
  applyImageFallback(image);
  applyImageFallback(image);
  assert.equal(writes, 0);
});
