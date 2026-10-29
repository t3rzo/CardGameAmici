import type { SoundCue } from './scene-audio';

export const COMBAT_SOUNDS = {
  canine: { src: '/audio/antonio-rinforzi.mp3', duration: 3 },
  attack: { src: '/audio/combat-attack.m4a', duration: .5 },
  hit: { src: '/audio/combat-hit.m4a', duration: .5 },
  skill: { src: '/audio/combat-skill.m4a', duration: .7 },
  victory: { src: '/audio/combat-victory.m4a', duration: 2.2 },
  defeat: { src: '/audio/combat-defeat.m4a', duration: 1.8 },
} as const satisfies Record<string, SoundCue>;

// Il timer resta quello della scena esistente, condiviso dai pull ×1 e ×10.
export const SUMMON_CHARGE_MS = 1450;
export const CARD_REVEAL_MS = 650;
export const SUMMON_SOUNDS = {
  single: { src: '/audio/summon-single.m4a', duration: SUMMON_CHARGE_MS / 1000 },
  ten: { src: '/audio/summon-ten.m4a', duration: SUMMON_CHARGE_MS / 1000 },
  reveal: { src: '/audio/card-reveal.m4a', duration: CARD_REVEAL_MS / 1000 },
  summary: { src: '/audio/summon-summary.m4a', duration: 1.2 },
} as const satisfies Record<string, SoundCue>;
