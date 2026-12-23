'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import GodotBattleView from './GodotBattleView';
const TrainingSandboxPanel = dynamic(() => import('./TrainingSandboxPanel'), { ssr: false });
import { GODOT_ACTION_MS, GODOT_TRAINING_DUMMY, godotAttackContact, godotResultDelay, hasGodotCharacterSprites, PauseReasons, recordGodotOutcome, selectGodotSnapshot, supportsGodotBattle, type GodotAnimationArchetype, type GodotCardRank, type GodotCombatElement, type GodotMoveSlot, type LiveAttackPassive, type LiveCue, type LiveBattleInput } from '@/lib/godot-battle';
import { resolveSpecialPresentation } from '@/lib/special-cutscenes';
import { BattleTimeline } from '@/lib/battle-timeline';
import { createUgoPassives, ugoStats, ugoCritChance, beginUgoTurn, rollUgoDie, recordUgoHit, recoverUgoDamage, useUltima, canAutoUltimaFinisher, markUgoAction, ugoPhase, ugoTurns, isUgoDomain, isUgoJackpot, isUgoRest } from '@/lib/game/ugo-cesarini-passives';
import { createUgoAudio } from '@/lib/ugo-audio';
import { UGO_DICE_MS, UGO_DOMAIN_MS, UGO_DOMAIN_WORDS, type UgoVisualEvent, type UgoVisualKind } from '@/lib/ugo-fx';
const UgoFeverCanvas = dynamic(() => import('./UgoFeverCanvas'), { ssr: false });
import { UgoHakariAura, UgoJackpotAtmosphere, UgoJackpotBanner } from './UgoHakariPresentation';
const UgoPassivesHUD = dynamic(() => import('./UgoPassivesHUD'), { ssr: false });
const UgoCardBadges = dynamic(() => import('./UgoPassivesHUD').then((m) => m.UgoCardBadges), { ssr: false });
import './redesign/ugo.css';
import './redesign/ugo-hud.css';
import './redesign/ugo-hakari.css';
import { useEffect, useId, useMemo, useReducer, useRef, useState } from 'react';
import { useGame } from './GameProvider';
import BattleRewards from './BattleRewards';
import BattleCommands from './BattleCommands';
import BattleCardTray from './BattleCardTray';
import { ElementSigil } from './redesign/ElementSigil';
import PassiveCombatFeedback, {type PassiveFeedbackEvent, type PassiveFeedbackKind} from './PassiveCombatFeedback';
import { BattleScenery } from './BattleScenery';
import SafeImg from './SafeImg';
import CatalogFrame from './redesign/CatalogFrame';
import { Glyph } from './redesign/RisonanzaUI';
import { CardAura } from './redesign/CardAura';
import { rarityPresentation } from '@/lib/rarity-presentation';
import './redesign/combat.css';
import './redesign/combat-immersive.css';
import './redesign/michele.css';
import './redesign/passives.css';
import './redesign/battle-prep.css';
import { actionReady, damageRange, skillPreview, formatCombatStat } from './redesign/combat-presentation';
import { imageUrl } from '@/lib/assets';
import { CARDS, findCard } from '@/lib/data/cards';
import { isOwned, ownedCards } from '@/lib/game/collection';
import type { Enemy } from '@/lib/data/enemies';
import { SKILLS, type SkillDef } from '@/lib/data/skills';
import { battleSkillKeys, passiveOnlyCombat } from '@/lib/game/combat-mode';
import { ROSTER_PASSIVES } from '@/lib/data/roster-passives';
import {createRosterPassives,beginRosterPlayerTurn,isMarcoIraReady,isMarcoRageActive,MARCO_IRA_IMPACT_MS,MARCO_IRA_MS,rosterStats,rosterAttackDamage,rosterIncomingDamage,resolveRosterAttack,resolveRosterResponse,resolveRosterTurnEnd,type RosterEvent} from '@/lib/game/roster-passives';
import {
  computeTrainingDummyDamage,
  DEFAULT_TRAINING_SANDBOX_CONFIG,
  isFixedTrainingDamage,
  type TrainingDamagePreset,
  type TrainingSandboxConfig,
} from '@/lib/game/training-sandbox';
import { createCombatSfx, type CombatSfxEngine } from '@/lib/audio/combat-sfx';
import { getAudioPrefs, setAudioPrefs, subscribeAudioPrefs } from '@/lib/audio/audio-prefs';
import { duckGlobalMusic, setMusicSceneOverride } from '@/lib/audio/music-engine';
import SpecialMoveCutIn, { type SpecialCutInState } from './combat/SpecialMoveCutIn';
import { BOSS_CHANCE, BATTLE_ZONES, TRAINING_ZONE, type Zone } from '@/lib/data/zones';
import { encounterRewards } from '@/lib/game/battle-rewards';
import { createSceneAudio } from '@/lib/scene-audio';
import { COMBAT_SOUNDS } from '@/lib/game-sounds';
import type { Stats } from '@/lib/game/stats';
import { resolveShieldedHit, shieldDefense, type ShieldEffect } from '@/lib/game/shield';
import { createAntonioPassives, antonioStats, consumePopolano, checkCanineActivation, completeCanineActivation, beginAntonioTurn, endAntonioTurn, applyCanineBleed, resolveCanineBleed, canineEnemyAttack, clearAntonioEffects, ANTONIO_IMAGE, CANINE_TRANSFORMATION_MS } from '@/lib/game/antonio-passives';
import { CanineActivation, CanineAura, AntonioPassivesProgress, CanineBleedStatus } from './AntonioReinforcements';
import './redesign/antonio.css';
import { createStepanCesariniPassives, resolveStepanAttack, resolveRimpatriata } from '@/lib/game/stepan-cesarini-passives';
import { resolvePlayerAction } from '@/lib/game/player-actions';
import { createMicheleBrunoPassives, recordDuoAction, duoStats, queueBreeze, consumeBreeze, clearDuoPassives } from '@/lib/game/michele-bruno-passives';
import { createMichelePassives, passiveStats, resolveMicheleAttack, resolveMicheleResponse, completeMicheleTransformation, TRANSFORMATION_MS, SSJ3_IMAGE } from '@/lib/game/michele-passives';
import { createTransformationAudio, type TransformationAudio } from '@/lib/transformation-audio';
import CharacterPassivesPanel, { DuoPassivesProgress, StepanPassivesProgress } from './CharacterPassivesPanel';
import MicheleTransformation from './MicheleTransformation';
import MicheleKiAura from './MicheleKiAura';
import {
  calcDamage,
  nextZone,
  pickEnemy,
  playerBattleStats,
  resolveBattleCardName,
  resolveBattleZone,
  applyBattleOutcome,
  type VictoryResult,
} from '@/lib/game/battle';
import { getCardLevel } from '@/lib/game/card-mastery';
import { characterSkillKit, type SkillCardCategory, type SkillVfxKind } from '@/lib/data/character-skills';
import { ELEMENT_META, getCardElement, getEnemyElement } from '@/lib/data/elements';
import {
  buildPublicCardHandView,
  chooseAutoTurnActions,
  createCardCombatState,
  endActiveTurn,
  executeQueuedActionStep,
  mergeCardsNow,
  queueCardAction,
  switchActiveFighter,
  syncCardCombatFromExternal,
  triggerTagAssist,
  unqueueActionAt,
  type CardCombatEvent,
  type CardCombatState,
  type CardFighterInit,
} from '@/lib/game/card-combat';
import {
  absorbWithShield,
  addEnergy,
  canUseSignatureSkill,
  canUseUltimate,
  compactStatusIcons,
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
} from '@/lib/game/active-combat';
import {
  AUTO_FARM_PRESETS,
  autoFarmNextDelayMs,
  autoFarmStopMessage,
  canUseAutoFarm,
  computeAutoFarmEfficiency,
  createAutoFarmSession,
  DEFAULT_AUTO_FARM_CONFIG,
  loadAutoFarmConfig,
  recordAutoFarmBattle,
  saveAutoFarmConfig,
  stopAutoFarmSession,
  type AutoFarmBattleReport,
  type AutoFarmConfig,
  type AutoFarmSession,
  type AutoFarmStopReason,
  type AutoFarmZoneEfficiency,
} from '@/lib/game/auto-farm';
import { equippedSynergies } from '@/lib/game/equipment';
import { enemyIntentForTurn, enemyPassivesFor } from '@/lib/data/enemy-passives';
import { applyTonicToStats, createTonicState, findTonic, type TonicId } from '@/lib/game/tonics';
import { appendBattleArchive, loadBattleArchive, type BattleArchiveEntry } from '@/lib/game/battle-archive';
import {
  buildGhostEnemyPips,
  createGhostCharPassives,
  ghostCritChance,
  ghostEffectiveStats,
  resolveGhostAttackPassives,
  resolveGhostIncomingResponse,
  resolveGhostPostAttack,
  resolveGhostTurnStart,
  type GhostCue,
} from '@/lib/game/ghost-passives';
import { terrainForZone } from '@/lib/game/arena-rules';
import { dailyChallengeForDay, isoDayFromTimestamp, scoreDailyChallenge } from '@/lib/game/daily-challenge';
import { ghostEncounterForDeck, normalizePvpStats, PVP_COST_CAP, type GhostFighterEnemy, type GhostPvpDeck } from '@/lib/game/pvp-rules';
import { DEFAULT_COST_CAP, validateSquad } from '@/lib/game/squad';
import { playAscendingPassiveChime, staggerDelayMs, type PassivePopItem } from '@/lib/game/passive-queue';
import {
  computeTurnStartHeals,
  resolveIncomingMitigation,
  resolveOffensiveMultipliers,
  resolvePostDamageEffects,
  resolvePreDamageStats,
  resolveTurnEnvironment,
  type PassiveImpactEntry,
} from '@/lib/game/engine';
import {
  applyTelegraphMultiplier,
  canUseGuard,
  computeGuardCounterDamage,
  computeGuardedDamage,
  evaluateBossTelegraph,
  GUARD_COOLDOWN_TURNS,
  tickGuardCooldown,
} from '@/lib/game/tactical';
const BattleScouting = dynamic(() => import('./BattleScouting'), { ssr: false });
import BattleIntroOverlay from './BattleIntroOverlay';

interface Props {
  cardName?: string;
  zoneId?: string;
  mode?: 'daily' | 'ghost';
  ghostDeckId?: string;
}

const SKIP_SCOUTING_KEY = 'cga-skip-scouting';

function readSkipScouting(): boolean {
  try {
    return typeof window !== 'undefined' && window.sessionStorage.getItem(SKIP_SCOUTING_KEY) === '1';
  } catch {
    return false;
  }
}

function writeSkipScouting(value: boolean) {
  try {
    if (typeof window !== 'undefined') {
      if (value) window.sessionStorage.setItem(SKIP_SCOUTING_KEY, '1');
      else window.sessionStorage.removeItem(SKIP_SCOUTING_KEY);
    }
  } catch {
    // sessionStorage può essere indisponibile in contesti privati o SSR
  }
}

/** Il nemico si sceglie a caso solo sul client, dopo il mount, per non rompere l'hydration. */
export default function Battle({ cardName, zoneId, mode, ghostDeckId }: Props) {
  const game = useGame();
  const router = useRouter();
  const resolvedName = resolveBattleCardName(cardName, game.collection);
  const card = findCard(resolvedName);
  const name = card?.name ?? resolvedName;
  const owned = !!card && isOwned(game.collection, card.name);
  const dailyMode = mode === 'daily';
  const ghostMode = mode === 'ghost';
  const [todayIso, setTodayIso] = useState<string | null>(null);
  useEffect(() => {
    setTodayIso(isoDayFromTimestamp(Date.now()));
  }, []);
  const dailySpec = useMemo(
    () => (dailyMode && todayIso ? dailyChallengeForDay(todayIso) : null),
    [dailyMode, todayIso],
  );
  const [selectedGhostId, setSelectedGhostId] = useState<string>(ghostDeckId ?? 'ghost-starter');
  const ghostEncounter = ghostMode ? ghostEncounterForDeck(selectedGhostId) : null;
  const resolvedZone = dailySpec
    ? { zone: dailySpec.zone, allowed: true }
    : ghostMode
      ? { zone: TRAINING_ZONE, allowed: true }
      : resolveBattleZone(zoneId, game.save.level);
  const { zone, allowed } = resolvedZone;
  const isTrainingZone = !dailyMode && !ghostMode && zone.id === TRAINING_ZONE.id;
  const canFight = owned || (isTrainingZone && !!card);
  const [round, setRound] = useState(0);
  const [scouting, setScouting] = useState(false);
  const [skipScouting, setSkipScoutingState] = useState(false);
  const skipScoutingRef = useRef(false);
  const nextScoutingOverride = useRef<boolean | null>(null);
  const [tonic, setTonic] = useState<TonicId>('none');
  const [costCapEnabled, setCostCapEnabled] = useState(true);
  const [battleIntro, setBattleIntro] = useState(false);
  const [battleSpeed, setBattleSpeed] = useState<1 | 2>(1);
  const [autoFarmConfig, setAutoFarmConfig] = useState<AutoFarmConfig>(DEFAULT_AUTO_FARM_CONFIG);
  const [autoFarmSession, setAutoFarmSession] = useState<AutoFarmSession | null>(null);
  const autoFarmSessionRef = useRef<AutoFarmSession | null>(null);
  autoFarmSessionRef.current = autoFarmSession;
  const autoFarmEligible = canUseAutoFarm(zone.id, { dailyMode, ghostMode });
  const autoFarmEfficiency = computeAutoFarmEfficiency(game.save.level, zone.id);
  const [squadNames, setSquadNames] = useState<string[]>([name]);
  const squadHydrated = useRef(false);
  const squadNamesRef = useRef<string[]>([name]);
  squadNamesRef.current = squadNames;
  const [transformationSound, setTransformationSound] = useState(() => {
    const prefs = getAudioPrefs();
    return { volume: prefs.sfxVolume, muted: prefs.masterMuted };
  });
  const key = `${name}|${zone.id}|${dailyMode ? `daily:${dailySpec?.day ?? 'pending'}` : ghostMode ? `ghost:${selectedGhostId}` : 'std'}|${round}`;
  const [picked, setPicked] = useState<{ key: string; enemy: Enemy; enemyReserves?: GhostFighterEnemy[] } | null>(null);

  useEffect(() => {
    const syncPrefs = () => {
      const prefs = getAudioPrefs();
      setTransformationSound((prev) =>
        prev.volume === prefs.sfxVolume && prev.muted === prefs.masterMuted
          ? prev
          : { volume: prefs.sfxVolume, muted: prefs.masterMuted },
      );
    };
    syncPrefs();
    return subscribeAudioPrefs(syncPrefs);
  }, []);

  useEffect(() => {
    if (scouting || !picked || picked.key !== key) {
      setMusicSceneOverride('battle-tension', 0);
    }
  }, [scouting, picked, key]);

  useEffect(() => () => {
    setMusicSceneOverride(null);
  }, []);

  useEffect(() => {
    const saved = readSkipScouting();
    skipScoutingRef.current = saved;
    setSkipScoutingState(saved);
    setAutoFarmConfig(loadAutoFarmConfig());
  }, []);

  useEffect(() => {
    setAutoFarmSession(null);
  }, [zone.id, name, dailyMode, ghostMode]);

  function updateAutoFarmConfig(next: AutoFarmConfig) {
    setAutoFarmConfig(next);
    saveAutoFarmConfig(next);
    setAutoFarmSession((prev) => (prev && prev.active ? { ...prev, config: { ...next } } : prev));
  }

  function startAutoFarm(configOverride?: AutoFarmConfig) {
    if (!autoFarmEligible) return;
    const cfg = configOverride ?? autoFarmConfig;
    const session = createAutoFarmSession(cfg, Date.now());
    autoFarmSessionRef.current = session;
    setAutoFarmSession(session);
    setTonic('none');
    setBattleSpeed(cfg.speed);
    setBattleIntro(false);
    setScouting(false);
  }

  function stopAutoFarm(reason: AutoFarmStopReason = 'manual') {
    setAutoFarmSession((prev) => {
      if (!prev || !prev.active) return prev;
      const stopped = stopAutoFarmSession(prev, reason);
      autoFarmSessionRef.current = stopped;
      return stopped;
    });
  }

  function handleAutoFarmBattleComplete(report: AutoFarmBattleReport): {
    continueAutoFarm: boolean;
    session: AutoFarmSession | null;
  } {
    const current = autoFarmSessionRef.current;
    if (!current || !current.active) return { continueAutoFarm: false, session: current };
    const next = recordAutoFarmBattle(current, report);
    autoFarmSessionRef.current = next;
    setAutoFarmSession(next);
    return { continueAutoFarm: next.active, session: next };
  }

  function handleAutoNextRound() {
    nextScoutingOverride.current = false;
    setTonic('none');
    setBattleIntro(false);
    setPicked(null);
    setRound((r) => r + 1);
  }

  useEffect(() => {
    if (ghostDeckId) setSelectedGhostId(ghostDeckId);
  }, [ghostDeckId]);

  function setSkipScouting(next: boolean) {
    skipScoutingRef.current = next;
    setSkipScoutingState(next);
    writeSkipScouting(next);
  }

  function handleChangeSquad(next: string[]) {
    squadNamesRef.current = next;
    setSquadNames(next);
    game.setSquad?.(next);
  }

  useEffect(() => {
    setSquadNames((prev) => {
      const source = !squadHydrated.current && game.ready && Array.isArray(game.squad) && game.squad.length > 0
        ? game.squad
        : prev;
      if (game.ready) squadHydrated.current = true;
      const rest = source.filter((n) => n !== name && isOwned(game.collection, n)).slice(0, 2);
      const next = [name, ...rest];
      squadNamesRef.current = next;
      return next;
    });
  }, [name, game.collection, game.ready, game.squad]);

  useEffect(() => {
    if (!game.ready || !canFight || !allowed || (dailyMode && !dailySpec)) {
      setPicked(null);
      return;
    }
    if (ghostEncounter) {
      setPicked({
        key,
        enemy: { ...ghostEncounter.lead, stats: { ...ghostEncounter.lead.stats } },
        enemyReserves: ghostEncounter.reserves.map((r) => ({ ...r, stats: { ...r.stats } })),
      });
    } else {
      const nextEnemy = dailySpec ? { ...dailySpec.enemy, stats: { ...dailySpec.enemy.stats } } : pickEnemy(zone);
      setPicked({ key, enemy: nextEnemy });
    }
    const effectiveCap = ghostMode ? PVP_COST_CAP : dailyMode || costCapEnabled ? DEFAULT_COST_CAP : null;
    const savedSource = !squadHydrated.current && Array.isArray(game.squad) && game.squad.length > 0
      ? [name, ...game.squad.filter((n) => n !== name && isOwned(game.collection, n)).slice(0, 2)]
      : squadNamesRef.current;
    const squadValid = isTrainingZone ? true : validateSquad(savedSource, { collection: game.collection, costCap: effectiveCap }).ok;
    const override = nextScoutingOverride.current;
    nextScoutingOverride.current = null;
    if (!squadValid) {
      setScouting(true);
    } else if (override !== null) {
      setScouting(override);
    } else {
      const skip = skipScoutingRef.current || readSkipScouting();
      const shouldScout = ghostMode ? !skip : dailyMode ? true : zone.id !== TRAINING_ZONE.id && !skip;
      setScouting(shouldScout);
    }
  }, [key, zone, game.ready, owned, allowed, dailySpec, ghostMode, selectedGhostId]);

  if (!game.ready || (dailyMode && !dailySpec)) return <CatalogFrame activePath="/battle"><p role="status">Preparazione del combattimento…</p></CatalogFrame>;
  const ownedList = ownedCards(game.collection);
  if (!canFight) {
    if (ownedList.length === 0) {
      return (
        <CatalogFrame activePath="/battle">
          <section className="bp-empty-wrap" aria-labelledby="bp-empty-title">
            <article className="bp-notice-card">
              <div className="bp-notice-art">
                <SafeImg src="/images/hub/summon.webp" alt="" />
                <span className="bp-notice-pill">Altare della Risonanza</span>
              </div>
              <div className="bp-notice-body">
                <h1 id="bp-empty-title">Nessun Amico nel tuo salvataggio</h1>
                <p>
                  Non hai ancora nessun personaggio per combattere. Evoca il tuo primo Amico all’Altare della Risonanza per entrare in arena.
                </p>
                <div className="bp-notice-actions">
                  <Link href="/summon" className="rs-action bp-notice-cta">
                    <span>Vai alle Evocazioni</span>
                  </Link>
                  <Link href="/hub" className="bp-notice-secondary">
                    Torna all’Hub
                  </Link>
                </div>
              </div>
            </article>
          </section>
        </CatalogFrame>
      );
    }
    return (
      <CatalogFrame activePath="/battle">
        <section className="bp-empty-wrap" aria-labelledby="bp-locked-title">
          <article className="bp-notice-card">
            <div className="bp-notice-body">
              <h1 id="bp-locked-title">{card ? 'Carta non sbloccata' : 'Carta non disponibile'}</h1>
              <p>{card ? `Sblocca ${card.name} nelle evocazioni per usarla in combattimento.` : 'Questa carta non è presente nel catalogo.'}</p>
              <div className="bp-notice-actions">
                <Link
                  href={`/battle?card=${encodeURIComponent(ownedList[0].card.name)}&zone=${encodeURIComponent(zone.id)}`}
                  className="rs-action bp-notice-cta"
                >
                  <span>Combatti con {ownedList[0].card.name}</span>
                </Link>
                <Link href="/summon" className="bp-notice-secondary">Vai alle Evocazioni</Link>
                <Link href="/collection" className="bp-notice-secondary">Collezione</Link>
              </div>
            </div>
          </article>
        </section>
      </CatalogFrame>
    );
  }
  if (!allowed) return (
    <CatalogFrame activePath="/battle">
      <section className="bp-empty-wrap" aria-labelledby="bp-zone-title">
        <article className="bp-notice-card">
          <div className="bp-notice-body">
            <h1 id="bp-zone-title">Zona bloccata</h1>
            <p>Questa zona richiede il livello {zone.livelloMin}. Il tuo livello è {game.save.level}.</p>
            <div className="bp-notice-actions">
              <Link href={`/battle?card=${encodeURIComponent(name)}&zone=foresta`} className="rs-action bp-notice-cta">
                <span>Torna alla Foresta</span>
              </Link>
            </div>
          </div>
        </article>
      </section>
    </CatalogFrame>
  );
  if (!picked || picked.key !== key) return <CatalogFrame activePath="/battle"><p role="status">Preparazione del combattimento…</p></CatalogFrame>;
  if (scouting) {
    const isBoss = !ghostMode && (dailyMode || picked.enemy.nome === zone.boss);
    return (
      <CatalogFrame activePath="/battle">
        <BattleScouting
          cardName={name}
          zone={zone}
          enemy={picked.enemy}
          isBoss={isBoss}
          dailyMode={dailyMode}
          dailyTitle={dailySpec?.title}
          ghostMode={ghostMode}
          ghostDeck={ghostEncounter?.deck}
          onSelectGhostDeck={(deckId) => {
            nextScoutingOverride.current = true;
            setSelectedGhostId(deckId);
            setPicked(null);
            setRound((r) => r + 1);
          }}
          skipScouting={skipScouting}
          onToggleSkipScouting={setSkipScouting}
          selectedTonic={tonic}
          onSelectTonic={setTonic}
          squadNames={squadNames}
          costCapEnabled={costCapEnabled}
          onToggleCostCap={setCostCapEnabled}
          onChangeSquad={handleChangeSquad}
          onChangeCard={(nextCard) => {
            nextScoutingOverride.current = true;
            router.push(
              `/battle?card=${encodeURIComponent(nextCard)}${
                dailyMode ? '&mode=daily' : ghostMode ? `&mode=ghost&ghost=${encodeURIComponent(selectedGhostId)}` : `&zone=${encodeURIComponent(zone.id)}`
              }`,
            );
          }}
          onStartBattle={() => {
            if (!ghostMode && tonic !== 'none' && (game.items.potions ?? 0) >= 1) {
              game.updateItems((i) => ({ ...i, potions: Math.max(0, (i.potions ?? 0) - 1) }));
            } else if (tonic !== 'none') {
              setTonic('none');
            }
            setScouting(false);
            setBattleIntro(true);
          }}
          autoFarmEligible={autoFarmEligible}
          autoFarmConfig={autoFarmConfig}
          autoFarmEfficiency={autoFarmEfficiency}
          onChangeAutoFarmConfig={updateAutoFarmConfig}
          onStartAutoFarm={() => startAutoFarm()}
          onSwitchZone={(nextZoneId) => {
            router.push(`/battle?card=${encodeURIComponent(name)}&zone=${encodeURIComponent(nextZoneId)}`);
          }}
        />
      </CatalogFrame>
    );
  }
  const reserveNames = isTrainingZone ? [] : squadNames.filter((n) => n !== name);
  const activeCardLevel = isTrainingZone && !owned ? 1 : getCardLevel(game.collection, name);
  const playerStartStats = ghostMode
    ? normalizePvpStats(card!, activeCardLevel)
    : isTrainingZone && !owned
      ? playerBattleStats(card!, undefined, 1)
      : applyTonicToStats(playerBattleStats(card!, game.equipmentOwnership, activeCardLevel), tonic);
  const isBoss = !ghostMode && (dailyMode || picked.enemy.nome === zone.boss);
  return (
    <CatalogFrame activePath="/battle">
      {battleIntro && (
        <BattleIntroOverlay
          cardName={name}
          squadNames={squadNames}
          enemy={picked.enemy}
          isBoss={isBoss}
          zone={zone}
          tonicId={ghostMode ? 'none' : tonic}
          onComplete={() => setBattleIntro(false)}
        />
      )}
      <Fight
      key={key}
      name={name}
      player={playerStartStats}
      tonicId={ghostMode ? 'none' : tonic}
      reserves={reserveNames}
      dailySpec={dailySpec}
      ghostDeck={ghostEncounter?.deck ?? null}
      enemyReserves={picked.enemyReserves ?? []}
      zone={zone}
      enemy={picked.enemy}
      transformationSound={transformationSound}
      onTransformationSound={setTransformationSound}
      onQuickRetry={() => {
        nextScoutingOverride.current = false;
        setTonic('none');
        setPicked(null);
        setRound((r) => r + 1);
      }}
      onRetryWithScouting={() => {
        nextScoutingOverride.current = zone.id !== TRAINING_ZONE.id || ghostMode || dailyMode;
        setTonic('none');
        setPicked(null);
        setRound((r) => r + 1);
      }}
      initialSpeed={battleSpeed}
      onSpeedChange={setBattleSpeed}
      autoFarmEligible={autoFarmEligible}
      autoFarmConfig={autoFarmConfig}
      autoFarmEfficiency={autoFarmEfficiency}
      autoFarmSession={autoFarmSession}
      onStartAutoFarm={() => startAutoFarm()}
      onStopAutoFarm={() => stopAutoFarm('manual')}
      onUpdateAutoFarmConfig={updateAutoFarmConfig}
      onAutoFarmBattleComplete={handleAutoFarmBattleComplete}
      onAutoNextRound={handleAutoNextRound}
    /></CatalogFrame>
  );
}

