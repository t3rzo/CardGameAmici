const AUDIO_MUTED_KEY = 'cardgame_audio_muted';

export function getAudioMuted(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(AUDIO_MUTED_KEY) === '1';
  } catch {
    return false;
  }
}

export function setAudioMuted(muted: boolean): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(AUDIO_MUTED_KEY, muted ? '1' : '0');
    }
  } catch {
    // Ignore storage errors (e.g. private browsing).
  }
}
