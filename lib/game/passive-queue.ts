import type { PassiveFeedbackKind } from '@/components/PassiveCombatFeedback';

export interface PassivePopItem {
  id: number;
  kind: PassiveFeedbackKind;
  label: string;
  pitchIndex: number;
}

/** Frequenze pentatoniche ascendenti (stile micro-pop concatenato a pitch crescente). */
export const ASCENDING_PASSIVE_FREQS = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5] as const;

export function frequencyForChainStep(step: number): number {
  const idx = Math.max(0, Math.min(ASCENDING_PASSIVE_FREQS.length - 1, step));
  return ASCENDING_PASSIVE_FREQS[idx];
}

export function staggerDelayMs(step: number, speedMultiplier: 1 | 2 = 1): number {
  const base = speedMultiplier === 2 ? 110 : 220;
  return Math.max(0, step) * base;
}

let sharedCtx: AudioContext | null = null;

/** Sintetizza un breve ping musicale a pitch crescente tramite Web Audio API (zero asset esterni). */
export function playAscendingPassiveChime(step: number, volume = 0.5, muted = false): void {
  if (muted || volume <= 0 || typeof window === 'undefined') return;
  const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;
  try {
    if (!sharedCtx) sharedCtx = new AudioCtx();
    if (sharedCtx.state === 'suspended') {
      sharedCtx.resume().catch(() => {});
    }
    const now = sharedCtx.currentTime;
    const osc = sharedCtx.createOscillator();
    const gain = sharedCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(frequencyForChainStep(step), now);
    const peak = Math.min(0.18, Math.max(0.02, volume * 0.14));
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain);
    gain.connect(sharedCtx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  } catch {
    // AudioContext non disponibile o bloccato dal browser: degrada silenziosamente.
  }
}
