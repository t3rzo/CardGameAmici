import assert from 'node:assert/strict';
import { test } from 'node:test';
import { holdGameTabLock } from '../lib/tab-lock';
import { createGameStore } from '../lib/game/store';
import { FakeStorage } from './fakeStorage';
import { getBrowserStorage, SAVE_KEY } from '../lib/storage';
import { newGameSave } from '../lib/save';

function signal() {
  let resolve = () => {};
  const promise = new Promise<void>((done) => { resolve = done; });
  return { promise, resolve };
}

test('lock reale: due avvii, la seconda sessione carica solo dopo il rilascio e vede la pescata', async (t) => {
  const storage = new FakeStorage();
  const firstReady = signal();
  const secondReady = signal();
  const entered: string[] = [];
  const stopFirst = holdGameTabLock(navigator.locks, () => {
    entered.push('first');
    const store = createGameStore(storage);
    assert.equal(store.summon(1, () => 0).ok, true);
    firstReady.resolve();
    return () => { entered.push('first-unsubscribed'); };
  }, () => assert.fail('Lock non disponibile'));
  t.after(stopFirst);
  const stopSecond = holdGameTabLock(navigator.locks, () => {
    entered.push('second');
    const latest = createGameStore(storage).getState();
    assert.equal(latest.currency, 50);
    assert.equal(Object.keys(latest.collection).length, 1);
    secondReady.resolve();
    return () => {};
  }, () => assert.fail('Lock non disponibile'));
  t.after(stopSecond);
  await firstReady.promise;
  await new Promise<void>((done) => setImmediate(done));
  assert.deepEqual(entered, ['first'], 'la seconda non deve nemmeno caricare o migrare i dati');
  stopFirst();
  await secondReady.promise;
  assert.deepEqual(entered, ['first', 'first-unsubscribed', 'second']);
});

test('lock reale: chiudere una sessione in attesa annulla la richiesta senza caricare il gioco', async (t) => {
  const ready = signal();
  const stopFirst = holdGameTabLock(navigator.locks, () => {
    ready.resolve();
    return () => {};
  }, () => assert.fail());
  t.after(stopFirst);
  await ready.promise;
  let waitingLoaded = false;
  const stopWaiting = holdGameTabLock(navigator.locks, () => {
    waitingLoaded = true;
    return () => {};
  }, () => assert.fail());
  stopWaiting();
  stopFirst();
  await navigator.locks.request('cardGame.writer', () => {});
  assert.equal(waitingLoaded, false);
});

test('lock reale: setup/cleanup/setup di StrictMode non lascia richieste o abbonamenti attivi', async (t) => {
  let cancelledLoaded = false;
  const stopCancelled = holdGameTabLock(navigator.locks, () => {
    cancelledLoaded = true;
    return () => {};
  }, () => assert.fail());
  stopCancelled();
  const ready = signal();
  let unsubscribed = 0;
  const stopActive = holdGameTabLock(navigator.locks, () => {
    ready.resolve();
    return () => { unsubscribed++; };
  }, () => assert.fail());
  t.after(stopActive);
  await ready.promise;
  assert.equal(cancelledLoaded, false);
  stopActive();
  await navigator.locks.request('cardGame.writer', () => {});
  assert.equal(unsubscribed, 1);
});

test('API lock assente: esegue comunque il fallback senza bloccare il caricamento', () => {
  let acquired = 0;
  let unsubscribed = 0;
  let unavailable = 0;
  const release = holdGameTabLock(undefined, () => { acquired++; return () => { unsubscribed++; }; }, () => { unavailable++; });
  assert.equal(acquired, 1);
  assert.equal(unavailable, 0);
  release();
  assert.equal(unsubscribed, 1);
});

test('getter negato: la sessione temporanea mantiene il lock e la seconda carica i dati originali al rilascio', async (t) => {
  const storage = new FakeStorage();
  const saved = newGameSave(123);
  saved.currency.fragments = 320;
  storage.setItem(SAVE_KEY, JSON.stringify(saved));
  const rawBefore = storage.getItem(SAVE_KEY);
  const firstReady = signal();
  const secondReady = signal();
  let denied = true;
  let accesses = 0;
  const source = {
    get localStorage() {
      accesses++;
      if (denied) throw new DOMException('Accesso negato', 'SecurityError');
      return storage;
    },
  };
  const stopFirst = holdGameTabLock(navigator.locks, () => {
    const temporary = createGameStore(getBrowserStorage(source));
    assert.equal(temporary.getState().saving, false);
    temporary.earn(1000);
    assert.equal(storage.getItem(SAVE_KEY), rawBefore);
    firstReady.resolve();
    return () => {};
  }, () => assert.fail('Un getter negato non è un errore del lock'));
  t.after(stopFirst);
  const stopSecond = holdGameTabLock(navigator.locks, () => {
    const restored = createGameStore(getBrowserStorage(source));
    assert.equal(restored.getState().currency, 320);
    assert.equal(restored.getState().saving, true);
    secondReady.resolve();
    return () => {};
  }, () => assert.fail('Lock non disponibile'));
  t.after(stopSecond);
  await firstReady.promise;
  await new Promise<void>((done) => setImmediate(done));
  assert.equal(accesses, 1, 'la seconda scheda non tenta ancora di accedere allo storage');
  denied = false;
  stopFirst();
  await secondReady.promise;
  assert.equal(accesses, 2);
  assert.equal(storage.getItem(SAVE_KEY), rawBefore);
});

test('API lock rifiutata: segnala indisponibilità senza caricare o scrivere', async () => {
  const unavailable = signal();
  const locks: Pick<LockManager, 'request'> = { request: () => Promise.reject(new Error('Accesso negato')) };
  const stop = holdGameTabLock(locks, () => { assert.fail('Non deve caricare'); }, unavailable.resolve);
  await unavailable.promise;
  stop();
});
