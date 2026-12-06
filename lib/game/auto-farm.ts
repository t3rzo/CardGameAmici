import { TRAINING_ZONE, ZONES, type Zone } from '../data/zones';
import { availableZones } from './battle';

export const AUTO_FARM_PRESETS = [10, 25, 50, null] as const;
export type AutoFarmRunLimit = (typeof AUTO_FARM_PRESETS)[number];

export const MAX_CONSECUTIVE_DEFEATS = 3;
export const AUTO_FARM_CONFIG_KEY = 'cga-auto-farm-config-v1';

export interface AutoFarmConfig {
  maxRuns: AutoFarmRunLimit;
  stopOnZoneUnlock: boolean;
  speed: 1 | 2;
  autoSkipTransform: boolean;
}

export const DEFAULT_AUTO_FARM_CONFIG: AutoFarmConfig = {
  maxRuns: 25,
  stopOnZoneUnlock: true,
  speed: 2,
  autoSkipTransform: true,
};

export type AutoFarmStopReason =
  | 'manual'
  | 'limit-reached'
  | 'defeat-streak'
  | 'zone-unlocked'
  | 'save-warning';

export interface AutoFarmZoneEfficiency {
  zonesBehind: number;
  xpFactor: number;
  ffFactor: number;
  isFrontier: boolean;
  frontierZone: Zone;
  nextLockedZone: Zone | null;
}

export interface AutoFarmSession {
  active: boolean;
  config: AutoFarmConfig;
  startedAt: number;
  runsCompleted: number;
  wins: number;
  defeats: number;
  consecutiveDefeats: number;
  bossesDefeated: number;
  totalXp: number;
  totalFragments: number;
  totalPotions: number;
  drops: string[];
  levelsGained: number;
  unlockedZoneId: string | null;
  stopReason: AutoFarmStopReason | null;
}

export interface AutoFarmBattleReport {
  victory: boolean;
  isBoss: boolean;
  xpGain: number;
  ffGain: number;
  potion: boolean;
  dropName?: string;
  levelBefore: number;
  levelAfter: number;
  saving: boolean;
}

export const AUTO_FARM_EFFICIENCY_TABLE: readonly { xpFactor: number; ffFactor: number }[] = [
  { xpFactor: 1.0, ffFactor: 1.0 },
  { xpFactor: 0.6, ffFactor: 0.7 },
  { xpFactor: 0.35, ffFactor: 0.45 },
  { xpFactor: 0.2, ffFactor: 0.25 },
];

export function canUseAutoFarm(
  zoneId: string,
  options?: { dailyMode?: boolean; ghostMode?: boolean },
): boolean {
  if (options?.dailyMode || options?.ghostMode) return false;
  if (zoneId === TRAINING_ZONE.id) return false;
  return ZONES.some((z) => z.id === zoneId);
}

export function computeAutoFarmEfficiency(playerLevel: number, zoneId: string): AutoFarmZoneEfficiency {
  const available = availableZones(playerLevel);
  const frontierZone = available[available.length - 1] ?? ZONES[0];
  const frontierIdx = Math.max(0, ZONES.findIndex((z) => z.id === frontierZone.id));
  const rawCurrentIdx = ZONES.findIndex((z) => z.id === zoneId);
  const currentIdx = rawCurrentIdx === -1 ? frontierIdx : rawCurrentIdx;
  const zonesBehind = Math.max(0, frontierIdx - currentIdx);
  const entry = AUTO_FARM_EFFICIENCY_TABLE[Math.min(zonesBehind, AUTO_FARM_EFFICIENCY_TABLE.length - 1)];
  const nextLockedZone = ZONES[frontierIdx + 1] ?? null;
  return {
    zonesBehind,
    xpFactor: entry.xpFactor,
    ffFactor: entry.ffFactor,
    isFrontier: zonesBehind === 0,
    frontierZone,
    nextLockedZone,
  };
}

export function newlyUnlockedZone(levelBefore: number, levelAfter: number): Zone | null {
  if (levelAfter <= levelBefore) return null;
  const unlocked = ZONES.filter((z) => z.livelloMin > levelBefore && z.livelloMin <= levelAfter);
  return unlocked[unlocked.length - 1] ?? null;
}

export function createAutoFarmSession(config: AutoFarmConfig, startedAt: number): AutoFarmSession {
  return {
    active: true,
    config: { ...config },
    startedAt,
    runsCompleted: 0,
    wins: 0,
    defeats: 0,
    consecutiveDefeats: 0,
    bossesDefeated: 0,
    totalXp: 0,
    totalFragments: 0,
    totalPotions: 0,
    drops: [],
    levelsGained: 0,
    unlockedZoneId: null,
    stopReason: null,
  };
}