interface FightProps {
  name: string;
  player: ReturnType<typeof playerBattleStats>;
  tonicId: TonicId;
  reserves: readonly string[];
  dailySpec: ReturnType<typeof dailyChallengeForDay> | null;
  ghostDeck: GhostPvpDeck | null;
  enemyReserves: readonly GhostFighterEnemy[];
  zone: Zone;
  enemy: Enemy;
  onQuickRetry: () => void;
  onRetryWithScouting: () => void;
  transformationSound: { volume: number; muted: boolean };
  onTransformationSound: (settings: { volume: number; muted: boolean }) => void;
  initialSpeed: 1 | 2;
  onSpeedChange: (speed: 1 | 2) => void;
  autoFarmEligible: boolean;
  autoFarmConfig: AutoFarmConfig;
  autoFarmEfficiency: AutoFarmZoneEfficiency;
  autoFarmSession: AutoFarmSession | null;
  onStartAutoFarm: () => void;
  onStopAutoFarm: () => void;
  onUpdateAutoFarmConfig: (next: AutoFarmConfig) => void;
  onAutoFarmBattleComplete: (report: AutoFarmBattleReport) => {
    continueAutoFarm: boolean;
    session: AutoFarmSession | null;
  };
  onAutoNextRound: () => void;
}

interface LogEntry { id: number; text: string }
interface Popup { id: number; side: 'player' | 'enemy'; text: string; tone: 'normal' | 'crit' | 'heal' | 'confusion' | 'bleed' }
interface Outcome {
  training?: boolean;
  daily?: boolean;
  dailyScore?: number;
  ghost?: { deckTitle: string; rating: number; rewardFragments: number; rewardDust: number };
  victory: boolean;
  result?: VictoryResult;
  next: Zone | null;
  impact?: PassiveImpactEntry[];
  autoFarmSummary?: AutoFarmSession | null;
}

function createEnemyCharPassives(enemyName: string, enabled: boolean) {
  return createGhostCharPassives(enemyName, enabled);
}

function randomSkillKeys(): string[] {
  return Object.keys(SKILLS).sort(() => Math.random() - 0.5).slice(0, 2);
}

