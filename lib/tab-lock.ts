/** Il lock resta attivo per tutta la vita del provider, inclusi lettura e migrazione. */
export function holdGameTabLock(
  locks: Pick<LockManager, 'request'> | undefined,
  onAcquired: () => () => void,
  onUnavailable: () => void,
): () => void {
  if (!locks) {
    onUnavailable();
    return () => undefined;
  }

  const controller = new AbortController();
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  void locks.request('cardGame.writer', { mode: 'exclusive', signal: controller.signal }, async () => {
    if (controller.signal.aborted) return;
    const unsubscribe = onAcquired();
    try {
      await held;
    } finally {
      unsubscribe();
    }
  }).catch((err: unknown) => {
    if (controller.signal.aborted) return;
    console.error('Accesso esclusivo al salvataggio fallito', err);
    onUnavailable();
  });

  return () => {
    controller.abort();
    release();
  };
}
