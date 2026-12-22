/**
 * Motore di combattimento puro, simmetrico e deterministico (con PRNG con seed).
 * Condiviso da PvE, Sfida del Giorno, simulazioni, relay Squadra da 3 e futuro PvP 1v1.
 * Rispetta rigorosamente il combattimento a turni solo attacchi normali + passive automatiche.
 */
import type { EquipmentSynergy } from '../data/equipment';
import { enemyPassivesFor, type EnemyPassiveDef } from '../data/enemy-passives';
import { characterSkillKit, type SkillVfxKind } from '../data/character-skills';
import {
  absorbWithShield,
  addEnergy,
  canUseSignatureSkill,
  canUseUltimate,
  createActiveSkillRuntime,
  effectiveActiveStats,
  ENERGY_ON_ATTACK,
  ENERGY_ON_GUARD,
  ENERGY_ON_HIT_TAKEN,
  ENERGY_ON_SKILL,
  MAX_ENERGY,
  resolveActiveMoveExecution,
  resolveTurnStartStatus,
  tickSkillCooldown,
  type ActiveSkillRuntime,
} from './active-combat';
import { calcDamage, type PlayerBattleStats } from './battle';
import { clampCardLevel } from './card-mastery';
import type { Rng } from './gacha';
import {
  beginRosterPlayerTurn,
  createRosterPassives,
  resolveRosterAttack,
  resolveRosterResponse,
  resolveRosterTurnEnd,
  rosterStats,
} from './roster-passives';
import {
  createMichelePassives,
  passiveStats,
  resolveMicheleAttack,
  resolveMicheleResponse,
  completeMicheleTransformation,
  type MichelePassives,
} from './michele-passives';
import {
  createAntonioPassives,
  antonioStats,
  consumePopolano,
  checkCanineActivation,
  completeCanineActivation,
  beginAntonioTurn,
  endAntonioTurn,
  applyCanineBleed,
  resolveCanineBleed,
  canineEnemyAttack,
  type AntonioPassives,
} from './antonio-passives';
import {
  createStepanCesariniPassives,
  resolveStepanAttack,
  resolveRimpatriata,
  type StepanCesariniPassives,
} from './stepan-cesarini-passives';
import {
  createMicheleBrunoPassives,
  recordDuoAction,
  duoStats,
  queueBreeze,
  consumeBreeze,
  type MicheleBrunoPassives,
} from './michele-bruno-passives';
import {
  createUgoPassives,
  ugoStats,
  ugoCritChance,
  beginUgoTurn,
  rollUgoDie,
  canAutoUltimaFinisher,
  useUltima,
  recordUgoHit,
  recoverUgoDamage,
  markUgoAction,
  isUgoDomain,
} from './ugo-cesarini-passives';

type RosterPassives = NonNullable<ReturnType<typeof createRosterPassives>>;
type UgoPassives = NonNullable<ReturnType<typeof createUgoPassives>>;
import {
  applyTonicToStats,
  createTonicState,
  type TonicId,
  type TonicRuntimeState,
} from './tonics';
import {
  resolveActiveTerrain,
  suddenDeathForTurn,
  terrainForZone,
  type ZoneTerrain,
} from './arena-rules';
import {
  applyTelegraphMultiplier,
  canUseGuard,
  computeGuardCounterDamage,
  computeGuardedDamage,
  evaluateBossTelegraph,
  GUARD_COOLDOWN_TURNS,
  tickGuardCooldown,
} from './tactical';
import { crc32 } from './stats';

export type ResolvedTerrainState = ReturnType<typeof resolveActiveTerrain>;
export type SuddenDeathState = ReturnType<typeof suddenDeathForTurn>;

export interface TurnEnvironment {
  activeTerrain: ResolvedTerrainState;
  sudden: SuddenDeathState;
  terrainHealMult: number;
  healMult: number;
  passiveScale: number;
}

/** Calcola l'ambiente condiviso del turno (terreno attivo, Stretta Finale, moltiplicatori cura e passive). */
export function resolveTurnEnvironment(
  baseTerrain: ZoneTerrain,
  domainOverride: { owner: Side; label: string } | null,
  turn: number,
): TurnEnvironment {
  const activeTerrain = resolveActiveTerrain({ baseTerrain, domainOverride });
  const sudden = suddenDeathForTurn(turn);
  const terrainHealMult = activeTerrain.terrain?.id === 'pressione-ammiraglio' ? 0.9 : 1;
  const healMult = terrainHealMult * sudden.healMultiplier;
  const passiveScale = activeTerrain.terrain?.id === 'eco-antico' ? 1.12 : 1;
  return { activeTerrain, sudden, terrainHealMult, healMult, passiveScale };
}

export interface TurnStartHealSpec {
  source: string;
  rawHeal: number;
  kind: 'terrain' | 'synergy' | 'enemy-passive';
}

/** Risolve tutte le cure automatiche di inizio turno (terreno Radici Vitali, sinergie turn-heal, Aura Divina nemica). */
export function computeTurnStartHeals(opts: {
  terrainId?: string;
  turn: number;
  actorTurnIndex: number;
  maxHp: number;
  synergies: readonly EquipmentSynergy[];
  enemyPassives: readonly EnemyPassiveDef[];
  passiveScale: number;
}): TurnStartHealSpec[] {
  const heals: TurnStartHealSpec[] = [];
  if (opts.terrainId === 'radici-vitali' && opts.turn % 3 === 0) {
    heals.push({ source: 'Terreno: Radici Vitali', rawHeal: Math.floor(opts.maxHp * 0.04), kind: 'terrain' });
  }
  for (const syn of opts.synergies) {
    if (syn.trigger === 'turn-heal') {
      heals.push({ source: syn.nome, rawHeal: Math.floor(opts.maxHp * syn.value * opts.passiveScale), kind: 'synergy' });
    }
  }
  for (const ep of opts.enemyPassives) {
    if (ep.kind === 'divine-regen' && ep.cycle && opts.actorTurnIndex % ep.cycle === 0) {
      heals.push({ source: ep.nome, rawHeal: Math.floor(opts.maxHp * ep.value), kind: 'enemy-passive' });
    }
  }
  return heals;
}

export interface PreDamageStatsResult {
  effectiveDef: number;
  critChance: number;
  armorPierces: Array<{ source: string; estimatedBonus: number }>;
  critBoosts: Array<{ source: string; isEnemyPassive?: boolean }>;
}

/** Calcola perforazione difesa e bonus critico pre-danno (sinergie, terreno Ritmo Urbano, passiva nemica crit-odd). */
export function resolvePreDamageStats(opts: {
  baseDef: number;
  baseCrit: number;
  attackerSpeed: number;
  defenderSpeed: number;
  attackerAttacksBeforeHit: number;
  turn: number;
  terrainId?: string;
  passiveScale: number;
  synergies: readonly EquipmentSynergy[];
  enemyPassives: readonly EnemyPassiveDef[];
}): PreDamageStatsResult {
  let effectiveDef = opts.baseDef;
  const armorPierces: PreDamageStatsResult['armorPierces'] = [];
  const critBoosts: PreDamageStatsResult['critBoosts'] = [];

  for (const syn of opts.synergies) {
    if (syn.trigger === 'armor-pierce') {
      const reduced = effectiveDef * syn.value * opts.passiveScale;
      effectiveDef = Math.max(0, effectiveDef - reduced);
      armorPierces.push({ source: syn.nome, estimatedBonus: Math.round(reduced * 0.6) });
    }
  }

  let critChance = opts.baseCrit;
  if (opts.terrainId === 'ritmo-urbano' && opts.attackerSpeed > opts.defenderSpeed) {
    critChance = Math.min(1, critChance + 0.1);
  }
  for (const syn of opts.synergies) {
    if (syn.trigger === 'opening-crit' && opts.attackerAttacksBeforeHit === 0) {
      critChance = Math.min(1, critChance + syn.value * opts.passiveScale);
      critBoosts.push({ source: syn.nome });
    }
  }
  for (const ep of opts.enemyPassives) {
    if (ep.kind === 'crit-odd' && opts.turn % 2 === 1) {
      critChance = Math.min(1, critChance + ep.value);
      critBoosts.push({ source: ep.nome, isEnemyPassive: true });
    }
  }
  return { effectiveDef, critChance, armorPierces, critBoosts };
}

export interface DamageModifierNote {
  source: string;
  amount: number;
  isEnemyPassive?: boolean;
}