export function recordAutoFarmBattle(
  session: AutoFarmSession,
  report: AutoFarmBattleReport,
): AutoFarmSession {
  const runsCompleted = session.runsCompleted + 1;
  const wins = session.wins + (report.victory ? 1 : 0);
  const defeats = session.defeats + (report.victory ? 0 : 1);
  const consecutiveDefeats = report.victory ? 0 : session.consecutiveDefeats + 1;
  const bossesDefeated = session.bossesDefeated + (report.victory && report.isBoss ? 1 : 0);
  const totalXp = session.totalXp + (report.victory ? Math.max(0, report.xpGain) : 0);
  const totalFragments = session.totalFragments + (report.victory ? Math.max(0, report.ffGain) : 0);
  const totalPotions = session.totalPotions + (report.victory && report.potion ? 1 : 0);
  const drops = report.victory && report.dropName ? [...session.drops, report.dropName] : session.drops;
  const levelsGained = session.levelsGained + Math.max(0, report.levelAfter - report.levelBefore);
  const unlocked = newlyUnlockedZone(report.levelBefore, report.levelAfter);
  const unlockedZoneId = unlocked?.id ?? session.unlockedZoneId;

  let stopReason: AutoFarmStopReason | null = null;
  if (!report.saving) {
    stopReason = 'save-warning';
  } else if (unlocked && session.config.stopOnZoneUnlock) {
    stopReason = 'zone-unlocked';
  } else if (consecutiveDefeats >= MAX_CONSECUTIVE_DEFEATS) {
    stopReason = 'defeat-streak';
  } else if (session.config.maxRuns !== null && runsCompleted >= session.config.maxRuns) {
    stopReason = 'limit-reached';
  }

  return {
    ...session,
    active: stopReason === null,
    runsCompleted,
    wins,
    defeats,
    consecutiveDefeats,
    bossesDefeated,
    totalXp,
    totalFragments,
    totalPotions,
    drops,
    levelsGained,
    unlockedZoneId,
    stopReason,
  };
}

export function stopAutoFarmSession(
  session: AutoFarmSession,
  reason: AutoFarmStopReason = 'manual',
): AutoFarmSession {
  if (!session.active && session.stopReason) return session;
  return {
    ...session,
    active: false,
    stopReason: session.stopReason ?? reason,
  };
}

export function autoFarmNextDelayMs(speed: 1 | 2): number {
  return speed === 2 ? 1200 : 2200;
}

export function autoFarmStopMessage(reason: AutoFarmStopReason | null, unlockedZoneName?: string): string {
  switch (reason) {
    case 'zone-unlocked':
      return unlockedZoneName
        ? `Nuova zona sbloccata: ${unlockedZoneName}! Auto-Farm fermato per farti avanzare alla resa 100%.`
        : 'Nuova zona sbloccata! Auto-Farm fermato per farti avanzare alla resa 100%.';
    case 'defeat-streak':
      return `Auto-Farm fermato dopo ${MAX_CONSECUTIVE_DEFEATS} sconfitte consecutive per proteggere il tuo salvataggio. Potenzia la squadra o cambia zona.`;
    case 'limit-reached':
      return 'Ciclo Auto-Farm completato: tutte le battaglie programmate sono state salvate nel tuo salvataggio.';
    case 'save-warning':
      return 'Auto-Farm fermato: impossibile scrivere sul salvataggio locale in sicurezza.';
    case 'manual':
    default:
      return 'Auto-Farm fermato manualmente. Tutti i progressi sono nel tuo salvataggio.';
  }
}

export function parseAutoFarmConfig(raw: string | null | undefined): AutoFarmConfig {
  if (!raw) return { ...DEFAULT_AUTO_FARM_CONFIG };
  try {
    const parsed = JSON.parse(raw) as Partial<AutoFarmConfig>;
    const maxRuns: AutoFarmRunLimit =
      parsed.maxRuns === null || parsed.maxRuns === 10 || parsed.maxRuns === 25 || parsed.maxRuns === 50
        ? parsed.maxRuns
        : DEFAULT_AUTO_FARM_CONFIG.maxRuns;
    const stopOnZoneUnlock =
      typeof parsed.stopOnZoneUnlock === 'boolean'
        ? parsed.stopOnZoneUnlock
        : DEFAULT_AUTO_FARM_CONFIG.stopOnZoneUnlock;
    const speed: 1 | 2 = parsed.speed === 1 || parsed.speed === 2 ? parsed.speed : DEFAULT_AUTO_FARM_CONFIG.speed;
    const autoSkipTransform =
      typeof parsed.autoSkipTransform === 'boolean'
        ? parsed.autoSkipTransform
        : DEFAULT_AUTO_FARM_CONFIG.autoSkipTransform;
    return { maxRuns, stopOnZoneUnlock, speed, autoSkipTransform };
  } catch {
    return { ...DEFAULT_AUTO_FARM_CONFIG };
  }
}

export function loadAutoFarmConfig(): AutoFarmConfig {
  if (typeof window === 'undefined') return { ...DEFAULT_AUTO_FARM_CONFIG };
  try {
    return parseAutoFarmConfig(window.localStorage.getItem(AUTO_FARM_CONFIG_KEY));
  } catch {
    return { ...DEFAULT_AUTO_FARM_CONFIG };
  }
}

export function saveAutoFarmConfig(config: AutoFarmConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUTO_FARM_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // localStorage può essere indisponibile in contesti privati o SSR
  }
}
