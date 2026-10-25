export type CardAudioState = 'idle' | 'loading' | 'playing' | 'paused' | 'blocked' | 'error' | 'ended';

interface CardAudioElement {
  readonly paused: boolean;
  muted: boolean;
  play(): Promise<void> | void;
  pause(): void;
  load(): void;
  removeAttribute(name: string): void;
  addEventListener(type: string, listener: EventListener): void;
  removeEventListener(type: string, listener: EventListener): void;
}

export interface CardAudioController {
  play(): void;
  pause(): void;
  setMuted(muted: boolean): void;
  dispose(): void;
}

/** Un solo elemento per carta. Il tentativo manuale chiama play nello stesso gesto. */
export function createCardAudio(
  source: string,
  onState: (state: CardAudioState) => void,
  createAudio: (source: string) => CardAudioElement = (src) => new Audio(src),
): CardAudioController {
  const audio = createAudio(source);
  let disposed = false;
  let pending = false;
  let request = 0;
  let state: CardAudioState = 'idle';

  const update = (next: CardAudioState) => {
    if (disposed || state === next) return;
    state = next;
    onState(next);
  };
  const settle = (next: CardAudioState) => {
    ++request;
    pending = false;
    update(next);
  };
  const listeners: Array<[string, EventListener]> = [
    ['playing', () => {
      if (state === 'paused') { audio.pause(); return; }
      pending = false;
      update('playing');
    }],
    ['pause', () => {
      // Media failures/end can emit a later pause: preserve the reason for retry.
      if (state !== 'error' && state !== 'blocked' && state !== 'ended' && state !== 'paused') settle('idle');
    }],
    ['ended', () => settle('ended')],
    ['error', () => settle('error')],
  ];
  for (const [event, listener] of listeners) audio.addEventListener(event, listener);

  return {
    play() {
      if (disposed || pending || state === 'playing') return;
      const attempt = ++request;
      pending = true;
      const reload = state === 'error';
      update('loading');
      const failed = (error: unknown) => {
        if (disposed || attempt !== request) return;
        pending = false;
        const name = error && typeof error === 'object' && 'name' in error ? error.name : '';
        update(name === 'NotAllowedError' ? 'blocked' : name === 'AbortError' ? 'idle' : 'error');
      };
      try {
        if (reload) audio.load();
        // Nessun await/timer prima di play: conserva l'attivazione utente del clic.
        Promise.resolve(audio.play()).then(() => {
          if (disposed || attempt !== request) return;
          pending = false;
          update(audio.paused ? 'idle' : 'playing');
        }).catch(failed);
      } catch (error) {
        failed(error);
      }
    },
    pause() {
      if (disposed || (state !== 'playing' && state !== 'loading')) return;
      settle('paused');
      audio.pause();
    },
    setMuted(muted) {
      if (!disposed) audio.muted = muted;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      ++request;
      pending = false;
      for (const [event, listener] of listeners) audio.removeEventListener(event, listener);
      try {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      } catch {
        // La carta è già dismessa: anche un errore di rilascio non deve riattivarla.
      }
    },
  };
}
