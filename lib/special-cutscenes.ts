/**
 * Pluggable Special Move & Final Move (Ultimate) Presentation / Cutscene Registry.
 *
 * Lets future custom sprite animations (Godot action keys) or full-screen MP4/WebM cutscenes
 * be attached per character and move tier without touching battle combat logic.
 */

export type SpecialMoveTier = 'signature' | 'ultimate';

export interface SpecialMovePresentation {
  /** Comic starburst headline shown bursting from the attacker's side. */
  calloutHeadline: string;
  /** Optional custom video cutscene (e.g. '/videos/cutscenes/michele-ult.mp4') played before impact. */
  videoUrl?: string;
  /** Optional custom Godot sprite animation key to play when the sheet is added later. */
  customGodotAction?: string;
  /** Default highlight duration at 1× speed (ms). */
  introMs: number;
  /** Highlight duration at 2× speed (ms). */
  fastIntroMs: number;
  /** Post-highlight attack animation window (ms). */
  strikeMs: number;
}

export interface CharacterSpecialOverride {
  signature?: Partial<SpecialMovePresentation>;
  ultimate?: Partial<SpecialMovePresentation>;
}

const DEFAULT_PRESENTATION: Record<SpecialMoveTier, SpecialMovePresentation> = {
  signature: {
    calloutHeadline: 'SPECIAL\nATT.',
    introMs: 1350,
    fastIntroMs: 750,
    strikeMs: 1650,
  },
  ultimate: {
    calloutHeadline: 'FINAL\nATT.!',
    introMs: 2200,
    fastIntroMs: 1200,
    strikeMs: 2050,
  },
};

/**
 * Per-character overrides for future custom animations & cutscenes.
 * Drop a `videoUrl` or `customGodotAction` here whenever a new character cutscene is ready.
 */
export const CHARACTER_SPECIAL_CUTSCENES: Readonly<Record<string, CharacterSpecialOverride>> = {};

export function resolveSpecialPresentation(
  characterName: string,
  tier: SpecialMoveTier,
): SpecialMovePresentation {
  const base = DEFAULT_PRESENTATION[tier];
  const override = CHARACTER_SPECIAL_CUTSCENES[characterName]?.[tier];
  if (!override) return base;
  return {
    ...base,
    ...override,
  };
}