function Fight({
  name: initialName,
  player: initialPlayer,
  tonicId,
  reserves,
  dailySpec,
  ghostDeck,
  enemyReserves,
  zone,
  enemy: initialEnemy,
  onQuickRetry,
  onRetryWithScouting,
  transformationSound,
  onTransformationSound,
  initialSpeed,
  onSpeedChange,
  autoFarmEligible,
  autoFarmConfig,
  autoFarmEfficiency,
  autoFarmSession,
  onStartAutoFarm,
  onStopAutoFarm,
  onUpdateAutoFarmConfig,
  onAutoFarmBattleComplete,
  onAutoNextRound,
}: FightProps) {
  const game = useGame();
  const router = useRouter();
  const ghostMode = !!ghostDeck;
  const [activeFighter, setActiveFighter] = useState(() => ({ name: initialName, stats: initialPlayer }));
  const [activeEnemy, setActiveEnemy] = useState<Enemy>(() => initialEnemy);
  const [hudModalOpen, setHudModalOpen] = useState(false);
  const hudDialogRef = useRef<HTMLDialogElement>(null);
  const name = activeFighter.name;
  const player = activeFighter.stats;
  const enemy = activeEnemy;
  const training = !ghostMode && zone.id === TRAINING_ZONE.id;
  const rewards = encounterRewards(zone, enemy);
  const secretWeight = (zone.rewards?.rarities.find(r => r.rarity === 'segreto')?.weight ?? 0) / 100;
  const passiveOnly = ghostMode || passiveOnlyCombat(name);
  const [skillKeys] = useState<readonly string[]>(() => (ghostMode ? [] : battleSkillKeys(name, randomSkillKeys)));
  const liveSession = useId();
  const [liveActive,setLiveActive] = useState(false);
  const liveActiveRef = useRef(false);
  const pauseReasons = useRef(new PauseReasons());
  const liveCues = useRef<LiveCue[]>([]);
  const [speed, setSpeed] = useState<1 | 2>(initialSpeed);
  const speedRef = useRef<1 | 2>(initialSpeed);
  const autoFarmActive = !!autoFarmSession?.active;
  const autoFarmActiveRef = useRef(autoFarmActive);
  autoFarmActiveRef.current = autoFarmActive;
  const [autoBattle, setAutoBattle] = useState(autoFarmActive);
  const [trainingConfig, setTrainingConfig] = useState<TrainingSandboxConfig>(DEFAULT_TRAINING_SANDBOX_CONFIG);
  const trainingConfigRef = useRef<TrainingSandboxConfig>(DEFAULT_TRAINING_SANDBOX_CONFIG);
  trainingConfigRef.current = trainingConfig;
  const [autoNextStatus, setAutoNextStatus] = useState<{
    victory: boolean;
    xpGain: number;
    ffGain: number;
    dropName?: string;
    potion: boolean;
    delayMs: number;
  } | null>(null);
  const autoNextTimerRef = useRef<number | null>(null);
  const pendingAutoOutcomeRef = useRef<Outcome | null>(null);
  const [passiveQueue, setPassiveQueue] = useState<PassivePopItem[]>([]);
  const [kick, setKick] = useState<'left' | 'right' | null>(null);
  const [archive, setArchive] = useState<BattleArchiveEntry[]>(() => loadBattleArchive());
  const [renderVersion, render] = useReducer((n: number) => n + 1, 0);
  const zoneTerrain = terrainForZone(ghostMode ? TRAINING_ZONE.id : zone.id);
  const enemyPassives = ghostMode ? [] : enemyPassivesFor(enemy.nome);
  const synergiesRef = useRef(ghostMode ? [] : equippedSynergies(initialName, game.equipmentOwnership));
  const reservesRef = useRef<string[]>([...reserves]);
  const benchStatesRef = useRef<Array<{
    name: string;
    stats: ReturnType<typeof playerBattleStats>;
    hp: number;
    attacks: number;
    hitsTaken: number;
    guardCooldown: number;
    active: ActiveSkillRuntime;
    passives: ReturnType<typeof createMichelePassives>;
    duo: ReturnType<typeof createMicheleBrunoPassives>;
    stepan: ReturnType<typeof createStepanCesariniPassives>;
    antonio: ReturnType<typeof createAntonioPassives>;
    ugo: ReturnType<typeof createUgoPassives>;
    roster: ReturnType<typeof createRosterPassives>;
  } | null>>(reserves.map(() => null));
  const [switchPickerOpen, setSwitchPickerOpen] = useState(false);
  const [labOpen, setLabOpen] = useState(false);
  const [ultimateCutIn, setUltimateCutIn] = useState<SpecialCutInState | null>(null);
  const [recentlyMergedIds, setRecentlyMergedIds] = useState<Set<string>>(() => new Set());
  const cardExecutingRef = useRef(false);
  const enemyReservesRef = useRef<GhostFighterEnemy[]>([...enemyReserves]);

  function buildInitialCardState(): CardCombatState {
    const pSquad: CardFighterInit[] = [
      {
        name: initialName,
        level: getCardLevel(game.collection, initialName),
        stats: { ...initialPlayer },
        hp: initialPlayer.health,
      },
      ...reserves.map((rName) => {
        const rCard = findCard(rName);
        const rLv = getCardLevel(game.collection, rName);
        const rStats = rCard
          ? ghostMode
            ? normalizePvpStats(rCard, rLv)
            : playerBattleStats(rCard, game.equipmentOwnership, rLv)
          : { ...initialPlayer };
        return { name: rName, level: rLv, stats: rStats, hp: rStats.health };
      }),
    ];
    const eSquad: CardFighterInit[] = [
      {
        name: initialEnemy.nome,
        level: initialEnemy.lvl,
        stats: { ...initialEnemy.stats, critChance: 0.1 },
        hp: initialEnemy.stats.health,
        isBoss: rewards.isBoss,
      },
      ...enemyReserves.map((er) => ({
        name: er.nome,
        level: er.lvl,
        stats: { ...er.stats, critChance: er.critChance ?? 0.1 },
        hp: er.stats.health,
      })),
    ];
    return createCardCombatState({
      seed: `pve-${initialName}-${initialEnemy.nome}-${zone.id}-${Math.floor(Math.random() * 1_000_000)}`,
      playerSquad: pSquad,
      enemySquad: eSquad,
      zoneId: zone.id,
      firstSide: 'player',
      mode: 'pve',
      isBoss: rewards.isBoss,
    }).state;
  }

  const b = useRef({
    godotLoading: false,
    liveOutcome: '' as LiveBattleInput['outcome'],
    activeName: initialName,
    activePlayer: initialPlayer,
    activeEnemy: initialEnemy,
    playerHp: initialPlayer.health,
    enemyHp: initialEnemy.stats.health,
    turnCount: 1,
    playerAttacks: 0,
    enemyAttacks: 0,
    playerHitsTaken: 0,
    enemyHitsTaken: 0,
    playerGuarding: false,
    playerGuardCooldown: 0,
    playerActive: createActiveSkillRuntime(),
    enemyActive: createActiveSkillRuntime(),
    cardState: buildInitialCardState(),
    enemyTelegraph: false,
    bossThresholdTelegraphUsed: false,
    tonic: createTonicState(tonicId),
    impact: {} as Record<string, PassiveImpactEntry>,
    playerTurn: false,
    over: false,
    cooldown: 0,
    skillIdx: 0,
    shield: null as ShieldEffect | null,
    guaranteedCrit: false,
    trap: null as number | null,
    rapidity: null as 'pending' | 'active' | null,
    actionsRemaining: 0,
    passives: createMichelePassives(initialName),
    duo: createMicheleBrunoPassives(initialName),
    stepan: createStepanCesariniPassives(initialName),
    antonio: createAntonioPassives(initialName),
    ugo: createUgoPassives(initialName),
    roster: createRosterPassives(initialName),
    enemyChar: createEnemyCharPassives(initialEnemy.nome, ghostMode),
    ugoScene: null as string | null,
    transforming: false,
    marcoIraCharging: false,
  });
  const [log, setLog] = useState<LogEntry[]>([]);
  const [popups, setPopups] = useState<Popup[]>([]);
  const [passiveFeedback, setPassiveFeedback] = useState<PassiveFeedbackEvent|null>(null);
  const [shaking, setShaking] = useState<'player' | 'enemy' | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [enemyImgFailed, setEnemyImgFailed] = useState(false);
  const timers = useRef<number[]>([]);
  const seq = useRef(0);
  const chainStep = useRef(0);
  const transformationAudio = useRef<TransformationAudio | null>(null);
  const combatAudio = useRef<ReturnType<typeof createSceneAudio<keyof typeof COMBAT_SOUNDS>> | null>(null);
  const combatSfx = useRef<CombatSfxEngine | null>(null);
  const ugoClock = useRef<BattleTimeline | null>(null);
  const ugoAudio = useRef<ReturnType<typeof createUgoAudio> | null>(null);
  const ugoEvents = useRef<UgoVisualEvent[]>([]);
  const ugoDeath = useRef(false);
  const { volume: transformationVolume, muted: transformationMuted } = transformationSound;

  useEffect(() => {
    const prefs = getAudioPrefs();
    const sfx = createCombatSfx({
      onDuckMusic: duckGlobalMusic,
      initialVolume: prefs.sfxVolume,
      initialMuted: prefs.masterMuted,
    });
    combatSfx.current = sfx;
    const unsub = subscribeAudioPrefs((nextPrefs) => {
      sfx.setVolume(nextPrefs.sfxVolume);
      sfx.setMuted(nextPrefs.masterMuted);
      combatAudio.current?.setVolume(nextPrefs.sfxVolume);
      combatAudio.current?.setMuted(nextPrefs.masterMuted);
      transformationAudio.current?.setVolume(nextPrefs.sfxVolume);
      transformationAudio.current?.setMuted(nextPrefs.masterMuted);
      ugoAudio.current?.setVolume(nextPrefs.sfxVolume);
      ugoAudio.current?.setMuted(nextPrefs.masterMuted);
    });
    return () => {
      unsub();
      sfx.dispose();
      combatSfx.current = null;
    };
  }, []);

  useEffect(() => {
    combatSfx.current?.setVolume(transformationVolume);
    combatSfx.current?.setMuted(transformationMuted);
    combatAudio.current?.setVolume(transformationVolume);
    combatAudio.current?.setMuted(transformationMuted);
    transformationAudio.current?.setVolume(transformationVolume);
    transformationAudio.current?.setMuted(transformationMuted);
    ugoAudio.current?.setVolume(transformationVolume);
    ugoAudio.current?.setMuted(transformationMuted);
  }, [transformationVolume, transformationMuted]);

  useEffect(() => {
    if (b.current.ugo) return;
    const audio = createSceneAudio(COMBAT_SOUNDS);
    audio.setVolume(transformationSound.volume); audio.setMuted(transformationSound.muted);
    combatAudio.current = audio; audio.preload();
    return () => { audio.dispose(); combatAudio.current = null; };
  }, []);

  useEffect(() => {
    if (!b.current.passives) return;
    const img = new window.Image();
    img.src = SSJ3_IMAGE;
    const audio = createTransformationAudio();
    audio.setVolume(transformationSound.volume);
    audio.setMuted(transformationSound.muted);
    transformationAudio.current = audio;
    return () => { audio.dispose(); transformationAudio.current = null; };
  }, []);

  useEffect(() => {
    if (!b.current.antonio) return;
    const img = new window.Image();
    img.src = ANTONIO_IMAGE;
  }, []);

  // BattleTimeline universale per tutte le 25 carte: cambio scheda mette sempre in pausa e velocità ×2 scala tutti i timer.
  useEffect(() => {
    const clock = new BattleTimeline();
    clock.setSpeed(speedRef.current);
    const audio = b.current.ugo ? createUgoAudio() : null;
    ugoClock.current = clock; ugoAudio.current = audio;
    audio?.setVolume(transformationSound.volume); audio?.setMuted(transformationSound.muted); audio?.preload();
    const visibility = () => { pauseReasons.current.set('hidden', document.hidden && !autoFarmActiveRef.current); if (pauseReasons.current.paused) clock.pause(); else clock.resume(); render(); };
    document.addEventListener('visibilitychange', visibility); visibility();
    return () => {
      if (autoNextTimerRef.current !== null) {
        window.clearTimeout(autoNextTimerRef.current);
        autoNextTimerRef.current = null;
      }
      clock.dispose(); audio?.dispose(); document.removeEventListener('visibilitychange', visibility); ugoClock.current = null; ugoAudio.current = null;
    };
  }, []);

  useEffect(() => {
    pauseReasons.current.set('hidden', typeof document !== 'undefined' && document.hidden && !autoFarmActive);
    if (pauseReasons.current.paused) ugoClock.current?.pause();
    else ugoClock.current?.resume();
    render();
    if (autoFarmActive) {
      setAutoBattle(true);
      const targetSpeed = autoFarmSession?.config.speed ?? 2;
      if (speedRef.current !== targetSpeed) {
        speedRef.current = targetSpeed;
        setSpeed(targetSpeed);
        ugoClock.current?.setSpeed(targetSpeed);
        onSpeedChange(targetSpeed);
      }
    } else {
      setAutoBattle(false);
    }
  }, [autoFarmActive]);

  useEffect(() => {
    if (!autoFarmActive || !b.current.transforming || !autoFarmConfig.autoSkipTransform) return;
    const t = window.setTimeout(() => {
      skipTransformation();
    }, 450);
    return () => window.clearTimeout(t);
  }, [autoFarmActive, autoFarmConfig.autoSkipTransform, renderVersion]);

  const later = (fn: () => void, ms: number, tag?: string) => {
    if (ugoClock.current) ugoClock.current.schedule(fn, ms, tag);
    else timers.current.push(window.setTimeout(fn, Math.max(0, ms / speedRef.current)));
  };
  function toggleSpeed() {
    const next: 1 | 2 = speedRef.current === 1 ? 2 : 1;
    speedRef.current = next;
    setSpeed(next);
    ugoClock.current?.setSpeed(next);
    onSpeedChange(next);
  }
  function handleManualStopAutoFarm() {
    if (autoNextTimerRef.current !== null) {
      window.clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
    setAutoNextStatus(null);
    onStopAutoFarm();
    if (pendingAutoOutcomeRef.current) {
      const stoppedSummary = autoFarmSession
        ? stopAutoFarmSession(autoFarmSession, 'manual')
        : null;
      setOutcome({ ...pendingAutoOutcomeRef.current, autoFarmSummary: stoppedSummary });
      pendingAutoOutcomeRef.current = null;
    }
  }
  function skipTransformation() {
    if (!b.current.transforming) return;
    transformationAudio.current?.stop();
    ugoClock.current?.flushTag('transform');
    render();
  }
  function recordPassiveImpact(source: string, delta: { bonusDamage?: number; healing?: number; mitigated?: number }) {
    const bucket = b.current.impact;
    const entry = bucket[source] ?? { source, triggers: 0, bonusDamage: 0, healing: 0, mitigated: 0 };
    entry.triggers += 1;
    entry.bonusDamage += Math.max(0, Math.round(delta.bonusDamage ?? 0));
    entry.healing += Math.max(0, Math.round(delta.healing ?? 0));
    entry.mitigated += Math.max(0, Math.round(delta.mitigated ?? 0));
    bucket[source] = entry;
  }
  function queuePassivePop(kind: PassiveFeedbackKind, label: string) {
    const step = chainStep.current++;
    const id = ++seq.current;
    const delay = staggerDelayMs(step, speedRef.current);
    later(() => {
      playAscendingPassiveChime(step, transformationVolume, transformationMuted);
      setPassiveQueue((q) => [...q.slice(-4), { id, kind, label, pitchIndex: step }]);
      later(() => setPassiveQueue((q) => q.filter((item) => item.id !== id)), 1100);
    }, delay);
  }
  function resetPassiveChain() {
    chainStep.current = 0;
  }
  function tryRelayTagIn(): boolean {
    if (b.current.playerHp > 0 || reservesRef.current.length === 0) return false;
    const nextCardName = reservesRef.current.shift()!;
    const saved = benchStatesRef.current.shift() ?? null;
    const nextCard = findCard(nextCardName);
    if (!nextCard) return false;
    const nextLv = getCardLevel(game.collection, nextCard.name);
    const nextStats = saved
      ? saved.stats
      : ghostMode
        ? normalizePvpStats(nextCard, nextLv)
        : playerBattleStats(nextCard, game.equipmentOwnership, nextLv);
    b.current.activeName = nextCard.name;
    b.current.activePlayer = nextStats;
    b.current.playerHp = saved && saved.hp > 0 ? saved.hp : nextStats.health;
    b.current.playerAttacks = saved ? saved.attacks : 0;
    b.current.playerHitsTaken = saved ? saved.hitsTaken : 0;
    b.current.playerGuarding = false;
    b.current.playerGuardCooldown = saved ? saved.guardCooldown : 0;
    b.current.playerActive = saved ? saved.active : createActiveSkillRuntime();
    b.current.shield = null;
    b.current.trap = null;
    b.current.guaranteedCrit = false;
    b.current.passives = saved ? saved.passives : createMichelePassives(nextCard.name);
    b.current.duo = saved ? saved.duo : createMicheleBrunoPassives(nextCard.name);
    b.current.stepan = saved ? saved.stepan : createStepanCesariniPassives(nextCard.name);
    b.current.antonio = saved ? saved.antonio : createAntonioPassives(nextCard.name);
    b.current.ugo = saved ? saved.ugo : createUgoPassives(nextCard.name);
    b.current.roster = saved ? saved.roster : createRosterPassives(nextCard.name);
    synergiesRef.current = ghostMode ? [] : equippedSynergies(nextCard.name, game.equipmentOwnership);
    setSwitchPickerOpen(false);
    setActiveFighter({ name: nextCard.name, stats: nextStats });
    combatSfx.current?.playSwitch();
    queuePassivePop('growth', `Staffetta · entra ${nextCard.name}!`);
    addLog(`🔄 Staffetta! ${nextCard.name} entra in campo (${b.current.playerHp} HP)!`);
    return true;
  }
  function tryEnemyRelayTagIn(): boolean {
    if (b.current.enemyHp > 0 || enemyReservesRef.current.length === 0) return false;
    const nextGhost = enemyReservesRef.current.shift()!;
    b.current.activeEnemy = nextGhost;
    b.current.enemyHp = nextGhost.stats.health;
    b.current.enemyAttacks = 0;
    b.current.enemyHitsTaken = 0;
    b.current.enemyChar = createEnemyCharPassives(nextGhost.nome, ghostMode);
    if (b.current.antonio && b.current.antonio.bleedTurns > 0) {
      b.current.antonio = { ...b.current.antonio, bleedTurns: 0 };
    }
    setActiveEnemy(nextGhost);
    setEnemyImgFailed(false);
    combatSfx.current?.playSwitch();
    queuePassivePop('surge', `Staffetta avversaria · entra ${nextGhost.nome}!`);
    addLog(`🔄 Staffetta avversaria! Entra ${nextGhost.nome} (${nextGhost.stats.health} HP)!`);
    return true;
  }
  useEffect(() => {
    document.body.classList.add('rs-battle-fullscreen');
    return () => { document.body.classList.remove('rs-battle-fullscreen'); };
  }, []);
  useEffect(() => {
    const dialog = hudDialogRef.current;
    if (hudModalOpen && dialog && !dialog.open) dialog.showModal();
    else if (!hudModalOpen && dialog?.open) dialog.close();
  }, [hudModalOpen]);
  function emitLive(
    kind:
      | 'attack'
      | 'skill'
      | 'ultimate'
      | 'impact'
      | 'transformation'
      | 'founder'
      | 'canine-entry'
      | 'marco-ira'
      | 'guard'
      | 'counter'
      | 'telegraph'
      | 'status-pop'
      | 'posture-break'
      | 'tag-assist',
    side: 'player' | 'enemy',
    duration = 350,
    passive?: LiveAttackPassive,
    extra?: {
      introMs?: number;
      vfx?: SkillVfxKind;
      accentColor?: string;
      moveName?: string;
      hits?: number;
      amount?: number;
      critical?: boolean;
      callout?: string;
      cardCast?: boolean;
      rank?: GodotCardRank;
      animationArchetype?: GodotAnimationArchetype;
      godotMoveSlot?: GodotMoveSlot;
      element?: GodotCombatElement;
      comboChainStep?: number;
      postureBroken?: boolean;
      tagAssist?: boolean;
      allyName?: string;
      bonded?: boolean;
      ultimateOverdrive?: boolean;
    },
  ) {
    if (!ugoClock.current || b.current.over) return;
    const cue = {
      id: ++seq.current,
      kind,
      side,
      at: ugoClock.current.now(),
      duration,
      ...(passive ? { passive } : {}),
      ...(extra ?? {}),
    } as LiveCue;
    liveCues.current.push(cue);
    if (liveCues.current.length > 24) liveCues.current.shift();
  }
  function pauseLive(reason:'godot-loading',paused:boolean){
    if(b.current.godotLoading===paused)return;
    b.current.godotLoading=paused;pauseReasons.current.set(reason,paused);
    if(paused)ugoAudio.current?.cutTail();
    if(pauseReasons.current.paused)ugoClock.current?.pause();else ugoClock.current?.resume();
    render();
  }
  function liveSnapshot(){
    const state=b.current,stats=combatStats(),curEnemy=state.activeEnemy;
    const current=skillKeys.length?SKILLS[skillKeys[state.skillIdx%skillKeys.length]]:null;
    const enemyTelegraph = !ghostMode && !state.over && (state.enemyTelegraph || (training && Boolean(trainingConfigRef.current.dummyTelegraph)));
    const enemyDormant = !ghostMode && !state.over && training && curEnemy.nome === GODOT_TRAINING_DUMMY && trainingConfigRef.current.dummyMode === 'stand';
    const cState = state.cardState;
    return selectGodotSnapshot({
      scene:{zoneId:zone.id,isBoss:rewards.isBoss},
      playerForm:state.activeName==='Marco Manna'?(state.marcoIraCharging?'charging':isMarcoRageActive(state.roster)?'rage':'base'):(state.passives?.form??'base'),
      enemyForm:ghostMode?(curEnemy.nome==='Marco Manna'?(isMarcoRageActive(state.enemyChar.roster)?'rage':'base'):(state.enemyChar.passives?.form??'base')):'base',
      canineActive:state.antonio?.reinforcements==='active',
      playerGuarding:state.playerGuarding || Boolean(cState.player.active.status.taunt),
      enemyGuarding:false,
      playerPostureBroken:cState.player.active.staggeredTurns > 0,
      enemyPostureBroken:cState.enemy.active.staggeredTurns > 0,
      playerStanceActive:Boolean(cState.player.active.status.counter || cState.player.active.status.taunt),
      enemyStanceActive:Boolean(cState.enemy.active.status.counter || cState.enemy.active.status.taunt),
      enemyTelegraph,
      enemyDormant,
      player:{name:state.activeName,hp:state.playerHp,maxHp:state.activePlayer.health,attack:stats.attack,defense:shieldDefense(stats.defense,state.shield),speed:stats.speed},
      enemy:{name:curEnemy.nome,hp:state.enemyHp,maxHp:curEnemy.stats.health,attack:curEnemy.stats.attack,defense:curEnemy.stats.defense,speed:curEnemy.stats.speed},
      phase:state.ugo?ugoPhase(state.ugo):'normal',turn:state.ugo?.turn??0,luck:state.ugo?.luck??0,
      skill:{name:current?.nome??'',cooldown:passiveOnly?0:state.cooldown},paused:pauseReasons.current.paused,
      outcome:state.liveOutcome,
      cues:[...ugoEvents.current,...liveCues.current].sort((a,b)=>a.id-b.id),
    },ugoClock.current?.now()??0);
  }
  const visual = (kind: UgoVisualKind, duration: number, data: Partial<UgoVisualEvent> = {}) => {
    if (!b.current.ugo || !ugoClock.current) return;
    ugoEvents.current.push({ ...data, id: ++seq.current, kind, duration, at: ugoClock.current.now() });
    if (ugoEvents.current.length > 18) ugoEvents.current.shift();
  };
  function liveImpactDelay() {
    if(!liveActiveRef.current)return 0;
    const snapshot=liveSnapshot();
    const attack=snapshot.cues.findLast(c=>c.kind==='attack'||c.kind==='skill'||c.kind==='ultimate');
    return attack?Math.max(0,godotAttackContact(attack,b.current.activeName,snapshot.playerForm,b.current.activeEnemy.nome,snapshot.enemyForm)-snapshot.nowMs):0;
  }
  const playBattleSound = (cue: keyof typeof COMBAT_SOUNDS, opts?: { isCrit?: boolean; blocked?: boolean }) => {
    const play = () => {
      if (cue === 'attack') {
        combatSfx.current?.playAttack();
        return;
      }
      if (cue === 'hit') {
        if (opts?.blocked) combatSfx.current?.playBlock(false);
        else combatSfx.current?.playHit(Boolean(opts?.isCrit));
        if (b.current.ugo) ugoAudio.current?.play('battle-hit');
        return;
      }
      if (cue === 'victory') {
        combatSfx.current?.playVictory();
        if (b.current.ugo) ugoAudio.current?.play('battle-victory');
        return;
      }
      if (cue === 'defeat') {
        combatSfx.current?.playDefeat();
        if (b.current.ugo) ugoAudio.current?.play('battle-defeat');
        return;
      }
      if (b.current.ugo) {
        if (cue === 'skill') ugoAudio.current?.play('battle-skill');
      } else {
        combatAudio.current?.play(cue);
      }
    };
    const delay=cue==='hit'?liveImpactDelay():liveActiveRef.current&&(cue==='victory'||cue==='defeat')?godotResultDelay(liveSnapshot(),cue==='victory'&&enemy.nome==='Mario Postongino'?1500:GODOT_ACTION_MS):0;
    if(delay)later(play,delay);else play();
  };
  const addLog = (text: string) => setLog((l) => [{ id: ++seq.current, text }, ...l]);
  function feedback(kind:PassiveFeedbackKind,label:string) {
    const event={id:++seq.current,kind,label};
    const show=()=>{setPassiveFeedback(event);combatSfx.current?.playPassive(kind);later(()=>setPassiveFeedback(current=>current?.id===event.id?null:current),900);};
    const delay=liveImpactDelay();if(delay)later(show,delay);else show();
    queuePassivePop(kind, label);
  }
  function rosterFeedback(events:readonly RosterEvent[]) {
    if(events.length)feedback(events[events.length-1].kind,events.map(event=>event.label).join(' / '));
    for(const event of events)addLog(event.label);
  }
  const popup = (side: Popup['side'], text: string, tone: Popup['tone']) => {
    const id = ++seq.current;
    const show=()=>{
      setPopups((p) => [...p, { id, side, text, tone }]);
      later(() => setPopups((p) => p.filter((x) => x.id !== id)), 1100);
    };
    const delay=liveImpactDelay();if(delay)later(show,delay);else show();
  };
  const hit = (side: 'player' | 'enemy') => {
    emitLive('impact',side);
    const show=()=>{
      setShaking(side);
      setKick(side === 'enemy' ? 'right' : 'left');
      later(() => setShaking(null),350);
      later(() => setKick(null), 190);
    };
    const delay=liveImpactDelay();if(delay)later(show,delay);else show();
  };

  const skill: SkillDef | null = skillKeys.length ? SKILLS[skillKeys[b.current.skillIdx % skillKeys.length]] ?? null : null;

  function combatStats(offensive = false) {
    const base = rosterStats(ugoStats(antonioStats(duoStats(passiveStats(b.current.activePlayer, b.current.passives), b.current.duo), b.current.antonio, offensive || !!b.current.antonio), b.current.ugo), b.current.roster);
    const withCanine = ghostMode && b.current.enemyChar.antonio
      ? { ...base, attack: canineEnemyAttack(base.attack, b.current.enemyChar.antonio) }
      : base;
    return effectiveActiveStats(withCanine, b.current.playerActive.status);
  }

  function applyGhostCues(cues: readonly GhostCue[]) {
    for (const c of cues) {
      if (c.popup) popup(c.popup.side, c.popup.text, c.popup.tone);
      if (c.pop) queuePassivePop(c.pop.kind, c.pop.label);
      if (c.log) addLog(c.log);
    }
  }

  function enemyCombatStats() {
    const cur = b.current.activeEnemy;
    const base = ghostMode ? ghostEffectiveStats(cur.stats, b.current.enemyChar) : cur.stats;
    const withCanine = { ...base, attack: canineEnemyAttack(base.attack, b.current.antonio) };
    return effectiveActiveStats(withCanine, b.current.enemyActive.status);
  }

  function startCanineSequence(damageTaken: number, resume: () => void) {
    const activation = checkCanineActivation(b.current.antonio, b.current.playerHp, b.current.enemyHp, b.current.activePlayer.health, damageTaken);
    if (!activation.activated) return false;
    b.current.antonio = activation.state;
    b.current.transforming = true;
    b.current.playerTurn = false;
    const start = () => {
      if (b.current.over || !b.current.transforming) return;
      if (liveActiveRef.current) emitLive('canine-entry','player',CANINE_TRANSFORMATION_MS);
      combatAudio.current?.stop();
      combatAudio.current?.play('canine');
      addLog('Rinforzi canini! Il combattimento è in pausa per 3 secondi.');
      later(() => {
        if (b.current.over || !b.current.transforming) return;
        b.current.antonio = completeCanineActivation(b.current.antonio);
        b.current.transforming = false;
        recordPassiveImpact('Rinforzi canini', {});
        addLog('Rinforzi attivi: ATK +30% per due tuoi turni, due azioni nel primo. Il prossimo colpo applica sanguinamento.');
        resume();
        render();
      }, CANINE_TRANSFORMATION_MS, 'transform');
    };
    // Give the triggering impact time to appear before the Arena 2D entrance.
    if (liveActiveRef.current) later(start, liveImpactDelay() + 120);
    else start();
    return true;
  }

  function closeAntonioTurn() {
    const active = b.current.antonio?.reinforcements === 'active';
    b.current.antonio = endAntonioTurn(b.current.antonio);
    if (active && b.current.antonio?.reinforcements === 'spent') addLog('Rinforzi canini terminati: foto e ATK normali. Il sanguinamento già applicato continua.');
  }

  function focusUgoArena() {
    if (liveActive) return;
    document
      .querySelector(".rs-combat-stage")
      ?.scrollIntoView({ block: "start", behavior: "instant" });
  }

  function prepareUgoAttack(execute: () => void) {
    const state = b.current.ugo;
    if (!state) return false;
    focusUgoArena();
    ugoAudio.current?.unlock();
    ugoAudio.current?.cutTail();
    if (state.die) {
      visual("pulse", 180, { face: state.die.face });
      ugoAudio.current?.play("rapidity");
      return false;
    }
    const roll = rollUgoDie(state, b.current.playerHp, b.current.activePlayer.health);
    b.current.ugo = roll.state;
    b.current.playerHp = roll.playerHp;
    const die = roll.state.die!;
    visual("dice", UGO_DICE_MS, {
      turn: roll.state.turn,
      face: die.face,
      opened: roll.opened,
      failedOpening: roll.failedOpening,
      blocked: isUgoDomain(state) || isUgoJackpot(state) || isUgoRest(state),
    });
    ugoAudio.current?.play(
      die.face === 6
        ? "dice-six"
        : die.positive
          ? "dice-positive"
          : "dice-negative",
    );
    addLog(
      `Scommettitore nato · ${die.face}: ATK ${die.attack > 0 ? "+" : ""}${die.attack}%, DEF ${die.defense > 0 ? "+" : ""}${die.defense}%, Fortuna +${die.luckGain}%.`,
    );
    if (roll.failedOpening) addLog("Apertura fallita al 50%: carica a 0/2.");
    if (!roll.opened) return false;
    b.current.transforming = true;
    b.current.playerTurn = false;
    b.current.ugoScene = "Apertura del dominio";
    addLog(
      `Dominio aperto! Cura ${roll.healed} HP, ATK +15%, DEF +20%; benefici positivi del dado raddoppiati.`,
    );
    later(() => {
      if (b.current.over) return;
      visual("domain", UGO_DOMAIN_MS);
      for(const entrance of [UGO_DOMAIN_WORDS.domain,UGO_DOMAIN_WORDS.expansion]){
        later(()=>{if(!b.current.over)ugoAudio.current?.play('domain-impact');},entrance);
      }
      ugoAudio.current?.setMusic("domain");
      render();
    }, UGO_DICE_MS, 'transform');
    later(() => {
      if (b.current.over) return;
      b.current.transforming = false;
      b.current.ugoScene = null;
      b.current.playerTurn = true;
      recordPassiveImpact('Apertura del Dominio', { healing: roll.healed });
      execute();
      render();
    }, UGO_DICE_MS + UGO_DOMAIN_MS, 'transform');
    render();
    return true;
  }

  function settleUgoHit(critical: boolean) {
    if (!b.current.ugo) return;
    const gain = recordUgoHit(
      b.current.ugo,
      critical,
      b.current.playerHp,
      b.current.activePlayer.health,
      b.current.enemyHp,
    );
    b.current.ugo = gain.state;
    b.current.playerHp = gain.playerHp;
    visual(critical ? "crit" : "hit", critical ? 600 : 350, {
      heal: gain.healed,
      atkGain: gain.attackGain,
      luckGain: gain.luckGain,
    });
    const impactSound=()=>ugoAudio.current?.play(critical ? "critical" : "normal",liveActiveRef.current?0:120);
    const delay=liveImpactDelay();if(delay)later(impactSound,delay);else impactSound();
    addLog(
      `Volontà Ludopatica: ATK +${gain.attackGain}%, Fortuna +${gain.luckGain}%${gain.healed ? `, recupero ${gain.healed} HP` : ""}.`,
    );
  }

  function ultimaPuntata(resume:()=>void):boolean {
    if(b.current.godotLoading)return false;
    const state = b.current.ugo;
    if (
      !state ||
      document.hidden ||
      b.current.transforming ||
      !actionReady(
        b.current.playerTurn,
        b.current.over,
        b.current.playerHp,
        b.current.enemyHp,
      ) ||
      !canAutoUltimaFinisher(state,b.current.playerHp,b.current.activePlayer.health,b.current.activePlayer,b.current.enemyHp,enemyCombatStats().defense)
    )
      return false;
    ugoAudio.current?.unlock();
    ugoAudio.current?.cutTail();
    const result = useUltima(state, b.current.playerHp, b.current.activePlayer.health);
    if (!result.activated) return false;
    b.current.ugo = { ...state, used: true };
    b.current.transforming = true;
    b.current.playerTurn = false;
    b.current.ugoScene = "Ultima puntata";
    focusUgoArena();
    visual("coin", 450, { heads: result.heads, heal: result.healed });
    ugoAudio.current?.play("coin");
    addLog(
      result.heads
        ? `Ultima puntata · Testa: costo ${result.cost} HP.${result.lethal ? " Il costo è letale." : ` Cura ${result.healed} HP, jackpot e due turni per vincere.`}`
        : "Ultima puntata · Croce: Fortuna −40%, DEF −15% fino a fine scontro, carica a 0/2.",
    );
    later(() => {
      if (b.current.over) return;
      b.current.ugo = result.state;
      b.current.playerHp = result.playerHp;
      if (result.heads) ugoAudio.current?.setMusic(null);
      if (result.lethal) {
        ugoDeath.current = true;
        visual("death", 450);
        ugoAudio.current?.play("death");
      } else {
        ugoAudio.current?.play(result.heads ? "heads" : "tails");
        if (result.heads) ugoAudio.current?.setMusic("jackpot");
      }
      render();
    }, 300);
    later(() => {
      if (b.current.over) return;
      b.current.transforming = false;
      b.current.ugoScene = null;
      if (result.lethal) finish(false);
      else {b.current.playerTurn = true;resume();}
      render();
    }, 450);
    render();
    return true;
  }

  function finish(victory: boolean) {
    if (b.current.over) return;
    b.current.liveOutcome = recordGodotOutcome(b.current.liveOutcome,victory);
    b.current.over = true;
    ugoAudio.current?.setMusic(null); if (!ugoDeath.current) ugoAudio.current?.cutTail();
    b.current.ugoScene = null;
    b.current.duo = clearDuoPassives(b.current.duo);
    b.current.antonio = clearAntonioEffects(b.current.antonio);
    b.current.transforming = false;
    transformationAudio.current?.stop();
    b.current.trap = null;
    b.current.playerTurn = false;
    b.current.rapidity = null;
    b.current.actionsRemaining = 0;
    render();
    const impactList = Object.values(b.current.impact).sort(
      (a, c) => (c.bonusDamage + c.healing + c.mitigated) - (a.bonusDamage + a.healing + a.mitigated),
    );
    setArchive(appendBattleArchive({
      id: `${Date.now()}-${++seq.current}`,
      timestamp: Date.now(),
      mode: ghostDeck ? 'ghost' : dailySpec ? 'daily' : training ? 'training' : 'zone',
      zoneName: ghostDeck ? `Arena Fantasma · ${ghostDeck.title}` : dailySpec ? dailySpec.title : zone.nome,
      playerCard: b.current.activeName,
      enemyName: b.current.activeEnemy.nome,
      victory,
      turns: b.current.turnCount,
      topImpact: impactList.slice(0, 3),
    }));
    const revealOutcome = (value: Outcome) => {
      // Settlement is complete; the dialog waits for contact and the full defeat.
      if (liveActiveRef.current) later(() => setOutcome(value),godotResultDelay(liveSnapshot(),victory&&b.current.activeEnemy.nome==='Mario Postongino'?1500:GODOT_ACTION_MS));
      else setOutcome(value);
    };
    if (ghostDeck) {
      if (victory) {
        playBattleSound('victory');
        game.recordGhostWin(ghostDeck.title, ghostDeck.rewardFragments, ghostDeck.rewardDust);
        const mastery = game.awardCardXp([initialName, ...reserves], 60);
        for (const u of mastery) {
          if (u.leveledUp) addLog(`⭐ Maestria: ${u.name} sale a Livello ${u.levelAfter}!`);
        }
        addLog(`🏆 Arena Fantasma vinta! +${ghostDeck.rewardFragments} Fragment, +${ghostDeck.rewardDust} Polvere di Risonanza.`);
        revealOutcome({
          victory: true,
          ghost: {
            deckTitle: ghostDeck.title,
            rating: ghostDeck.rating,
            rewardFragments: ghostDeck.rewardFragments,
            rewardDust: ghostDeck.rewardDust,
          },
          next: null,
          impact: impactList,
        });
      } else {
        if (!ugoDeath.current) playBattleSound('defeat');
        addLog('💀 Sconfitto nell’Arena Fantasma! Nessun XP perso: adatta la squadra e riprova.');
        revealOutcome({
          victory: false,
          ghost: {
            deckTitle: ghostDeck.title,
            rating: ghostDeck.rating,
            rewardFragments: 0,
            rewardDust: 0,
          },
          next: null,
          impact: impactList,
        });
      }
      return;
    }
    const levelBefore = game.save.level;
    const activeAutoFarm = autoFarmActiveRef.current && !training && !ghostDeck && !dailySpec;
    const autoEff = activeAutoFarm ? computeAutoFarmEfficiency(levelBefore, zone.id) : null;
    const rewardScale = autoEff && !autoEff.isFrontier
      ? { xpFactor: autoEff.xpFactor, ffFactor: autoEff.ffFactor }
      : undefined;
    const settled = applyBattleOutcome(game, b.current.activeEnemy, zone, victory, Math.random, rewardScale);
    if ('training' in settled) {
      addLog('Prova conclusa. Nessuna ricompensa, perdita di XP o modifica alle giornaliere.');
      revealOutcome({ training: true, victory, next: null, impact: impactList });
    } else if (settled.victory) {
      playBattleSound('victory');
      const r = settled.result;
      const mastery = game.awardCardXp([initialName, ...reserves], Math.max(25, r.xpGain));
      for (const u of mastery) {
        if (u.leveledUp) addLog(`⭐ Maestria: ${u.name} sale a Livello ${u.levelAfter}!`);
      }
      let dailyScore: number | undefined;
      if (dailySpec) {
        dailyScore = scoreDailyChallenge(b.current.turnCount, b.current.playerHp / b.current.activePlayer.health);
        game.recordDailyChallenge(dailySpec.day, b.current.turnCount, dailyScore, dailySpec.rewardFragments, dailySpec.rewardDust);
      }
      addLog(`🏆 VITTORIA! +${r.xpGain} XP, +${r.ffGain} Fragment${r.potion ? ' 🧪 +1 Pozione' : ''}${r.drop ? ` 🎁 ${r.drop.nome}` : ''}`);
      const victoryOutcome: Outcome = { victory: true, daily: !!dailySpec, dailyScore, result: r, next: nextZone(r.save.level, zone.id), impact: impactList };
      if (activeAutoFarm) {
        const { continueAutoFarm, session: updatedSession } = onAutoFarmBattleComplete({
          victory: true,
          isBoss: r.isBoss,
          xpGain: r.xpGain,
          ffGain: r.ffGain,
          potion: r.potion,
          dropName: r.drop?.nome,
          levelBefore,
          levelAfter: r.save.level,
          saving: game.saving,
        });
        if (continueAutoFarm) {
          const delayMs = autoFarmNextDelayMs(speedRef.current);
          pendingAutoOutcomeRef.current = victoryOutcome;
          setAutoNextStatus({
            victory: true,
            xpGain: r.xpGain,
            ffGain: r.ffGain,
            dropName: r.drop?.nome,
            potion: r.potion,
            delayMs,
          });
          autoNextTimerRef.current = window.setTimeout(() => {
            autoNextTimerRef.current = null;
            pendingAutoOutcomeRef.current = null;
            onAutoNextRound();
          }, delayMs);
        } else {
          revealOutcome({ ...victoryOutcome, autoFarmSummary: updatedSession });
        }
      } else {
        revealOutcome(victoryOutcome);
      }
    } else {
      if (!ugoDeath.current) playBattleSound('defeat');
      addLog('💀 SCONFITTO! Nessun XP perso — riprova o cambia strategia.');
      const defeatOutcome: Outcome = { victory: false, daily: !!dailySpec, next: null, impact: impactList };
      if (activeAutoFarm) {
        const { continueAutoFarm, session: updatedSession } = onAutoFarmBattleComplete({
          victory: false,
          isBoss: rewards.isBoss,
          xpGain: 0,
          ffGain: 0,
          potion: false,
          levelBefore,
          levelAfter: levelBefore,
          saving: game.saving,
        });
        if (continueAutoFarm) {
          const delayMs = autoFarmNextDelayMs(speedRef.current);
          pendingAutoOutcomeRef.current = defeatOutcome;
          setAutoNextStatus({
            victory: false,
            xpGain: 0,
            ffGain: 0,
            potion: false,
            delayMs,
          });
          autoNextTimerRef.current = window.setTimeout(() => {
            autoNextTimerRef.current = null;
            pendingAutoOutcomeRef.current = null;
            onAutoNextRound();
          }, delayMs);
        } else {
          revealOutcome({ ...defeatOutcome, autoFarmSummary: updatedSession });
        }
      } else {
        revealOutcome(defeatOutcome);
      }
    }
  }

  function beginPlayerTurn() {
    if (b.current.over || b.current.playerHp <= 0 || b.current.enemyHp <= 0)
      return;
    const pStatus = b.current.playerActive.status;
    if (pStatus.bleed || pStatus.burn || pStatus.armorBreak || pStatus.atkBuff || pStatus.stunned) {
      const pTick = resolveTurnStartStatus(pStatus, b.current.playerHp);
      if (pTick.dotDamage > 0) {
        b.current.playerHp = pTick.hpAfter;
        popup('player', `-${pTick.dotDamage}`, 'bleed');
        if (b.current.playerHp <= 0 && !tryRelayTagIn()) {
          b.current.playerTurn = false;
          later(() => finish(false), 450);
          render();
          return;
        }
      }
      if (pTick.stunned) {
        b.current.playerTurn = false;
        tickSkillCooldown(b.current.playerActive);
        queuePassivePop('bleed', '⚡ STORDITO!');
        scheduleEnemyReply(600);
        render();
        return;
      }
    }
    if (b.current.ugo) {
      const before = b.current.ugo;
      const turn = beginUgoTurn(
        before,
        b.current.playerHp,
        b.current.activePlayer.health,
        b.current.enemyHp,
      );
      if (turn.lethal) {
        b.current.ugo = turn.state;
        b.current.playerHp = 0;
        b.current.playerTurn = false;
        b.current.transforming = true;
        b.current.ugoScene = "Scadenza mortale";
        ugoDeath.current = true;
        visual("death", 450);
        ugoAudio.current?.setMusic(null);
        ugoAudio.current?.play("death");
        addLog(
          "Ultima puntata: tempo scaduto. Il nemico è ancora vivo, HP azzerati.",
        );
        later(() => finish(false), 450);
        render();
        return;
      }
      if (turn.slot) {
        const slot = turn.slot;
        // L'esito è già estratto una volta, ma HUD/statistiche lo rivelano solo all'ultimo arresto.
        b.current.ugo = {
          ...turn.state,
          luck: before.luck,
          failedSlots: before.failedSlots,
          jackpotUntil: 0,
          pairUntil: before.pairUntil >= turn.state.turn ? before.pairUntil : 0,
        };
        b.current.transforming = true;
        b.current.playerTurn = false;
        b.current.ugoScene = "Slot del dominio";
        focusUgoArena();
        visual("slot", 3000, { reels: slot.reels, result: slot.kind });
        ugoAudio.current?.setMusic(null);
        ugoAudio.current?.play("slot-spin");
        for (const stop of [1500, 2100, 2700])
          later(() => ugoAudio.current?.play("slot-stop"), stop);
        later(() => {
          if (b.current.over) return;
          b.current.ugo = turn.state;
          b.current.playerHp = turn.playerHp;
          if (slot.kind !== "jackpot")
            ugoAudio.current?.play(
              slot.kind === "pair" ? "slot-pair" : "slot-miss",
            );
          addLog(
            `Slot ${slot.reels.join("–")} · ${slot.kind === "jackpot" ? "JACKPOT" : slot.kind === "pair" ? "COPPIA VINCENTE" : "nessuna corrispondenza"}${turn.healed ? ` · +${turn.healed} HP` : ""}.`,
          );
          render();
        }, 2700, 'transform');
        later(() => {
          if (b.current.over) return;
          if (slot.kind === "jackpot") {
            b.current.ugoScene = "Jackpot";
            visual("jackpot", 2000, { reels: slot.reels, heal: turn.healed });
            ugoAudio.current?.play("jackpot");
            ugoAudio.current?.setMusic("jackpot");
            render();
            later(() => {
              if (b.current.over) return;
              b.current.transforming = false;
              b.current.ugoScene = null;
              openPlayerTurn();
              render();
            }, 2000, 'transform');
          } else {
            b.current.transforming = false;
            b.current.ugoScene = null;
            openPlayerTurn();
            render();
          }
        }, 3000, 'transform');
        render();
        return;
      }
      b.current.ugo = turn.state;
      b.current.playerHp = turn.playerHp;
      ugoAudio.current?.setMusic(
        isUgoJackpot(turn.state)
          ? "jackpot"
          : isUgoDomain(turn.state)
            ? "domain"
            : null,
      );
    }
    openPlayerTurn();
  }

  function openPlayerTurn() {
    resetPassiveChain();
    b.current.playerGuarding = false;
    const maxHp = b.current.activePlayer.health;
    const { activeTerrain, healMult, passiveScale } = resolveTurnEnvironment(
      zoneTerrain,
      b.current.ugo && isUgoDomain(b.current.ugo) ? { owner: 'player', label: 'Dominio di Ugo e Cesarini' } : null,
      b.current.turnCount,
    );

    if (b.current.playerHp > 0) {
      for (const h of computeTurnStartHeals({
        terrainId: activeTerrain.terrain?.id,
        turn: b.current.turnCount,
        actorTurnIndex: b.current.playerAttacks + 1,
        maxHp,
        synergies: synergiesRef.current,
        enemyPassives: [],
        passiveScale,
      })) {
        const heal = Math.min(maxHp - b.current.playerHp, Math.floor(h.rawHeal * healMult));
        if (heal > 0) {
          b.current.playerHp += heal;
          recordPassiveImpact(h.source, { healing: heal });
          popup('player', `+${heal}`, 'heal');
          queuePassivePop('siphon', `${h.source.replace(/^Terreno: /, '')} · +${heal} HP`);
          addLog(`${h.kind === 'terrain' ? '🌿' : '✨'} ${h.source}: recuperi ${heal} HP.`);
        }
      }
    }

    b.current.roster = beginRosterPlayerTurn(b.current.roster);
    const recovery = consumeBreeze(b.current.duo, b.current.playerHp, maxHp, b.current.enemyHp);
    b.current.duo = recovery.state;
    b.current.playerHp = recovery.playerHp;
    if (recovery.healed > 0) {
      recordPassiveImpact('Leggera Brezza Amichevole', { healing: recovery.healed });
      feedback('breeze',`Leggera Brezza Amichevole · +${recovery.healed} HP`);
      popup('player', `+${recovery.healed}`, 'heal');
      addLog(`Leggera Brezza Amichevole: recuperi ${recovery.healed} HP.`);
    }
    const canine = beginAntonioTurn(b.current.antonio);
    b.current.antonio = canine.state;
    const rapidity = b.current.rapidity === 'pending' || canine.rapidity;
    b.current.actionsRemaining = rapidity ? 2 : 1;
    b.current.rapidity = rapidity ? 'active' : null;
    b.current.playerTurn = true;
    cardExecutingRef.current = false;
    // Riallinea il motore Card-Combo sul turno del giocatore (ricarica mano a 6 carte e fusioni automatiche)
    let cs = syncCardCombatState();
    if (cs.activeSide !== 'player' && !cs.over) {
      const adv = endActiveTurn(cs);
      cs = adv.state;
      announceCardMerges(adv.events);
    }
    if (cs.activeSide === 'player' && cs.actionsRemaining <= 0 && !cs.over) {
      // Se il giocatore era ROTTO!/Stordito, recupera Equilibrio e passa il turno
      const skipEv = endActiveTurn(cs);
      cs = skipEv.state;
      b.current.cardState = cs;
      b.current.playerTurn = false;
      queuePassivePop('bleed', '💥 EQUILIBRIO ROTTO! Turno saltato, Equilibrio ripristinato.');
      scheduleEnemyReply(600);
      return;
    }
    b.current.cardState = cs;
  }

  function armBossTelegraphIfNeeded() {
    if (ghostMode || b.current.over || b.current.enemyHp <= 0 || b.current.playerHp <= 0) {
      b.current.enemyTelegraph = false;
      return;
    }
    if (training) {
      b.current.enemyTelegraph = Boolean(trainingConfigRef.current.dummyTelegraph);
      if (b.current.enemyTelegraph) emitLive('telegraph', 'enemy', 1100);
      return;
    }
    if (!rewards.isBoss) {
      b.current.enemyTelegraph = false;
      return;
    }
    const decision = evaluateBossTelegraph({
      isBoss: true,
      nextEnemyAttackNumber: b.current.enemyAttacks + 1,
      enemyHp: b.current.enemyHp,
      enemyMaxHp: b.current.activeEnemy.stats.health,
      thresholdTelegraphUsed: b.current.bossThresholdTelegraphUsed,
    });
    b.current.enemyTelegraph = decision.active;
    if (decision.consumesThreshold) b.current.bossThresholdTelegraphUsed = true;
    if (decision.active) {
      emitLive('telegraph', 'enemy', 1200);
      queuePassivePop('surge', '⚠️ CARICA LETALE (×1.5) in arrivo!');
      addLog(`⚠️ CARICA LETALE! ${b.current.activeEnemy.nome} prepara un colpo devastante (×1.5)! Usa Guardia o Cambia!`);
    }
  }

  function enemyTurn(options?: { forced?: boolean; damageOverride?: TrainingDamagePreset; bypassFounder?: boolean }) {
    resetPassiveChain();
    if (b.current.over || b.current.transforming || b.current.playerHp <= 0 || b.current.enemyHp <= 0) return;
    if (!options?.forced) {
      const eStatus = b.current.enemyActive.status;
      if (eStatus.bleed || eStatus.burn || eStatus.armorBreak || eStatus.atkBuff || eStatus.stunned) {
        const eTick = resolveTurnStartStatus(eStatus, b.current.enemyHp);
        if (eTick.dotDamage > 0) {
          b.current.enemyHp = eTick.hpAfter;
          popup('enemy', `-${eTick.dotDamage}`, 'bleed');
          emitLive('status-pop', 'enemy', 500, undefined, { amount: eTick.dotDamage, callout: eTick.callouts[0] ?? `-${eTick.dotDamage}` });
          if (b.current.enemyHp <= 0) {
            const tagged = tryEnemyRelayTagIn();
            if (!tagged) {
              b.current.playerTurn = false;
              later(() => finish(true), 450);
              render();
              return;
            }
          }
        }
        if (eTick.stunned) {
          b.current.enemyTelegraph = false;
          queuePassivePop('surge', `⚡ ${b.current.activeEnemy.nome} STORDITO!`);
          emitLive('status-pop', 'enemy', 700, undefined, { callout: '⚡ STORDITO!', accentColor: '#fde047' });
          later(() => {
            if (!b.current.over && !b.current.transforming) {
              beginPlayerTurn();
              render();
            }
          }, 550);
          render();
          return;
        }
      }
    }
    emitLive('attack','enemy');
    const currentEnemy = b.current.activeEnemy;
    const currentEnemyPassives = ghostMode ? [] : enemyPassivesFor(currentEnemy.nome);
    b.current.enemyAttacks += 1;
    b.current.turnCount += 1;
    const maxHp = b.current.activePlayer.health;
    const hpBeforeHit = b.current.playerHp;
    const shield = b.current.shield;
    const { activeTerrain, sudden, healMult, passiveScale } = resolveTurnEnvironment(
      zoneTerrain,
      b.current.ugo && isUgoDomain(b.current.ugo) ? { owner: 'player', label: 'Dominio di Ugo e Cesarini' } : null,
      b.current.turnCount,
    );

    // Enemy turn-start passive (Aura Divina) + Foresta regen via shared engine rules
    for (const h of computeTurnStartHeals({
      terrainId: activeTerrain.terrain?.id,
      turn: b.current.turnCount,
      actorTurnIndex: b.current.enemyAttacks,
      maxHp: currentEnemy.stats.health,
      synergies: [],
      enemyPassives: currentEnemyPassives,
      passiveScale,
    })) {
      const eHeal = Math.min(currentEnemy.stats.health - b.current.enemyHp, Math.floor(h.rawHeal * healMult));
      if (eHeal > 0) {
        b.current.enemyHp += eHeal;
        popup('enemy', `+${eHeal}`, 'heal');
        if (h.kind === 'enemy-passive') {
          queuePassivePop('siphon', `${currentEnemy.nome} · ${h.source} +${eHeal} HP`);
          addLog(`👾 ${h.source}: ${currentEnemy.nome} recupera ${eHeal} HP!`);
        }
      }
    }

    if (ghostMode) {
      const gStart = resolveGhostTurnStart({
        ec: b.current.enemyChar,
        enemyName: currentEnemy.nome,
        enemyBaseStats: currentEnemy.stats,
        enemyHp: b.current.enemyHp,
        enemyMaxHp: currentEnemy.stats.health,
        playerHp: b.current.playerHp,
        playerDefense: combatStats().defense,
        healMult,
      });
      b.current.enemyChar = gStart.ec;
      b.current.enemyHp = gStart.enemyHp;
      applyGhostCues(gStart.cues);
      if (gStart.lethal) {
        const tagged = tryEnemyRelayTagIn();
        if (!tagged) {
          b.current.playerTurn = false;
          later(() => finish(true), 400);
          render();
          return;
        }
        beginPlayerTurn();
        render();
        return;
      }
    }

    const myStats = combatStats();
    const curEnemyStats = enemyCombatStats();
    const rawEnemyBaseCrit =
      'critChance' in currentEnemy && typeof (currentEnemy as GhostFighterEnemy).critChance === 'number'
        ? (currentEnemy as GhostFighterEnemy).critChance
        : 0.1;
    const enemyBaseCrit = ghostMode ? ghostCritChance(rawEnemyBaseCrit, b.current.enemyChar) : rawEnemyBaseCrit;
    const preDamage = resolvePreDamageStats({
      baseDef: myStats.defense,
      baseCrit: enemyBaseCrit,
      attackerSpeed: curEnemyStats.speed,
      defenderSpeed: myStats.speed,
      attackerAttacksBeforeHit: b.current.enemyAttacks - 1,
      turn: b.current.turnCount,
      terrainId: activeTerrain.terrain?.id,
      passiveScale,
      synergies: [],
      enemyPassives: currentEnemyPassives,
    });
    const incoming = resolveShieldedHit(
      curEnemyStats.attack,
      preDamage.effectiveDef,
      shield,
      Math.random,
      preDamage.critChance,
    );
    let dmg = incoming.dmg;
    const remainingShield = incoming.shield;
    if (incoming.isCrit && preDamage.critBoosts.length > 0) {
      queuePassivePop('surge', `${preDamage.critBoosts[0].source} · colpo critico!`);
    }
    if (ghostMode) {
      const gAtk = resolveGhostAttackPassives({
        ec: b.current.enemyChar,
        enemyName: currentEnemy.nome,
        dmg,
        enemyHp: b.current.enemyHp,
        enemyMaxHp: currentEnemy.stats.health,
        playerHp: b.current.playerHp,
        playerMaxHp: maxHp,
      });
      b.current.enemyChar = gAtk.ec;
      dmg = gAtk.dmg;
      b.current.enemyHp = gAtk.enemyHp;
      applyGhostCues(gAtk.cues);
    }

    const offensive = resolveOffensiveMultipliers({
      dmg,
      isCrit: incoming.isCrit,
      synergies: [],
      enemyPassives: currentEnemyPassives,
      attackerHp: b.current.enemyHp,
      attackerMaxHp: currentEnemy.stats.health,
      targetHp: b.current.playerHp,
      targetMaxHp: maxHp,
      attacksMade: b.current.enemyAttacks,
      passiveScale,
      terrainId: activeTerrain.terrain?.id,
      turn: b.current.turnCount,
      sudden,
    });
    dmg = offensive.dmg;
    for (const trig of offensive.triggers) {
      queuePassivePop('surge', `${currentEnemy.nome} · ${trig.source} (+${trig.amount})`);
      addLog(`⚡ ${trig.source} attiva: +${trig.amount} danni nemici!`);
    }

    const telegraphedStrike = !ghostMode && (b.current.enemyTelegraph || (training && Boolean(trainingConfigRef.current.dummyTelegraph)));
    b.current.enemyTelegraph = false;
    if (telegraphedStrike) {
      const charged = applyTelegraphMultiplier(dmg, true);
      dmg = charged.dmg;
      emitLive('telegraph', 'enemy', 700);
      queuePassivePop('surge', `💥 CARICA LETALE · +${charged.bonus} danni (×1.5)!`);
      addLog(`💥 CARICA LETALE! ${currentEnemy.nome} scatena il colpo caricato (×1.5)!`);
    }

    const incomingMod = resolveIncomingMitigation({
      dmg,
      synergies: synergiesRef.current,
      enemyPassives: [],
      tonic: b.current.tonic,
      defenderHp: b.current.playerHp,
      defenderMaxHp: maxHp,
      hitsTaken: b.current.playerHitsTaken,
      passiveScale,
    });
    dmg = incomingMod.dmg;
    if (incomingMod.bastionUsed) b.current.tonic.bastionHitsLeft -= 1;
    for (const trig of incomingMod.triggers) {
      recordPassiveImpact(trig.source, { mitigated: trig.amount });
      queuePassivePop('ward', `${trig.source} · −${trig.amount} danni`);
    }
    b.current.playerHitsTaken += 1;

    const activeTrainingPreset: TrainingDamagePreset = training
      ? (options?.damageOverride ?? trainingConfigRef.current.damagePreset)
      : 'normal';
    if (training && isFixedTrainingDamage(activeTrainingPreset)) {
      dmg = computeTrainingDummyDamage(activeTrainingPreset, {
        normalDamage: dmg,
        playerHp: b.current.playerHp,
        playerMaxHp: maxHp,
      });
    }

    const playerWasGuarding = b.current.playerGuarding;
    b.current.playerGuarding = false;
    if (playerWasGuarding) {
      const guarded = computeGuardedDamage(dmg);
      dmg = guarded.dmg;
      recordPassiveImpact('Guardia', { mitigated: guarded.mitigated });
      emitLive('guard', 'player', 900);
      feedback('ward', `Guardia · −${guarded.mitigated} danni (−50%)`);
      addLog(`🛡️ Guardia attiva: danni ridotti del 50% (−${guarded.mitigated})!`);
    }

    // Scudo attivo da Skill Firma / Ultima assorbe prima degli HP
    if (b.current.playerActive.status.shield > 0 && dmg > 0) {
      const shielded = absorbWithShield(b.current.playerActive.status, dmg);
      if (shielded.absorbed > 0) {
        dmg = shielded.remainingDmg;
        queuePassivePop('ward', `🛡️ Scudo −${shielded.absorbed}`);
      }
    }
    const rosterResponse=b.current.roster?resolveRosterResponse(b.current.roster,dmg,b.current.playerHp,b.current.enemyHp,maxHp):null;
    if(rosterResponse)dmg=rosterResponse.damage;
    const micheleInput = training && options?.bypassFounder && b.current.passives
      ? { ...b.current.passives, founderUsed: true }
      : b.current.passives;
    const response = resolveMicheleResponse(micheleInput, dmg, b.current.playerHp, b.current.enemyHp, maxHp, b.current.trap);
    if(rosterResponse){
      b.current.roster=rosterResponse.state;
      response.playerHp=rosterResponse.playerHp;
      response.enemyHp=rosterResponse.enemyHp;
      rosterFeedback(rosterResponse.events);
      if(rosterResponse.healed){recordPassiveImpact('Passiva difensiva', { healing: rosterResponse.healed });popup('player',`+${rosterResponse.healed}`,'heal');}
      if(rosterResponse.reflected){recordPassiveImpact('Contrattacco', { bonusDamage: rosterResponse.reflected });popup('enemy',`-${rosterResponse.reflected}`,'normal');}
    }
    if (
      training &&
      trainingConfigRef.current.surviveAtOneHp &&
      activeTrainingPreset !== 'lethal' &&
      !options?.bypassFounder &&
      response.playerHp <= 0
    ) {
      response.playerHp = 1;
      response.outcome = response.enemyHp <= 0 ? 'victory' : null;
    }
    b.current.shield = remainingShield;
    b.current.playerHp = response.playerHp;
    b.current.enemyHp = response.enemyHp;
    b.current.trap = response.trap;
    b.current.passives = response.state;

    // Shared post-damage effects: thorns reflect, magma-burn, Elisir Vitale emergency heal
    const actualTaken = Math.max(0, hpBeforeHit - b.current.playerHp);
    if (actualTaken > 0) addEnergy(b.current.playerActive, ENERGY_ON_HIT_TAKEN);
    const postEffects = resolvePostDamageEffects({
      dmg,
      actualDamageTaken: actualTaken,
      attackerSynergies: [],
      attackerEnemyPassives: currentEnemyPassives,
      defenderSynergies: synergiesRef.current,
      defenderEnemyPassives: [],
      defenderTonic: b.current.tonic,
      attackerHp: b.current.enemyHp,
      attackerMaxHp: currentEnemy.stats.health,
      defenderHp: b.current.playerHp,
      defenderMaxHp: maxHp,
      attackerAttacksMade: b.current.enemyAttacks,
      turn: b.current.turnCount,
      passiveScale,
      healMult,
    });
    for (const refl of postEffects.defenderReflects) {
      if (b.current.enemyHp <= 0) break;
      b.current.enemyHp = Math.max(0, b.current.enemyHp - refl.amount);
      recordPassiveImpact(refl.source, { bonusDamage: refl.amount });
      popup('enemy', `-${refl.amount}`, 'normal');
      queuePassivePop('counter', `${refl.source} · riflette ${refl.amount}`);
      addLog(`🛡️ ${refl.source}: rifletti ${refl.amount} danni!`);
    }
    for (const burn of postEffects.defenderBurns) {
      if (b.current.playerHp <= 0) break;
      b.current.playerHp = Math.max(0, b.current.playerHp - burn.amount);
      popup('player', `-${burn.amount}`, 'bleed');
      queuePassivePop('bleed', `${burn.source} · −${burn.amount} HP`);
      addLog(`🔥 ${burn.source}: subisci ${burn.amount} danni da ustione!`);
    }
    if (postEffects.defenderEmergencyHeal > 0 && b.current.playerHp > 0) {
      b.current.tonic.emergencyHealUsed = true;
      const eHeal = Math.min(maxHp - b.current.playerHp, postEffects.defenderEmergencyHeal);
      if (eHeal > 0) {
        b.current.playerHp += eHeal;
        recordPassiveImpact('Elisir Vitale', { healing: eHeal });
        popup('player', `+${eHeal}`, 'heal');
        queuePassivePop('siphon', `Elisir Vitale · +${eHeal} HP`);
        addLog(`🧪 Elisir Vitale: recupero d’emergenza +${eHeal} HP!`);
      }
    }

    const bleeding = resolveCanineBleed(b.current.antonio, b.current.enemyHp, currentEnemy.stats.health);
    b.current.antonio = bleeding.state;
    b.current.enemyHp = bleeding.enemyHp;
    if (ghostMode) {
      const gPost = resolveGhostPostAttack({
        ec: b.current.enemyChar,
        enemyName: currentEnemy.nome,
        isCrit: incoming.isCrit,
        enemyHp: b.current.enemyHp,
        enemyMaxHp: currentEnemy.stats.health,
        playerHp: b.current.playerHp,
      });
      b.current.enemyChar = gPost.ec;
      b.current.enemyHp = gPost.enemyHp;
      b.current.playerHp = gPost.playerHp;
      applyGhostCues(gPost.cues);
    }
    if (playerWasGuarding && b.current.playerHp > 0 && b.current.enemyHp > 0) {
      const counterDmg = computeGuardCounterDamage(myStats.attack, curEnemyStats.defense);
      b.current.enemyHp = Math.max(0, b.current.enemyHp - counterDmg);
      recordPassiveImpact('Contrattacco', { bonusDamage: counterDmg });
      emitLive('counter', 'player', 750);
      const counterDelay = liveImpactDelay();
      later(() => combatSfx.current?.playBlock(true), counterDelay + 140);
      popup('enemy', `-${counterDmg}`, 'crit');
      queuePassivePop('counter', `⚡ Contrattacco · ${counterDmg} danni!`);
      addLog(`⚡ Contrattacco! Infliggi ${counterDmg} danni a ${currentEnemy.nome}!`);
    }
    // Stance / Contrattacco da Carte Abilità + consumo Equilibrio giocatore sui colpi subiti
    const activeCardStatus = b.current.cardState.player.active.status;
    if (!playerWasGuarding && activeCardStatus.counter && b.current.playerHp > 0 && b.current.enemyHp > 0) {
      const stanceCounterDmg = Math.max(4, Math.round(computeGuardCounterDamage(myStats.attack, curEnemyStats.defense) * Math.max(0.7, activeCardStatus.counter.ratio)));
      b.current.enemyHp = Math.max(0, b.current.enemyHp - stanceCounterDmg);
      activeCardStatus.counter = null;
      recordPassiveImpact('Contrattacco Stance', { bonusDamage: stanceCounterDmg });
      emitLive('counter', 'player', 750);
      later(() => combatSfx.current?.playStanceLock(true), liveImpactDelay() + 140);
      popup('enemy', `-${stanceCounterDmg}!`, 'crit');
      queuePassivePop('counter', `🌀 Contrattacco Stance · ${stanceCounterDmg} danni!`);
      addLog(`🌀 Contrattacco Stance! Infliggi ${stanceCounterDmg} danni!`);
    }
    if (actualTaken > 0 && b.current.playerHp > 0 && b.current.cardState.player.active.staggeredTurns <= 0) {
      const postureLoss = telegraphedStrike ? 32 : 18;
      const nextPosture = Math.max(0, b.current.cardState.player.active.posture - postureLoss);
      b.current.cardState.player.active.posture = nextPosture;
      if (nextPosture === 0) {
        b.current.cardState.player.active.staggeredTurns = 1;
        emitLive('posture-break', 'player', 1000, undefined, { postureBroken: true, callout: 'ROTTO! +50% DMG' });
        combatSfx.current?.playPostureBreak();
        queuePassivePop('bleed', `💥 EQUILIBRIO ROTTO su ${b.current.activeName}!`);
      }
    }
    const playerFell = b.current.playerHp <= 0;
    const enemyFell = b.current.enemyHp <= 0;
    const playerTaggedIn = playerFell && tryRelayTagIn();
    if (enemyFell) tryEnemyRelayTagIn();
    const enemyOutcome = b.current.playerHp <= 0 ? 'defeat' : b.current.enemyHp <= 0 ? 'victory' : null;
    if (!playerTaggedIn) {
      b.current.duo = enemyOutcome
        ? clearDuoPassives(b.current.duo)
        : queueBreeze(b.current.duo, Math.max(0, hpBeforeHit - b.current.playerHp), maxHp);
      if (b.current.ugo && !enemyOutcome) {
        const regen=recoverUgoDamage(b.current.ugo,hpBeforeHit,b.current.playerHp,maxHp,b.current.enemyHp,'enemy');
        b.current.playerHp=regen.playerHp;
        if(regen.healed>0){recordPassiveImpact('REGEN', { healing: regen.healed });visual('regen',250,{heal:regen.healed});ugoAudio.current?.play('regen',70);addLog(`REGEN: +${regen.healed} HP, 90% della perdita effettiva.`);}
      }
    }
    combatSfx.current?.playAttack();
    playBattleSound('hit', { isCrit: incoming.isCrit, blocked: playerWasGuarding });
    if (playerFell || enemyFell) {
      const koDelay = liveImpactDelay();
      if (koDelay > 0) later(() => combatSfx.current?.playKo(), koDelay + 60);
      else combatSfx.current?.playKo();
    }
    hit('player');
    popup('player', `-${dmg}`, 'normal');
    addLog(`👾 ${currentEnemy.nome} ti infligge ${dmg} danni!`);
    if (response.founderActivated) {recordPassiveImpact('Fondatore', { mitigated: dmg });emitLive('founder','player',900);feedback('founder','Fondatore · resiste a 1 HP');addLog('Fondatore: resisti al colpo letale con 1 HP. Carica consumata.');}
    if (shield && !remainingShield) addLog('🛡️ Scudo terminato.');
    if (response.reflected > 0) {
      popup('enemy', `-${response.reflected}`, 'normal');
      addLog(`🪤 Trappola riflette ${response.reflected} ${response.reflected === 1 ? 'danno' : 'danni'}!`);
    }
    if (bleeding.damage > 0) {
      recordPassiveImpact('Sanguinamento', { bonusDamage: bleeding.damage });
      feedback('bleed',`Sanguinamento · −${bleeding.damage} HP`);
      popup('enemy', `-${bleeding.damage}`, 'bleed');
      addLog(`Sanguinamento: ${bleeding.damage} HP persi · ${bleeding.state!.bleedTurns} turni rimasti.${bleeding.state!.bleedTurns === 0 ? ' ATK nemico ripristinato.' : ''}`);
    }
    if (!playerTaggedIn) settleStepanAction(Math.max(0, hpBeforeHit - b.current.playerHp));
    b.current.cooldown = Math.max(0, b.current.cooldown - 1);
    if (enemyOutcome) {
      b.current.playerTurn = false;
      b.current.rapidity = null;
      b.current.actionsRemaining = 0;
      b.current.enemyTelegraph = false;
      later(() => finish(enemyOutcome === 'victory'), enemyOutcome === 'victory' ? 400 : 600);
    } else if (!playerTaggedIn && b.current.passives?.form === 'charging') {
      armBossTelegraphIfNeeded();
      b.current.transforming = true;
      emitLive('transformation','player',TRANSFORMATION_MS);
      b.current.playerTurn = false;
      combatAudio.current?.stop();
      transformationAudio.current?.play();
      addLog('Michele ritrova la sua forza… Risveglio!');
      later(() => {
        if (b.current.over || !b.current.transforming) return;
        const transformed = completeMicheleTransformation(b.current.passives, b.current.playerHp, maxHp);
        b.current.passives = transformed.state;
        b.current.playerHp = transformed.playerHp;
        b.current.transforming = false;
        transformationAudio.current?.stop();
        recordPassiveImpact('Risveglio', { healing: transformed.healed });
        popup('player', `+${transformed.healed}`, 'heal');
        addLog(`Risveglio: +${transformed.healed} HP, ATK +66%, DEF +33% fino alla fine dello scontro.`);
        beginPlayerTurn();
        render();
      }, TRANSFORMATION_MS, 'transform');
    } else if (!playerTaggedIn && startCanineSequence(Math.max(0, hpBeforeHit - b.current.playerHp), beginPlayerTurn)) {
      armBossTelegraphIfNeeded();
      // La continuazione apre il turno una sola volta, dopo la sequenza.
    } else if (b.current.duo) {
      armBossTelegraphIfNeeded();
      // Mostra il recupero in attesa durante l'impatto, poi apre un solo turno.
      later(() => { beginPlayerTurn(); render(); }, liveActiveRef.current ? GODOT_ACTION_MS : 650);
    } else if (liveActiveRef.current) {
      armBossTelegraphIfNeeded();
      later(() => { beginPlayerTurn(); render(); }, GODOT_ACTION_MS);
    } else {
      armBossTelegraphIfNeeded();
      beginPlayerTurn();
    }
    render();
  }

  function settleStepanAction(damageTaken: number) {
    const result = resolveRimpatriata(b.current.stepan, b.current.playerHp, b.current.enemyHp, b.current.activePlayer.health, damageTaken);
    b.current.stepan = result.state;
    b.current.playerHp = result.playerHp;
    if (result.activated) {
      feedback('reunion',`Rimpatriata · +${result.healed} HP`);
      // Se confusione e cura coincidono, separa solo i popup, mai la risoluzione degli HP.
      later(() => popup('player', `+${result.healed}`, 'heal'), 250);
      addLog(`Rimpatriata: recuperi ${result.healed} HP. Carica usata per questo scontro.`);
    }
    return result.outcome;
  }

  function applyStepanAttack(finalDamage: number) {
    const direct = resolveStepanAttack(b.current.stepan, finalDamage, b.current.playerHp, b.current.enemyHp);
    b.current.stepan = direct.state;
    b.current.playerHp = direct.playerHp;
    b.current.enemyHp = direct.enemyHp;
    if (direct.empowered) {
      feedback('confusion',`Combinazione inaspettata · +50% · confusione −${direct.selfDamage} HP`);
      if (direct.selfDamage > 0) popup('player', `-${direct.selfDamage}`, 'confusion');
      addLog(`Combinazione inaspettata: +50% danni, ${direct.selfDamage} HP di autodanno · ${direct.state!.attacks}/3 attacchi confusi.${direct.state!.attacks === 3 ? ' Bonus e confusione conclusi.' : ''}`);
    }
    const waiting = b.current.antonio?.bleedReady;
    b.current.antonio = applyCanineBleed(b.current.antonio, b.current.playerHp, b.current.enemyHp);
    if (waiting && b.current.antonio?.bleedTurns === 3) addLog('Rinforzi canini: sanguinamento applicato per tre turni nemici, ATK avversario −10%.');
    return direct.damage;
  }

  function afterPlayerAction(hpBefore = b.current.playerHp) {
    const outcome = settleStepanAction(Math.max(0, hpBefore - b.current.playerHp));
    if (outcome === 'defeat') {
      b.current.playerTurn = false;
      b.current.actionsRemaining = 0;
      b.current.rapidity = null;
      b.current.trap = null;
      later(() => finish(false), 600);
      render();
      return;
    }
    if (startCanineSequence(Math.max(0, hpBefore - b.current.playerHp), continuePlayerAction)) {
      render();
      return;
    }
    continuePlayerAction();
  }

  function startMarcoIraSequence() {
    if (!isMarcoIraReady(b.current.roster, b.current.playerHp, b.current.enemyHp)) return false;
    b.current.transforming = true;
    b.current.marcoIraCharging = true;
    b.current.playerTurn = false;
    b.current.actionsRemaining = 0;
    const launch = () => {
      if (b.current.over || !b.current.transforming) return;
      const ira = resolveRosterTurnEnd(b.current.roster, b.current.playerHp, b.current.enemyHp, b.current.activePlayer.health);
      if (!ira.events.length) {
        b.current.marcoIraCharging = false;
        b.current.transforming = false;
        later(enemyTurn, 350);
        render();
        return;
      }
      if (liveActiveRef.current) emitLive('marco-ira', 'player', MARCO_IRA_MS);
      addLog('🔥 Ira del Murcia! Marco scopre la pentola vuota e si prepara al lancio!');
      const impactDelay = liveActiveRef.current ? MARCO_IRA_IMPACT_MS : 250;
      const finishDelay = liveActiveRef.current ? MARCO_IRA_MS : 600;
      let impactApplied = false;
      const applyImpact = () => {
        if (impactApplied || b.current.over) return;
        impactApplied = true;
        b.current.playerHp = ira.playerHp;
        b.current.enemyHp = ira.enemyHp;
        if (ira.healed) {
          recordPassiveImpact('Ira del Murcia', { healing: ira.healed });
          popup('player', `+${ira.healed}`, 'heal');
        }
        if (ira.damage) {
          recordPassiveImpact('Ira del Murcia', { bonusDamage: ira.damage });
          if (liveActiveRef.current) emitLive('impact', 'enemy', 600);
          else hit('enemy');
          combatSfx.current?.playHit(true);
          popup('enemy', `-${ira.damage}`, 'crit');
        }
        render();
      };
      later(applyImpact, impactDelay, 'transform');
      later(() => {
        if (b.current.over || !b.current.transforming) return;
        applyImpact();
        b.current.roster = ira.state;
        b.current.marcoIraCharging = false;
        b.current.transforming = false;
        rosterFeedback(ira.events);
        if (b.current.enemyHp <= 0) {
          if (tryEnemyRelayTagIn()) {
            later(enemyTurn, 500);
          } else {
            b.current.trap = null;
            b.current.rapidity = null;
            later(() => finish(true), 400);
          }
        } else {
          if (b.current.rapidity === 'active') b.current.rapidity = null;
          scheduleEnemyReply(liveActiveRef.current ? 450 : 600);
        }
        render();
      }, finishDelay, 'transform');
      render();
    };
    if (liveActiveRef.current) later(launch, liveImpactDelay() + 260, 'transform');
    else launch();
    render();
    return true;
  }

  function continuePlayerAction() {
    const next = resolvePlayerAction(b.current.actionsRemaining, b.current.enemyHp);
    if (next.next !== 'player') {
      b.current.playerGuardCooldown = tickGuardCooldown(b.current.playerGuardCooldown);
    }
    if (next.next !== 'player' && next.next !== 'victory' && startMarcoIraSequence()) {
      return;
    }
    if (next.next !== 'player') closeAntonioTurn();
    b.current.actionsRemaining = next.actionsRemaining;
    b.current.playerTurn = false;
    if (next.next === 'victory') {
      b.current.trap = null;
      b.current.rapidity = null;
      later(() => finish(true), 400);
    } else if (next.next === 'player') {
      later(() => {
        if (b.current.over || b.current.playerHp <= 0 || b.current.enemyHp <= 0) return;
        b.current.playerTurn = true;
        render();
      }, liveActiveRef.current ? GODOT_ACTION_MS : 350);
    } else {
      if (b.current.rapidity === 'active') b.current.rapidity = null;
      scheduleEnemyReply(liveActiveRef.current ? GODOT_ACTION_MS + 100 : 700);
    }
    render();
  }

  function scheduleEnemyReply(delayMs: number) {
    if (training && trainingConfigRef.current.dummyMode === 'stand') {
      later(() => {
        if (b.current.over || b.current.transforming || b.current.playerHp <= 0 || b.current.enemyHp <= 0) return;
        beginPlayerTurn();
        render();
      }, delayMs);
      return;
    }
    later(() => enemyTurn(), delayMs);
  }

  function resetTrainingBattle() {
    if (!training) return;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    ugoClock.current?.dispose();
    const freshClock = new BattleTimeline();
    freshClock.setSpeed(speedRef.current);
    ugoClock.current = freshClock;
    if (pauseReasons.current.paused) freshClock.pause();
    liveCues.current = [];
    ugoEvents.current = [];
    ugoDeath.current = false;
    transformationAudio.current?.stop();
    combatAudio.current?.stop();
    ugoAudio.current?.setMusic(null);
    ugoAudio.current?.cutTail();
    b.current.over = false;
    b.current.liveOutcome = '';
    b.current.playerHp = initialPlayer.health;
    b.current.enemyHp = initialEnemy.stats.health;
    b.current.turnCount = 1;
    b.current.playerAttacks = 0;
    b.current.enemyAttacks = 0;
    b.current.playerHitsTaken = 0;
    b.current.enemyHitsTaken = 0;
    b.current.playerGuarding = false;
    b.current.playerGuardCooldown = 0;
    b.current.enemyTelegraph = Boolean(trainingConfigRef.current.dummyTelegraph);
    b.current.bossThresholdTelegraphUsed = false;
    b.current.cooldown = 0;
    b.current.shield = null;
    b.current.guaranteedCrit = false;
    b.current.trap = null;
    b.current.rapidity = null;
    b.current.actionsRemaining = 1;
    b.current.passives = createMichelePassives(initialName);
    b.current.duo = createMicheleBrunoPassives(initialName);
    b.current.stepan = createStepanCesariniPassives(initialName);
    b.current.antonio = createAntonioPassives(initialName);
    b.current.ugo = createUgoPassives(initialName);
    b.current.roster = createRosterPassives(initialName);
    b.current.ugoScene = null;
    b.current.transforming = false;
    b.current.marcoIraCharging = false;
    b.current.playerTurn = true;
    setOutcome(null);
    setPassiveFeedback(null);
    setPassiveQueue([]);
    setPopups([]);
    addLog('↺ Laboratorio ripristinato: HP al massimo, forme e passive azzerate.');
    render();
  }

  function setTrainingPlayerHp(ratioOrOne: number | '1hp') {
    if (!training || b.current.over || b.current.transforming) return;
    const maxHp = b.current.activePlayer.health;
    const target = ratioOrOne === '1hp' ? 1 : Math.max(1, Math.min(maxHp, Math.floor(maxHp * ratioOrOne)));
    b.current.playerHp = target;
    addLog(`🧪 HP personaggio impostati a ${target}/${maxHp} (${Math.round((target / maxHp) * 100)}%).`);
    render();
  }

  function setTrainingEnemyHp(ratioOrOne: number | '1hp') {
    if (!training || b.current.over || b.current.transforming) return;
    const maxHp = b.current.activeEnemy.stats.health;
    const target = ratioOrOne === '1hp' ? 1 : Math.max(1, Math.min(maxHp, Math.floor(maxHp * ratioOrOne)));
    b.current.enemyHp = target;
    addLog(`🪵 HP manichino impostati a ${target.toLocaleString('it-IT')}/${maxHp.toLocaleString('it-IT')}.`);
    render();
  }

  function triggerTrainingDummyHit(damageOverride?: TrainingDamagePreset, bypassFounder = false) {
    if (!training || b.current.over || b.current.transforming || b.current.godotLoading) return;
    transformationAudio.current?.unlock();
    combatAudio.current?.unlock();
    combatSfx.current?.unlock();
    ugoAudio.current?.unlock();
    b.current.playerTurn = false;
    enemyTurn({ forced: true, damageOverride, bypassFounder });
  }

  function triggerTrainingEnemyKo() {
    if (!training || b.current.over || b.current.transforming || b.current.godotLoading) return;
    b.current.enemyHp = 1;
    b.current.playerTurn = true;
    b.current.actionsRemaining = Math.max(1, b.current.actionsRemaining);
    render();
    attack();
  }

  function runTrainingUgoSlot(kind: 'jackpot' | 'pair' | 'miss') {
    const state = b.current.ugo;
    if (!state) return;
    const maxHp = b.current.activePlayer.health;
    const reels: readonly [number, number, number] =
      kind === 'jackpot' ? [7, 7, 7] : kind === 'pair' ? [7, 7, 3] : [2, 5, 8];
    const nextTurn = Math.max(1, state.turn + 1);
    const healed = kind === 'jackpot' ? Math.min(maxHp - b.current.playerHp, Math.floor(maxHp * 0.4)) : 0;
    const resolvedState = {
      ...state,
      turn: nextTurn,
      domainUntil: kind === 'jackpot' ? 0 : Math.max(state.domainUntil, nextTurn + 2),
      jackpotUntil: kind === 'jackpot' ? nextTurn + 3 : state.jackpotUntil,
      pairUntil: kind === 'pair' ? nextTurn + 1 : state.pairUntil,
      luck: kind === 'miss' ? Math.min(100, state.luck + 25) : state.luck,
    };
    b.current.transforming = true;
    b.current.playerTurn = false;
    b.current.ugoScene = 'Slot del dominio (prova)';
    focusUgoArena();
    visual('slot', 3000, { reels, result: kind });
    ugoAudio.current?.unlock();
    ugoAudio.current?.setMusic(null);
    ugoAudio.current?.play('slot-spin');
    for (const stop of [1500, 2100, 2700]) later(() => ugoAudio.current?.play('slot-stop'), stop);
    later(() => {
      if (b.current.over) return;
      b.current.ugo = resolvedState;
      b.current.playerHp = Math.min(maxHp, b.current.playerHp + healed);
      if (healed > 0) popup('player', `+${healed}`, 'heal');
      if (kind !== 'jackpot') ugoAudio.current?.play(kind === 'pair' ? 'slot-pair' : 'slot-miss');
      addLog(`🎰 Prova Slot ${reels.join('–')} · ${kind === 'jackpot' ? 'JACKPOT!' : kind === 'pair' ? 'COPPIA VINCENTE' : 'nessuna corrispondenza'}.`);
      render();
    }, 2700, 'transform');
    later(() => {
      if (b.current.over) return;
      if (kind === 'jackpot') {
        b.current.ugoScene = 'Jackpot';
        visual('jackpot', 2000, { reels, heal: healed });
        ugoAudio.current?.play('jackpot');
        ugoAudio.current?.setMusic('jackpot');
        render();
        later(() => {
          if (b.current.over) return;
          b.current.transforming = false;
          b.current.ugoScene = null;
          b.current.playerTurn = true;
          render();
        }, 2000, 'transform');
      } else {
        b.current.transforming = false;
        b.current.ugoScene = null;
        b.current.playerTurn = true;
        render();
      }
    }, 3000, 'transform');
    render();
  }

  function runTrainingUgoCoin(heads: boolean) {
    const state = b.current.ugo;
    if (!state) return;
    const maxHp = b.current.activePlayer.health;
    const nextTurn = Math.max(1, state.turn + 1);
    const healed = heads ? Math.min(maxHp - b.current.playerHp, Math.floor(maxHp * 0.45)) : 0;
    b.current.transforming = true;
    b.current.playerTurn = false;
    b.current.ugoScene = 'Ultima puntata (prova)';
    focusUgoArena();
    visual('coin', 450, { heads, heal: healed });
    ugoAudio.current?.unlock();
    ugoAudio.current?.play('coin');
    addLog(heads ? '🪙 Prova Ultima Puntata · TESTA! Jackpot attivo.' : '🪙 Prova Ultima Puntata · CROCE! Malus maledizione attivo.');
    later(() => {
      if (b.current.over) return;
      b.current.ugo = heads
        ? { ...state, turn: nextTurn, used: true, jackpotUntil: nextTurn + 2, domainUntil: 0, restUntil: 0 }
        : { ...state, turn: nextTurn, used: true, curse: true, luck: Math.max(0, state.luck - 40), charge: 0 };
      if (healed > 0) {
        b.current.playerHp = Math.min(maxHp, b.current.playerHp + healed);
        popup('player', `+${healed}`, 'heal');
      }
      ugoAudio.current?.play(heads ? 'heads' : 'tails');
      if (heads) ugoAudio.current?.setMusic('jackpot');
      render();
    }, 300, 'transform');
    later(() => {
      if (b.current.over) return;
      b.current.transforming = false;
      b.current.ugoScene = null;
      b.current.playerTurn = true;
      render();
    }, 450, 'transform');
    render();
  }

  function runTrainingCharacterAction(actionId: string) {
    if (!training || b.current.over || b.current.transforming || b.current.godotLoading) return;
    transformationAudio.current?.unlock();
    combatAudio.current?.unlock();
    combatSfx.current?.unlock();
    ugoAudio.current?.unlock();
    const maxHp = b.current.activePlayer.health;

    // --- Michele Castaldo ---
    if (actionId === 'michele-prime-third' && b.current.passives) {
      b.current.passives = { ...b.current.passives, attacks: 2 };
      addLog('⚡ Il Terzo caricato (2/3): il prossimo attacco lancerà il raggio +33%!');
      render();
      return;
    }
    if (actionId === 'michele-fire-third' && b.current.passives) {
      b.current.passives = { ...b.current.passives, attacks: 2 };
      b.current.playerTurn = true;
      b.current.actionsRemaining = Math.max(1, b.current.actionsRemaining);
      render();
      attack();
      return;
    }
    if (actionId === 'michele-founder' && b.current.passives) {
      b.current.passives = { ...b.current.passives, founderUsed: false, form: 'base' };
      if (b.current.playerHp <= 0) b.current.playerHp = Math.max(1, Math.floor(maxHp * 0.4));
      render();
      triggerTrainingDummyHit('lethal');
      return;
    }
    if (actionId === 'michele-transform' && b.current.passives) {
      b.current.passives = { ...b.current.passives, form: 'charging' };
      b.current.transforming = true;
      b.current.playerTurn = false;
      emitLive('transformation', 'player', TRANSFORMATION_MS);
      combatAudio.current?.stop();
      transformationAudio.current?.play();
      addLog('✨ Prova Trasformazione: Michele avvia Risveglio!');
      later(() => {
        if (b.current.over || !b.current.transforming) return;
        const transformed = completeMicheleTransformation(b.current.passives, b.current.playerHp, maxHp);
        b.current.passives = transformed.state;
        b.current.playerHp = transformed.playerHp;
        b.current.transforming = false;
        transformationAudio.current?.stop();
        if (transformed.healed > 0) popup('player', `+${transformed.healed}`, 'heal');
        addLog('✨ Risveglio completato: ATK +66%, DEF +33%!');
        b.current.playerTurn = true;
        render();
      }, TRANSFORMATION_MS, 'transform');
      render();
      return;
    }
    if (actionId === 'michele-toggle-form' && b.current.passives) {
      const nextForm = b.current.passives.form === 'ssj3' ? 'base' : 'ssj3';
      b.current.passives = { ...b.current.passives, form: nextForm };
      addLog(`🔄 Forma Michele impostata su: ${nextForm === 'ssj3' ? 'Risveglio (SS3)' : 'Base'}.`);
      render();
      return;
    }

    // --- Marco Manna ---
    if (actionId === 'marco-pasta-buff' && b.current.roster?.name === 'Marco Manna') {
      const healed = Math.min(maxHp - b.current.playerHp, Math.floor(maxHp * 0.4));
      b.current.playerHp = Math.min(maxHp, b.current.playerHp + healed);
      b.current.roster = {
        ...b.current.roster,
        used: ['pasta-e-piselli'],
        marcoCompletedTurns: 2,
        marcoActiveTurn: 3,
        marcoAttackedThisTurn: false,
      };
      if (healed > 0) popup('player', `+${healed}`, 'heal');
      rosterFeedback([{ kind: 'growth', label: `Pasta e Piselli pronta · +${healed} HP · ATK +70% / DIF +40%` }]);
      render();
      return;
    }
    if (actionId === 'marco-ira' && b.current.roster?.name === 'Marco Manna') {
      b.current.roster = {
        name: 'Marco Manna',
        attacks: 4,
        responses: b.current.roster.responses,
        used: ['pasta-e-piselli'],
        marcoCompletedTurns: 4,
        marcoActiveTurn: 4,
        marcoAttackedThisTurn: true,
      };
      if (b.current.enemyHp < 100) b.current.enemyHp = b.current.activeEnemy.stats.health;
      startMarcoIraSequence();
      return;
    }
    if (actionId === 'marco-toggle-form' && b.current.roster?.name === 'Marco Manna') {
      const rageActive = isMarcoRageActive(b.current.roster);
      b.current.roster = rageActive
        ? createRosterPassives('Marco Manna')
        : {
            name: 'Marco Manna',
            attacks: 4,
            responses: b.current.roster.responses,
            used: ['pasta-e-piselli', 'ira-del-murcia'],
            marcoCompletedTurns: 4,
            marcoActiveTurn: 5,
            marcoAttackedThisTurn: false,
          };
      addLog(`🔄 Forma Marco impostata su: ${rageActive ? 'Fase 1 (Pasta)' : 'Fase 2 (Rage · ATK +50% / DIF +20%)'}.`);
      render();
      return;
    }

    // --- Antonio Marino ---
    if (actionId === 'antonio-popolano' && b.current.antonio) {
      b.current.antonio = consumePopolano(b.current.antonio);
      const pct = b.current.antonio?.skillStep === 1 ? 30 : 15;
      feedback('growth', `Popolano · prossimo colpo +${pct}% ATK`);
      addLog(`⚡ Popolano alternato: prossimo attacco +${pct}% ATK.`);
      render();
      return;
    }
    if (actionId === 'antonio-canine-entry' && b.current.antonio) {
      if (b.current.playerHp * 100 >= maxHp * 40) {
        b.current.playerHp = Math.max(1, Math.floor(maxHp * 0.35));
      }
      b.current.antonio = { ...b.current.antonio, reinforcements: 'ready', turnsRemaining: 0, reinforcedTurn: false };
      startCanineSequence(1, () => {
        beginPlayerTurn();
        render();
      });
      render();
      return;
    }
    if (actionId === 'antonio-canine-attack' && b.current.antonio) {
      b.current.antonio = {
        ...b.current.antonio,
        reinforcements: 'active',
        turnsRemaining: 2,
        reinforcedTurn: true,
        rapidityPending: false,
        bleedReady: true,
      };
      b.current.playerTurn = true;
      b.current.actionsRemaining = Math.max(1, b.current.actionsRemaining);
      render();
      attack();
      return;
    }
    if (actionId === 'antonio-toggle-canine' && b.current.antonio) {
      const active = b.current.antonio.reinforcements === 'active';
      b.current.antonio = active
        ? { ...b.current.antonio, reinforcements: 'ready', turnsRemaining: 0, reinforcedTurn: false, bleedReady: false }
        : { ...b.current.antonio, reinforcements: 'active', turnsRemaining: 2, reinforcedTurn: true, bleedReady: true };
      addLog(`🐺 Rinforzi Canini: ${active ? 'Disattivati' : 'Attivati (ATK +30% + Cane)'}.`);
      render();
      return;
    }

    // --- Ugo e Cesarini ---
    if (actionId === 'ugo-open-domain' && b.current.ugo) {
      const nextTurn = Math.max(1, b.current.ugo.turn + 1);
      b.current.ugo = { ...b.current.ugo, turn: nextTurn, domainUntil: nextTurn + 3, restUntil: 0, charge: 0 };
      b.current.transforming = true;
      b.current.playerTurn = false;
      b.current.ugoScene = 'Apertura del dominio (prova)';
      focusUgoArena();
      visual('domain', UGO_DOMAIN_MS);
      for (const entrance of [UGO_DOMAIN_WORDS.domain, UGO_DOMAIN_WORDS.expansion]) {
        later(() => { if (!b.current.over) ugoAudio.current?.play('domain-impact'); }, entrance);
      }
      ugoAudio.current?.setMusic('domain');
      addLog('🌌 Prova Apertura del Dominio!');
      later(() => {
        if (b.current.over) return;
        b.current.transforming = false;
        b.current.ugoScene = null;
        b.current.playerTurn = true;
        render();
      }, UGO_DOMAIN_MS, 'transform');
      render();
      return;
    }
    if (actionId === 'ugo-slot-jackpot') { runTrainingUgoSlot('jackpot'); return; }
    if (actionId === 'ugo-slot-pair') { runTrainingUgoSlot('pair'); return; }
    if (actionId === 'ugo-slot-miss') { runTrainingUgoSlot('miss'); return; }
    if (actionId === 'ugo-ultima-heads') { runTrainingUgoCoin(true); return; }
    if (actionId === 'ugo-ultima-tails') { runTrainingUgoCoin(false); return; }
    if (actionId === 'ugo-luck-max' && b.current.ugo) {
      b.current.ugo = { ...b.current.ugo, luck: 100, charge: 2 };
      addLog('🍀 Ugo: Fortuna impostata al 100% e Carica Dominio 2/2.');
      render();
      return;
    }
    if (actionId === 'ugo-death' && b.current.ugo) {
      b.current.playerHp = 0;
      b.current.playerTurn = false;
      b.current.transforming = true;
      b.current.ugoScene = 'Scadenza mortale (prova)';
      ugoDeath.current = true;
      visual('death', 450);
      ugoAudio.current?.setMusic(null);
      ugoAudio.current?.play('death');
      addLog('💀 Prova Scadenza Mortale di Ultima Puntata.');
      later(() => finish(false), 450);
      render();
      return;
    }

    // --- Michele e Bruno ---
    if (actionId === 'duo-complete-tasks' && b.current.duo) {
      b.current.duo = { ...b.current.duo, normalAttacks: 3, completed: true };
      feedback('tasks', 'Compiti completati · ATK/DIF +20%');
      addLog('✅ Compiti da svolgere completati: ATK +20%, DIF +20%!');
      render();
      return;
    }
    if (actionId === 'duo-queue-breeze' && b.current.duo) {
      if (b.current.playerHp >= maxHp) b.current.playerHp = Math.max(1, Math.floor(maxHp * 0.75));
      const queued = queueBreeze(b.current.duo, Math.floor(maxHp * 0.25), maxHp);
      const recovery = consumeBreeze(queued, b.current.playerHp, maxHp, b.current.enemyHp);
      b.current.duo = recovery.state;
      b.current.playerHp = recovery.playerHp;
      if (recovery.healed > 0) {
        feedback('breeze', `Leggera Brezza Amichevole · +${recovery.healed} HP`);
        popup('player', `+${recovery.healed}`, 'heal');
        addLog(`🍃 Leggera Brezza Amichevole: recuperi ${recovery.healed} HP!`);
      }
      render();
      return;
    }
    if (actionId === 'duo-next-partner' && b.current.duo) {
      b.current.playerTurn = true;
      b.current.actionsRemaining = Math.max(1, b.current.actionsRemaining);
      attack();
      return;
    }

    // --- Stepan e Cesarini ---
    if (actionId === 'stepan-reset-combo' && b.current.stepan) {
      b.current.stepan = { ...b.current.stepan, attacks: 0 };
      feedback('confusion', 'Combinazione inaspettata · 0/3 pronta');
      addLog('⚡ Combinazione inaspettata azzerata: i prossimi 3 colpi infliggono +50%!');
      render();
      return;
    }
    if (actionId === 'stepan-rimpatriata' && b.current.stepan) {
      b.current.stepan = { ...b.current.stepan, reunionUsed: false };
      if (b.current.playerHp * 100 > maxHp * 55) {
        b.current.playerHp = Math.max(1, Math.floor(maxHp * 0.45));
      }
      render();
      triggerTrainingDummyHit('20pct');
      return;
    }

    // --- Generic 20-card Roster Passives ---
    if (actionId.startsWith('roster-passive:') && b.current.roster) {
      const idx = Number(actionId.split(':')[1]);
      const kit = ROSTER_PASSIVES[b.current.roster.name] ?? [];
      const passive = kit[idx];
      if (!passive) return;
      const r = passive.rule;
      if (r.kind === 'strike') {
        b.current.roster = { ...b.current.roster, attacks: r.opening ? 0 : Math.max(0, r.every - 1) };
        if (r.below !== undefined) {
          const eMax = b.current.activeEnemy.stats.health;
          b.current.enemyHp = Math.max(1, Math.floor(eMax * (r.below - 0.05)));
        }
        b.current.playerTurn = true;
        b.current.actionsRemaining = Math.max(1, b.current.actionsRemaining);
        render();
        attack();
        return;
      }
      if (r.kind === 'growth') {
        const nextBoundary = Math.floor(b.current.roster.attacks / r.every) * r.every + r.every - 1;
        b.current.roster = { ...b.current.roster, attacks: Math.max(0, nextBoundary) };
        b.current.playerTurn = true;
        b.current.actionsRemaining = Math.max(1, b.current.actionsRemaining);
        render();
        attack();
        return;
      }
      if (r.kind === 'drain') {
        if (b.current.playerHp >= maxHp) b.current.playerHp = Math.max(1, Math.floor(maxHp * 0.7));
        b.current.roster = { ...b.current.roster, attacks: Math.max(0, r.every - 1) };
        b.current.playerTurn = true;
        b.current.actionsRemaining = Math.max(1, b.current.actionsRemaining);
        render();
        attack();
        return;
      }
      if (r.kind === 'ward' || r.kind === 'reflect') {
        const opening = r.kind === 'ward' ? r.opening : undefined;
        b.current.roster = { ...b.current.roster, responses: opening ? 0 : Math.max(0, r.every - 1) };
        render();
        triggerTrainingDummyHit('20pct');
        return;
      }
      if (r.kind === 'heal') {
        b.current.roster = { ...b.current.roster, used: b.current.roster.used.filter((id) => id !== passive.id) };
        const targetBeforeHit = Math.max(2, Math.floor(maxHp * Math.min(0.95, r.below + 0.12)));
        b.current.playerHp = targetBeforeHit;
        render();
        triggerTrainingDummyHit('20pct');
      }
    }
  }

  function recordTasks(action: 'attack' | 'skill') {
    const wasCompleted = b.current.duo?.completed;
    b.current.duo = recordDuoAction(b.current.duo, action);
    if (!wasCompleted && b.current.duo?.completed) {feedback('tasks','Compiti completati · ATK/DIF +20%');addLog('Compiti da svolgere completati: attacco +20%, difesa +20% fino alla fine dello scontro.');}
  }

  function attack() {
    if(b.current.godotLoading)return;
    if (ugoClock.current && document.hidden) return;
    if (b.current.transforming || !actionReady(b.current.playerTurn, b.current.over, b.current.playerHp, b.current.enemyHp)) return;
    transformationAudio.current?.unlock();
    combatAudio.current?.unlock();
    combatSfx.current?.unlock();
    if (b.current.ugo && ultimaPuntata(attack)) return;
    if (prepareUgoAttack(performAttack)) return;
    performAttack();
  }

  function performAttack() {
    resetPassiveChain();
    const currentEnemy = b.current.activeEnemy;
    const currentEnemyPassives = ghostMode ? [] : enemyPassivesFor(currentEnemy.nome);
    if (b.current.ugo) b.current.ugo=markUgoAction(b.current.ugo);
    b.current.playerTurn = false;
    b.current.playerAttacks += 1;
    b.current.turnCount += 1;
    const maxHp = b.current.activePlayer.health;
    const hpBefore = b.current.playerHp;
    const enemyHpBefore = b.current.enemyHp;
    const { activeTerrain, sudden, healMult, passiveScale } = resolveTurnEnvironment(
      zoneTerrain,
      b.current.ugo && isUgoDomain(b.current.ugo) ? { owner: 'player', label: 'Dominio di Ugo e Cesarini' } : null,
      b.current.turnCount,
    );

    const myStats = combatStats();
    const curEnemyStats = enemyCombatStats();
    const preDamage = resolvePreDamageStats({
      baseDef: curEnemyStats.defense,
      baseCrit: ugoCritChance(b.current.activePlayer.critChance, b.current.ugo),
      attackerSpeed: myStats.speed,
      defenderSpeed: curEnemyStats.speed,
      attackerAttacksBeforeHit: b.current.playerAttacks - 1,
      turn: b.current.turnCount,
      terrainId: activeTerrain.terrain?.id,
      passiveScale,
      synergies: synergiesRef.current,
      enemyPassives: [],
    });
    for (const ap of preDamage.armorPierces) {
      recordPassiveImpact(ap.source, { bonusDamage: ap.estimatedBonus });
      queuePassivePop('surge', `${ap.source} · perfora difesa`);
    }
    for (const cb of preDamage.critBoosts) {
      recordPassiveImpact(cb.source, {});
      queuePassivePop('surge', `${cb.source} · +CRIT`);
    }

    const canineAttack = b.current.antonio?.reinforcements === 'active';
    const hitResult = calcDamage(myStats.attack, preDamage.effectiveDef, Math.random, b.current.guaranteedCrit, preDamage.critChance);
    if(b.current.antonio){feedback('popolano',`Popolano di Casoria · ATK +${15*(b.current.antonio.skillStep+1)}%`);b.current.antonio=consumePopolano(b.current.antonio);}
    const direct = resolveMicheleAttack(b.current.passives, hitResult.dmg);
    if (direct.empowered) recordPassiveImpact('Il Terzo', { bonusDamage: Math.max(0, direct.damage - hitResult.dmg) });
    emitLive('attack','player',350,canineAttack?'rinforzi-canini':direct.empowered?'michele-il-terzo':undefined);
    b.current.passives = direct.state;

    const offensive = resolveOffensiveMultipliers({
      dmg: direct.damage,
      isCrit: hitResult.isCrit,
      synergies: synergiesRef.current,
      enemyPassives: [],
      attackerHp: b.current.playerHp,
      attackerMaxHp: maxHp,
      targetHp: b.current.enemyHp,
      targetMaxHp: currentEnemy.stats.health,
      attacksMade: b.current.playerAttacks,
      passiveScale,
      terrainId: activeTerrain.terrain?.id,
      turn: b.current.turnCount,
      sudden,
    });
    let adjustedDmg = offensive.dmg;
    for (const trig of offensive.triggers) {
      recordPassiveImpact(trig.source, { bonusDamage: trig.amount });
      queuePassivePop('surge', `${trig.source} · +${trig.amount}`);
    }

    const incomingMod = resolveIncomingMitigation({
      dmg: adjustedDmg,
      synergies: [],
      enemyPassives: currentEnemyPassives,
      defenderHp: b.current.enemyHp,
      defenderMaxHp: currentEnemy.stats.health,
      hitsTaken: b.current.enemyHitsTaken,
      passiveScale,
    });
    adjustedDmg = incomingMod.dmg;
    for (const trig of incomingMod.triggers) {
      queuePassivePop('ward', `${currentEnemy.nome} · ${trig.source} (−${trig.amount})`);
    }
    b.current.enemyHitsTaken += 1;

    const rosterAttack=b.current.roster?resolveRosterAttack(b.current.roster,adjustedDmg,b.current.playerHp,b.current.enemyHp,maxHp,currentEnemy.stats.health):null;
    let dmg:number;
    if(rosterAttack){
      b.current.roster=rosterAttack.state;b.current.playerHp=rosterAttack.playerHp;b.current.enemyHp=rosterAttack.enemyHp;dmg=rosterAttack.damage;
      rosterFeedback(rosterAttack.events);
      if(rosterAttack.healed){recordPassiveImpact('Passiva offensiva', { healing: rosterAttack.healed });popup('player',`+${rosterAttack.healed}`,'heal');}
    }else dmg=applyStepanAttack(adjustedDmg);

    if (ghostMode) {
      const gResp = resolveGhostIncomingResponse({
        ec: b.current.enemyChar,
        enemyName: currentEnemy.nome,
        dmg,
        enemyHpBefore,
        enemyHpAfterRaw: b.current.enemyHp,
        enemyMaxHp: currentEnemy.stats.health,
        playerHp: b.current.playerHp,
      });
      b.current.enemyChar = gResp.ec;
      dmg = gResp.dmg;
      b.current.enemyHp = gResp.enemyHp;
      b.current.playerHp = gResp.playerHp;
      applyGhostCues(gResp.cues);
    }

    const actualEnemyDamage = Math.max(0, enemyHpBefore - b.current.enemyHp);
    const postEffects = resolvePostDamageEffects({
      dmg,
      actualDamageTaken: actualEnemyDamage,
      attackerSynergies: synergiesRef.current,
      attackerEnemyPassives: [],
      defenderSynergies: [],
      defenderEnemyPassives: currentEnemyPassives,
      attackerHp: b.current.playerHp,
      attackerMaxHp: maxHp,
      defenderHp: b.current.enemyHp,
      defenderMaxHp: currentEnemy.stats.health,
      attackerAttacksMade: b.current.playerAttacks,
      turn: b.current.turnCount,
      passiveScale,
      healMult,
    });
    for (const ah of postEffects.attackerHeals) {
      const heal = Math.min(maxHp - b.current.playerHp, ah.amount);
      if (heal > 0) {
        b.current.playerHp += heal;
        recordPassiveImpact(ah.source, { healing: heal });
        popup('player', `+${heal}`, 'heal');
        queuePassivePop('siphon', `${ah.source} · +${heal} HP`);
      }
    }
    for (const refl of postEffects.defenderReflects) {
      if (b.current.playerHp <= 0) break;
      b.current.playerHp = Math.max(0, b.current.playerHp - refl.amount);
      popup('player', `-${refl.amount}`, 'normal');
      queuePassivePop('counter', `${currentEnemy.nome} · ${refl.source} (−${refl.amount})`);
      addLog(`🪞 ${refl.source}: ${currentEnemy.nome} riflette ${refl.amount} danni!`);
    }
    const playerFell = b.current.playerHp <= 0;
    const enemyFell = b.current.enemyHp <= 0;
    const playerTaggedIn = playerFell && tryRelayTagIn();
    if (enemyFell) tryEnemyRelayTagIn();

    const { isCrit } = hitResult;
    b.current.guaranteedCrit = false;
    combatSfx.current?.playAttack();
    const hitDelay = liveActiveRef.current ? liveImpactDelay() : 120;
    const playImpact = () => {
      combatSfx.current?.playHit(isCrit);
      if (enemyFell || playerFell) combatSfx.current?.playKo();
    };
    if (hitDelay > 0) later(playImpact, hitDelay);
    else playImpact();
    if (!playerTaggedIn) settleUgoHit(isCrit);
    hit('enemy');
    popup('enemy', `-${dmg}${isCrit ? '!' : ''}`, isCrit ? 'crit' : 'normal');
    addLog(`⚔️ ${isCrit ? 'CRITICO! ' : ''}Hai inflitto ${dmg} danni!`);
    if (direct.empowered) addLog('Il Terzo: colpo potenziato, +33% di danni finali!');
    b.current.cooldown = Math.max(0, b.current.cooldown - 1);
    addEnergy(b.current.playerActive, ENERGY_ON_ATTACK);
    tickSkillCooldown(b.current.playerActive);
    if (!playerTaggedIn) recordTasks('attack');
    afterPlayerAction(playerTaggedIn ? b.current.playerHp : hpBefore);
  }

  function castActiveMove(kind: 'signature' | 'ultimate') {
    if (b.current.godotLoading) return;
    if (ugoClock.current && document.hidden) return;
    if (b.current.transforming || !actionReady(b.current.playerTurn, b.current.over, b.current.playerHp, b.current.enemyHp)) return;
    const rt = b.current.playerActive;
    if (kind === 'signature' && !canUseSignatureSkill(rt)) return;
    if (kind === 'ultimate' && !canUseUltimate(rt)) return;

    transformationAudio.current?.unlock();
    combatAudio.current?.unlock();
    combatSfx.current?.unlock();
    setSwitchPickerOpen(false);
    resetPassiveChain();

    const kit = characterSkillKit(b.current.activeName);
    const move = kind === 'ultimate' ? kit.ultimate : kit.signature;

    if (kind === 'ultimate') {
      rt.energy = Math.max(0, rt.energy - MAX_ENERGY);
      tickSkillCooldown(rt);
    } else {
      rt.skillCooldown = move.cooldown;
      addEnergy(rt, move.energyGain ?? ENERGY_ON_SKILL);
    }

    b.current.playerTurn = false;
    b.current.playerAttacks += 1;
    b.current.turnCount += 1;
    const maxHp = b.current.activePlayer.health;
    const hpBefore = b.current.playerHp;
    const currentEnemy = b.current.activeEnemy;

    const myStats = combatStats(true);
    const curEnemyStats = enemyCombatStats();
    const res = resolveActiveMoveExecution({
      move,
      casterStats: myStats,
      targetStats: curEnemyStats,
      casterMaxHp: maxHp,
      targetMaxHp: currentEnemy.stats.health,
      casterStatus: rt.status,
      targetStatus: b.current.enemyActive.status,
      critChance: ugoCritChance(b.current.activePlayer.critChance, b.current.ugo),
    });

    const isFast = speedRef.current === 2;
    const pres = resolveSpecialPresentation(b.current.activeName, kind);
    const introMs = isFast ? pres.fastIntroMs : pres.introMs;
    const strikeMs = pres.strikeMs;

    setUltimateCutIn({
      kind,
      side: 'player',
      durationMs: introMs,
      name: b.current.activeName,
      moveName: move.name,
      calloutHeadline: pres.calloutHeadline,
      icon: move.icon,
      accentColor: move.accentColor,
      videoUrl: pres.videoUrl,
      portraitUrl: b.current.antonio?.reinforcements === 'active'
        ? ANTONIO_IMAGE
        : b.current.passives?.form === 'ssj3'
          ? SSJ3_IMAGE
          : imageUrl(b.current.activeName),
    });
    if (kind === 'ultimate') {
      combatSfx.current?.playUltimate(res.vfx, 'cutin');
    } else {
      combatSfx.current?.playSpecial(res.vfx, 'cutin');
    }
    later(() => setUltimateCutIn(null), introMs);

    emitLive(
      kind === 'ultimate' ? 'ultimate' : 'skill',
      'player',
      introMs + strikeMs,
      undefined,
      {
        introMs,
        vfx: res.vfx,
        accentColor: res.accentColor,
        moveName: move.name,
        hits: move.hits ?? 1,
        amount: res.totalDamage,
        critical: res.isCrit,
        callout: res.callouts[0],
      },
    );

    const applyDamageAndSettle = () => {
      if (b.current.over) return;
      const contactOffsetMs = liveActiveRef.current ? Math.round(strikeMs * 0.50) : 160;
      const willEnemyKo = res.totalDamage > 0 && b.current.enemyHp - res.totalDamage <= 0;
      if (res.totalDamage > 0) {
        b.current.enemyHp = Math.max(0, b.current.enemyHp - res.totalDamage);
        emitLive('impact', 'enemy', 600, undefined, {
          vfx: res.vfx,
          accentColor: res.accentColor,
          amount: res.totalDamage,
          critical: res.isCrit,
          hits: move.hits ?? 1,
        });
        later(() => {
          hit('enemy');
          if (kind === 'ultimate') {
            combatSfx.current?.playUltimate(res.vfx, 'impact');
          } else {
            combatSfx.current?.playSpecial(res.vfx, 'impact');
          }
          if (res.hitDamages.length > 1) {
            res.hitDamages.forEach((hd, idx) => {
              const isLastHit = idx === res.hitDamages.length - 1;
              later(() => {
                popup('enemy', `-${hd}${res.isCrit && isLastHit ? '!' : ''}`, res.isCrit && isLastHit ? 'crit' : 'normal');
                if (idx > 0) {
                  combatSfx.current?.playHit(res.isCrit || (kind === 'ultimate' && isLastHit));
                }
                if (willEnemyKo && isLastHit) {
                  combatSfx.current?.playKo();
                }
              }, idx * 110);
            });
          } else {
            popup('enemy', `-${res.totalDamage}${res.isCrit ? '!' : ''}`, res.isCrit ? 'crit' : 'normal');
            if (willEnemyKo) combatSfx.current?.playKo();
          }
        }, contactOffsetMs);
      } else {
        combatSfx.current?.playHeal();
      }

      if (res.healAmount > 0) {
        const actualHeal = Math.min(maxHp - b.current.playerHp, res.healAmount);
        if (actualHeal > 0) {
          b.current.playerHp += actualHeal;
          popup('player', `+${actualHeal}`, 'heal');
        }
      }

      if (res.appliedStun) {
        b.current.enemyTelegraph = false;
      }

      queuePassivePop(kind === 'ultimate' ? 'surge' : 'growth', `${move.icon} ${move.name}${res.callouts.length ? ` · ${res.callouts[0]}` : ''}`);
      addLog(`${move.icon} ${move.name}${res.totalDamage > 0 ? `: ${res.totalDamage} danni!` : '!'}`);

      if (b.current.enemyHp <= 0) {
        tryEnemyRelayTagIn();
      }
      b.current.cooldown = Math.max(0, b.current.cooldown - 1);
      afterPlayerAction(hpBefore);
    };

    later(applyDamageAndSettle, introMs);
    render();
  }

  function guard() {
    if (b.current.godotLoading) return;
    if (ugoClock.current && document.hidden) return;
    if (
      b.current.transforming ||
      !actionReady(b.current.playerTurn, b.current.over, b.current.playerHp, b.current.enemyHp) ||
      !canUseGuard(b.current.playerGuardCooldown)
    ) {
      return;
    }
    transformationAudio.current?.unlock();
    combatAudio.current?.unlock();
    combatSfx.current?.unlock();
    setSwitchPickerOpen(false);
    resetPassiveChain();
    b.current.playerTurn = false;
    b.current.playerGuarding = true;
    b.current.playerGuardCooldown = GUARD_COOLDOWN_TURNS;
    b.current.turnCount += 1;
    b.current.actionsRemaining = 0;
    b.current.rapidity = null;
    b.current.cooldown = Math.max(0, b.current.cooldown - 1);
    addEnergy(b.current.playerActive, ENERGY_ON_GUARD);
    tickSkillCooldown(b.current.playerActive);
    closeAntonioTurn();
    recordPassiveImpact('Guardia', {});
    combatSfx.current?.playBlock(false);
    emitLive('guard', 'player', 900);
    feedback('ward', 'Guardia · −50% danni + contrattacco');
    addLog(`🛡️ ${b.current.activeName} entra in Guardia (−50% danni + contrattacco)!`);
    scheduleEnemyReply(liveActiveRef.current ? 750 : 500);
    render();
  }

  function switchReserve(benchIndex: number) {
    if (b.current.godotLoading) return;
    if (ugoClock.current && document.hidden) return;
    if (
      b.current.transforming ||
      !actionReady(b.current.playerTurn, b.current.over, b.current.playerHp, b.current.enemyHp)
    ) {
      return;
    }
    if (benchIndex < 0 || benchIndex >= reservesRef.current.length) return;
    const incomingName = reservesRef.current[benchIndex];
    const incomingCard = findCard(incomingName);
    if (!incomingCard) return;

    transformationAudio.current?.unlock();
    combatAudio.current?.unlock();
    combatSfx.current?.unlock();
    setSwitchPickerOpen(false);
    resetPassiveChain();

    const savedIncoming = benchStatesRef.current[benchIndex] ?? null;
    const outgoingName = b.current.activeName;
    closeAntonioTurn();

    benchStatesRef.current[benchIndex] = {
      name: outgoingName,
      stats: { ...b.current.activePlayer },
      hp: b.current.playerHp,
      attacks: b.current.playerAttacks,
      hitsTaken: b.current.playerHitsTaken,
      guardCooldown: tickGuardCooldown(b.current.playerGuardCooldown),
      active: b.current.playerActive,
      passives: b.current.passives,
      duo: b.current.duo,
      stepan: b.current.stepan,
      antonio: b.current.antonio,
      ugo: b.current.ugo,
      roster: b.current.roster,
    };
    reservesRef.current[benchIndex] = outgoingName;

    const nextLv = getCardLevel(game.collection, incomingCard.name);
    const nextStats = savedIncoming
      ? savedIncoming.stats
      : ghostMode
        ? normalizePvpStats(incomingCard, nextLv)
        : playerBattleStats(incomingCard, game.equipmentOwnership, nextLv);

    b.current.activeName = incomingCard.name;
    b.current.activePlayer = nextStats;
    b.current.playerHp = savedIncoming && savedIncoming.hp > 0 ? savedIncoming.hp : nextStats.health;
    b.current.playerAttacks = savedIncoming ? savedIncoming.attacks : 0;
    b.current.playerHitsTaken = savedIncoming ? savedIncoming.hitsTaken : 0;
    b.current.playerGuarding = false;
    b.current.playerGuardCooldown = savedIncoming ? savedIncoming.guardCooldown : 0;
    b.current.playerActive = savedIncoming ? savedIncoming.active : createActiveSkillRuntime();
    b.current.shield = null;
    b.current.trap = null;
    b.current.guaranteedCrit = false;
    b.current.passives = savedIncoming ? savedIncoming.passives : createMichelePassives(incomingCard.name);
    b.current.duo = savedIncoming ? savedIncoming.duo : createMicheleBrunoPassives(incomingCard.name);
    b.current.stepan = savedIncoming ? savedIncoming.stepan : createStepanCesariniPassives(incomingCard.name);
    b.current.antonio = savedIncoming ? savedIncoming.antonio : createAntonioPassives(incomingCard.name);
    b.current.ugo = savedIncoming ? savedIncoming.ugo : createUgoPassives(incomingCard.name);
    b.current.roster = savedIncoming ? savedIncoming.roster : createRosterPassives(incomingCard.name);
    synergiesRef.current = ghostMode ? [] : equippedSynergies(incomingCard.name, game.equipmentOwnership);

    b.current.playerTurn = false;
    b.current.turnCount += 1;
    b.current.actionsRemaining = 0;
    b.current.rapidity = null;
    // Aggiorna la mano del motore Card-Combo per il nuovo combattente entrato in campo
    const swCard = switchActiveFighter(syncCardCombatState(), benchIndex);
    if (swCard.switched) {
      b.current.cardState = swCard.state;
    }
    setActiveFighter({ name: incomingCard.name, stats: nextStats });
    combatSfx.current?.playSwitch();
    queuePassivePop('growth', `Cambio Amico · entra ${incomingCard.name}!`);
    addLog(`🔄 Cambio Amico! ${outgoingName} lascia il posto a ${incomingCard.name} (${b.current.playerHp} HP)!`);
    scheduleEnemyReply(liveActiveRef.current ? 750 : 550);
    render();
  }

  function useSkill() {
    if(passiveOnly)return;
    if(b.current.godotLoading)return;
    if (ugoClock.current && document.hidden) return;
    if (b.current.transforming || !actionReady(b.current.playerTurn, b.current.over, b.current.playerHp, b.current.enemyHp) || b.current.cooldown > 0 || !skill) return;
    transformationAudio.current?.unlock();
    combatAudio.current?.unlock();
    combatSfx.current?.unlock();
    if (skill.multiplier && prepareUgoAttack(performSkill)) return;
    performSkill();
  }

  function performSkill() {
    if (passiveOnly || !skill) return;
    if (!skill.multiplier) emitLive('skill','player');
    if (b.current.ugo) {b.current.ugo=markUgoAction(b.current.ugo);ugoAudio.current?.unlock();if(!skill.multiplier)ugoAudio.current?.cutTail();}
    b.current.playerTurn = false;
    const hpBefore = b.current.playerHp;
    if (!b.current.ugo || !skill.multiplier) playBattleSound('skill');
    if (skill.multiplier) {
      const hitResult=calcDamage(combatStats(true).attack, enemy.stats.defense, Math.random, b.current.guaranteedCrit, ugoCritChance(player.critChance,b.current.ugo));
      const skillDamage = Math.floor(hitResult.dmg * skill.multiplier);
      b.current.antonio = consumePopolano(b.current.antonio);
      const direct = resolveMicheleAttack(b.current.passives, skillDamage);
      emitLive('attack','player',350,direct.empowered?'michele-il-terzo':undefined);
      b.current.passives = direct.state;
      const total = applyStepanAttack(direct.damage);
      settleUgoHit(hitResult.isCrit);
      b.current.guaranteedCrit = false;
      hit('enemy');
      popup('enemy', `-${total}!`, 'crit');
      addLog(`${skill.icon} ${skill.nome}: ${total} danni!`);
      if (direct.empowered) addLog('Il Terzo: colpo potenziato, +33% di danni finali!');
    } else if (skill.healPct) {
      const heal = Math.floor(player.health * skill.healPct);
      b.current.playerHp = Math.min(player.health, b.current.playerHp + heal);
      popup('player', `+${heal}`, 'heal');
      addLog(`${skill.icon} ${skill.nome}: recuperi ${heal} HP!`);
    } else if (skill.buff) {
      b.current.shield = { defenseBonus: skill.buff.defense, remainingTurns: skill.buff.duration };
      addLog(`🛡️ ${skill.nome}: difesa +${Math.round(skill.buff.defense * 100)}% per ${skill.buff.duration} risposte nemiche.`);
    } else if (skill.guaranteedCrit) {
      b.current.guaranteedCrit = true;
      addLog(`${skill.icon} ${skill.nome}: critico garantito al prossimo attacco!`);
    } else if (skill.doubleAttack) {
      b.current.rapidity = 'pending';
      addLog(`${skill.icon} ${skill.nome}: due azioni nel tuo prossimo turno!`);
    } else if (skill.reflect) {
      b.current.trap = skill.reflect;
      addLog(`${skill.icon} ${skill.nome}: riflette il ${Math.round(skill.reflect * 100)}% del prossimo colpo nemico!`);
    } else {
      addLog(`${skill.icon} ${skill.nome} usato!`);
    }
    b.current.cooldown = skill.cd;
    b.current.skillIdx = (b.current.skillIdx + 1) % skillKeys.length;
    recordTasks('skill');
    afterPlayerAction(hpBefore);
  }

  function flee() {
    if(b.current.godotLoading)return;
    if (ugoClock.current && document.hidden) return;
    if (b.current.transforming || !actionReady(b.current.playerTurn, b.current.over, b.current.playerHp, b.current.enemyHp)) return;
    transformationAudio.current?.unlock();
    combatAudio.current?.unlock();
    b.current.playerTurn = false;
    if(b.current.ugo){b.current.ugo=markUgoAction(b.current.ugo);ugoAudio.current?.unlock();ugoAudio.current?.cutTail();}
    b.current.actionsRemaining = resolvePlayerAction(b.current.actionsRemaining, b.current.enemyHp, true).actionsRemaining;
    b.current.rapidity = null;
    if (Math.random() > 0.4) {
      b.current.trap = null;
      addLog('🏃 Sei fuggito!');
      b.current.over = true;
      b.current.liveOutcome = recordGodotOutcome(b.current.liveOutcome,'fled');
      b.current.duo = clearDuoPassives(b.current.duo);
      b.current.antonio = clearAntonioEffects(b.current.antonio);
      combatAudio.current?.stop();ugoAudio.current?.setMusic(null);ugoAudio.current?.cutTail();
      render();
      later(() => router.push('/summon'), 800);
    } else {
      b.current.playerGuardCooldown = tickGuardCooldown(b.current.playerGuardCooldown);
      closeAntonioTurn();
      addLog('❌ Fuga fallita!');
      b.current.playerTurn = false;
      later(enemyTurn, 600);
      render();
    }
  }

  useEffect(() => {
    const t = timers.current;
    setLog([]); // in dev React monta due volte: evita la riga d'apertura duplicata
    addLog(`⚔️ ${enemy.nome} (Lv.${enemy.lvl}) appare!`);
    const chosenTonic = findTonic(tonicId);
    if (chosenTonic) addLog(`🧪 ${chosenTonic.nome} attivo (${chosenTonic.summary}).`);
    if (zoneTerrain.id !== 'arena-neutra') addLog(`🌍 Terreno ${zoneTerrain.nome}: ${zoneTerrain.desc}`);
    later(() => {
      if (training || player.speed >= enemy.stats.speed) {
        beginPlayerTurn();
        addLog(training ? 'Laboratorio pronto: scegli un’azione o configura il manichino.' : 'Tu attacchi per primo!');
        render();
      } else {
        addLog('👾 Il nemico è più veloce!');
        later(() => enemyTurn(), 800);
      }
    }, 800);
    return () => t.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { playerHp, enemyHp, playerTurn, over, cooldown } = b.current;
  const pp = Math.max(0, (playerHp / player.health) * 100);
  const ep = Math.max(0, (enemyHp / enemy.stats.health) * 100);
  const transforming = b.current.transforming;
  const transformed = b.current.passives?.form === 'ssj3';
  const canineForm = b.current.antonio?.reinforcements === 'active';
  const combatPlayer = combatStats();
  const canAct = playerTurn && !over && !transforming && !b.current.godotLoading;
  const allyCard = findCard(name);

  const ready = !b.current.godotLoading && !transforming && actionReady(playerTurn, over, playerHp, enemyHp);
  const { activeTerrain, sudden: suddenDeath } = resolveTurnEnvironment(
    zoneTerrain,
    b.current.ugo && isUgoDomain(b.current.ugo) ? { owner: 'player', label: 'Dominio di Ugo e Cesarini' } : null,
    b.current.turnCount,
  );
  const nextEnemyIntent = ghostMode
    ? { label: 'Attacco normale', detail: 'Combattimento PvP normalizzato: solo attacchi normali e passive.', tone: 'normal' as const }
    : enemyIntentForTurn(enemy.nome, b.current.enemyAttacks + 1, enemyHp, enemy.stats.health);

  function syncCardCombatState(): CardCombatState {
    const curStats = combatStats(true);
    const curEnemyStats = enemyCombatStats();
    const synced = syncCardCombatFromExternal(b.current.cardState, {
      playerHp: b.current.playerHp,
      playerMaxHp: b.current.activePlayer.health,
      playerStats: { ...curStats, critChance: ugoCritChance(b.current.activePlayer.critChance, b.current.ugo) },
      enemyHp: b.current.enemyHp,
      enemyMaxHp: b.current.activeEnemy.stats.health,
      enemyStats: { ...curEnemyStats, critChance: 0.1 },
      enemyTelegraph: b.current.enemyTelegraph,
    });
    b.current.cardState = synced;
    return synced;
  }

  function announceCardMerges(events: readonly CardCombatEvent[]) {
    const mergedIds: string[] = [];
    for (const ev of events) {
      if (ev.type === 'card_merge' && ev.cardId) {
        mergedIds.push(ev.cardId);
        combatSfx.current?.playCardRankMerge(ev.toRank === 3 ? 3 : 2);
        queuePassivePop('growth', ev.callout ?? `FUSIONE ★${ev.toRank ?? 2}!`);
      } else if (ev.type === 'ult_card_spawn') {
        queuePassivePop('surge', '⚡ ULTIMA PRONTA IN MANO!');
      }
    }
    if (mergedIds.length > 0) {
      setRecentlyMergedIds(new Set(mergedIds));
      later(() => setRecentlyMergedIds(new Set()), 980);
    }
  }

  function currentPlayerPortraitUrl(): string {
    if (b.current.antonio?.reinforcements === 'active') return ANTONIO_IMAGE;
    if (b.current.passives?.form === 'ssj3') return SSJ3_IMAGE;
    return imageUrl(b.current.activeName);
  }

  function cardCategoryLabel(cat?: SkillCardCategory): string {
    switch (cat) {
      case 'attack': return 'ATTACCO';
      case 'stance': return 'STANCE';
      case 'defense': return 'DIFESA';
      case 'support': return 'SUPPORTO';
      case 'signature': return 'FIRMA';
      case 'ultimate': return 'ULTIMA';
      default: return 'ABILITÀ';
    }
  }

  function handleQueueCard(cardId: string) {
    if (b.current.godotLoading || b.current.transforming || cardExecutingRef.current || !actionReady(b.current.playerTurn, b.current.over, b.current.playerHp, b.current.enemyHp)) return;
    transformationAudio.current?.unlock();
    combatAudio.current?.unlock();
    combatSfx.current?.unlock();
    const res = queueCardAction(syncCardCombatState(), { type: 'play_card', cardId });
    if (!res.queued) return;
    b.current.cardState = res.state;
    combatSfx.current?.playUiHover();
    render();
  }

  function handleUnqueueAt(queueIndex: number) {
    if (cardExecutingRef.current) return;
    b.current.cardState = unqueueActionAt(b.current.cardState, queueIndex);
    combatSfx.current?.playUiHover();
    render();
  }

  function handleMergeCards(sourceCardId: string, targetCardId: string) {
    if (b.current.godotLoading || b.current.transforming || cardExecutingRef.current || !actionReady(b.current.playerTurn, b.current.over, b.current.playerHp, b.current.enemyHp)) return;
    transformationAudio.current?.unlock();
    combatAudio.current?.unlock();
    combatSfx.current?.unlock();

    const res = mergeCardsNow(syncCardCombatState(), sourceCardId, targetCardId);
    if (!res.merged) return;

    b.current.cardState = res.state;
    b.current.playerActive.energy = Math.min(MAX_ENERGY, res.state.player.active.ultOrbs * 20);
    announceCardMerges(res.events);
    const mergeEv = res.events.find((e) => e.type === 'card_merge');
    if (mergeEv) addLog(`✨ ${mergeEv.label}`);
    render();

    // Se ha consumato tutti e 3 gli slot azione del turno con fusioni (nessuna carta accodata), conclude il turno dopo l'animazione di fusione
    if (res.turnExhausted) {
      const hpBefore = b.current.playerHp;
      cardExecutingRef.current = true;
      b.current.playerTurn = false;
      later(() => finishCardTurnAndHandOff(hpBefore), speedRef.current === 2 ? 480 : 840);
    }
  }

  function handleTagAssist(benchIndex?: number) {
    if (b.current.godotLoading || b.current.transforming || cardExecutingRef.current || !actionReady(b.current.playerTurn, b.current.over, b.current.playerHp, b.current.enemyHp)) return;
    transformationAudio.current?.unlock();
    combatAudio.current?.unlock();
    combatSfx.current?.unlock();
    const res = triggerTagAssist(syncCardCombatState(), benchIndex);
    if (!res.triggered) return;
    b.current.cardState = res.state;
    b.current.enemyHp = Math.max(0, res.state.enemy.active.hp);
    b.current.playerActive.energy = Math.min(MAX_ENERGY, res.state.player.active.ultOrbs * 20);
    announceCardMerges(res.events);

    const assistEv = res.events.find((e) => e.type === 'tag_assist');
    const breakEv = res.events.find((e) => e.type === 'posture_break');
    if (assistEv) {
      combatSfx.current?.playTagAssist(Boolean(assistEv.bonded));
      emitLive('tag-assist', 'player', 1200, undefined, {
        tagAssist: true,
        allyName: assistEv.allyName,
        bonded: assistEv.bonded,
        element: assistEv.element,
        accentColor: assistEv.accentColor,
        amount: assistEv.damage,
        critical: assistEv.isCrit,
        callout: assistEv.callout,
      });
      if (assistEv.damage && assistEv.damage > 0) {
        emitLive('impact', 'enemy', 600, undefined, {
          amount: assistEv.damage,
          critical: assistEv.isCrit,
          element: assistEv.element,
        });
        later(() => {
          hit('enemy');
          popup('enemy', `-${assistEv.damage}${assistEv.isCrit ? '!' : ''}`, assistEv.isCrit ? 'crit' : 'normal');
        }, liveActiveRef.current ? 420 : 120);
      }
      queuePassivePop(assistEv.bonded ? 'surge' : 'growth', assistEv.callout ?? 'ATTACCO LEGATO!');
      addLog(`🤝 ${assistEv.label}`);
    }
    if (breakEv) {
      b.current.enemyTelegraph = false;
      emitLive('posture-break', 'enemy', 1100, undefined, {
        postureBroken: true,
        element: breakEv.element,
        callout: 'ROTTO! +50% DMG',
      });
      later(() => combatSfx.current?.playPostureBreak(), 180);
      queuePassivePop('surge', '💥 ROTTO! +50% DMG!');
      addLog(`💥 ${breakEv.label}`);
    }
    if (b.current.enemyHp <= 0) {
      if (!tryEnemyRelayTagIn()) {
        b.current.playerTurn = false;
        later(() => finish(true), 450);
      }
    }
    render();
  }

  function finishCardTurnAndHandOff(hpBeforeTurn: number) {
    cardExecutingRef.current = false;
    if (b.current.over) return;
    if (b.current.enemyHp <= 0) {
      if (!tryEnemyRelayTagIn()) {
        b.current.playerTurn = false;
        later(() => finish(true), 420);
        render();
        return;
      }
    }
    const stepanOut = settleStepanAction(Math.max(0, hpBeforeTurn - b.current.playerHp));
    if (stepanOut === 'defeat') {
      b.current.playerTurn = false;
      later(() => finish(false), 600);
      render();
      return;
    }
    if (startCanineSequence(Math.max(0, hpBeforeTurn - b.current.playerHp), () => finishCardTurnAndHandOff(b.current.playerHp))) {
      render();
      return;
    }
    b.current.playerGuardCooldown = tickGuardCooldown(b.current.playerGuardCooldown);
    if (startMarcoIraSequence()) return;
    closeAntonioTurn();

    // Passa il turno nel motore Card-Combo
    const turnEnd = endActiveTurn(syncCardCombatState());
    b.current.cardState = turnEnd.state;
    const enemyStaggerSkipped = turnEnd.events.some((e) => e.type === 'stagger_skip' || e.type === 'stun_skip');
    if (enemyStaggerSkipped) {
      b.current.enemyTelegraph = false;
      const skipEv = turnEnd.events.find((e) => e.type === 'stagger_skip' || e.type === 'stun_skip');
      queuePassivePop('surge', skipEv?.callout ?? '💥 ROTTO! TURNO NEMICO SALTATO!');
      addLog(`💥 ${skipEv?.label ?? `${b.current.activeEnemy.nome} perde il turno!`}`);
      later(() => {
        if (b.current.over) return;
        beginPlayerTurn();
        render();
      }, speedRef.current === 2 ? 420 : 720);
      render();
      return;
    }

    scheduleEnemyReply(liveActiveRef.current ? 750 : 520);
    render();
  }

  function handleExecuteCardQueue() {
    if (b.current.godotLoading || b.current.transforming || cardExecutingRef.current) return;
    if (!actionReady(b.current.playerTurn, b.current.over, b.current.playerHp, b.current.enemyHp)) return;
    if (b.current.cardState.queue.length === 0) return;

    transformationAudio.current?.unlock();
    combatAudio.current?.unlock();
    combatSfx.current?.unlock();
    setSwitchPickerOpen(false);
    resetPassiveChain();

    if (b.current.ugo && ultimaPuntata(handleExecuteCardQueue)) return;
    if (prepareUgoAttack(runCardQueueSteps)) return;
    runCardQueueSteps();
  }

  function runCardQueueSteps() {
    cardExecutingRef.current = true;
    b.current.playerTurn = false;
    const hpBeforeTurn = b.current.playerHp;

    const runNextStep = () => {
      if (b.current.over) {
        cardExecutingRef.current = false;
        return;
      }
      const synced = syncCardCombatState();
      if (synced.queue.length === 0 || synced.actionsRemaining <= 0) {
        finishCardTurnAndHandOff(hpBeforeTurn);
        return;
      }

      const stepRes = executeQueuedActionStep(synced, { autoEndTurnWhenEmpty: false });
      b.current.cardState = stepRes.state;
      if (!stepRes.executed) {
        finishCardTurnAndHandOff(hpBeforeTurn);
        return;
      }

      b.current.turnCount += 1;
      b.current.playerHp = Math.max(0, Math.min(b.current.activePlayer.health, stepRes.state.player.active.hp));
      b.current.enemyHp = Math.max(0, Math.min(b.current.activeEnemy.stats.health, stepRes.state.enemy.active.hp));
      b.current.playerActive.energy = Math.min(MAX_ENERGY, stepRes.state.player.active.ultOrbs * 20);
      b.current.playerActive.status = stepRes.state.player.active.status;
      b.current.enemyActive.status = stepRes.state.enemy.active.status;
      b.current.enemyTelegraph = stepRes.state.enemyTelegraph;

      announceCardMerges(stepRes.events);

      let stepDelayMs = speedRef.current === 2 ? 420 : 720;

      for (const ev of stepRes.events) {
        if (ev.type === 'catena_trigger') {
          combatSfx.current?.playComboChainStep(ev.comboChainStep ?? 2);
          queuePassivePop('surge', ev.callout ?? 'CATENA AMICI!');
          addLog(`⚡ ${ev.label}`);
        } else if (ev.type === 'slide_card') {
          queuePassivePop('growth', ev.callout ?? 'SPOSTA · +1 SFERA');
          addLog(`🔄 ${ev.label}`);
          stepDelayMs = speedRef.current === 2 ? 320 : 520;
        } else if (ev.type === 'card_merge') {
          addLog(`✨ ${ev.label}`);
          stepDelayMs = speedRef.current === 2 ? 380 : 660;
        } else if (ev.type === 'card_play') {
          const isUlt = ev.slot === 'ultimate';
          const isRank3 = ev.rank === 3;
          const isDramatic = isUlt || isRank3;
          const isFast = speedRef.current === 2;
          const pres = resolveSpecialPresentation(b.current.activeName, isUlt ? 'ultimate' : 'signature');
          const introMs = isDramatic
            ? (isFast ? (isUlt ? 950 : 750) : (isUlt ? 1550 : 1200))
            : (isFast ? 520 : 880);
          const strikeMs = isUlt ? 1650 : 1150;
          const elemId = ev.element ?? getCardElement(b.current.activeName);
          const elemMeta = ELEMENT_META[elemId];

          // Cut-in: TRUE Half-Screen Comic Cut-In ONLY for Ultimate & Rank ★3; crisp non-blocking Ribbon for ★1/★2!
          setUltimateCutIn({
            kind: isUlt ? 'ultimate' : isRank3 ? 'overdrive' : 'card-call',
            side: 'player',
            durationMs: introMs,
            name: b.current.activeName,
            moveName: ev.cardName ?? 'Abilità',
            calloutHeadline: isUlt ? pres.calloutHeadline : 'OVERDRIVE\n★★★',
            icon: isUlt ? '⚡' : ev.category === 'defense' ? '🛡️' : ev.category === 'stance' ? '🌀' : ev.category === 'support' ? '✨' : '⚔️',
            accentColor: ev.accentColor ?? elemMeta.color,
            portraitUrl: currentPlayerPortraitUrl(),
            videoUrl: isUlt ? pres.videoUrl : undefined,
            rank: ev.rank ?? 1,
            categoryLabel: cardCategoryLabel(ev.category),
            elementColor: elemMeta.color,
            elementLabel: elemMeta.label,
            elementSigil: <ElementSigil element={elemId} size="sm" />,
            comboChain: ev.comboChainStep,
          });
          later(() => setUltimateCutIn(null), introMs);

          const hasDamage = Boolean(ev.damage && ev.damage > 0);
          if (hasDamage) {
            b.current.playerAttacks += 1;
            if (b.current.ugo) b.current.ugo = markUgoAction(b.current.ugo);
            if (b.current.antonio) {
              b.current.antonio = consumePopolano(b.current.antonio);
              b.current.antonio = applyCanineBleed(b.current.antonio, b.current.playerHp, b.current.enemyHp);
            }
            if (b.current.passives) {
              const mRes = resolveMicheleAttack(b.current.passives, ev.damage ?? 0);
              b.current.passives = mRes.state;
            }
            recordTasks('attack');
            settleUgoHit(Boolean(ev.isCrit));
          } else {
            recordTasks('skill');
          }

          if (isUlt) {
            combatSfx.current?.playUltimate(ev.vfx ?? 'burst', 'cutin');
          } else if (isRank3) {
            combatSfx.current?.playSpecial(ev.vfx ?? 'slash', 'cutin');
          } else if (ev.category === 'stance' || ev.category === 'defense') {
            combatSfx.current?.playStanceLock(ev.category === 'stance');
          } else if (ev.category === 'support') {
            combatSfx.current?.playHeal();
          } else {
            combatSfx.current?.playCardStrike(ev.rank ?? 1);
          }

          const cueKind: 'ultimate' | 'skill' | 'guard' | 'attack' = isUlt
            ? 'ultimate'
            : ev.category === 'defense' || ev.category === 'stance'
              ? 'guard'
              : hasDamage && (ev.rank ?? 1) === 1
                ? 'attack'
                : 'skill';

          emitLive(cueKind, 'player', (isDramatic ? introMs : 0) + strikeMs, undefined, {
            introMs: isDramatic ? introMs : 0,
            cardCast: true,
            rank: ev.rank ?? 1,
            animationArchetype: ev.animationArchetype as GodotAnimationArchetype | undefined,
            godotMoveSlot: ev.godotMoveSlot as GodotMoveSlot | undefined,
            element: elemId as GodotCombatElement,
            comboChainStep: ev.comboChainStep,
            postureBroken: ev.postureBroken,
            ultimateOverdrive: isUlt || isRank3,
            vfx: ev.vfx,
            accentColor: ev.accentColor ?? elemMeta.color,
            moveName: ev.cardName,
            hits: ev.hits ?? 1,
            amount: ev.damage,
            critical: ev.isCrit,
            callout: ev.callout,
          });

          const impactOffset = isDramatic ? introMs + (liveActiveRef.current ? 380 : 140) : (liveActiveRef.current ? 340 : 140);
          if (hasDamage) {
            emitLive('impact', 'enemy', 600, undefined, {
              vfx: ev.vfx,
              accentColor: ev.accentColor ?? elemMeta.color,
              element: elemId as GodotCombatElement,
              rank: ev.rank ?? 1,
              amount: ev.damage,
              critical: ev.isCrit,
              hits: ev.hits ?? 1,
            });
            const hitsArr = ev.hitDamages && ev.hitDamages.length > 0 ? ev.hitDamages : [ev.damage!];
            later(() => {
              hit('enemy');
              if (isUlt) combatSfx.current?.playUltimate(ev.vfx ?? 'burst', 'impact');
              else combatSfx.current?.playHit(Boolean(ev.isCrit), undefined, ev.rank ?? 1);
              hitsArr.forEach((hd, idx) => {
                const isLast = idx === hitsArr.length - 1;
                later(() => {
                  popup('enemy', `-${hd}${ev.isCrit && isLast ? '!' : ''}`, ev.isCrit && isLast ? 'crit' : 'normal');
                  if (b.current.enemyHp <= 0 && isLast) combatSfx.current?.playKo();
                }, idx * 95);
              });
            }, impactOffset);
          }

          if (ev.healAmount && ev.healAmount > 0) {
            later(() => popup('player', `+${ev.healAmount}`, 'heal'), 160);
          }
          if (ev.shieldGained && ev.shieldGained > 0) {
            queuePassivePop('ward', `🛡️ Scudo +${ev.shieldGained}`);
          }
          addLog(`${ev.label}`);
          stepDelayMs = isDramatic
            ? introMs + (isFast ? 560 : 960)
            : (isFast ? 560 : 980);
        } else if (ev.type === 'posture_break') {
          b.current.enemyTelegraph = false;
          emitLive('posture-break', 'enemy', 1100, undefined, {
            postureBroken: true,
            element: ev.element,
            callout: 'ROTTO! +50% DMG',
          });
          later(() => combatSfx.current?.playPostureBreak(), 220);
          queuePassivePop('surge', '💥 ROTTO! +50% DMG!');
          addLog(`💥 ${ev.label}`);
        }
      }

      render();

      if (b.current.enemyHp <= 0) {
        if (tryEnemyRelayTagIn()) {
          later(runNextStep, stepDelayMs);
        } else {
          cardExecutingRef.current = false;
          b.current.playerTurn = false;
          later(() => finish(true), Math.min(stepDelayMs, 550));
        }
        return;
      }

      if (stepRes.queueRemaining > 0 && stepRes.state.actionsRemaining > 0) {
        later(runNextStep, stepDelayMs);
      } else {
        later(() => finishCardTurnAndHandOff(hpBeforeTurn), stepDelayMs);
      }
    };

    runNextStep();
  }

  // Auto-Battle tattico con Card-Combo AI (chooseAutoTurnActions): fonde ★2/★3, costruisce Catena Amici, rompe Equilibrio, usa Attacco Legato e Ultima!
  useEffect(() => {
    if (!autoBattle || !ready || over || transforming || cardExecutingRef.current) return;
    const handle = window.setTimeout(() => {
      if (cardExecutingRef.current || !actionReady(b.current.playerTurn, b.current.over, b.current.playerHp, b.current.enemyHp)) return;
      const cs = syncCardCombatState();
      const plan = chooseAutoTurnActions(cs, 'player');
      if (plan.triggerTagAssist && plan.tagAssistBenchIndex !== null) {
        handleTagAssist(plan.tagAssistBenchIndex);
        if (b.current.over || b.current.enemyHp <= 0) return;
      }
      let nextCs = syncCardCombatState();
      for (const act of plan.actions) {
        const q = queueCardAction(nextCs, act);
        if (q.queued) nextCs = q.state;
      }
      b.current.cardState = nextCs;
      if (nextCs.queue.length > 0) {
        handleExecuteCardQueue();
      } else {
        attack();
      }
    }, speed === 2 ? 190 : 380);
    return () => window.clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoBattle, ready, over, transforming, speed, renderVersion]);

  const playerPips: Array<{ label: string; state: 'ready' | 'active' | 'spent' }> = [];
  if (b.current.passives) {
    playerPips.push({ label: `Il Terzo ${b.current.passives.attacks}/3`, state: b.current.passives.attacks === 2 ? 'ready' : 'active' });
    playerPips.push({ label: b.current.passives.form === 'ssj3' ? 'Risveglio attivo' : b.current.passives.founderUsed ? 'Fondatore usato' : 'Fondatore pronto', state: b.current.passives.form === 'ssj3' ? 'active' : b.current.passives.founderUsed ? 'spent' : 'ready' });
  } else if (b.current.ugo) {
    playerPips.push({ label: `Carica ${b.current.ugo.charge}/2`, state: b.current.ugo.charge >= 2 ? 'ready' : 'active' });
    playerPips.push({ label: `Fortuna ${b.current.ugo.luck}%`, state: isUgoJackpot(b.current.ugo) ? 'active' : 'ready' });
  } else if (b.current.antonio) {
    playerPips.push({ label: `Popolano +${15 * (b.current.antonio.skillStep + 1)}%`, state: 'active' });
    playerPips.push({ label: b.current.antonio.reinforcements === 'active' ? 'Rinforzi attivi' : b.current.antonio.reinforcements === 'spent' ? 'Rinforzi usati' : 'Rinforzi pronti', state: b.current.antonio.reinforcements === 'active' ? 'active' : b.current.antonio.reinforcements === 'spent' ? 'spent' : 'ready' });
  } else if (b.current.duo) {
    playerPips.push({ label: b.current.duo.completed ? 'Compiti +20%' : 'Compiti in corso', state: b.current.duo.completed ? 'active' : 'ready' });
    playerPips.push({ label: 'Brezza attiva', state: 'ready' });
  } else if (b.current.stepan) {
    playerPips.push({ label: `Combo ${b.current.stepan.attacks}/3`, state: b.current.stepan.attacks < 3 ? 'active' : 'spent' });
    playerPips.push({ label: b.current.stepan.reunionUsed ? 'Rimpatriata usata' : 'Rimpatriata pronta', state: b.current.stepan.reunionUsed ? 'spent' : 'ready' });
  } else if (b.current.roster?.name === 'Marco Manna') {
    const marcoRage = isMarcoRageActive(b.current.roster);
    const turns = b.current.roster.marcoCompletedTurns ?? 0;
    playerPips.push({
      label: marcoRage ? 'Pasta finita' : turns >= 2 ? `Pasta pronta ${Math.min(2, turns - 2)}/2` : `Cottura ${turns}/2`,
      state: marcoRage ? 'spent' : turns >= 2 ? 'active' : 'ready',
    });
    playerPips.push({
      label: marcoRage ? 'Ira del Murcia +50%' : turns >= 3 ? 'Ira imminente' : 'Ira del Murcia',
      state: marcoRage ? 'active' : turns >= 3 ? 'ready' : 'spent',
    });
  } else {
    playerPips.push({ label: 'Passiva attiva', state: 'active' });
    if (synergiesRef.current[0]) playerPips.push({ label: synergiesRef.current[0].nome, state: 'ready' });
  }
  const enemyPips: Array<{ label: string; state: 'ready' | 'active' | 'spent' }> = [];
  if (ghostMode) {
    enemyPips.push(...buildGhostEnemyPips(b.current.enemyChar));
  } else {
    for (const ep of enemyPassives.slice(0, 2)) {
      enemyPips.push({
        label: ep.nome,
        state: nextEnemyIntent.label.startsWith(ep.nome) ? 'ready' : 'active',
      });
    }
  }
  const combatEnemy = enemyCombatStats();
  const defense = shieldDefense(combatPlayer.defense, b.current.shield);
  const thirdPercent = b.current.stepan && b.current.stepan.attacks < 3 ? 150 : b.current.passives?.attacks === 2 ? 133 : 100;
  const rawEstimate = damageRange(combatPlayer.attack, combatEnemy.defense, 1, b.current.guaranteedCrit, thirdPercent);
  const estimate = {min:rosterAttackDamage(b.current.roster,rawEstimate.min,enemyHp,enemy.stats.health),max:rosterAttackDamage(b.current.roster,rawEstimate.max,enemyHp,enemy.stats.health)};
  const counterEstimate = computeGuardCounterDamage(combatPlayer.attack, combatEnemy.defense);
  const playerGuardCooldown = b.current.playerGuardCooldown;
  const canGuardNow = ready && canUseGuard(playerGuardCooldown);
  const effectiveEnemyTelegraph = !ghostMode && !over && (b.current.enemyTelegraph || (training && Boolean(trainingConfig.dummyTelegraph)));
  const reserveSlots = reservesRef.current.map((rName, idx) => {
    const saved = benchStatesRef.current[idx];
    const rCard = findCard(rName);
    const rLv = getCardLevel(game.collection, rName);
    const maxH = saved ? saved.stats.health : rCard ? (ghostMode ? normalizePvpStats(rCard, rLv).health : playerBattleStats(rCard, game.equipmentOwnership, rLv).health) : 100;
    const curH = saved ? saved.hp : maxH;
    return { idx, name: rName, hp: curH, maxHp: maxH };
  });
  const activeKit = characterSkillKit(name);
  const playerLevel = training && !isOwned(game.collection, name) ? 1 : getCardLevel(game.collection, name);
  const playerEnergy = b.current.playerActive.energy;
  const sigCooldown = b.current.playerActive.skillCooldown;
  const canSigNow = ready && canUseSignatureSkill(b.current.playerActive);
  const canUltNow = ready && canUseUltimate(b.current.playerActive);
  const playerStatusIcons = compactStatusIcons(b.current.playerActive.status);
  const enemyStatusIcons = compactStatusIcons(b.current.enemyActive.status);
  const enemyIntentTone = effectiveEnemyTelegraph ? 'warning' : nextEnemyIntent.tone;
  const enemyIntentIcon = enemyIntentTone === 'warning' ? '⚠️' : enemyIntentTone === 'guard' ? '🛡️' : enemyIntentTone === 'heal' ? '💚' : '⚔️';
  const enemyIntentShort = effectiveEnemyTelegraph ? 'CARICA ×1.5' : nextEnemyIntent.label;
  const ugoPresentationPhase = b.current.ugo && !over ? ugoPhase(b.current.ugo) : 'normal';
  const showGodotStage = !ghostMode && !autoFarmActive && supportsGodotBattle(name, enemy.nome, zone.id);
  const battleMusicIntensity: 1 | 2 =
    pp < 35 ||
    ep < 35 ||
    suddenDeath.active ||
    playerEnergy >= MAX_ENERGY ||
    (reserves.length > 0 && reservesRef.current.length === 0) ||
    (enemyReserves.length > 0 && enemyReservesRef.current.length === 0)
      ? 2
      : 1;

  useEffect(() => {
    if (over) {
      setMusicSceneOverride('battle-tension', 0);
      return;
    }
    if (ugoPresentationPhase === 'domain' || ugoPresentationPhase === 'jackpot') {
      setMusicSceneOverride('none');
      return;
    }
    setMusicSceneOverride('battle-tension', battleMusicIntensity);
  }, [over, ugoPresentationPhase, battleMusicIntensity]);

  const cardView = buildPublicCardHandView(b.current.cardState, 'player');
  const playerPosture = cardView.mySide.posture;
  const playerMaxPosture = Math.max(1, cardView.mySide.maxPosture);
  const playerPosturePct = Math.round((playerPosture / playerMaxPosture) * 100);
  const playerBroken = cardView.mySide.staggeredTurns > 0;
  const enemyPosture = cardView.opponentSide.posture;
  const enemyMaxPosture = Math.max(1, cardView.opponentSide.maxPosture);
  const enemyPosturePct = Math.round((enemyPosture / enemyMaxPosture) * 100);
  const enemyBroken = cardView.opponentSide.staggeredTurns > 0;
  const playerElement = getCardElement(name);
  const enemyElement = getEnemyElement(enemy.nome);
  const isDramaticCutIn = Boolean(
    ultimateCutIn && (ultimateCutIn.kind === 'ultimate' || ultimateCutIn.kind === 'overdrive' || ultimateCutIn.rank === 3),
  );

  return (
    <section
      className={`rs-combat-immersive rs-combat-scene rs-combat-stage${isDramaticCutIn ? ' is-special-active' : ''}`}
      aria-label="Arena di combattimento"
      data-zone={zone.id}
      data-boss={rewards.isBoss}
      data-godot={liveActive}
      data-impact={shaking ?? 'none'}
      data-kick={kick ?? 'none'}
      data-ssj3={transformed}
      data-canine={canineForm}
      data-telegraph={effectiveEnemyTelegraph}
      data-player-guarding={b.current.playerGuarding}
      data-ugo-phase={b.current.ugo && !over ? ugoPhase(b.current.ugo) : undefined}
      aria-busy={transforming}
    >
      {/* LAYER 0: Full-Viewport Arena Map (Godot 2D or Full-Bleed Card Arena) */}
      <div className="rs-map-layer">
        {b.current.ugo && !liveActive && (
          <UgoJackpotAtmosphere phase={ugoPresentationPhase} over={over} getTime={() => ugoClock.current?.now() ?? 0} />
        )}
        {!liveActive && <BattleScenery zone={zone.id} isBoss={rewards.isBoss} />}
        {b.current.ugo && !liveActive && (
          <UgoFeverCanvas
            events={ugoEvents.current}
            phase={ugoPhase(b.current.ugo)}
            charge={b.current.ugo.charge}
            luck={b.current.ugo.luck}
            turns={ugoTurns(b.current.ugo)}
            turn={b.current.ugo.turn}
            getTime={() => ugoClock.current?.now() ?? 0}
            over={over}
          />
        )}
        {transforming && !b.current.ugo && !liveActive && (
          b.current.antonio?.reinforcements === 'charging' ? <CanineActivation /> : <MicheleTransformation />
        )}
        {showGodotStage && (
          <GodotBattleView
            immersive
            session={liveSession}
            cardName={name}
            enemyName={training ? 'Manichino di prova' : enemy.nome}
            eyebrowLabel={training ? 'LABORATORIO DI PROVA · 2D' : undefined}
            getSnapshot={liveSnapshot}
            getNow={() => ugoClock.current?.now() ?? 0}
            stateVersion={renderVersion}
            onPauseChange={pauseLive}
            onActiveChange={(active) => {
              liveActiveRef.current = active;
              setLiveActive(active);
            }}
          />
        )}
        {!liveActive && (
          <div className="rs-fallback-arena">
            <div className={`rs-fallback-fighter${shaking === 'player' ? ' is-hit' : ''}${shaking === 'enemy' ? ' is-attacking' : ''}`}>
              {transformed && <MicheleKiAura />}
              {canineForm && <CanineAura />}
              <SafeImg
                src={canineForm ? ANTONIO_IMAGE : transformed ? SSJ3_IMAGE : imageUrl(name)}
                alt={name}
                fetchPriority="high"
              />
              {allyCard && !canineForm && <CardAura card={allyCard} />}
            </div>
            <span className="rs-fallback-vs" aria-hidden="true">VS</span>
            <div className={`rs-fallback-fighter is-enemy${shaking === 'enemy' ? ' is-hit' : ''}${shaking === 'player' ? ' is-attacking' : ''}`}>
              {(!enemy.img && !('portraitUrl' in enemy)) || enemyImgFailed ? (
                <span className="rs-enemy-fallback" aria-label={enemy.nome}><Glyph name="sword" size={64} /></span>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={'portraitUrl' in enemy && (enemy as GhostFighterEnemy).portraitUrl ? (enemy as GhostFighterEnemy).portraitUrl : `/images/${encodeURIComponent(enemy.img)}`}
                  alt={enemy.nome}
                  onError={() => setEnemyImgFailed(true)}
                />
              )}
            </div>
          </div>
        )}
      </div>

      {/* LAYER 1: Top Compact HUD Overlaid Inside Map */}
      <header className="rs-hud-top">
        <div className="rs-hud-bars-row">
          {/* Player Compact Bar */}
          <div className="rs-hud-fighter is-player">
            <div className="rs-hud-fighter-head">
              <div className="cc-hud-identity">
                <ElementSigil element={playerElement} size="xs" />
                <span className="rs-hud-name">{name}</span>
              </div>
              <span className="rs-hud-lv" data-testid="rs-player-level">Lv. {playerLevel}</span>
            </div>
            <div className="rs-hud-hp-row">
              <div className="rs-hud-hp-track" role="progressbar" aria-label={`HP di ${name}`} aria-valuemin={0} aria-valuemax={player.health} aria-valuenow={Math.max(0, playerHp)}>
                <span className={`rs-hud-hp-fill${pp < 30 ? ' is-low' : ''}`} style={{ width: `${pp}%` }} />
              </div>
              <span className="rs-hud-hp-num">{Math.max(0, playerHp)}/{player.health}</span>
            </div>
            {/* Posture / Stagger Break Bar (EQUILIBRIO / ROTTO!) */}
            <div className="cc-posture-row" data-testid="rs-player-posture" aria-label={`Equilibrio ${playerPosture} su ${playerMaxPosture}`}>
              <div className="cc-posture-track">
                <span
                  className={`cc-posture-fill${playerBroken ? ' is-broken' : playerPosturePct <= 35 ? ' is-low' : ''}`}
                  style={{ width: `${playerBroken ? 100 : playerPosturePct}%` }}
                />
              </div>
              {playerBroken ? (
                <span className="cc-posture-broken-badge">ROTTO! +50% DMG</span>
              ) : (
                <span className="cc-posture-label">EQ {playerPosture}/{playerMaxPosture}</span>
              )}
            </div>
            <div className="rs-hud-icons-row">
              {b.current.playerGuarding && <span className="rs-hud-icon-chip" data-tone="shield" title="Guardia">🛡️</span>}
              {cardView.mySide.statusIcons.map((st) => (
                <span key={st.id} className="rs-hud-icon-chip" data-tone={st.tone}>
                  {st.icon}{st.value ? st.value : ''}
                </span>
              ))}
              <span className="rs-hud-pip-dots" aria-hidden="true">
                {playerPips.slice(0, 3).map((pip, idx) => (
                  <i key={idx} className="rs-hud-pip-dot" data-state={pip.state} />
                ))}
              </span>
            </div>
          </div>

          {/* Center Turn Pill + Tiny Corner Icons + Leader Aura */}
          <div className="rs-hud-center-col">
            <div className="rs-hud-turn-pill" role="status" data-ready={ready}>
              T.{b.current.turnCount} · {transforming || cardExecutingRef.current ? 'AZIONE' : over ? 'FINE' : ready ? 'A TE' : 'NEMICO'}
              {suddenDeath.active ? ' · 🔥' : ''}
            </div>
            <div className="rs-hud-utils">
              <button type="button" className="rs-hud-icon-btn" aria-pressed={speed === 2} onClick={toggleSpeed} title="Velocità">
                ×{speed}
              </button>
              <button type="button" className="rs-hud-icon-btn" aria-pressed={autoBattle} onClick={() => setAutoBattle((v) => !v)} title="Auto-Battaglia">
                AUTO
              </button>
              {autoFarmEligible && (
                <button
                  type="button"
                  className="rs-hud-icon-btn"
                  aria-pressed={autoFarmActive}
                  onClick={() => (autoFarmActive ? handleManualStopAutoFarm() : onStartAutoFarm())}
                  title="Auto-Farm AFK"
                >
                  AFK
                </button>
              )}
              <button
                type="button"
                className="rs-hud-icon-btn"
                aria-pressed={transformationMuted}
                onClick={() => {
                  const muted = !transformationMuted;
                  setAudioPrefs({ masterMuted: muted });
                  onTransformationSound({ ...transformationSound, muted });
                  transformationAudio.current?.setMuted(muted);
                  combatAudio.current?.setMuted(muted);
                  combatSfx.current?.setMuted(muted);
                  ugoAudio.current?.setMuted(muted);
                }}
                title={transformationMuted ? 'Riattiva audio' : 'Silenzia audio'}
              >
                {transformationMuted ? '🔇' : '🔊'}
              </button>
              {training && (
                <button
                  type="button"
                  className="rs-hud-icon-btn is-lab"
                  aria-pressed={labOpen}
                  onClick={() => setLabOpen((v) => !v)}
                  title="Laboratorio di prova"
                >
                  🧪
                </button>
              )}
              {transforming && (
                <button type="button" className="rs-hud-icon-btn" onClick={skipTransformation} title="Salta animazione">
                  ⏭
                </button>
              )}
              {training ? (
                <button type="button" className="rs-hud-icon-btn is-danger" disabled={over || transforming} onClick={() => finish(false)} title="Termina prova">
                  ✕
                </button>
              ) : (
                <button type="button" className="rs-hud-icon-btn is-danger" disabled={!ready} onClick={flee} title="Fuga">
                  ✕
                </button>
              )}
            </div>
            {(cardView.mySide.synergy.leaderAura || cardView.mySide.synergy.activeBonds.length > 0) && (
              <div className="cc-hud-aura-strip" data-testid="rs-hud-aura-strip">
                {cardView.mySide.synergy.leaderAura && (
                  <span className="cc-aura-chip" title={cardView.mySide.synergy.leaderAura.summary}>
                    {cardView.mySide.synergy.leaderAura.name}
                  </span>
                )}
                {cardView.mySide.synergy.activeBonds[0] && (
                  <span className="cc-aura-chip is-bond" title={cardView.mySide.synergy.activeBonds[0].summary}>
                    {cardView.mySide.synergy.activeBonds[0].name}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Enemy Compact Bar + Posture + Intent */}
          <div className="rs-hud-fighter is-enemy">
            <div className="rs-hud-fighter-head">
              <div className="cc-hud-identity">
                <ElementSigil element={enemyElement} size="xs" />
                <span className="rs-hud-name">{enemy.nome}</span>
              </div>
              <span className="rs-hud-lv">{rewards.isBoss ? 'BOSS ' : ''}Lv. {enemy.lvl}</span>
            </div>
            <div className="rs-hud-hp-row">
              <div className="rs-hud-hp-track" role="progressbar" aria-label={`HP di ${enemy.nome}`} aria-valuemin={0} aria-valuemax={enemy.stats.health} aria-valuenow={Math.max(0, enemyHp)}>
                <span className={`rs-hud-hp-fill${ep < 30 ? ' is-low' : ''}`} style={{ width: `${ep}%` }} />
              </div>
              <span className="rs-hud-hp-num">{Math.max(0, enemyHp)}/{enemy.stats.health}</span>
            </div>
            {/* Enemy Posture / Stagger Break Bar */}
            <div className="cc-posture-row" data-testid="rs-enemy-posture" aria-label={`Equilibrio nemico ${enemyPosture} su ${enemyMaxPosture}`}>
              <div className="cc-posture-track">
                <span
                  className={`cc-posture-fill${enemyBroken ? ' is-broken' : enemyPosturePct <= 35 ? ' is-low' : ''}`}
                  style={{ width: `${enemyBroken ? 100 : enemyPosturePct}%` }}
                />
              </div>
              {enemyBroken ? (
                <span className="cc-posture-broken-badge" data-testid="rs-enemy-broken-badge">ROTTO! +50% DMG</span>
              ) : (
                <span className="cc-posture-label">EQ {enemyPosture}/{enemyMaxPosture}</span>
              )}
            </div>
            <div className="rs-hud-icons-row">
              <span className="rs-enemy-intent-pill" data-tone={enemyBroken ? 'guard' : enemyIntentTone} data-testid="rs-enemy-intent">
                {enemyBroken ? '💥 STORDITO' : `${enemyIntentIcon} ${enemyIntentShort}`}
              </span>
              {cardView.opponentSide.statusIcons.map((st) => (
                <span key={st.id} className="rs-hud-icon-chip" data-tone={st.tone}>
                  {st.icon}{st.value ? st.value : ''}
                </span>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* LAYER 2: Center Action Callouts, Floating Arcade Numbers & Ultimate Cut-In */}
      <div className="rs-hud-center-fx" aria-hidden="true">
        <PassiveCombatFeedback event={passiveFeedback} />
        {passiveQueue.length > 0 && (
          <div className="rs-callout-stack">
            {passiveQueue.slice(-2).map((item) => (
              <span key={item.id} className="rs-callout-pill">{item.label}</span>
            ))}
          </div>
        )}
        <div className="rs-float-lane is-player">
          {popups.filter((p) => p.side === 'player').map((p) => (
            <div key={p.id} className={`rs-float-pop tone-${p.tone}`}>{p.text}</div>
          ))}
        </div>
        <div className="rs-float-lane is-enemy">
          {popups.filter((p) => p.side === 'enemy').map((p) => (
            <div key={p.id} className={`rs-float-pop tone-${p.tone}`}>{p.text}</div>
          ))}
        </div>
        <SpecialMoveCutIn cutIn={ultimateCutIn} muted={transformationMuted} />
      </div>

      {/* LAYER 3: Bottom Thumb-Zone 4-Move Arcade Action Deck (Inside Map!) */}
      <div className="rs-hud-bottom">
        {autoFarmActive && autoFarmSession && (
          <div className="rs-autofarm-floating">
            <span>AUTO-FARM {autoFarmSession.wins}V/{autoFarmSession.defeats}S · +{autoFarmSession.totalXp} XP · +{autoFarmSession.totalFragments} FF</span>
            {autoNextStatus && <span>Prossimo tra {(autoNextStatus.delayMs / 1000).toFixed(1)}s…</span>}
            <button type="button" className="rs-hud-icon-btn is-danger" onClick={handleManualStopAutoFarm}>Ferma</button>
          </div>
        )}
        {switchPickerOpen && !over && reserveSlots.length > 0 && (
          <div className="rs-floating-switch-tray" role="region" aria-label="Cambia Amico">
            {reserveSlots.map((slot) => (
              <button
                key={`${slot.name}-${slot.idx}`}
                type="button"
                className="rs-floating-switch-item"
                disabled={!ready}
                onClick={() => switchReserve(slot.idx)}
              >
                <SafeImg src={imageUrl(slot.name)} alt={slot.name} />
                <span>
                  <strong>{slot.name}</strong>
                  <small>{slot.hp}/{slot.maxHp} HP</small>
                </span>
              </button>
            ))}
          </div>
        )}
        <BattleCardTray
          view={cardView}
          disabled={!ready || cardExecutingRef.current}
          recentlyMergedIds={recentlyMergedIds}
          onQueueCard={handleQueueCard}
          onUnqueueAt={handleUnqueueAt}
          onMergeCards={handleMergeCards}
          onExecute={handleExecuteCardQueue}
          onTagAssist={handleTagAssist}
          hasBench={reserveSlots.length > 0}
          benchCount={reserveSlots.length}
          switchPickerOpen={switchPickerOpen}
          onToggleSwitchPicker={() => setSwitchPickerOpen((v) => !v)}
          testIdPrefix="rs"
        />
      </div>

      {/* Collapsible Training Lab Drawer (Prova mode only, zero page scroll) */}
      {training && (
        <aside className={`rs-lab-drawer${labOpen ? ' is-open' : ''}`} aria-label="Laboratorio di prova">
          <div className="rs-lab-drawer-head">
            <strong>🧪 Laboratorio di prova</strong>
            <button type="button" className="rs-hud-icon-btn" onClick={() => setLabOpen(false)}>✕</button>
          </div>
          <div className="rs-lab-drawer-selects">
            <select
              aria-label="Carta da provare"
              value={name}
              disabled={transforming}
              onChange={(e) => router.push(`/battle?card=${encodeURIComponent(e.target.value)}&zone=${TRAINING_ZONE.id}`)}
            >
              <optgroup label="Animati 2D (Godot)">
                {CARDS.filter((c) => hasGodotCharacterSprites(c.name)).map((c) => (
                  <option key={c.name} value={c.name}>{c.name}</option>
                ))}
              </optgroup>
              <optgroup label="Altri personaggi">
                {CARDS.filter((c) => !hasGodotCharacterSprites(c.name)).map((c) => (
                  <option key={c.name} value={c.name}>{c.name}</option>
                ))}
              </optgroup>
            </select>
          </div>
          <TrainingSandboxPanel
            cardName={name}
            hasGodotSprites={hasGodotCharacterSprites(name)}
            config={trainingConfig}
            busy={transforming || b.current.godotLoading}
            over={over}
            playerHp={playerHp}
            playerMaxHp={player.health}
            enemyHp={enemyHp}
            enemyMaxHp={enemy.stats.health}
            formLabel={
              name === 'Michele Castaldo'
                ? (transformed ? 'Risveglio (SS3)' : 'Base')
                : name === 'Marco Manna'
                  ? (isMarcoRageActive(b.current.roster) ? 'Fase 2 · Rage' : 'Fase 1 · Pasta')
                  : name === 'Antonio Marino'
                    ? (canineForm ? 'Rinforzi Canini' : 'Base')
                    : name === 'Ugo e Cesarini'
                      ? ugoPresentationPhase.toUpperCase()
                      : undefined
            }
            onConfigChange={(next) => {
              const prevTelegraph = Boolean(trainingConfigRef.current.dummyTelegraph);
              trainingConfigRef.current = next;
              b.current.enemyTelegraph = Boolean(next.dummyTelegraph);
              if (!prevTelegraph && next.dummyTelegraph) {
                emitLive('telegraph', 'enemy', 1100);
              }
              setTrainingConfig(next);
              render();
            }}
            onDummyAttackNow={() => triggerTrainingDummyHit()}
            onPlayerAttackNow={() => {
              if (!over && !transforming && !b.current.godotLoading) {
                b.current.playerTurn = true;
                b.current.actionsRemaining = Math.max(1, b.current.actionsRemaining);
                attack();
              }
            }}
            onSetPlayerHp={setTrainingPlayerHp}
            onSetEnemyHp={setTrainingEnemyHp}
            onResetBattle={() => {
              b.current.playerActive = createActiveSkillRuntime();
              b.current.enemyActive = createActiveSkillRuntime();
              b.current.cardState = buildInitialCardState();
              cardExecutingRef.current = false;
              resetTrainingBattle();
            }}
            onTestPlayerKo={() => triggerTrainingDummyHit('lethal', true)}
            onTestEnemyKo={triggerTrainingEnemyKo}
            onRunCharacterAction={runTrainingCharacterAction}
          />
        </aside>
      )}

      {outcome && (
        <BattleResult
          outcome={outcome}
          name={name}
          enemyName={enemy.nome}
          zoneName={ghostDeck ? `Arena Fantasma · ${ghostDeck.title}` : zone.nome}
          onQuickRetry={onQuickRetry}
          onRetryWithScouting={onRetryWithScouting}
          onRestartAutoFarm={autoFarmEligible ? onStartAutoFarm : undefined}
          autoFarmEfficiency={autoFarmEfficiency}
          onNavigate={(href) => router.push(href)}
        />
      )}
    </section>
  );
}

function CombatStats({ name, stats }: { name: string; stats: Stats }) {
  return <dl className="rs-combat-stats" aria-label={`Statistiche di ${name}`}><div><dt>Attacco</dt><dd>{formatCombatStat(stats.attack)}</dd></div><div><dt>Difesa</dt><dd>{formatCombatStat(stats.defense)}</dd></div><div><dt>Velocità</dt><dd>{formatCombatStat(stats.speed)}</dd></div></dl>;
}

function HealthBar({ name, current, max, percent }: { name: string; current: number; max: number; percent: number }) {
  return <div className={`rs-combat-health${percent < 30 ? ' is-low' : ''}`}><div><span>HP</span><span>{Math.max(0, current)} <small>/ {max}</small></span></div><div className="rs-combat-health-track" role="progressbar" aria-label={`HP di ${name}`} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.max(0, current)}><span className="rs-hp-trail" style={{ width: `${percent}%` }} /><span className="rs-hp-current" style={{ width: `${percent}%` }} /></div></div>;
}

function BattleResult({
  outcome,
  name,
  enemyName,
  zoneName,
  onQuickRetry,
  onRetryWithScouting,
  onRestartAutoFarm,
  autoFarmEfficiency,
  onNavigate,
}: {
  outcome: Outcome;
  name: string;
  enemyName: string;
  zoneName: string;
  onQuickRetry: () => void;
  onRetryWithScouting: () => void;
  onRestartAutoFarm?: () => void;
  autoFarmEfficiency?: AutoFarmZoneEfficiency;
  onNavigate: (href: string) => void;
}) {
  const game = useGame();
  const available = game.dailyTasks.tasks.filter(task => task.completed && !task.claimed);
  const summary = outcome.autoFarmSummary;
  const unlockedZone = summary?.unlockedZoneId ? BATTLE_ZONES.find((z) => z.id === summary.unlockedZoneId) : undefined;
  const targetAdvanceZone = unlockedZone ?? (autoFarmEfficiency && !autoFarmEfficiency.isFrontier ? autoFarmEfficiency.frontierZone : null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
    return () => { if (el?.open) el.close(); };
  }, []);
  return <dialog ref={dialog} className="rs-battle-result" aria-labelledby="rs-result-title" onCancel={(e) => e.preventDefault()}>
    <div className="rs-result-emblem" aria-hidden="true"><Glyph name={outcome.victory ? 'star' : 'sword'} size={48} /></div>
    <h2 id="rs-result-title">{outcome.training ? 'Prova conclusa' : outcome.victory ? outcome.ghost ? 'Arena Fantasma vinta!' : outcome.daily ? 'Sfida del Giorno superata!' : outcome.result?.isBoss ? 'Boss sconfitto!' : 'Vittoria!' : 'Sconfitto.'}</h2>
    <p>{enemyName} · {zoneName}{outcome.dailyScore ? ` · Punteggio ${outcome.dailyScore}` : ''}</p>
    {summary ? (
      <section className="rs-autofarm-summary" aria-label="Riepilogo Auto-Farm AFK">
        <h3>Riepilogo Auto-Farm AFK</h3>
        <p className="rs-autofarm-stop-reason">{autoFarmStopMessage(summary.stopReason, unlockedZone?.nome)}</p>
        <div className="rs-autofarm-summary-grid">
          <div><small>Scontri</small><strong>{summary.wins}V / {summary.defeats}S</strong></div>
          <div><small>Esperienza</small><strong>+{summary.totalXp} XP</strong></div>
          <div><small>Fragment</small><strong>+{summary.totalFragments}</strong></div>
          <div><small>Bottino</small><strong>{summary.totalPotions} poz. · {summary.drops.length} equip.</strong></div>
        </div>
        {summary.levelsGained > 0 && (
          <p className="rs-battle-levelup">Livelli guadagnati in sessione: +{summary.levelsGained}</p>
        )}
        {summary.drops.length > 0 && (
          <p className="rs-autofarm-drops">Equipaggiamenti ottenuti: {[...new Set(summary.drops)].join(', ')}</p>
        )}
      </section>
    ) : outcome.training ? (
      <p>Nessun premio, perdita di XP o progresso nelle giornaliere. Puoi ricominciare o scegliere un’altra carta.</p>
    ) : outcome.ghost ? (
      outcome.victory ? (
        <div className="rs-battle-rewards">
          <div>+{outcome.ghost.rewardFragments}<small>Fragment</small></div>
          <div>+{outcome.ghost.rewardDust}<small>Polvere</small></div>
        </div>
      ) : (
        <p className="rs-defeat-note">La squadra fantasma ha prevalso.<br />Nessun XP perso: cambia squadra o riprova.</p>
      )
    ) : outcome.victory && outcome.result ? (
      <BattleRewards result={outcome.result} cardName={name} saving={game.saving} saveWarning={game.saveWarning} />
    ) : (
      <p className="rs-defeat-note">Il nemico è stato più forte.<br />Nessun XP perso: riprova o cambia strategia.</p>
    )}
    {outcome.impact && outcome.impact.length > 0 && (
      <section className="rs-passive-impact" aria-label="Impatto delle passive">
        <h3>Impatto delle passive</h3>
        <ul>
          {outcome.impact.slice(0, 6).map((row) => (
            <li key={row.source}>
              <span>{row.source} (×{row.triggers})</span>
              <strong>
                {[
                  row.bonusDamage > 0 ? `+${row.bonusDamage} DMG` : '',
                  row.healing > 0 ? `+${row.healing} HP` : '',
                  row.mitigated > 0 ? `−${row.mitigated} subiti` : '',
                ].filter(Boolean).join(' · ') || 'Attivata'}
              </strong>
            </li>
          ))}
        </ul>
      </section>
    )}
    {!outcome.training && outcome.victory && available.length > 0 && <p className="daily-task-result" role="status">Premi giornalieri disponibili: {available.map(task => task.nome).join(', ')}. Apri i Task giornalieri e premi Riscuoti.</p>}
    <div className="rs-result-actions">
      {targetAdvanceZone && (
        <button type="button" className="rs-action" onClick={() => onNavigate(`/battle?card=${encodeURIComponent(name)}&zone=${encodeURIComponent(targetAdvanceZone.id)}`)}>
          <span>Vai a {targetAdvanceZone.nome} (100% resa)</span>
        </button>
      )}
      {!targetAdvanceZone && outcome.next && <button type="button" className="rs-action" onClick={() => onNavigate(`/battle?card=${encodeURIComponent(name)}&zone=${encodeURIComponent(outcome.next!.id)}`)}><span>Vai a: {outcome.next.nome}</span></button>}
      {summary && onRestartAutoFarm && (
        <button
          type="button"
          className="rs-toggle-pill"
          onClick={() => {
            onRestartAutoFarm();
            onQuickRetry();
          }}
        >
          Nuovo ciclo Auto-Farm
        </button>
      )}
      <button type="button" className="rs-action" onClick={onQuickRetry}><span>{outcome.training ? 'Ricomincia la prova' : 'Nuovo incontro (rapido)'}</span></button>
      {!outcome.training && <button type="button" className="rs-toggle-pill" onClick={onRetryWithScouting}>Cambia preparazione</button>}
      {outcome.training && <button type="button" className="rs-result-home" onClick={() => onNavigate('/collection')}>Scegli un’altra carta</button>}
      <button type="button" className="rs-result-home" onClick={() => onNavigate('/summon')}>Torna alle evocazioni</button>
    </div>
  </dialog>;
}
