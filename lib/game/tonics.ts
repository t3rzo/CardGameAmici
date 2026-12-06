import type { PlayerBattleStats } from './battle';

export type TonicId = 'none' | 'vitale' | 'furia' | 'bastione';

export interface TonicDef {
  id: Exclude<TonicId, 'none'>;
  nome: string;
  costPotions: 1;
  summary: string;
  desc: string;
}

export const TONICS: readonly TonicDef[] = [
  {
    id: 'vitale',
    nome: 'Elisir Vitale',
    costPotions: 1,
    summary: '+18% HP · recupero d’emergenza',
    desc: 'Aumenta gli HP massimi del 18% e attiva una cura automatica del 10% la prima volta che scendi sotto il 50% HP.',
  },
  {
    id: 'furia',
    nome: 'Elisir Furia',
    costPotions: 1,
    summary: '+12% ATK · +8% CRIT',
    desc: 'Potenzia l’attacco del 12% e la probabilità di critico di +8 punti per tutto lo scontro.',
  },
  {
    id: 'bastione',
    nome: 'Elisir Bastione',
    costPotions: 1,
    summary: '+18% DEF · −15% danni primi 2 turni',
    desc: 'Aumenta la difesa del 18% e riduce del 15% i danni subiti nei primi due attacchi nemici.',
  },
];

export interface TonicRuntimeState {
  id: TonicId;
  emergencyHealUsed: boolean;
  bastionHitsLeft: number;
}

export function createTonicState(id: TonicId): TonicRuntimeState {
  return {
    id,
    emergencyHealUsed: false,
    bastionHitsLeft: id === 'bastione' ? 2 : 0,
  };
}

export function applyTonicToStats(stats: PlayerBattleStats, id: TonicId): PlayerBattleStats {
  if (id === 'vitale') {
    return { ...stats, health: Math.max(1, Math.round(stats.health * 1.18)) };
  }
  if (id === 'furia') {
    return {
      ...stats,
      attack: Math.max(1, Math.round(stats.attack * 1.12)),
      critChance: Math.min(1, stats.critChance + 0.08),
    };
  }
  if (id === 'bastione') {
    return { ...stats, defense: Math.max(0, Math.round(stats.defense * 1.18)) };
  }
  return stats;
}

export function findTonic(id: TonicId): TonicDef | null {
  return TONICS.find((t) => t.id === id) ?? null;
}
