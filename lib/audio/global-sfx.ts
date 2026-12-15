import type { PassiveFeedbackKind } from '@/components/PassiveCombatFeedback';
import { createCombatSfx, type CombatSfxEngine } from './combat-sfx';

const GLOBAL_SFX_MUTE_KEY = 'cga-global-sfx-muted-v1';

let sharedEngine: CombatSfxEngine | null = null;
let sharedMuted = false;
let initializedMute = false;

function readStoredMute(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(GLOBAL_SFX_MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeStoredMute(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GLOBAL_SFX_MUTE_KEY, muted ? '1' : '0');
  } catch {
    // ignora errori di storage
  }
}

/** Restituisce l'istanza condivisa di SFX UI/gioco (un solo AudioContext per l'intera SPA). */
export function getGlobalSfx(): CombatSfxEngine | null {
  if (typeof window === 'undefined') return null;
  if (!initializedMute) {
    sharedMuted = readStoredMute();
    initializedMute = true;
  }
  if (!sharedEngine) {
    sharedEngine = createCombatSfx({
      initialVolume: 0.72,
      initialMuted: sharedMuted,
    });
  }
  return sharedEngine;
}

export function isGlobalSfxMuted(): boolean {
  if (!initializedMute && typeof window !== 'undefined') {
    sharedMuted = readStoredMute();
    initializedMute = true;
  }
  return sharedMuted;
}

export function setGlobalSfxMuted(muted: boolean): void {
  sharedMuted = Boolean(muted);
  initializedMute = true;
  writeStoredMute(sharedMuted);
  sharedEngine?.setMuted(sharedMuted);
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