/** Applica modificatori offensivi (sinergie equipaggiamento, passive nemiche, terreno, Stretta Finale con pressione anti-stallo). */
export function resolveOffensiveMultipliers(opts: {
  dmg: number;
  isCrit: boolean;
  synergies: readonly EquipmentSynergy[];
  enemyPassives: readonly EnemyPassiveDef[];
  attackerHp: number;
  attackerMaxHp: number;
  targetHp: number;
  targetMaxHp: number;
  attacksMade: number;
  passiveScale: number;
  terrainId?: string;
  turn: number;
  sudden: SuddenDeathState;
}): { dmg: number; triggers: DamageModifierNote[] } {
  let dmg = opts.dmg;
  const triggers: DamageModifierNote[] = [];

  for (const syn of opts.synergies) {
    let mult = 0;
    if (syn.trigger === 'first-turn-attack' && opts.attacksMade === 1) mult = syn.value * opts.passiveScale;
    else if (syn.trigger === 'enemy-high-hp' && opts.targetHp > opts.targetMaxHp * 0.7) mult = syn.value * opts.passiveScale;
    else if (syn.trigger === 'on-crit' && opts.isCrit) mult = syn.value * opts.passiveScale;
    else if (syn.trigger === 'low-hp' && opts.attackerHp < opts.attackerMaxHp * 0.5) mult = syn.value * opts.passiveScale;
    else if (syn.trigger === 'every-third-attack' && opts.attacksMade % 3 === 0) mult = syn.value * opts.passiveScale;
    if (mult > 0) {
      const extra = Math.max(1, Math.floor(dmg * mult));
      dmg += extra;
      triggers.push({ source: syn.nome, amount: extra });
    }
  }

  for (const ep of opts.enemyPassives) {
    let mult = 0;
    if (ep.kind === 'surge-cycle' && ep.cycle && opts.attacksMade % ep.cycle === 0) mult = ep.value;
    else if (ep.kind === 'low-hp-fury' && opts.attackerHp <= opts.attackerMaxHp * 0.5) mult = ep.value;
    if (mult > 0) {
      const extra = Math.max(1, Math.floor(dmg * mult));
      dmg += extra;
      triggers.push({ source: ep.nome, amount: extra, isEnemyPassive: true });
    }
  }

  if (opts.terrainId === 'marea-crescente') {
    const tideStacks = Math.min(6, Math.floor(opts.turn / 2));
    if (tideStacks > 0) {
      dmg = Math.floor(dmg * (1 + tideStacks * 0.05));
    }
  } else if (opts.terrainId === 'pressione-ammiraglio') {
    dmg = Math.floor(dmg * 1.1);
  }

  if (opts.sudden.active) {
    const floorPressure = Math.floor(opts.targetMaxHp * 0.02 * opts.sudden.stacks);
    dmg = Math.max(Math.floor(dmg * opts.sudden.damageMultiplier), floorPressure);
  }

  return { dmg, triggers };
}

/** Applica mitigazioni in ingresso (Elisir Bastione, sinergie difensive, Guscio Polare nemico). */
export function resolveIncomingMitigation(opts: {
  dmg: number;
  synergies: readonly EquipmentSynergy[];
  enemyPassives: readonly EnemyPassiveDef[];
  tonic?: TonicRuntimeState;
  defenderHp: number;
  defenderMaxHp: number;
  hitsTaken: number;
  passiveScale: number;
}): { dmg: number; bastionUsed: boolean; triggers: DamageModifierNote[] } {
  let dmg = opts.dmg;
  let bastionUsed = false;
  const triggers: DamageModifierNote[] = [];

  if (opts.tonic && opts.tonic.id === 'bastione' && opts.tonic.bastionHitsLeft > 0) {
    const reduced = Math.floor(dmg * 0.15);
    dmg = Math.max(1, dmg - reduced);
    bastionUsed = true;
    triggers.push({ source: 'Elisir Bastione', amount: reduced });
  }

  for (const syn of opts.synergies) {
    let reduce = 0;
    if (syn.trigger === 'first-hit-ward' && opts.hitsTaken === 0) reduce = Math.floor(dmg * syn.value * opts.passiveScale);
    else if (syn.trigger === 'damage-reduction') reduce = Math.floor(dmg * syn.value * opts.passiveScale);
    if (reduce > 0) {
      dmg = Math.max(1, dmg - reduce);
      triggers.push({ source: syn.nome, amount: reduce });
    }
  }

  for (const ep of opts.enemyPassives) {
    if (ep.kind === 'polar-shell' && opts.defenderHp > opts.defenderMaxHp * 0.5) {
      const reduce = Math.floor(dmg * ep.value);
      dmg = Math.max(1, dmg - reduce);
      triggers.push({ source: ep.nome, amount: reduce, isEnemyPassive: true });
    }
  }

  return { dmg, bastionUsed, triggers };
}

/** Calcola gli effetti post-colpo condivisi (lifesteal-low-hp, magma-burn, thorns, reflect-even, Elisir Vitale). */
export function resolvePostDamageEffects(opts: {
  dmg: number;
  actualDamageTaken: number;
  attackerSynergies: readonly EquipmentSynergy[];
  attackerEnemyPassives: readonly EnemyPassiveDef[];
  defenderSynergies: readonly EquipmentSynergy[];
  defenderEnemyPassives: readonly EnemyPassiveDef[];
  defenderTonic?: TonicRuntimeState;
  attackerHp: number;
  attackerMaxHp: number;
  defenderHp: number;
  defenderMaxHp: number;
  attackerAttacksMade: number;
  turn: number;
  passiveScale: number;
  healMult: number;
}): {
  attackerHeals: DamageModifierNote[];
  defenderBurns: DamageModifierNote[];
  defenderReflects: DamageModifierNote[];
  defenderEmergencyHeal: number;
} {
  const attackerHeals: DamageModifierNote[] = [];
  const defenderBurns: DamageModifierNote[] = [];
  const defenderReflects: DamageModifierNote[] = [];
  let defenderEmergencyHeal = 0;

  if (opts.attackerHp > 0 && opts.attackerHp < opts.attackerMaxHp * 0.5) {
    for (const syn of opts.attackerSynergies) {
      if (syn.trigger === 'lifesteal-low-hp') {
        const heal = Math.floor(opts.dmg * syn.value * opts.passiveScale * opts.healMult);
        if (heal > 0) attackerHeals.push({ source: syn.nome, amount: heal });
      }
    }
  }

  if (opts.defenderHp > 0) {
    for (const ep of opts.attackerEnemyPassives) {
      if (ep.kind === 'magma-burn' && ep.cycle && opts.attackerAttacksMade % ep.cycle === 0) {
        const burn = Math.max(1, Math.floor(opts.defenderMaxHp * ep.value));
        defenderBurns.push({ source: ep.nome, amount: burn, isEnemyPassive: true });
      }
    }
  }

  if (opts.actualDamageTaken > 0 && opts.attackerHp > 0) {
    for (const syn of opts.defenderSynergies) {
      if (syn.trigger === 'thorns') {
        const refl = Math.max(1, Math.floor(opts.actualDamageTaken * syn.value * opts.passiveScale));
        defenderReflects.push({ source: syn.nome, amount: refl });
      }
    }
    for (const ep of opts.defenderEnemyPassives) {
      if (ep.kind === 'reflect-even' && opts.turn % 2 === 0 && opts.defenderHp > 0) {
        const refl = Math.max(1, Math.floor(opts.actualDamageTaken * ep.value));
        defenderReflects.push({ source: ep.nome, amount: refl, isEnemyPassive: true });
      }
    }
  }

  const defenderHpAfterBurn = Math.max(0, opts.defenderHp - defenderBurns.reduce((s, b) => s + b.amount, 0));
  if (
    opts.defenderTonic &&
    opts.defenderTonic.id === 'vitale' &&
    !opts.defenderTonic.emergencyHealUsed &&
    defenderHpAfterBurn > 0 &&
    defenderHpAfterBurn < opts.defenderMaxHp * 0.5
  ) {
    defenderEmergencyHeal = Math.floor(opts.defenderMaxHp * 0.1 * opts.healMult);
  }

  return { attackerHeals, defenderBurns, defenderReflects, defenderEmergencyHeal };
}

export type Side = 'player' | 'enemy';

export type TriggerWindow =
  | 'onBattleStart'
  | 'onTurnStart'
  | 'onBeforeAttack'
  | 'onDamageCalc'
  | 'onAfterHit'
  | 'onBeforeIncomingDamage'
  | 'onAfterDamaged'
  | 'onTurnEnd'
  | 'onKO';

export interface PassiveImpactEntry {
  source: string;
  triggers: number;
  bonusDamage: number;
  healing: number;
  mitigated: number;
}

export interface CombatEvent {
  seq: number;
  turn: number;
  window: TriggerWindow;
  type:
    | 'battle-start'
    | 'turn-start'
    | 'attack'
    | 'skill'
    | 'ultimate'
    | 'guard'
    | 'counter'
    | 'telegraph'
    | 'damage'
    | 'passive-trigger'
    | 'heal'
    | 'status-tick'
    | 'terrain'
    | 'sudden-death'
    | 'tag-in'
    | 'ko'
    | 'outcome';
  actor?: Side;
  target?: Side;
  label: string;
  amount?: number;
  critical?: boolean;
  vfx?: SkillVfxKind;
  accentColor?: string;
  hits?: number;
  moveName?: string;
  moveIcon?: string;
  callout?: string;
  hitDamages?: number[];
  winner?: Side | 'draw';
}

export interface FighterSpec {
  name: string;
  level?: number;
  stats: PlayerBattleStats;
  synergies?: readonly EquipmentSynergy[];
  enemyPassives?: readonly EnemyPassiveDef[];
  tonic?: TonicId;
}

export interface FighterState {
  side: Side;
  name: string;
  level: number;
  baseStats: PlayerBattleStats;
  hp: number;
  maxHp: number;
  critChance: number;
  attacksMade: number;
  hitsTaken: number;
  guarding: boolean;
  guardCooldown: number;
  active: ActiveSkillRuntime;
  synergies: readonly EquipmentSynergy[];
  enemyPassives: readonly EnemyPassiveDef[];
  tonic: TonicRuntimeState;
  michele: MichelePassives | null;
  duo: MicheleBrunoPassives | null;
  stepan: StepanCesariniPassives | null;
  antonio: AntonioPassives | null;
  ugo: UgoPassives | null;
  roster: RosterPassives | null;
}

