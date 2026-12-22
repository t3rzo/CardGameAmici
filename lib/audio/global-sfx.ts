import type { PassiveFeedbackKind } from '@/components/PassiveCombatFeedback';
import { getAudioPrefs, setAudioPrefs, subscribeAudioPrefs } from './audio-prefs';
import { createCombatSfx, type CombatSfxEngine } from './combat-sfx';
import { duckGlobalMusic } from './music-engine';

let sharedEngine: CombatSfxEngine | null = null;
let prefsUnsub: (() => void) | null = null;

/** Restituisce l'istanza condivisa di SFX UI/gioco (un solo AudioContext per l'intera SPA). */
export function getGlobalSfx(): CombatSfxEngine | null {
  if (typeof window === 'undefined') return null;
  if (!sharedEngine) {
    const prefs = getAudioPrefs();
    sharedEngine = createCombatSfx({
      initialVolume: prefs.sfxVolume,
      initialMuted: prefs.masterMuted || prefs.sfxMuted,
      onDuckMusic: duckGlobalMusic,
    });
    if (!prefsUnsub) {
      prefsUnsub = subscribeAudioPrefs((next) => {
        sharedEngine?.setMuted(next.masterMuted || next.sfxMuted);
        sharedEngine?.setVolume(next.sfxVolume);
      });
    }
  }
  return sharedEngine;
}

export function isGlobalSfxMuted(): boolean {
  const prefs = getAudioPrefs();
  return prefs.masterMuted || prefs.sfxMuted;
}

export function setGlobalSfxMuted(muted: boolean): void {
  const nextMuted = Boolean(muted);
  if (nextMuted) {
    setAudioPrefs({ sfxMuted: true });
  } else {
    setAudioPrefs({ sfxMuted: false, masterMuted: false });
  }
  sharedEngine?.setMuted(nextMuted);
}

export function sfxUnlock(): void {
  getGlobalSfx()?.unlock();
}

export function sfxHover(): void {
  getGlobalSfx()?.playUiHover();
}

export function sfxConfirm(): void {
  getGlobalSfx()?.playUiConfirm();
}

export function sfxSwitch(): void {
  getGlobalSfx()?.playSwitch();
}

export function sfxPassive(kind: PassiveFeedbackKind = 'surge'): void {
  getGlobalSfx()?.playPassive(kind);
}

export function sfxHeal(): void {
  getGlobalSfx()?.playHeal();
}

export function sfxVsClash(): void {
  getGlobalSfx()?.playVsClash();
}

export function sfxError(): void {
  getGlobalSfx()?.playTimerTick(true);
}