export interface CombatEngineState {
  seed: number;
  rngState: number;
  zoneId: string;
  terrain: ZoneTerrain;
  turn: number;
  activeSide: Side;
  actionsRemaining: number;
  over: boolean;
  winner: Side | 'draw' | null;
  seq: number;
  player: FighterState;
  enemy: FighterState;
  playerBench: readonly FighterSpec[];
  enemyBench: readonly FighterSpec[];
  playerBenchStates?: (FighterState | null)[];
  enemyBenchStates?: (FighterState | null)[];
  playerTagIns: number;
  enemyTagIns: number;
  isBoss: boolean;
  enemyTelegraph: boolean;
  bossThresholdTelegraphUsed: boolean;
  impact: Record<Side, Record<string, PassiveImpactEntry>>;
}

/** PRNG deterministico Mulberry32: stessa sequenza da stesso seed su ogni piattaforma. */
export function normalizeSeed(seed: number | string): number {
  const n = typeof seed === 'string' ? crc32(seed) : seed >>> 0;
  return n === 0 ? 0x9e3779b9 : n;
}

export function createSeededRng(seed: number | string): Rng {
  let state = normalizeSeed(seed);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function nextRandom(state: CombatEngineState): number {
  state.rngState = (state.rngState + 0x6d2b79f5) >>> 0;
  let t = Math.imul(state.rngState ^ (state.rngState >>> 15), 1 | state.rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function createFighter(side: Side, spec: FighterSpec): FighterState {
  const tonicId: TonicId = spec.tonic ?? 'none';
  const stats = applyTonicToStats(spec.stats, tonicId);
  return {
    side,
    name: spec.name,
    level: clampCardLevel(spec.level),
    baseStats: { ...stats },
    hp: stats.health,
    maxHp: stats.health,
    critChance: stats.critChance,
    attacksMade: 0,
    hitsTaken: 0,
    guarding: false,
    guardCooldown: 0,
    active: createActiveSkillRuntime(),
    synergies: [...(spec.synergies ?? [])],
    enemyPassives: spec.enemyPassives ? [...spec.enemyPassives] : side === 'enemy' ? enemyPassivesFor(spec.name) : [],
    tonic: createTonicState(tonicId),
    michele: createMichelePassives(spec.name),
    duo: createMicheleBrunoPassives(spec.name),
    stepan: createStepanCesariniPassives(spec.name),
    antonio: createAntonioPassives(spec.name),
    ugo: createUgoPassives(spec.name),
    roster: createRosterPassives(spec.name),
  };
}

function recordImpact(
  state: CombatEngineState,
  side: Side,
  source: string,
  delta: { bonusDamage?: number; healing?: number; mitigated?: number; trigger?: boolean },
) {
  const bucket = state.impact[side];
  const entry = bucket[source] ?? { source, triggers: 0, bonusDamage: 0, healing: 0, mitigated: 0 };
  if (delta.trigger !== false) entry.triggers += 1;
  entry.bonusDamage += Math.max(0, Math.round(delta.bonusDamage ?? 0));
  entry.healing += Math.max(0, Math.round(delta.healing ?? 0));
  entry.mitigated += Math.max(0, Math.round(delta.mitigated ?? 0));
  bucket[source] = entry;
}

function pushEvent(
  state: CombatEngineState,
  events: CombatEvent[],
  ev: Omit<CombatEvent, 'seq' | 'turn'>,
) {
  events.push({ ...ev, seq: ++state.seq, turn: state.turn });
}

function effectiveStats(fighter: FighterState, opponent: FighterState, isAttacker = true): PlayerBattleStats {
  let stats = rosterStats(
    ugoStats(
      antonioStats(
        duoStats(passiveStats(fighter.baseStats, fighter.michele), fighter.duo),
        fighter.antonio,
        isAttacker && !!fighter.antonio,
      ),
      fighter.ugo,
    ),
    fighter.roster,
  );
  if (opponent.antonio) {
    stats = { ...stats, attack: canineEnemyAttack(stats.attack, opponent.antonio) };
  }
  if (fighter.active?.status && (fighter.active.status.atkBuff || fighter.active.status.armorBreak)) {
    stats = effectiveActiveStats(stats, fighter.active.status);
  }
  return { ...stats, critChance: ugoCritChance(fighter.critChance, fighter.ugo) };
}

function domainOverrideFor(state: CombatEngineState): { owner: Side; label: string } | null {
  const pDom = Boolean(state.player.ugo && isUgoDomain(state.player.ugo));
  const eDom = Boolean(state.enemy.ugo && isUgoDomain(state.enemy.ugo));
  if (pDom && eDom) {
    return { owner: state.activeSide, label: 'Dominio di Ugo e Cesarini' };
  }
  if (pDom) {
    return { owner: 'player', label: 'Dominio di Ugo e Cesarini' };
  }
  if (eDom) {
    return { owner: 'enemy', label: 'Dominio di Ugo e Cesarini' };
  }
  return null;
}

export interface CreateCombatOptions {
  seed: number | string;
  zoneId?: string;
  firstSide?: Side;
  isBoss?: boolean;
  player: FighterSpec;
  enemy: FighterSpec;
  playerBench?: readonly FighterSpec[];
  enemyBench?: readonly FighterSpec[];
}

export function createCombatEngine(options: CreateCombatOptions): {
  state: CombatEngineState;
  events: CombatEvent[];
} {
  const seed = normalizeSeed(options.seed);
  const terrain = terrainForZone(options.zoneId ?? 'prova');
  const player = createFighter('player', options.player);
  const enemy = createFighter('enemy', options.enemy);
  const activeSide: Side = options.firstSide ?? (player.baseStats.speed >= enemy.baseStats.speed ? 'player' : 'enemy');

  const state: CombatEngineState = {
    seed,
    rngState: seed,
    zoneId: options.zoneId ?? 'prova',
    terrain,
    turn: 1,
    activeSide,
    actionsRemaining: 1,
    over: false,
    winner: null,
    seq: 0,
    player,
    enemy,
    playerBench: [...(options.playerBench ?? [])],
    enemyBench: [...(options.enemyBench ?? [])],
    playerBenchStates: (options.playerBench ?? []).map(() => null),
    enemyBenchStates: (options.enemyBench ?? []).map(() => null),
    playerTagIns: 0,
    enemyTagIns: 0,
    isBoss: Boolean(options.isBoss),
    enemyTelegraph: false,
    bossThresholdTelegraphUsed: false,
    impact: { player: {}, enemy: {} },
  };
  const events: CombatEvent[] = [];
  pushEvent(state, events, {
    window: 'onBattleStart',
    type: 'battle-start',
    actor: activeSide,
    label: `${player.name} vs ${enemy.name} · Terreno: ${terrain.nome}`,
  });
  return { state, events };
}

function applyHeal(
  state: CombatEngineState,
  fighter: FighterState,
  rawHeal: number,
  healMult: number,
  source: string,
  events: CombatEvent[],
  window: TriggerWindow,
): number {
  if (rawHeal <= 0 || fighter.hp <= 0) return 0;
  const adjusted = Math.max(0, Math.floor(rawHeal * healMult));
  const actual = Math.min(fighter.maxHp - fighter.hp, adjusted);
  if (actual <= 0) return 0;
  fighter.hp += actual;
  recordImpact(state, fighter.side, source, { healing: actual });
  pushEvent(state, events, {
    window,
    type: 'heal',
    actor: fighter.side,
    target: fighter.side,
    amount: actual,
    label: `${source}: +${actual} HP`,
  });
  return actual;
}

function tryTagInOrFinish(state: CombatEngineState, events: CombatEvent[]): boolean {
  const playerDown = state.player.hp <= 0;
  const enemyDown = state.enemy.hp <= 0;
  if (!playerDown && !enemyDown) return false;

  if (playerDown) {
    pushEvent(state, events, { window: 'onKO', type: 'ko', target: 'player', label: `${state.player.name} è KO!` });
    if (state.playerBench.length > 0) {
      const [nextSpec, ...rest] = state.playerBench;
      const savedStates = state.playerBenchStates ?? state.playerBench.map(() => null);
      const [savedNext, ...restStates] = savedStates;
      state.player = savedNext && savedNext.hp > 0 ? savedNext : createFighter('player', nextSpec);
      state.playerBench = rest;
      state.playerBenchStates = restStates;
      state.playerTagIns += 1;
      pushEvent(state, events, {
        window: 'onKO',
        type: 'tag-in',
        actor: 'player',
        label: `Cambio Amico! Entra in campo ${state.player.name}!`,
      });
    }
  }
  if (enemyDown) {
    pushEvent(state, events, { window: 'onKO', type: 'ko', target: 'enemy', label: `${state.enemy.name} è KO!` });
    if (state.enemyBench.length > 0) {
      const [nextSpec, ...rest] = state.enemyBench;
      const savedStates = state.enemyBenchStates ?? state.enemyBench.map(() => null);
      const [savedNext, ...restStates] = savedStates;
      state.enemy = savedNext && savedNext.hp > 0 ? savedNext : createFighter('enemy', nextSpec);
      state.enemyBench = rest;
      state.enemyBenchStates = restStates;
      state.enemyTagIns += 1;
      pushEvent(state, events, {
        window: 'onKO',
        type: 'tag-in',
        actor: 'enemy',
        label: `Cambio Amico avversario! Entra ${state.enemy.name}!`,
      });
    }
  }

  const stillPlayerDown = state.player.hp <= 0;
  const stillEnemyDown = state.enemy.hp <= 0;
  if (!stillPlayerDown && !stillEnemyDown) return false;

  state.over = true;
  if (stillPlayerDown && stillEnemyDown) {
    // Regola simmetrica doppio KO: vince chi ha più riserve, poi velocità base, altrimenti pareggio.
    if (state.playerBench.length !== state.enemyBench.length) {
      state.winner = state.playerBench.length > state.enemyBench.length ? 'player' : 'enemy';
    } else if (state.player.baseStats.speed !== state.enemy.baseStats.speed) {
      state.winner = state.player.baseStats.speed > state.enemy.baseStats.speed ? 'player' : 'enemy';
    } else {
      state.winner = 'draw';
    }
  } else {
    state.winner = stillEnemyDown ? 'player' : 'enemy';
  }
  pushEvent(state, events, {
    window: 'onKO',
    type: 'outcome',
    winner: state.winner,
    label: state.winner === 'draw' ? 'Pareggio!' : state.winner === 'player' ? 'Vittoria!' : 'Sconfitta.',
  });
  return true;
}

/** Esegue un singolo turno di attacco normale del combattente attivo con tutte le finestre passive ordinate. */
export function stepCombatTurn(prev: CombatEngineState): {
  state: CombatEngineState;
  events: CombatEvent[];
} {
  const state: CombatEngineState = structuredClone(prev);
  const events: CombatEvent[] = [];
  if (state.over) return { state, events };

  const rng: Rng = () => nextRandom(state);
  const actorSide = state.activeSide;
  const targetSide: Side = actorSide === 'player' ? 'enemy' : 'player';
  const actor = actorSide === 'player' ? state.player : state.enemy;
  const target = targetSide === 'player' ? state.player : state.enemy;

  const { activeTerrain, sudden, healMult, passiveScale } = resolveTurnEnvironment(
    state.terrain,
    domainOverrideFor(state),
    state.turn,
  );

  pushEvent(state, events, {
    window: 'onTurnStart',
    type: 'turn-start',
    actor: actorSide,
    label: `Turno ${state.turn} · Tocca a ${actor.name}`,
  });

  if (sudden.active) {
    pushEvent(state, events, {
      window: 'onTurnStart',
      type: 'sudden-death',
      label: sudden.label,
    });
  }

  // 1. onTurnStart: Terrain regen, Equipment turn-heal, Enemy Aura Divina, Duo Breeze, Ugo turn start
  for (const h of computeTurnStartHeals({
    terrainId: activeTerrain.terrain?.id,
    turn: state.turn,
    actorTurnIndex: actor.attacksMade + 1,
    maxHp: actor.maxHp,
    synergies: actor.synergies,
    enemyPassives: actor.enemyPassives,
    passiveScale,
  })) {
    applyHeal(state, actor, h.rawHeal, healMult, h.source, events, 'onTurnStart');
  }

  if (actor.duo) {
    const breeze = consumeBreeze(actor.duo, actor.hp, actor.maxHp, target.hp);
    actor.duo = breeze.state;
    if (breeze.healed > 0) {
      const adjusted = Math.floor(breeze.healed * healMult);
      actor.hp = Math.min(actor.maxHp, actor.hp + adjusted);
      recordImpact(state, actorSide, 'Leggera Brezza Amichevole', { healing: adjusted });
      pushEvent(state, events, {
        window: 'onTurnStart',
        type: 'passive-trigger',
        actor: actorSide,
        amount: adjusted,
        label: `Leggera Brezza Amichevole · +${adjusted} HP`,
      });
    }
  }

  if (actor.roster) {
    actor.roster = beginRosterPlayerTurn(actor.roster);
  }

  if (actor.active?.status) {
    const st = actor.active.status;
    if (st.bleed || st.burn || st.armorBreak || st.atkBuff || st.stunned) {
      const statusRes = resolveTurnStartStatus(st, actor.hp);
      if (statusRes.dotDamage > 0) {
        actor.hp = statusRes.hpAfter;
        pushEvent(state, events, {
          window: 'onTurnStart',
          type: 'status-tick',
          actor: targetSide,
          target: actorSide,
          amount: statusRes.dotDamage,
          label: statusRes.callouts.filter((c) => !c.includes('STORDITO')).join(' · ') || `Danni nel tempo · −${statusRes.dotDamage} HP`,
        });
        if (tryTagInOrFinish(state, events)) {
          return { state, events };
        }
      }
      if (statusRes.stunned) {
        actor.guarding = false;
        actor.guardCooldown = tickGuardCooldown(actor.guardCooldown);
        tickSkillCooldown(actor.active);
        if (actorSide === 'enemy') state.enemyTelegraph = false;
        pushEvent(state, events, {
          window: 'onTurnStart',
          type: 'status-tick',
          actor: actorSide,
          label: `⚡ ${actor.name} è stordito e salta il turno!`,
        });
        state.activeSide = targetSide;
        state.actionsRemaining = 1;
        state.turn += 1;
        return { state, events };
      }
    }
  }

  if (actor.ugo) {
    const hpBeforeUgoTurn = actor.hp;
    const turnRes = beginUgoTurn(actor.ugo, actor.hp, actor.maxHp, target.hp, rng);
    actor.ugo = turnRes.state;
    if (turnRes.lethal) {
      actor.hp = 0;
      pushEvent(state, events, {
        window: 'onTurnStart',
        type: 'passive-trigger',
        actor: actorSide,
        label: 'Scadenza Ultima puntata · HP azzerati',
      });
      if (tryTagInOrFinish(state, events)) return { state, events };
      state.activeSide = targetSide;
      state.actionsRemaining = 1;
      state.turn += 1;
      return { state, events };
    }
    if (turnRes.healed > 0) {
      const adjusted = Math.min(actor.maxHp - hpBeforeUgoTurn, Math.floor(turnRes.healed * healMult));
      actor.hp = hpBeforeUgoTurn + Math.max(0, adjusted);
      if (adjusted > 0) {
        recordImpact(state, actorSide, 'Slot del Dominio', { healing: adjusted });
        pushEvent(state, events, {
          window: 'onTurnStart',
          type: 'passive-trigger',
          actor: actorSide,
          amount: adjusted,
          label: `Slot del Dominio (${turnRes.slot?.kind === 'jackpot' ? 'JACKPOT' : 'Coppia'}) · +${adjusted} HP`,
        });
      }
    } else if (turnRes.slot) {
      pushEvent(state, events, {
        window: 'onTurnStart',
        type: 'passive-trigger',
        actor: actorSide,
        label: 'Slot del Dominio · Slot mancata',
      });
    }
    const targetDefForUltima = effectiveStats(target, actor, false).defense;
    if (canAutoUltimaFinisher(actor.ugo, actor.hp, actor.maxHp, actor.baseStats, target.hp, targetDefForUltima)) {
      const ult = useUltima(actor.ugo, actor.hp, actor.maxHp, rng);
      actor.ugo = ult.state;
      if (ult.lethal) {
        actor.hp = 0;
        pushEvent(state, events, {
          window: 'onTurnStart',
          type: 'passive-trigger',
          actor: actorSide,
          label: 'Ultima puntata · costo fatale',
        });
        if (tryTagInOrFinish(state, events)) return { state, events };
        state.activeSide = targetSide;
        state.actionsRemaining = 1;
        state.turn += 1;
        return { state, events };
      }
      if (ult.heads) {
        const paidHp = Math.max(0, actor.hp - ult.cost);
        const adjustedHeal = Math.min(actor.maxHp - paidHp, Math.floor(ult.healed * healMult));
        actor.hp = paidHp + Math.max(0, adjustedHeal);
        recordImpact(state, actorSide, 'Ultima puntata', { healing: adjustedHeal });
        pushEvent(state, events, {
          window: 'onTurnStart',
          type: 'passive-trigger',
          actor: actorSide,
          amount: adjustedHeal,
          label: `Ultima puntata · Testa (Jackpot! +${adjustedHeal} HP)`,
        });
      } else {
        recordImpact(state, actorSide, 'Ultima puntata', {});
        pushEvent(state, events, {
          window: 'onTurnStart',
          type: 'passive-trigger',
          actor: actorSide,
          label: 'Ultima puntata · Croce (DEF −15%)',
        });
      }
    }
  }

  if (actor.antonio) {
    const antTurn = beginAntonioTurn(actor.antonio);
    actor.antonio = antTurn.state;
    if (antTurn.rapidity) state.actionsRemaining = 2;
  }

  // 2. onBeforeAttack: Ugo die roll
  if (actor.ugo) {
    const hpBeforeRoll = actor.hp;
    const roll = rollUgoDie(actor.ugo, actor.hp, actor.maxHp, rng);
    actor.ugo = markUgoAction(roll.state);
    if (roll.opened) {
      const adjusted = Math.min(actor.maxHp - hpBeforeRoll, Math.floor(roll.healed * healMult));
      actor.hp = hpBeforeRoll + Math.max(0, adjusted);
      recordImpact(state, actorSide, 'Apertura del Dominio', { healing: adjusted });
      pushEvent(state, events, {
        window: 'onBeforeAttack',
        type: 'passive-trigger',
        actor: actorSide,
        amount: adjusted,
        label: `Dominio aperto! +${adjusted} HP`,
      });
    } else if (roll.rolled && roll.state.die) {
      pushEvent(state, events, {
        window: 'onBeforeAttack',
        type: 'passive-trigger',
        actor: actorSide,
        label: `Dado ${roll.state.die.face} · Fortuna ${roll.state.luck}%`,
      });
    }
  }

  // 3. onDamageCalc: compute attack vs defense + crit + synergies + terrain + enemy passives + sudden death
  const actorStats = effectiveStats(actor, target, true);
  const targetStats = effectiveStats(target, actor, false);
  const preDamage = resolvePreDamageStats({
    baseDef: targetStats.defense,
    baseCrit: actorStats.critChance,
    attackerSpeed: actorStats.speed,
    defenderSpeed: targetStats.speed,
    attackerAttacksBeforeHit: actor.attacksMade,
    turn: state.turn,
    terrainId: activeTerrain.terrain?.id,
    passiveScale,
    synergies: actor.synergies,
    enemyPassives: actor.enemyPassives,
  });
  for (const ap of preDamage.armorPierces) {
    recordImpact(state, actorSide, ap.source, { bonusDamage: ap.estimatedBonus });
    pushEvent(state, events, {
      window: 'onBeforeAttack',
      type: 'passive-trigger',
      actor: actorSide,
      label: `${ap.source} · perfora difesa`,
    });
  }
  for (const cb of preDamage.critBoosts) {
    recordImpact(state, actorSide, cb.source, {});
  }

  const baseHit = calcDamage(actorStats.attack, preDamage.effectiveDef, rng, false, preDamage.critChance);
  let dmg = baseHit.dmg;
  actor.attacksMade += 1;

  if (actor.antonio) {
    actor.antonio = consumePopolano(actor.antonio);
  }

  // Michele Il Terzo
  if (actor.michele) {
    const mRes = resolveMicheleAttack(actor.michele, dmg);
    actor.michele = mRes.state;
    if (mRes.empowered) {
      const bonus = Math.max(0, mRes.damage - dmg);
      dmg = mRes.damage;
      recordImpact(state, actorSide, 'Il Terzo', { bonusDamage: bonus });
      pushEvent(state, events, {
        window: 'onDamageCalc',
        type: 'passive-trigger',
        actor: actorSide,
        amount: bonus,
        label: `Il Terzo · +${bonus} danni`,
      });
    }
  }

  const offensive = resolveOffensiveMultipliers({
    dmg,
    isCrit: baseHit.isCrit,
    synergies: actor.synergies,
    enemyPassives: actor.enemyPassives,
    attackerHp: actor.hp,
    attackerMaxHp: actor.maxHp,
    targetHp: target.hp,
    targetMaxHp: target.maxHp,
    attacksMade: actor.attacksMade,
    passiveScale,
    terrainId: activeTerrain.terrain?.id,
    turn: state.turn,
    sudden,
  });
  dmg = offensive.dmg;
  for (const trig of offensive.triggers) {
    recordImpact(state, actorSide, trig.source, { bonusDamage: trig.amount });
    pushEvent(state, events, {
      window: 'onDamageCalc',
      type: 'passive-trigger',
      actor: actorSide,
      amount: trig.amount,
      label: `${trig.source} · +${trig.amount} danni`,
    });
  }

  actor.guarding = false;
  if (actorSide === 'enemy' && state.enemyTelegraph) {
    const charged = applyTelegraphMultiplier(dmg, true);
    dmg = charged.dmg;
    state.enemyTelegraph = false;
    recordImpact(state, actorSide, 'Carica Letale', { bonusDamage: charged.bonus });
    pushEvent(state, events, {
      window: 'onDamageCalc',
      type: 'telegraph',
      actor: actorSide,
      target: targetSide,
      amount: charged.bonus,
      label: `💥 CARICA LETALE! ${actor.name} scatena il colpo caricato (+${charged.bonus} danni, ×1.5)!`,
    });
  }

  // 4. onBeforeIncomingDamage: target defensive synergies, tonic bastion, enemy polar-shell, Guard stance
  const incomingMod = resolveIncomingMitigation({
    dmg,
    synergies: target.synergies,
    enemyPassives: target.enemyPassives,
    tonic: target.tonic,
    defenderHp: target.hp,
    defenderMaxHp: target.maxHp,
    hitsTaken: target.hitsTaken,
    passiveScale,
  });
  dmg = incomingMod.dmg;
  if (incomingMod.bastionUsed) target.tonic.bastionHitsLeft -= 1;
  for (const trig of incomingMod.triggers) {
    recordImpact(state, targetSide, trig.source, { mitigated: trig.amount });
    pushEvent(state, events, {
      window: 'onBeforeIncomingDamage',
      type: 'passive-trigger',
      actor: targetSide,
      amount: trig.amount,
      label: `${trig.source} · −${trig.amount} danni`,
    });
  }

  const targetWasGuarding = target.guarding;
  if (targetWasGuarding) {
    target.guarding = false;
    const guarded = computeGuardedDamage(dmg);
    dmg = guarded.dmg;
    recordImpact(state, targetSide, 'Guardia', { mitigated: guarded.mitigated });
    pushEvent(state, events, {
      window: 'onBeforeIncomingDamage',
      type: 'guard',
      actor: targetSide,
      target: actorSide,
      amount: guarded.mitigated,
      label: `🛡️ Guardia di ${target.name} · −${guarded.mitigated} danni (−50%)`,
    });
  }

  // Scudo attivo assorbe il danno prima di colpire gli HP
  if (target.active?.status && target.active.status.shield > 0 && dmg > 0) {
    const shielded = absorbWithShield(target.active.status, dmg);
    if (shielded.absorbed > 0) {
      dmg = shielded.remainingDmg;
      pushEvent(state, events, {
        window: 'onBeforeIncomingDamage',
        type: 'guard',
        actor: targetSide,
        target: actorSide,
        amount: shielded.absorbed,
        label: `🛡️ Scudo di ${target.name} assorbe ${shielded.absorbed} danni`,
      });
    }
  }

  // 5. Apply damage through character-specific attack/response passives
  const targetHpBefore = target.hp;
  let stepanSelfDamage = 0;
  if (actor.roster) {
    const hpBeforeRoster = actor.hp;
    const rAtk = resolveRosterAttack(actor.roster, dmg, actor.hp, target.hp, actor.maxHp, target.maxHp);
    actor.roster = rAtk.state;
    const adjustedDrain = rAtk.healed > 0 ? Math.min(actor.maxHp - hpBeforeRoster, Math.floor(rAtk.healed * healMult)) : 0;
    actor.hp = hpBeforeRoster + Math.max(0, adjustedDrain);
    target.hp = rAtk.enemyHp;
    dmg = rAtk.damage;
    if (adjustedDrain > 0) recordImpact(state, actorSide, 'Passiva di Squadra', { healing: adjustedDrain });
    for (const ev of rAtk.events) {
      pushEvent(state, events, { window: 'onAfterHit', type: 'passive-trigger', actor: actorSide, label: ev.label });
    }
  } else if (actor.stepan) {
    const sAtk = resolveStepanAttack(actor.stepan, dmg, actor.hp, target.hp);
    actor.stepan = sAtk.state;
    actor.hp = sAtk.playerHp;
    target.hp = sAtk.enemyHp;
    dmg = sAtk.damage;
    stepanSelfDamage = sAtk.selfDamage;
    if (sAtk.empowered) {
      recordImpact(state, actorSide, 'Combinazione inaspettata', { bonusDamage: Math.floor(dmg / 3) });
    }
  } else {
    target.hp = Math.max(0, target.hp - dmg);
  }
  if (actor.active) addEnergy(actor.active, ENERGY_ON_ATTACK);
  if (target.active && dmg > 0) addEnergy(target.active, ENERGY_ON_HIT_TAKEN);
  target.hitsTaken += 1;

  // 6. Target defensive reactions: Roster response, Michele Founder/SS3, Antonio Canine, Ugo regen, Reflect/Thorns, Tonic Vitale
  const incomingDmg = dmg;
  if (target.roster && incomingDmg > 0) {
    // Roll back direct subtraction and let resolveRosterResponse settle mitigation/heal/reflect cleanly on full incomingDmg
    target.hp = targetHpBefore;
    const rDef = resolveRosterResponse(target.roster, incomingDmg, target.hp, actor.hp, target.maxHp);
    target.roster = rDef.state;
    dmg = rDef.damage;
    if (rDef.healed > 0 && healMult !== 1) {
      const hpWithoutHeal = Math.max(0, rDef.playerHp - rDef.healed);
      const adjustedHeal = Math.min(target.maxHp - hpWithoutHeal, Math.floor(rDef.healed * healMult));
      target.hp = hpWithoutHeal + Math.max(0, adjustedHeal);
    } else {
      target.hp = rDef.playerHp;
    }
    actor.hp = Math.max(0, rDef.enemyHp);
    for (const ev of rDef.events) {
      recordImpact(state, targetSide, ev.label.split(' · ')[0] || 'Passiva', {
        mitigated: Math.max(0, incomingDmg - rDef.damage),
        healing: rDef.healed,
        bonusDamage: rDef.reflected,
      });
      pushEvent(state, events, { window: 'onAfterDamaged', type: 'passive-trigger', actor: targetSide, label: ev.label });
    }
  }

  if (target.michele && incomingDmg > 0) {
    target.hp = targetHpBefore;
    const mDef = resolveMicheleResponse(target.michele, incomingDmg, target.hp, actor.hp, target.maxHp, null);
    target.michele = mDef.state;
    target.hp = mDef.playerHp;
    if (mDef.founderActivated) {
      recordImpact(state, targetSide, 'Fondatore', { mitigated: incomingDmg });
      pushEvent(state, events, { window: 'onAfterDamaged', type: 'passive-trigger', actor: targetSide, label: 'Fondatore · resiste a 1 HP' });
    }
    if (target.michele?.form === 'charging' && target.hp > 0) {
      const hpBeforeTransform = target.hp;
      const ss3 = completeMicheleTransformation(target.michele, target.hp, target.maxHp);
      target.michele = ss3.state;
      const adjustedHeal = healMult !== 1 ? Math.min(target.maxHp - hpBeforeTransform, Math.floor(ss3.healed * healMult)) : ss3.healed;
      target.hp = hpBeforeTransform + Math.max(0, adjustedHeal);
      recordImpact(state, targetSide, 'Risveglio', { healing: adjustedHeal });
      pushEvent(state, events, { window: 'onAfterDamaged', type: 'passive-trigger', actor: targetSide, amount: adjustedHeal, label: `Risveglio · +${adjustedHeal} HP` });
    }
  }

  const actualDamageTaken = Math.max(0, targetHpBefore - target.hp);

  pushEvent(state, events, {
    window: 'onAfterHit',
    type: 'attack',
    actor: actorSide,
    target: targetSide,
    amount: dmg,
    critical: baseHit.isCrit,
    label: `${actor.name} infligge ${dmg} danni${baseHit.isCrit ? ' (CRITICO!)' : ''}`,
  });

  // Actor onAfterHit: Ugo Volontà, Stepan Rimpatriata su contraccolpo, Lifesteal synergy, Magma burn, Antonio bleed apply, Duo tasks
  if (actor.ugo && actor.hp > 0) {
    const hpBeforeUgoHit = actor.hp;
    const gain = recordUgoHit(actor.ugo, baseHit.isCrit, actor.hp, actor.maxHp, target.hp);
    actor.ugo = gain.state;
    if (gain.healed > 0) {
      const adjusted = Math.min(actor.maxHp - hpBeforeUgoHit, Math.floor(gain.healed * healMult));
      actor.hp = hpBeforeUgoHit + Math.max(0, adjusted);
      if (adjusted > 0) {
        recordImpact(state, actorSide, 'Volontà Ludopatica', { healing: adjusted });
        pushEvent(state, events, {
          window: 'onAfterHit',
          type: 'passive-trigger',
          actor: actorSide,
          amount: adjusted,
          label: `Volontà Ludopatica · +${adjusted} HP`,
        });
      }
    }
  }

  if (actor.stepan && stepanSelfDamage > 0 && actor.hp > 0 && target.hp > 0) {
    const selfRem = resolveRimpatriata(actor.stepan, actor.hp, target.hp, actor.maxHp, stepanSelfDamage);
    actor.stepan = selfRem.state;
    if (selfRem.activated) {
      const adjusted = Math.min(actor.maxHp - actor.hp, Math.floor(selfRem.healed * healMult));
      actor.hp += Math.max(0, adjusted);
      if (adjusted > 0) {
        recordImpact(state, actorSide, 'Rimpatriata', { healing: adjusted });
        pushEvent(state, events, {
          window: 'onAfterHit',
          type: 'passive-trigger',
          actor: actorSide,
          amount: adjusted,
          label: `Rimpatriata · +${adjusted} HP`,
        });
      }
    }
  }

  const postEffects = resolvePostDamageEffects({
    dmg,
    actualDamageTaken,
    attackerSynergies: actor.synergies,
    attackerEnemyPassives: actor.enemyPassives,
    defenderSynergies: target.synergies,
    defenderEnemyPassives: target.enemyPassives,
    defenderTonic: target.tonic,
    attackerHp: actor.hp,
    attackerMaxHp: actor.maxHp,
    defenderHp: target.hp,
    defenderMaxHp: target.maxHp,
    attackerAttacksMade: actor.attacksMade,
    turn: state.turn,
    passiveScale,
    healMult,
  });

  for (const ah of postEffects.attackerHeals) {
    applyHeal(state, actor, ah.amount, 1, ah.source, events, 'onAfterHit');
  }

  for (const burn of postEffects.defenderBurns) {
    target.hp = Math.max(0, target.hp - burn.amount);
    recordImpact(state, actorSide, burn.source, { bonusDamage: burn.amount });
    pushEvent(state, events, {
      window: 'onAfterHit',
      type: 'status-tick',
      actor: actorSide,
      target: targetSide,
      amount: burn.amount,
      label: `${burn.source} · −${burn.amount} HP`,
    });
  }

  if (actor.antonio) {
    actor.antonio = applyCanineBleed(actor.antonio, actor.hp, target.hp);
  }
  if (actor.duo) {
    actor.duo = recordDuoAction(actor.duo, 'attack');
  }

  // Target thorns & enemy reflect-even
  for (const refl of postEffects.defenderReflects) {
    if (actor.hp <= 0) break;
    actor.hp = Math.max(0, actor.hp - refl.amount);
    recordImpact(state, targetSide, refl.source, { bonusDamage: refl.amount });
    pushEvent(state, events, {
      window: 'onAfterDamaged',
      type: 'passive-trigger',
      actor: targetSide,
      target: actorSide,
      amount: refl.amount,
      label: `${refl.source} · riflette ${refl.amount} danni`,
    });
  }

  // Target post-damage triggers (if alive)
  if (target.hp > 0) {
    if (postEffects.defenderEmergencyHeal > 0) {
      target.tonic.emergencyHealUsed = true;
      applyHeal(state, target, postEffects.defenderEmergencyHeal, 1, 'Elisir Vitale', events, 'onAfterDamaged');
    }
    if (target.duo) {
      target.duo = queueBreeze(target.duo, actualDamageTaken, target.maxHp);
    }
    if (target.ugo) {
      const regen = recoverUgoDamage(target.ugo, targetHpBefore, target.hp, target.maxHp, actor.hp, 'enemy');
      if (regen.healed > 0) {
        const adjusted = Math.floor(regen.healed * healMult);
        target.hp = Math.min(target.maxHp, target.hp + adjusted);
        recordImpact(state, targetSide, 'REGEN', { healing: adjusted });
      }
    }
    if (target.stepan) {
      const rem = resolveRimpatriata(target.stepan, target.hp, actor.hp, target.maxHp, actualDamageTaken);
      target.stepan = rem.state;
      if (rem.activated) {
        const adjusted = Math.floor(rem.healed * healMult);
        target.hp = Math.min(target.maxHp, target.hp + adjusted);
        recordImpact(state, targetSide, 'Rimpatriata', { healing: adjusted });
      }
    }
    if (target.antonio) {
      const act = checkCanineActivation(target.antonio, target.hp, actor.hp, target.maxHp, actualDamageTaken);
      if (act.activated) {
        target.antonio = completeCanineActivation(act.state);
        recordImpact(state, targetSide, 'Rinforzi canini', {});
        pushEvent(state, events, { window: 'onAfterDamaged', type: 'passive-trigger', actor: targetSide, label: 'Rinforzi canini attivi!' });
      }
    }
  }

  // Guard-Counter strike: se il difensore era in Guardia e sopravvive, contrattacca subito!
  if (targetWasGuarding && target.hp > 0 && actor.hp > 0) {
    const counterDmg = computeGuardCounterDamage(targetStats.attack, actorStats.defense);
    actor.hp = Math.max(0, actor.hp - counterDmg);
    recordImpact(state, targetSide, 'Contrattacco', { bonusDamage: counterDmg });
    pushEvent(state, events, {
      window: 'onAfterDamaged',
      type: 'counter',
      actor: targetSide,
      target: actorSide,
      amount: counterDmg,
      label: `⚡ Contrattacco di ${target.name} · infligge ${counterDmg} danni!`,
    });
  }

  // Bleed tick at the end of the acting side's turn (not twice during Antonio's 2-action Rapidity turn)
  if (state.actionsRemaining <= 1 && target.antonio && actor.hp > 0) {
    const bleed = resolveCanineBleed(target.antonio, actor.hp, actor.maxHp);
    target.antonio = bleed.state;
    if (bleed.damage > 0) {
      actor.hp = Math.max(0, bleed.enemyHp);
      recordImpact(state, targetSide, 'Sanguinamento', { bonusDamage: bleed.damage });
      pushEvent(state, events, {
        window: 'onTurnEnd',
        type: 'status-tick',
        actor: targetSide,
        target: actorSide,
        amount: bleed.damage,
        label: `Sanguinamento · −${bleed.damage} HP`,
      });
    }
  }

  // 7. onKO / relay tag-in check
  const actorTagInsBefore = actorSide === 'player' ? state.playerTagIns : state.enemyTagIns;
  if (tryTagInOrFinish(state, events)) {
    return { state, events };
  }
  const actorTaggedIn = (actorSide === 'player' ? state.playerTagIns : state.enemyTagIns) > actorTagInsBefore;

  // 8. onTurnEnd: Marco Ira del Murcia, then advance actions or swap active side
  state.actionsRemaining = actorTaggedIn ? 0 : Math.max(0, state.actionsRemaining - 1);
  if (state.actionsRemaining === 0) {
    if (!actorTaggedIn && actor.roster && actor.hp > 0 && target.hp > 0) {
      const ira = resolveRosterTurnEnd(actor.roster, actor.hp, target.hp, actor.maxHp);
      if (ira.events.length) {
        actor.roster = ira.state;
        const adjustedHeal = ira.healed > 0 ? Math.min(actor.maxHp - actor.hp, Math.floor(ira.healed * healMult)) : 0;
        actor.hp = Math.min(actor.maxHp, actor.hp + Math.max(0, adjustedHeal));
        target.hp = ira.enemyHp;
        recordImpact(state, actorSide, 'Ira del Murcia', { bonusDamage: ira.damage, healing: adjustedHeal });
        for (const ev of ira.events) {
          pushEvent(state, events, {
            window: 'onTurnEnd',
            type: 'passive-trigger',
            actor: actorSide,
            target: targetSide,
            amount: ira.damage,
            label: ev.label,
          });
        }
        if (tryTagInOrFinish(state, events)) {
          return { state, events };
        }
      }
    }
    if (!actorTaggedIn && actor.antonio) actor.antonio = endAntonioTurn(actor.antonio);
    if (!actorTaggedIn) {
      actor.guardCooldown = tickGuardCooldown(actor.guardCooldown);
      if (actor.active) tickSkillCooldown(actor.active);
    }
    if (actorSide === 'enemy' && state.isBoss && !state.over && actor.hp > 0) {
      const teleDecision = evaluateBossTelegraph({
        isBoss: state.isBoss,
        nextEnemyAttackNumber: actor.attacksMade + 1,
        enemyHp: actor.hp,
        enemyMaxHp: actor.maxHp,
        thresholdTelegraphUsed: state.bossThresholdTelegraphUsed,
      });
      state.enemyTelegraph = teleDecision.active;
      if (teleDecision.consumesThreshold) {
        state.bossThresholdTelegraphUsed = true;
      }
      if (teleDecision.active) {
        pushEvent(state, events, {
          window: 'onTurnEnd',
          type: 'telegraph',
          actor: 'enemy',
          label: `⚠️ CARICA LETALE! ${actor.name} sta preparando un colpo devastante (×1.5)!`,
        });
      }
    }
    state.activeSide = targetSide;
    state.actionsRemaining = 1;
    state.turn += 1;
  }

  return { state, events };
}

/**
 * Entra in Guardia & Contrattacco: dimezza i danni del prossimo attacco avversario (−50%)
 * e risponde con un contrattacco immediato (~60% ATK). Applica 1 turno di ricarica anti-stallo.
 */
export function stepCombatGuard(prev: CombatEngineState): {
  state: CombatEngineState;
  events: CombatEvent[];
  guarded: boolean;
} {
  const state: CombatEngineState = structuredClone(prev);
  const events: CombatEvent[] = [];
  if (state.over) return { state, events, guarded: false };

  const actorSide = state.activeSide;
  const targetSide: Side = actorSide === 'player' ? 'enemy' : 'player';
  const actor = actorSide === 'player' ? state.player : state.enemy;
  const target = targetSide === 'player' ? state.player : state.enemy;

  if (actor.hp <= 0 || !canUseGuard(actor.guardCooldown)) {
    return { state, events, guarded: false };
  }

  const { activeTerrain, sudden, healMult, passiveScale } = resolveTurnEnvironment(
    state.terrain,
    domainOverrideFor(state),
    state.turn,
  );

  pushEvent(state, events, {
    window: 'onTurnStart',
    type: 'turn-start',
    actor: actorSide,
    label: `Turno ${state.turn} · Tocca a ${actor.name}`,
  });

  if (sudden.active) {
    pushEvent(state, events, {
      window: 'onTurnStart',
      type: 'sudden-death',
      label: sudden.label,
    });
  }

  for (const h of computeTurnStartHeals({
    terrainId: activeTerrain.terrain?.id,
    turn: state.turn,
    actorTurnIndex: actor.attacksMade + 1,
    maxHp: actor.maxHp,
    synergies: actor.synergies,
    enemyPassives: actor.enemyPassives,
    passiveScale,
  })) {
    applyHeal(state, actor, h.rawHeal, healMult, h.source, events, 'onTurnStart');
  }

  if (actor.duo) {
    const breeze = consumeBreeze(actor.duo, actor.hp, actor.maxHp, target.hp);
    actor.duo = breeze.state;
    if (breeze.healed > 0) {
      const adjusted = Math.floor(breeze.healed * healMult);
      actor.hp = Math.min(actor.maxHp, actor.hp + adjusted);
      recordImpact(state, actorSide, 'Leggera Brezza Amichevole', { healing: adjusted });
      pushEvent(state, events, {
        window: 'onTurnStart',
        type: 'passive-trigger',
        actor: actorSide,
        amount: adjusted,
        label: `Leggera Brezza Amichevole · +${adjusted} HP`,
      });
    }
  }

  if (actor.roster) {
    actor.roster = beginRosterPlayerTurn(actor.roster);
  }

  if (actor.active?.status) {
    const st = actor.active.status;
    if (st.bleed || st.burn || st.armorBreak || st.atkBuff || st.stunned) {
      const statusRes = resolveTurnStartStatus(st, actor.hp);
      if (statusRes.dotDamage > 0) {
        actor.hp = statusRes.hpAfter;
        pushEvent(state, events, {
          window: 'onTurnStart',
          type: 'status-tick',
          actor: targetSide,
          target: actorSide,
          amount: statusRes.dotDamage,
          label: statusRes.callouts.filter((c) => !c.includes('STORDITO')).join(' · ') || `Danni nel tempo · −${statusRes.dotDamage} HP`,
        });
        if (tryTagInOrFinish(state, events)) {
          return { state, events, guarded: false };
        }
      }
      if (statusRes.stunned) {
        actor.guarding = false;
        actor.guardCooldown = tickGuardCooldown(actor.guardCooldown);
        tickSkillCooldown(actor.active);
        if (actorSide === 'enemy') state.enemyTelegraph = false;
        pushEvent(state, events, {
          window: 'onTurnStart',
          type: 'status-tick',
          actor: actorSide,
          label: `⚡ ${actor.name} è stordito e salta il turno!`,
        });
        state.activeSide = targetSide;
        state.actionsRemaining = 1;
        state.turn += 1;
        return { state, events, guarded: false };
      }
    }
  }

  const opponentWasGuarding = target.guarding;
  if (opponentWasGuarding) {
    target.guarding = false;
  }

  actor.guarding = true;
  actor.guardCooldown = GUARD_COOLDOWN_TURNS;
  recordImpact(state, actorSide, 'Guardia', {});

  pushEvent(state, events, {
    window: 'onTurnStart',
    type: 'guard',
    actor: actorSide,
    label: opponentWasGuarding
      ? `🛡️ ${actor.name} entra in Guardia! Anche ${target.name} era in difesa: nessuno contrattacca.`
      : `🛡️ ${actor.name} entra in Guardia (−50% danni + contrattacco)`,
  });

  if (actor.active) {
    addEnergy(actor.active, ENERGY_ON_GUARD);
    tickSkillCooldown(actor.active);
  }
  if (actor.antonio) actor.antonio = endAntonioTurn(actor.antonio);
  state.activeSide = targetSide;
  state.actionsRemaining = 1;
  state.turn += 1;

  return { state, events, guarded: true };
}

/**
 * Esegue la Skill Firma (ricarica a turni) o la mossa Ultima (100 Energia) del combattente attivo.
 * Rispetta Guardia nemica, Scudo, Status, Passive di risposta e genera eventi VFX/Cut-In.
 */
export function stepCombatSkill(
  prev: CombatEngineState,
  kind: 'signature' | 'ultimate',
): {
  state: CombatEngineState;
  events: CombatEvent[];
  executed: boolean;
} {
  const state: CombatEngineState = structuredClone(prev);
  const events: CombatEvent[] = [];
  if (state.over) return { state, events, executed: false };

  const rng: Rng = () => nextRandom(state);
  const actorSide = state.activeSide;
  const targetSide: Side = actorSide === 'player' ? 'enemy' : 'player';
  const actor = actorSide === 'player' ? state.player : state.enemy;
  const target = targetSide === 'player' ? state.player : state.enemy;

  if (actor.hp <= 0 || !actor.active) return { state, events, executed: false };
  if (kind === 'signature' && !canUseSignatureSkill(actor.active)) {
    return { state, events, executed: false };
  }
  if (kind === 'ultimate' && !canUseUltimate(actor.active)) {
    return { state, events, executed: false };
  }

  const kit = characterSkillKit(actor.name);
  const move = kind === 'ultimate' ? kit.ultimate : kit.signature;

  const { healMult, sudden } = resolveTurnEnvironment(
    state.terrain,
    domainOverrideFor(state),
    state.turn,
  );

  // Tick status di inizio turno sul caster
  if (actor.active.status) {
    const st = actor.active.status;
    if (st.bleed || st.burn || st.armorBreak || st.atkBuff || st.stunned) {
      const statusRes = resolveTurnStartStatus(st, actor.hp);
      if (statusRes.dotDamage > 0) {
        actor.hp = statusRes.hpAfter;
        pushEvent(state, events, {
          window: 'onTurnStart',
          type: 'status-tick',
          actor: targetSide,
          target: actorSide,
          amount: statusRes.dotDamage,
          label: statusRes.callouts.filter((c) => !c.includes('STORDITO')).join(' · ') || `Danni nel tempo · −${statusRes.dotDamage} HP`,
        });
        if (tryTagInOrFinish(state, events)) {
          return { state, events, executed: true };
        }
      }
      if (statusRes.stunned) {
        actor.guarding = false;
        actor.guardCooldown = tickGuardCooldown(actor.guardCooldown);
        tickSkillCooldown(actor.active);
        pushEvent(state, events, {
          window: 'onTurnStart',
          type: 'status-tick',
          actor: actorSide,
          label: `⚡ ${actor.name} è stordito e salta il turno!`,
        });
        state.activeSide = targetSide;
        state.actionsRemaining = 1;
        state.turn += 1;
        return { state, events, executed: true };
      }
    }
  }

  // Consuma risorsa / imposta ricarica
  if (kind === 'ultimate') {
    actor.active.energy = Math.max(0, actor.active.energy - MAX_ENERGY);
    tickSkillCooldown(actor.active);
  } else {
    actor.active.skillCooldown = move.cooldown;
    addEnergy(actor.active, move.energyGain ?? ENERGY_ON_SKILL);
  }

  actor.guarding = false;
  const actorStats = effectiveStats(actor, target, true);
  const targetStats = effectiveStats(target, actor, false);
  const res = resolveActiveMoveExecution({
    move,
    casterStats: actorStats,
    targetStats,
    casterMaxHp: actor.maxHp,
    targetMaxHp: target.maxHp,
    casterStatus: actor.active.status,
    targetStatus: target.active.status,
    critChance: actorStats.critChance,
    damageBonusMult: sudden.active ? sudden.damageMultiplier : 1,
    rng,
  });

  let dmg = res.totalDamage;
  const targetWasGuarding = target.guarding;
  target.guarding = false;
  if (targetWasGuarding && dmg > 0) {
    const guarded = computeGuardedDamage(dmg);
    dmg = guarded.dmg;
    pushEvent(state, events, {
      window: 'onBeforeIncomingDamage',
      type: 'guard',
      actor: targetSide,
      target: actorSide,
      amount: guarded.mitigated,
      label: `🛡️ Guardia di ${target.name} · −${guarded.mitigated} danni (−50%)`,
    });
  }

  if (dmg > 0) {
    target.hp = Math.max(0, target.hp - dmg);
    target.hitsTaken += 1;
    addEnergy(target.active, ENERGY_ON_HIT_TAKEN);
  }
  actor.attacksMade += 1;

  if (res.healAmount > 0) {
    applyHeal(state, actor, res.healAmount, healMult, move.name, events, 'onAfterHit');
  }

  if (res.appliedStun && targetSide === 'enemy') {
    state.enemyTelegraph = false;
  }

  const scaledHitDamages = (() => {
    if (res.hitDamages.length === 0) return [];
    if (!targetWasGuarding || res.totalDamage <= 0 || dmg === res.totalDamage) {
      return [...res.hitDamages];
    }
    const ratio = dmg / res.totalDamage;
    const scaled = res.hitDamages.map((h) => Math.max(1, Math.round(h * ratio)));
    const diff = dmg - scaled.reduce((a, b) => a + b, 0);
    if (scaled.length > 0 && diff !== 0) {
      scaled[scaled.length - 1] = Math.max(0, scaled[scaled.length - 1] + diff);
    }
    return scaled;
  })();

  pushEvent(state, events, {
    window: 'onAfterHit',
    type: kind === 'ultimate' ? 'ultimate' : 'skill',
    actor: actorSide,
    target: targetSide,
    amount: dmg,
    critical: res.isCrit,
    vfx: res.vfx,
    accentColor: res.accentColor,
    hits: move.hits ?? 1,
    moveName: move.name,
    moveIcon: move.icon,
    callout: res.callouts.length > 0 ? res.callouts.join(' · ') : undefined,
    hitDamages: scaledHitDamages.length > 0 ? scaledHitDamages : undefined,
    label: `${move.icon} ${move.name}${dmg > 0 ? ` · ${dmg} danni` : ''}${res.callouts.length ? ` · ${res.callouts.join(' · ')}` : ''}`,
  });

  // Contrattacco se il bersaglio era in Guardia ed è vivo e non stordito
  if (targetWasGuarding && target.hp > 0 && !res.appliedStun) {
    const counterDmg = computeGuardCounterDamage(targetStats.attack, actorStats.defense);
    const shielded = absorbWithShield(actor.active.status, counterDmg);
    if (shielded.remainingDmg > 0) {
      actor.hp = Math.max(0, actor.hp - shielded.remainingDmg);
    }
    pushEvent(state, events, {
      window: 'onAfterDamaged',
      type: 'counter',
      actor: targetSide,
      target: actorSide,
      amount: shielded.remainingDmg,
      label: `⚡ Contrattacco di ${target.name} · ${shielded.remainingDmg} danni!`,
    });
  }

  if (tryTagInOrFinish(state, events)) {
    return { state, events, executed: true };
  }

  actor.guardCooldown = tickGuardCooldown(actor.guardCooldown);
  if (actor.antonio) actor.antonio = endAntonioTurn(actor.antonio);
  state.activeSide = targetSide;
  state.actionsRemaining = 1;
  state.turn += 1;
  return { state, events, executed: true };
}

/** Alias esplicito per esecuzione mossa attiva (Skill Firma / Ultima). */
export const stepCombatActiveMove = stepCombatSkill;

/**
 * Cambia volontariamente il combattente attivo con un Amico vivo in panchina durante il proprio turno.
 * Preserva HP residui e stato delle passive dell'Amico uscente e consuma il turno passando all'avversario.
 */
export function stepCombatSwitch(
  prev: CombatEngineState,
  benchIndex: number,
): {
  state: CombatEngineState;
  events: CombatEvent[];
  switched: boolean;
} {
  const state: CombatEngineState = structuredClone(prev);
  const events: CombatEvent[] = [];
  if (state.over) return { state, events, switched: false };

  const actorSide = state.activeSide;
  const targetSide: Side = actorSide === 'player' ? 'enemy' : 'player';
  const bench = actorSide === 'player' ? [...state.playerBench] : [...state.enemyBench];
  const benchStates =
    actorSide === 'player'
      ? [...(state.playerBenchStates ?? bench.map(() => null))]
      : [...(state.enemyBenchStates ?? bench.map(() => null))];

  if (!Number.isInteger(benchIndex) || benchIndex < 0 || benchIndex >= bench.length) {
    return { state, events, switched: false };
  }
  const outgoing = actorSide === 'player' ? state.player : state.enemy;
  const opponent = targetSide === 'player' ? state.player : state.enemy;
  if (outgoing.hp <= 0) {
    return { state, events, switched: false };
  }

  outgoing.guarding = false;
  outgoing.guardCooldown = tickGuardCooldown(outgoing.guardCooldown);
  opponent.guarding = false;

  const incomingSpec = bench[benchIndex];
  const savedIncoming = benchStates[benchIndex];
  const incoming = savedIncoming && savedIncoming.hp > 0 ? savedIncoming : createFighter(actorSide, incomingSpec);
  const outgoingSpec: FighterSpec = {
    name: outgoing.name,
    stats: { ...outgoing.baseStats },
    synergies: [...outgoing.synergies],
    enemyPassives: [...outgoing.enemyPassives],
  };
  bench[benchIndex] = outgoingSpec;
  benchStates[benchIndex] = outgoing;

  if (actorSide === 'player') {
    state.player = incoming;
    state.playerBench = bench;
    state.playerBenchStates = benchStates;
    state.playerTagIns += 1;
  } else {
    state.enemy = incoming;
    state.enemyBench = bench;
    state.enemyBenchStates = benchStates;
    state.enemyTagIns += 1;
  }

  pushEvent(state, events, {
    window: 'onTurnStart',
    type: 'tag-in',
    actor: actorSide,
    label: `Cambio Amico! ${outgoing.name} lascia il posto a ${incoming.name}!`,
  });

  if (outgoing.antonio) outgoing.antonio = endAntonioTurn(outgoing.antonio);
  state.activeSide = targetSide;
  state.actionsRemaining = 1;
  state.turn += 1;

  return { state, events, switched: true };
}

/** Esegue uno scontro completo in modo deterministico fino alla conclusione (garantito senza stalli grazie a Stretta Finale). */
export function runFullCombat(options: CreateCombatOptions, maxTurns = 200): {
  state: CombatEngineState;
  events: CombatEvent[];
} {
  let { state, events } = createCombatEngine(options);
  const allEvents = [...events];
  let steps = 0;
  while (!state.over && steps < maxTurns) {
    const step = stepCombatTurn(state);
    state = step.state;
    allEvents.push(...step.events);
    steps += 1;
  }
  return { state, events: allEvents };
}
