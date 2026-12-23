'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { imageUrl } from '@/lib/assets';
import { findCard } from '@/lib/data/cards';
import { characterPassives } from '@/lib/data/passives';
import { characterSkillKit, type SkillCardCategory } from '@/lib/data/character-skills';
import { ELEMENT_META, getCardElement } from '@/lib/data/elements';
import { ENERGY_ON_SKILL, MAX_ENERGY } from '@/lib/game/active-combat';
import {
  evaluateCatenaStep,
  MAX_ULT_ORBS,
  type ComboQueueStepPreview,
  type PublicCardCombatView,
  type QueuedCardAction,
  type TurnChainTracker,
} from '@/lib/game/card-combat';
import { getCardLevel } from '@/lib/game/card-mastery';
import type { Enemy } from '@/lib/data/enemies';
import { TRAINING_ZONE, ZONES, type Zone } from '@/lib/data/zones';
import { SSJ3_IMAGE } from '@/lib/game/michele-passives';
import { ANTONIO_IMAGE } from '@/lib/game/antonio-passives';
import { ownedCards } from '@/lib/game/collection';
import { DEFAULT_COST_CAP, SQUAD_MAX_SIZE, validateSquad } from '@/lib/game/squad';
import { canUseGuard, computeGuardCounterDamage } from '@/lib/game/tactical';
import { FIGHTER_NAME_COOLDOWN_MS, FIGHTER_NAME_MAX_LEN, sanitizeFighterName } from '@/lib/save';
import { ZONE_TERRAINS } from '@/lib/game/arena-rules';
import {
  godotAttackContact,
  selectGodotSnapshot,
  supportsGodotBattle,
  type LiveCue,
} from '@/lib/godot-battle';
import { BattleTimeline } from '@/lib/battle-timeline';
import { resolveSpecialPresentation } from '@/lib/special-cutscenes';
import { rarityPresentation } from '@/lib/rarity-presentation';
import { passiveVisualMeta } from '@/lib/passive-format';
import { createSceneAudio } from '@/lib/scene-audio';
import { createCombatSfx, type CombatSfxEngine } from '@/lib/audio/combat-sfx';
import { getAudioPrefs, setAudioPrefs, subscribeAudioPrefs } from '@/lib/audio/audio-prefs';
import { duckGlobalMusic, setMusicSceneOverride } from '@/lib/audio/music-engine';
import { COMBAT_SOUNDS } from '@/lib/game-sounds';
import {
  clearRoomSession,
  createActionId,
  createMultiplayerRoom,
  fetchMultiplayerRoom,
  joinMultiplayerRoom,
  loadRoomSession,
  saveRoomSession,
  sendMultiplayerAction,
} from '@/lib/multiplayer/client';
import {
  buildMultiplayerCardCues,
  buildMultiplayerLiveCues,
  buildMultiplayerLiveInput,
} from '@/lib/multiplayer/godot-adapter';
import {
  DEFAULT_TURN_TIMEOUT_MS,
  MULTIPLAYER_ARENAS,
  type PublicFighterView,
  type RoomArenaId,
  type RoomView,
  type Seat,
} from '@/lib/multiplayer/types';
import BattleIntroOverlay from './BattleIntroOverlay';
import BattleCardTray from './BattleCardTray';
import { BattleScenery } from './BattleScenery';
import SpecialMoveCutIn, { type SpecialCutInState } from './combat/SpecialMoveCutIn';
import { ElementSigil } from './redesign/ElementSigil';
import { useGame } from './GameProvider';
import GodotBattleView from './GodotBattleView';
import MicheleKiAura from './MicheleKiAura';
import { CanineAura } from './AntonioReinforcements';
import { UgoHakariAura, UgoJackpotAtmosphere } from './UgoHakariPresentation';
import MultiplayerSquadBuilder, { GUEST_STARTER_SQUAD } from './MultiplayerSquadBuilder';
import PassiveCombatFeedback, { type PassiveFeedbackEvent, type PassiveFeedbackKind } from './PassiveCombatFeedback';
import PassiveText from './PassiveText';
import { CardAura } from './redesign/CardAura';
import { damageRange } from './redesign/combat-presentation';
import { Glyph } from './redesign/RisonanzaUI';
const RoomQrModal = dynamic(() => import('./RoomQrCode').then((m) => m.RoomQrModal), { ssr: false });
const RoomQrSvg = dynamic(() => import('./RoomQrCode').then((m) => m.RoomQrSvg), { ssr: false });
import SafeImg from './SafeImg';
import './redesign/combat.css';
import './redesign/combat-immersive.css';
import './redesign/michele.css';
import './redesign/antonio.css';
import './redesign/passives.css';
import './redesign/ugo.css';
import './redesign/ugo-hud.css';
import './redesign/ugo-hakari.css';
import './redesign/battle-prep.css';
import './redesign/multiplayer.css';

const ARENA_LABELS: Record<RoomArenaId, string> = {
  prova: 'Arena Neutra',
  foresta: 'Foresta · Radici Vitali',
  'città': 'Città · Ritmo Urbano',
  torre: 'Torre · Eco Antico',
  lungomare: 'Lungomare · Marea Crescente',
  trono: 'Trono · Pressione Ammiraglio',
};

const PLAYER_NAME_KEY = 'cga-mp-player-name-v1';

function readStoredName(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.sessionStorage.getItem(PLAYER_NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

function writeStoredName(name: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(PLAYER_NAME_KEY, name);
  } catch {
    // ignora
  }
}

function extractRoomCode(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/[?&]room=([A-Za-z0-9]{6})/i);
  if (match) return match[1].toUpperCase();
  return trimmed.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

function zoneForArena(zoneId: RoomArenaId): Zone {
  return ZONES.find((z) => z.id === zoneId) ?? { ...TRAINING_ZONE, id: 'prova', nome: 'Arena Neutra PvP' };
}

function fighterToIntroEnemy(fighter: PublicFighterView): Enemy & { portraitUrl: string } {
  return {
    nome: fighter.name,
    lvl: 30,
    img: '',
    portraitUrl: imageUrl(fighter.name),
    xpDrop: 0,
    ffMin: 0,
    ffMax: 0,
    stats: {
      attack: fighter.attack,
      health: fighter.maxHp,
      defense: fighter.defense,
      speed: fighter.speed,
    },
  };
}

function fighterPortrait(fighter: PublicFighterView): string {
  if (fighter.form === 'ssj3') return SSJ3_IMAGE;
  if (fighter.form === 'canine') return ANTONIO_IMAGE;
  return imageUrl(fighter.name);
}

function buildDefaultSquad(collection: ReturnType<typeof useGame>['collection']): string[] {
  const owned = ownedCards(collection).map((o) => o.card);
  if (owned.length === 0) return [...GUEST_STARTER_SQUAD];
  const picked: string[] = [];
  for (const card of owned) {
    if (picked.length >= SQUAD_MAX_SIZE) break;
    const candidate = [...picked, card.name];
    if (validateSquad(candidate, { costCap: DEFAULT_COST_CAP, maxSize: SQUAD_MAX_SIZE }).ok) {
      picked.push(card.name);
    }
  }
  return picked.length > 0 ? picked : [owned[0].name];
}

function formatCooldown(ms: number): string {
  const totalSec = Math.max(1, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return mins > 0 ? `${mins}m ${String(secs).padStart(2, '0')}s` : `${secs}s`;
}

export interface MultiplayerArenaProps {
  initialRoomCode?: string;
}

export default function MultiplayerArena({ initialRoomCode }: MultiplayerArenaProps) {
  const game = useGame();
  const [playerName, setPlayerName] = useState<string>('');
  const [editingName, setEditingName] = useState<boolean>(false);
  const [nameFeedback, setNameFeedback] = useState<string | null>(null);
  const [landingMode, setLandingMode] = useState<'choose' | 'create' | 'join'>(() =>
    initialRoomCode ? 'join' : 'choose',
  );
  const [hoveredPortal, setHoveredPortal] = useState<'create' | 'join' | null>(null);
  const [createArena, setCreateArena] = useState<RoomArenaId>('foresta');
  const [createNormalize, setCreateNormalize] = useState<boolean>(true);
  const [createTimeoutSec, setCreateTimeoutSec] = useState<number>(Math.round(DEFAULT_TURN_TIMEOUT_MS / 1000));
  const [joinCodeInput, setJoinCodeInput] = useState<string>(() =>
    initialRoomCode ? extractRoomCode(initialRoomCode) : '',
  );

  const [room, setRoom] = useState<RoomView | null>(null);
  const [playerToken, setPlayerToken] = useState<string | null>(null);
  const [seat, setSeat] = useState<Seat | null>(null);
  const [draftSquad, setDraftSquad] = useState<string[]>([]);
  const [busy, setBusy] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [squadServerError, setSquadServerError] = useState<string | null>(null);
  const [copiedNotice, setCopiedNotice] = useState<boolean>(false);
  const [codeCopiedNotice, setCodeCopiedNotice] = useState<boolean>(false);
  const [qrModalOpen, setQrModalOpen] = useState<boolean>(false);
  const [canNativeShare, setCanNativeShare] = useState<boolean>(false);
  const [connectionMode, setConnectionMode] = useState<'idle' | 'sse' | 'poll' | 'reconnecting'>('idle');
  const [confirmForfeit, setConfirmForfeit] = useState<boolean>(false);

  // Presentazione live: VS Intro, Godot 2D Sprites, PassiveCombatFeedback, Tag-Switch & Scheda Passive
  const [showVsIntro, setShowVsIntro] = useState<boolean>(false);
  const [godotActive, setGodotActive] = useState<boolean>(false);
  const [godotVersion, setGodotVersion] = useState<number>(0);
  const [passiveFeedback, setPassiveFeedback] = useState<PassiveFeedbackEvent | null>(null);
  const [passiveQueue, setPassiveQueue] = useState<Array<{ id: number; kind: PassiveFeedbackKind; label: string }>>([]);
  const [logOpenMobile, setLogOpenMobile] = useState<boolean>(false);
  const [inspectedPassiveSeat, setInspectedPassiveSeat] = useState<Seat | null>(null);
  const [switchPickerOpen, setSwitchPickerOpen] = useState<boolean>(false);
  const [ultimateCutIn, setUltimateCutIn] = useState<SpecialCutInState | null>(null);
  const [localCardQueue, setLocalCardQueue] = useState<QueuedCardAction[]>([]);
  const [recentlyMergedIds, setRecentlyMergedIds] = useState<Set<string>>(() => new Set());
  const [shaking, setShaking] = useState<'player' | 'enemy' | null>(null);
  const [kick, setKick] = useState<'player' | 'enemy' | null>(null);
  const [floatPopups, setFloatPopups] = useState<
    Array<{ id: number; side: 'player' | 'enemy'; text: string; tone: 'normal' | 'crit' | 'heal' | 'bleed' }>
  >([]);
  const [switchBanner, setSwitchBanner] = useState<{
    seat: Seat;
    incomingName: string;
    label: string;
  } | null>(null);

  // Controlli locali di ritmo e audio (non alterano mai lo stato server)
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [muted, setMuted] = useState<boolean>(() => getAudioPrefs().masterMuted);
  const [animLockUntil, setAnimLockUntil] = useState<number>(0);
  const [announcement, setAnnouncement] = useState<string>('');
  const [nowTick, setNowTick] = useState<number>(0);

  const roomRef = useRef<RoomView | null>(null);
  roomRef.current = room;
  const seatRef = useRef<Seat | null>(null);
  seatRef.current = seat;
  const speedRef = useRef<1 | 2>(speed);
  speedRef.current = speed;
  const godotActiveRef = useRef<boolean>(godotActive);
  godotActiveRef.current = godotActive;

  const roomVersionRef = useRef<number>(0);
  const serverClockOffsetRef = useRef<number>(0);
  const lastSeenSeqRef = useRef<number>(0);
  const lastSeenCardSeqRef = useRef<number>(0);
  const lastMatchNumberRef = useRef<number>(0);
  const introShownMatchRef = useRef<number>(0);
  const battleClockRef = useRef<BattleTimeline | null>(null);
  const cueIdRef = useRef<number>(0);
  const popupIdRef = useRef<number>(0);
  const liveCuesRef = useRef<LiveCue[]>([]);
  const attackInFlightRef = useRef<boolean>(false);
  const timeoutTickedTurnRef = useRef<string>('');
  const autoBootedCodeRef = useRef<string>('');
  const scheduledTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const passiveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const passiveQueueTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const switchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioRef = useRef<ReturnType<typeof createSceneAudio<keyof typeof COMBAT_SOUNDS>> | null>(null);
  const sfxRef = useRef<CombatSfxEngine | null>(null);
  const prevTurnOwnerRef = useRef<string>('');
  const lastTimerTickSecRef = useRef<number>(-1);

  const clearScheduledTimers = useCallback(() => {
    for (const id of scheduledTimersRef.current) clearTimeout(id);
    scheduledTimersRef.current = [];
  }, []);

  const scheduleUi = useCallback((fn: () => void, ms: number) => {
    if (ms <= 0) {
      fn();
      return;
    }
    const id = setTimeout(() => {
      scheduledTimersRef.current = scheduledTimersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    scheduledTimersRef.current.push(id);
  }, []);

  const pushFloatPopup = useCallback(
    (side: 'player' | 'enemy', text: string, tone: 'normal' | 'crit' | 'heal' | 'bleed') => {
      const id = ++popupIdRef.current;
      setFloatPopups((prev) => [...prev.slice(-8), { id, side, text, tone }]);
      scheduleUi(() => {
        setFloatPopups((prev) => prev.filter((p) => p.id !== id));
      }, 1150);
    },
    [scheduleUi],
  );

  const triggerHitShake = useCallback(
    (tgtSide: 'player' | 'enemy', atkSide: 'player' | 'enemy', shakeMs: number) => {
      setShaking(tgtSide);
      setKick(atkSide);
      scheduleUi(() => {
        setShaking((cur) => (cur === tgtSide ? null : cur));
        setKick((cur) => (cur === atkSide ? null : cur));
      }, shakeMs);
    },
    [scheduleUi],
  );

  useEffect(() => {
    const saved = game.fighterName || readStoredName();
    if (saved) setPlayerName((cur) => (cur ? cur : saved));
    setNowTick(Date.now());
    setCanNativeShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function');
  }, [game.fighterName]);

  // Tick 1s leggero su Landing quando è attivo il cooldown cambio nome (5 minuti)
  useEffect(() => {
    if (room || !game.fighterNameChangedAt) return;
    const elapsed = Date.now() - game.fighterNameChangedAt;
    if (elapsed >= FIGHTER_NAME_COOLDOWN_MS) return;
    const id = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [room, game.fighterNameChangedAt]);

  useEffect(() => {
    if (!logOpenMobile && !inspectedPassiveSeat && !switchPickerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLogOpenMobile(false);
        setInspectedPassiveSeat(null);
        setSwitchPickerOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [logOpenMobile, inspectedPassiveSeat, switchPickerOpen]);

  // Audio SFX (Fire Force synth sincronizzato con preferenze globali + ducking musica)
  useEffect(() => {
    const prefs = getAudioPrefs();
    const audio = createSceneAudio(COMBAT_SOUNDS);
    const sfx = createCombatSfx({
      onDuckMusic: duckGlobalMusic,
      initialVolume: prefs.sfxVolume,
      initialMuted: prefs.masterMuted,
    });
    audio.setVolume(prefs.sfxVolume);
    audio.setMuted(prefs.masterMuted);
    audio.preload();
    audioRef.current = audio;
    sfxRef.current = sfx;
    setMuted(prefs.masterMuted);
    const unsub = subscribeAudioPrefs((nextPrefs) => {
      setMuted(nextPrefs.masterMuted);
      audio.setVolume(nextPrefs.sfxVolume);
      audio.setMuted(nextPrefs.masterMuted);
      sfx.setVolume(nextPrefs.sfxVolume);
      sfx.setMuted(nextPrefs.masterMuted);
    });
    return () => {
      unsub();
      audio.dispose();
      sfx.dispose();
      audioRef.current = null;
      sfxRef.current = null;
    };
  }, []);

  useEffect(() => {
    audioRef.current?.setMuted(muted);
    sfxRef.current?.setMuted(muted);
  }, [muted]);

  const toggleAudioMute = useCallback(() => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    setAudioPrefs({ masterMuted: nextMuted });
    audioRef.current?.setMuted(nextMuted);
    sfxRef.current?.setMuted(nextMuted);
  }, [muted]);

  useEffect(() => {
    battleClockRef.current?.setSpeed(speed);
  }, [speed]);

  useEffect(() => () => {
    setMusicSceneOverride(null);
    battleClockRef.current?.dispose();
    battleClockRef.current = null;
  }, []);

  // Inizializza la squadra bozza dalle carte possedute appena lo store è pronto
  useEffect(() => {
    if (!game.ready) return;
    setDraftSquad((prev) => (prev.length > 0 ? prev : buildDefaultSquad(game.collection)));
  }, [game.ready, game.collection]);

  const getBattleNowMs = useCallback(() => {
    return battleClockRef.current ? battleClockRef.current.now() : 0;
  }, []);

  const applyRoomUpdate = useCallback(
    (next: RoomView) => {
      serverClockOffsetRef.current = next.serverNow - Date.now();
      if (next.version < roomVersionRef.current) return;
      roomVersionRef.current = next.version;

      const viewerSeat: Seat = next.you ?? seatRef.current ?? 'p1';
      const activeSpeed = speedRef.current;

      if (next.match) {
        if (next.match.matchNumber !== lastMatchNumberRef.current) {
          lastMatchNumberRef.current = next.match.matchNumber;
          lastSeenSeqRef.current = 0;
          lastSeenCardSeqRef.current = 0;
          timeoutTickedTurnRef.current = '';
          liveCuesRef.current = [];
          setLocalCardQueue([]);
          setRecentlyMergedIds(new Set());
          clearScheduledTimers();
          battleClockRef.current?.dispose();
          const freshClock = new BattleTimeline();
          freshClock.setSpeed(activeSpeed);
          battleClockRef.current = freshClock;
          setConfirmForfeit(false);
          setUltimateCutIn(null);
          setShaking(null);
          setKick(null);
          setFloatPopups([]);
          setSwitchBanner(null);
          setSwitchPickerOpen(false);
          setInspectedPassiveSeat(null);
          setPassiveFeedback(null);
          setPassiveQueue([]);

          // Mostra l'animazione iniziale VS solo all'avvio reale di un nuovo match (turno 1)
          if (
            next.phase === 'playing' &&
            !next.match.over &&
            next.match.turn <= 1 &&
            introShownMatchRef.current !== next.match.matchNumber
          ) {
            introShownMatchRef.current = next.match.matchNumber;
            setShowVsIntro(true);
            sfxRef.current?.playVsClash();
          }
        } else if (!battleClockRef.current) {
          const clock = new BattleTimeline();
          clock.setSpeed(activeSpeed);
          battleClockRef.current = clock;
        }

        const freshCardEvents = (next.match.cardEvents ?? []).filter((ev) => ev.seq > lastSeenCardSeqRef.current);
        if (freshCardEvents.length > 0) {
          lastSeenCardSeqRef.current = freshCardEvents[freshCardEvents.length - 1].seq;
        }
        const hasFreshCardAction = freshCardEvents.some(
          (ev) =>
            ev.type === 'card_play' ||
            ev.type === 'card_merge' ||
            ev.type === 'tag_assist' ||
            ev.type === 'posture_break' ||
            ev.type === 'slide_card',
        );

        const fresh = next.match.events.filter((ev) => ev.seq > lastSeenSeqRef.current);
        if (freshCardEvents.length > 0 && hasFreshCardAction) {
          const nowMs = getBattleNowMs();
          const cardCues = buildMultiplayerCardCues(
            freshCardEvents,
            viewerSeat,
            nowMs,
            () => ++cueIdRef.current,
            activeSpeed,
          );
          if (cardCues.length > 0) {
            liveCuesRef.current = [...liveCuesRef.current.slice(-20), ...cardCues];
          }
          const mergedIds = freshCardEvents
            .filter((ev) => ev.type === 'card_merge' && ev.cardId)
            .map((ev) => ev.cardId!);
          if (mergedIds.length > 0) {
            setRecentlyMergedIds(new Set(mergedIds));
            scheduleUi(() => setRecentlyMergedIds(new Set()), 980);
            sfxRef.current?.playCardRankMerge(
              freshCardEvents.some((ev) => ev.type === 'card_merge' && ev.toRank === 3) ? 3 : 2,
            );
            const mergeEv = freshCardEvents.find((ev) => ev.type === 'card_merge');
            if (mergeEv) {
              setPassiveQueue((prev) => [
                ...prev.slice(-3),
                { id: ++popupIdRef.current, kind: 'growth', label: mergeEv.callout ?? `FUSIONE ★${mergeEv.toRank ?? 2}!` },
              ]);
            }
          }

          const toViewSide = (evSide: 'player' | 'enemy' | undefined): 'player' | 'enemy' => {
            const evSeat: Seat = evSide === 'enemy' ? 'p2' : 'p1';
            return evSeat === viewerSeat ? 'player' : 'enemy';
          };

          const reduced =
            typeof window !== 'undefined' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          const shakeMs = reduced ? 0 : activeSpeed === 2 ? 220 : 360;

          let delayCursor = 0;
          for (const cev of freshCardEvents) {
            if (cev.type === 'catena_trigger') {
              const d = delayCursor;
              scheduleUi(() => {
                sfxRef.current?.playComboChainStep(cev.comboChainStep ?? 2);
                setPassiveQueue((prev) => [...prev.slice(-3), { id: ++popupIdRef.current, kind: 'surge', label: cev.callout ?? 'CATENA AMICI!' }]);
              }, d);
            } else if (cev.type === 'tag_assist' && cev.actor) {
              const atkSide = toViewSide(cev.actor);
              const tgtSide: 'player' | 'enemy' = atkSide === 'player' ? 'enemy' : 'player';
              const d = delayCursor;
              scheduleUi(() => {
                sfxRef.current?.playTagAssist(Boolean(cev.bonded));
                if (cev.damage && cev.damage > 0) {
                  triggerHitShake(tgtSide, atkSide, shakeMs);
                  pushFloatPopup(tgtSide, `-${cev.damage}${cev.isCrit ? '!' : ''}`, cev.isCrit ? 'crit' : 'normal');
                }
                setPassiveQueue((prev) => [...prev.slice(-3), { id: ++popupIdRef.current, kind: 'surge', label: cev.callout ?? 'ATTACCO LEGATO!' }]);
              }, d);
              delayCursor += activeSpeed === 2 ? 320 : 520;
            } else if (cev.type === 'posture_break') {
              const d = delayCursor;
              scheduleUi(() => {
                sfxRef.current?.playPostureBreak();
                setPassiveQueue((prev) => [...prev.slice(-3), { id: ++popupIdRef.current, kind: 'surge', label: '💥 ROTTO! +50% DMG' }]);
              }, d + 120);
            } else if (cev.type === 'card_play' && cev.actor) {
              const actorSeat: Seat = cev.actor === 'enemy' ? 'p2' : 'p1';
              const atkSide = toViewSide(cev.actor);
              const tgtSide: 'player' | 'enemy' = cev.target
                ? toViewSide(cev.target)
                : atkSide === 'player'
                  ? 'enemy'
                  : 'player';
              const actorFighter = next.match.fighters[actorSeat];
              const isUlt = cev.slot === 'ultimate';
              const isRank3 = cev.rank === 3;
              const isDramatic = isUlt || isRank3;
              const pres = resolveSpecialPresentation(actorFighter.name, isUlt ? 'ultimate' : 'signature');
              const introMs = reduced
                ? 220
                : isDramatic
                  ? activeSpeed === 2 ? (isUlt ? 900 : 720) : (isUlt ? 1450 : 1150)
                  : activeSpeed === 2 ? 520 : 820;
              const elemId = cev.element ?? getCardElement(actorFighter.name);
              const elemMeta = ELEMENT_META[elemId];
              const catMap: Record<SkillCardCategory, string> = {
                attack: 'ATTACCO',
                stance: 'STANCE',
                defense: 'DIFESA',
                support: 'SUPPORTO',
                signature: 'FIRMA',
                ultimate: 'ULTIMA',
              };
              const d = delayCursor;
              scheduleUi(() => {
                setUltimateCutIn({
                  kind: isUlt ? 'ultimate' : isRank3 ? 'overdrive' : 'card-call',
                  side: atkSide,
                  durationMs: introMs,
                  name: actorFighter.name,
                  moveName: cev.cardName ?? 'Abilità',
                  calloutHeadline: isUlt ? pres.calloutHeadline : 'OVERDRIVE\n★★★',
                  icon: isUlt ? '⚡' : cev.category === 'defense' ? '🛡️' : cev.category === 'stance' ? '🌀' : cev.category === 'support' ? '✨' : '⚔️',
                  accentColor: cev.accentColor ?? elemMeta.color,
                  portraitUrl: fighterPortrait(actorFighter),
                  videoUrl: isUlt ? pres.videoUrl : undefined,
                  rank: cev.rank ?? 1,
                  categoryLabel: cev.category ? catMap[cev.category] : 'ABILITÀ',
                  elementColor: elemMeta.color,
                  elementLabel: elemMeta.label,
                  elementSigil: <ElementSigil element={elemId} size="sm" />,
                  comboChain: cev.comboChainStep,
                });
                if (isUlt) sfxRef.current?.playUltimate(cev.vfx ?? 'burst', 'cutin');
                else if (isRank3) sfxRef.current?.playSpecial(cev.vfx ?? 'slash', 'cutin');
                else if (cev.category === 'stance' || cev.category === 'defense') sfxRef.current?.playStanceLock(cev.category === 'stance');
                else if (cev.category === 'support') sfxRef.current?.playHeal();
                else sfxRef.current?.playCardStrike(cev.rank ?? 1);
                scheduleUi(() => setUltimateCutIn(null), introMs);

                if (cev.damage && cev.damage > 0) {
                  scheduleUi(() => {
                    triggerHitShake(tgtSide, atkSide, shakeMs);
                    if (isUlt) sfxRef.current?.playUltimate(cev.vfx ?? 'burst', 'impact');
                    else sfxRef.current?.playHit(Boolean(cev.isCrit), undefined, cev.rank ?? 1);
                    pushFloatPopup(tgtSide, `-${cev.damage}${cev.isCrit ? '!' : ''}`, cev.isCrit ? 'crit' : 'normal');
                  }, isDramatic ? Math.round(introMs * 0.72) : 160);
                }
                if (cev.healAmount && cev.healAmount > 0) {
                  scheduleUi(() => pushFloatPopup(atkSide, `+${cev.healAmount}`, 'heal'), 160);
                }
              }, d);
              delayCursor += isDramatic ? introMs + (activeSpeed === 2 ? 560 : 960) : (activeSpeed === 2 ? 560 : 980);
            }
          }
          setAnimLockUntil(Date.now() + delayCursor);
          if (fresh.length > 0) {
            lastSeenSeqRef.current = fresh[fresh.length - 1].seq;
            const lastOutcome = [...fresh].reverse().find((e) => e.type === 'outcome');
            if (lastOutcome) {
              const won = next.you && next.match.winnerSeat === next.you;
              if (won) sfxRef.current?.playVictory();
              else sfxRef.current?.playDefeat();
            }
          }
        } else if (fresh.length > 0) {
          lastSeenSeqRef.current = fresh[fresh.length - 1].seq;
          const nowMs = getBattleNowMs();
          const fighterNames: Record<Seat, string> = {
            p1: next.match.fighters.p1.name,
            p2: next.match.fighters.p2.name,
          };
          const { cues, passiveFeedback: nextPassive, passiveEvents } = buildMultiplayerLiveCues(
            fresh,
            viewerSeat,
            nowMs,
            () => ++cueIdRef.current,
            activeSpeed,
            fighterNames,
          );
          if (cues.length > 0) {
            liveCuesRef.current = [...liveCuesRef.current.slice(-20), ...cues];
          }
          if (nextPassive) {
            setPassiveFeedback(nextPassive);
            sfxRef.current?.playPassive(nextPassive.kind);
            if (passiveTimerRef.current) clearTimeout(passiveTimerRef.current);
            passiveTimerRef.current = setTimeout(
              () => setPassiveFeedback(null),
              activeSpeed === 2 ? 850 : 1450,
            );
          }
          if (passiveEvents.length > 0) {
            setPassiveQueue((prev) => [...prev, ...passiveEvents].slice(-4));
            if (passiveQueueTimerRef.current) clearTimeout(passiveQueueTimerRef.current);
            passiveQueueTimerRef.current = setTimeout(
              () => setPassiveQueue([]),
              activeSpeed === 2 ? 1300 : 2100,
            );
          }

          const reduced =
            typeof window !== 'undefined' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          const shakeMs = reduced ? 0 : activeSpeed === 2 ? 220 : 380;

          const lastSpecial = [...fresh].reverse().find((e) => e.type === 'skill' || e.type === 'ultimate');
          const lastAttack = [...fresh].reverse().find((e) => e.type === 'attack');
          const lastGuard = [...fresh].reverse().find((e) => e.type === 'guard');
          const lastCounter = [...fresh].reverse().find((e) => e.type === 'counter');
          const lastHeal = [...fresh]
            .reverse()
            .find((e) => e.type === 'heal' || (e.type === 'passive-trigger' && e.amount && e.label.includes('+')));
          const hasKo = fresh.some((e) => e.type === 'ko');
          const lastOutcome = [...fresh].reverse().find((e) => e.type === 'outcome');
          const lastTagIn = [...fresh].reverse().find((e) => e.type === 'tag-in');

          const toViewSide = (evSide: 'player' | 'enemy' | undefined): 'player' | 'enemy' => {
            const evSeat: Seat = evSide === 'enemy' ? 'p2' : 'p1';
            return evSeat === viewerSeat ? 'player' : 'enemy';
          };

          if (lastSpecial && lastSpecial.actor) {
            const actorSeat: Seat = lastSpecial.actor === 'enemy' ? 'p2' : 'p1';
            const atkSide = toViewSide(lastSpecial.actor);
            const tgtSide: 'player' | 'enemy' = lastSpecial.target
              ? toViewSide(lastSpecial.target)
              : atkSide === 'player'
                ? 'enemy'
                : 'player';
            const actorFighter = next.match.fighters[actorSeat];
            const kind: 'signature' | 'ultimate' = lastSpecial.type === 'ultimate' ? 'ultimate' : 'signature';
            const pres = resolveSpecialPresentation(actorFighter.name, kind);
            const kitMove = characterSkillKit(actorFighter.name)[kind];
            const introMs = reduced ? 240 : activeSpeed === 2 ? pres.fastIntroMs : pres.introMs;
            const strikeMs = pres.strikeMs;
            const vfx = lastSpecial.vfx ?? kitMove.vfx;
            const moveName = lastSpecial.moveName ?? kitMove.name;
            const moveIcon = lastSpecial.moveIcon ?? kitMove.icon;
            const accentColor = lastSpecial.accentColor ?? kitMove.accentColor;

            setUltimateCutIn({
              kind,
              side: atkSide,
              durationMs: introMs,
              name: actorFighter.name,
              moveName,
              calloutHeadline: pres.calloutHeadline,
              icon: moveIcon,
              accentColor,
              portraitUrl: fighterPortrait(actorFighter),
              videoUrl: pres.videoUrl,
            });
            setAnimLockUntil(Date.now() + introMs + Math.round(strikeMs * 0.55));
            if (kind === 'ultimate') sfxRef.current?.playUltimate(vfx, 'cutin');
            else sfxRef.current?.playSpecial(vfx, 'cutin');

            scheduleUi(() => setUltimateCutIn(null), introMs);

            const contactOffsetMs = reduced ? 0 : godotActiveRef.current ? Math.round(strikeMs * 0.5) : 160;
            const impactAtMs = introMs + contactOffsetMs;
            const totalDmg = lastSpecial.amount ?? 0;
            const hitsArr =
              lastSpecial.hitDamages && lastSpecial.hitDamages.length > 0
                ? lastSpecial.hitDamages
                : totalDmg > 0
                  ? [totalDmg]
                  : [];

            scheduleUi(() => {
              if (totalDmg > 0) {
                triggerHitShake(tgtSide, atkSide, shakeMs);
                if (lastGuard) {
                  sfxRef.current?.playBlock(false);
                } else if (kind === 'ultimate') {
                  sfxRef.current?.playUltimate(vfx, 'impact');
                } else {
                  sfxRef.current?.playSpecial(vfx, 'impact');
                }
                if (hitsArr.length > 1) {
                  hitsArr.forEach((hd, idx) => {
                    const isLast = idx === hitsArr.length - 1;
                    scheduleUi(() => {
                      pushFloatPopup(
                        tgtSide,
                        `-${hd}${lastSpecial.critical && isLast ? '!' : ''}`,
                        lastSpecial.critical && isLast ? 'crit' : 'normal',
                      );
                      if (idx > 0) {
                        sfxRef.current?.playHit(Boolean(lastSpecial.critical || (kind === 'ultimate' && isLast)));
                      }
                      if (hasKo && isLast) sfxRef.current?.playKo();
                    }, idx * 110);
                  });
                } else {
                  pushFloatPopup(
                    tgtSide,
                    `-${totalDmg}${lastSpecial.critical ? '!' : ''}`,
                    lastSpecial.critical ? 'crit' : 'normal',
                  );
                  if (hasKo) sfxRef.current?.playKo();
                }
              } else {
                sfxRef.current?.playHeal();
              }

              if (lastCounter && lastCounter.target) {
                const ctrTgtSide = toViewSide(lastCounter.target);
                scheduleUi(() => {
                  sfxRef.current?.playBlock(true);
                  pushFloatPopup(ctrTgtSide, `-${lastCounter.amount ?? 0}!`, 'crit');
                }, 160);
              }
            }, impactAtMs);

            if (lastHeal && lastHeal.actor && lastHeal.amount) {
              const healSide = toViewSide(lastHeal.actor);
              scheduleUi(() => {
                pushFloatPopup(healSide, `+${lastHeal.amount}`, 'heal');
              }, impactAtMs + 80);
            }
          } else if (lastAttack && lastAttack.actor && lastAttack.target) {
            const atkSide = toViewSide(lastAttack.actor);
            const tgtSide = toViewSide(lastAttack.target);
            const leftF = next.match.fighters[viewerSeat];
            const rightF = next.match.fighters[viewerSeat === 'p1' ? 'p2' : 'p1'];
            const atkCue = cues.find((c) => c.kind === 'attack');
            const rawContactMs =
              godotActiveRef.current && atkCue
                ? Math.max(0, godotAttackContact(atkCue, leftF.name, leftF.form, rightF.name, rightF.form) - nowMs)
                : reduced
                  ? 0
                  : 180;
            const contactMs = Math.round(rawContactMs / activeSpeed);

            sfxRef.current?.playAttack();
            setAnimLockUntil(Date.now() + contactMs + shakeMs);
            scheduleUi(() => {
              triggerHitShake(tgtSide, atkSide, shakeMs);
              if (lastGuard) sfxRef.current?.playBlock(false);
              else sfxRef.current?.playHit(Boolean(lastAttack.critical));
              pushFloatPopup(
                tgtSide,
                `-${lastAttack.amount ?? 0}${lastAttack.critical ? '!' : ''}`,
                lastAttack.critical ? 'crit' : 'normal',
              );
              if (hasKo) sfxRef.current?.playKo();
              if (lastCounter && lastCounter.target) {
                const ctrTgtSide = toViewSide(lastCounter.target);
                scheduleUi(() => {
                  sfxRef.current?.playBlock(true);
                  pushFloatPopup(ctrTgtSide, `-${lastCounter.amount ?? 0}!`, 'crit');
                }, 160);
              }
            }, contactMs);
          } else if (lastGuard) {
            sfxRef.current?.playBlock(false);
          } else if (lastHeal && lastHeal.actor && lastHeal.amount) {
            const healSide = toViewSide(lastHeal.actor);
            pushFloatPopup(healSide, `+${lastHeal.amount}`, 'heal');
            sfxRef.current?.playHeal();
          } else if (hasKo) {
            sfxRef.current?.playKo();
          }

          if (lastTagIn && lastTagIn.actor) {
            const tagSeat: Seat = lastTagIn.actor === 'player' ? 'p1' : 'p2';
            const incomingName = next.match.fighters[tagSeat].name;
            const tagMs = reduced ? 300 : activeSpeed === 2 ? 460 : 780;
            setSwitchBanner({
              seat: tagSeat,
              incomingName,
              label: lastTagIn.label,
            });
            setSwitchPickerOpen(false);
            sfxRef.current?.playSwitch();
            if (switchTimerRef.current) clearTimeout(switchTimerRef.current);
            switchTimerRef.current = setTimeout(() => {
              setSwitchBanner(null);
            }, tagMs);
          }

          if (lastOutcome) {
            const won = next.you && next.match.winnerSeat === next.you;
            if (won) sfxRef.current?.playVictory();
            else sfxRef.current?.playDefeat();
          }

          const summaryParts: string[] = [];
          if (lastSpecial) summaryParts.push(lastSpecial.label);
          if (lastAttack) summaryParts.push(lastAttack.label);
          if (lastGuard) summaryParts.push(lastGuard.label);
          if (lastCounter) summaryParts.push(lastCounter.label);
          if (lastTagIn) summaryParts.push(lastTagIn.label);
          if (lastOutcome) {
            summaryParts.push(lastOutcome.label);
          } else if (!next.match.over && next.you) {
            summaryParts.push(
              next.match.activeSeat === next.you ? 'Tocca a te.' : "È il turno dell'avversario.",
            );
          }
          if (summaryParts.length > 0) setAnnouncement(summaryParts.join(' '));
        }
        setGodotVersion((v) => v + 1);
      } else {
        setShowVsIntro(false);
        setGodotActive(false);
        setUltimateCutIn(null);
      }

      setRoom(next);
      if (next.you) setSeat(next.you);
    },
    [getBattleNowMs, clearScheduledTimers, scheduleUi, pushFloatPopup, triggerHitShake],
  );

  useEffect(
    () => () => {
      clearScheduledTimers();
      if (passiveTimerRef.current) clearTimeout(passiveTimerRef.current);
      if (passiveQueueTimerRef.current) clearTimeout(passiveQueueTimerRef.current);
      if (switchTimerRef.current) clearTimeout(switchTimerRef.current);
    },
    [clearScheduledTimers],
  );

  // Auto-reconnect o auto-join quando si apre /multiplayer?room=CODE
  useEffect(() => {
    const code = initialRoomCode ? extractRoomCode(initialRoomCode) : '';
    if (!code || code.length !== 6) return;
    if (autoBootedCodeRef.current === code) return;
    autoBootedCodeRef.current = code;

    let cancelled = false;
    void (async () => {
      setBusy(true);
      setErrorBanner(null);
      const saved = loadRoomSession(code);
      const res = await joinMultiplayerRoom(code, {
        playerName: game.fighterName || saved?.playerName || readStoredName() || undefined,
        playerToken: saved?.playerToken ?? null,
      });
      if (cancelled) return;
      setBusy(false);
      if (!res.ok) {
        if (res.status === 404) clearRoomSession(code);
        setErrorBanner(res.error);
        return;
      }
      saveRoomSession({
        code: res.room.code,
        playerToken: res.playerToken,
        seat: res.seat,
        playerName:
          res.room.players[res.seat]?.name ?? (res.seat === 'p1' ? 'Giocatore 1' : 'Giocatore 2'),
        savedAt: Date.now(),
      });
      setPlayerToken(res.playerToken);
      setSeat(res.seat);
      roomVersionRef.current = 0;
      applyRoomUpdate(res.room);
      const serverSquad = res.room.players[res.seat]?.squad ?? [];
      if (serverSquad.length > 0) setDraftSquad(serverSquad);
      setAnnouncement(
        res.reconnected
          ? `Riconnesso alla stanza ${res.room.code}.`
          : `Connesso alla stanza ${res.room.code} come ${res.seat === 'p1' ? 'Giocatore 1' : 'Giocatore 2'}.`,
      );
    })();

    return () => {
      cancelled = true;
    };
  }, [initialRoomCode, applyRoomUpdate]);

  // SSE stream + polling di backup
  useEffect(() => {
    if (!room?.code || !playerToken) {
      setConnectionMode('idle');
      return;
    }

    let disposed = false;
    const code = room.code;
    let source: EventSource | null = null;
    let sseHealthy = false;

    const openSse = () => {
      if (disposed || typeof EventSource === 'undefined') return;
      try {
        const url = `/api/multiplayer/rooms/${encodeURIComponent(code)}/events?token=${encodeURIComponent(playerToken)}`;
        source = new EventSource(url);
        source.addEventListener('open', () => {
          if (disposed) return;
          sseHealthy = true;
          setConnectionMode('sse');
        });
        source.addEventListener('room', (ev) => {
          if (disposed) return;
          try {
            const parsed = JSON.parse((ev as MessageEvent).data) as RoomView;
            sseHealthy = true;
            setConnectionMode('sse');
            applyRoomUpdate(parsed);
          } catch {
            // ignora frame malformati
          }
        });
        source.addEventListener('closed', (ev) => {
          if (disposed) return;
          try {
            const info = JSON.parse((ev as MessageEvent).data) as { error?: string };
            setErrorBanner(info.error ?? 'La stanza non è più attiva.');
          } catch {
            setErrorBanner('La stanza non è più attiva.');
          }
        });
        source.addEventListener('error', () => {
          if (disposed) return;
          sseHealthy = false;
          setConnectionMode('poll');
        });
      } catch {
        sseHealthy = false;
        setConnectionMode('poll');
      }
    };

    openSse();

    const pollInterval = setInterval(() => {
      if (disposed) return;
      if (sseHealthy) return;
      void (async () => {
        const res = await fetchMultiplayerRoom(code, playerToken);
        if (disposed) return;
        if (res.ok) {
          setConnectionMode('poll');
          applyRoomUpdate(res.room);
        } else if (res.status === 404) {
          setErrorBanner(res.error);
          clearRoomSession(code);
        } else {
          setConnectionMode('reconnecting');
        }
      })();
    }, 750);

    const heartbeatInterval = setInterval(() => {
      if (disposed || sseHealthy) return;
      void sendMultiplayerAction(code, playerToken, { type: 'ping' }).then((res) => {
        if (!disposed && res.ok) applyRoomUpdate(res.room);
      });
    }, 20_000);

    return () => {
      disposed = true;
      clearInterval(pollInterval);
      clearInterval(heartbeatInterval);
      if (source) {
        source.close();
        source = null;
      }
    };
  }, [room?.code, playerToken, applyRoomUpdate]);

  // Orologio locale 1s (o scatto al cambio secondo) per evitare re-render 4x/sec durante la battaglia
  useEffect(() => {
    if (!room || room.phase !== 'playing' || !room.match || room.match.over) return;
    let lastSec = -1;
    const deadline = room.match.turnDeadlineAt;
    const timer = setInterval(() => {
      const now = Date.now();
      const remSec = Math.ceil(Math.max(0, deadline - (now + serverClockOffsetRef.current)) / 1000);
      if (remSec !== lastSec) {
        lastSec = remSec;
        setNowTick(now);
      }
    }, 500);
    return () => clearInterval(timer);
  }, [room?.phase, room?.match?.over, room?.match?.turnDeadlineAt, room?.code]);

  const estimatedServerNow = nowTick > 0 ? nowTick + serverClockOffsetRef.current : (room?.serverNow ?? 0);
  const turnRemainingMs =
    room?.phase === 'playing' && room.match && !room.match.over
      ? Math.max(0, room.match.turnDeadlineAt - estimatedServerNow)
      : 0;
  const turnRemainingSec = Math.ceil(turnRemainingMs / 1000);

  useEffect(() => {
    if (!room || !playerToken || room.phase !== 'playing' || !room.match || room.match.over) return;
    if (turnRemainingMs > 0) return;
    const key = `${room.match.matchNumber}:${room.match.turn}:${room.match.actionsRemaining}`;
    if (timeoutTickedTurnRef.current === key) return;
    timeoutTickedTurnRef.current = key;
    void sendMultiplayerAction(room.code, playerToken, { type: 'tick_timeout' }).then((res) => {
      if (res.ok) applyRoomUpdate(res.room);
    });
  }, [room, playerToken, turnRemainingMs, applyRoomUpdate]);

  const myPlayer = room && seat ? room.players[seat] : null;
  const oppSeat: Seat | null = seat === 'p1' ? 'p2' : seat === 'p2' ? 'p1' : null;
  const oppPlayer = room && oppSeat ? room.players[oppSeat] : null;
  const isMyTurn = Boolean(
    room?.phase === 'playing' && room.match && !room.match.over && seat && room.match.activeSeat === seat,
  );

  // Segnale sonoro leggero quando scatta il tuo turno + tick discreto negli ultimi 5s
  useEffect(() => {
    if (!room?.match || room.phase !== 'playing' || room.match.over) {
      prevTurnOwnerRef.current = '';
      return;
    }
    const key = `${room.match.matchNumber}:${room.match.turn}:${room.match.activeSeat}`;
    if (prevTurnOwnerRef.current && prevTurnOwnerRef.current !== key && isMyTurn) {
      sfxRef.current?.playTurnReady();
    }
    prevTurnOwnerRef.current = key;
  }, [room?.phase, room?.match?.matchNumber, room?.match?.turn, room?.match?.activeSeat, room?.match?.over, isMyTurn]);

  useEffect(() => {
    if (!isMyTurn || turnRemainingSec <= 0 || turnRemainingSec > 5) {
      lastTimerTickSecRef.current = -1;
      return;
    }
    if (lastTimerTickSecRef.current !== turnRemainingSec) {
      lastTimerTickSecRef.current = turnRemainingSec;
      sfxRef.current?.playTimerTick(turnRemainingSec <= 3);
    }
  }, [isMyTurn, turnRemainingSec]);

  const triggerAttack = useCallback(async () => {
    if (!room || !playerToken || !room.match || room.phase !== 'playing' || room.match.over) return;
    if (!seat || room.match.activeSeat !== seat) return;
    if (attackInFlightRef.current) return;

    audioRef.current?.unlock();
    sfxRef.current?.unlock();
    setShowVsIntro(false);
    attackInFlightRef.current = true;
    setErrorBanner(null);
    const res = await sendMultiplayerAction(room.code, playerToken, {
      type: 'attack',
      expectedTurn: room.match.turn,
      actionId: createActionId(`atk-${seat}-t${room.match.turn}`),
    });
    attackInFlightRef.current = false;
    if (res.ok) {
      applyRoomUpdate(res.room);
    } else if (res.code !== 'stale-turn' && res.code !== 'not-your-turn') {
      setErrorBanner(res.error);
    }
  }, [room, playerToken, seat, applyRoomUpdate]);

  const triggerGuard = useCallback(async () => {
    if (!room || !playerToken || !room.match || room.phase !== 'playing' || room.match.over) return;
    if (!seat || room.match.activeSeat !== seat) return;
    if (!canUseGuard(room.match.fighters[seat].guardCooldown)) return;
    if (attackInFlightRef.current) return;

    audioRef.current?.unlock();
    sfxRef.current?.unlock();
    setShowVsIntro(false);
    setSwitchPickerOpen(false);
    attackInFlightRef.current = true;
    setErrorBanner(null);
    const res = await sendMultiplayerAction(room.code, playerToken, {
      type: 'guard',
      expectedTurn: room.match.turn,
      actionId: createActionId(`grd-${seat}-t${room.match.turn}`),
    });
    attackInFlightRef.current = false;
    if (res.ok) {
      applyRoomUpdate(res.room);
    } else if (res.code !== 'stale-turn' && res.code !== 'not-your-turn') {
      setErrorBanner(res.error);
    }
  }, [room, playerToken, seat, applyRoomUpdate]);

  const triggerActiveMove = useCallback(
    async (kind: 'signature_skill' | 'ultimate') => {
      if (!room || !playerToken || !room.match || room.phase !== 'playing' || room.match.over) return;
      if (!seat || room.match.activeSeat !== seat) return;
      if (attackInFlightRef.current) return;

      audioRef.current?.unlock();
      sfxRef.current?.unlock();
      setShowVsIntro(false);
      setSwitchPickerOpen(false);
      attackInFlightRef.current = true;
      setErrorBanner(null);
      const res = await sendMultiplayerAction(room.code, playerToken, {
        type: kind,
        expectedTurn: room.match.turn,
        actionId: createActionId(`${kind}-${seat}-t${room.match.turn}`),
      });
      attackInFlightRef.current = false;
      if (res.ok) {
        applyRoomUpdate(res.room);
      } else if (res.code !== 'stale-turn' && res.code !== 'not-your-turn') {
        setErrorBanner(res.error);
      }
    },
    [room, playerToken, seat, applyRoomUpdate],
  );

  const triggerSwitchFighter = useCallback(
    async (benchIndex: number) => {
      if (!room || !playerToken || !seat || !room.match) return;
      if (room.phase !== 'playing' || room.match.over) return;
      if (room.match.activeSeat !== seat) return;
      if (attackInFlightRef.current) return;
      attackInFlightRef.current = true;
      audioRef.current?.unlock();
      sfxRef.current?.unlock();
      setSwitchPickerOpen(false);
      const res = await sendMultiplayerAction(room.code, playerToken, {
        type: 'switch_fighter',
        benchIndex,
        expectedTurn: room.match.turn,
        actionId: createActionId(`sw-${seat}-t${room.match.turn}-b${benchIndex}`),
      });
      attackInFlightRef.current = false;
      if (res.ok) {
        applyRoomUpdate(res.room);
      } else if (res.code !== 'stale-turn' && res.code !== 'not-your-turn') {
        setErrorBanner(res.error);
      }
    },
    [room, playerToken, seat, applyRoomUpdate],
  );

  // Pulisce la coda locale carte al cambio turno o match
  useEffect(() => {
    setLocalCardQueue([]);
  }, [room?.match?.matchNumber, room?.match?.turn, room?.match?.activeSeat]);

  const triggerCardTurn = useCallback(
    async (actionsOverride?: QueuedCardAction[]) => {
      if (!room || !playerToken || !room.match || room.phase !== 'playing' || room.match.over) return;
      if (!seat || room.match.activeSeat !== seat) return;
      const toSend = actionsOverride ?? localCardQueue;
      if (toSend.length === 0) return;
      if (attackInFlightRef.current) return;

      audioRef.current?.unlock();
      sfxRef.current?.unlock();
      setShowVsIntro(false);
      setSwitchPickerOpen(false);
      attackInFlightRef.current = true;
      setErrorBanner(null);
      const res = await sendMultiplayerAction(room.code, playerToken, {
        type: 'card_turn',
        actions: toSend,
        expectedTurn: room.match.turn,
        actionId: createActionId(`ct-${seat}-t${room.match.turn}`),
      });
      attackInFlightRef.current = false;
      if (res.ok) {
        setLocalCardQueue([]);
        applyRoomUpdate(res.room);
      } else if (res.code !== 'stale-turn' && res.code !== 'not-your-turn') {
        setErrorBanner(res.error);
      }
    },
    [room, playerToken, seat, localCardQueue, applyRoomUpdate],
  );

  const triggerCardMerge = useCallback(
    async (sourceCardId: string, targetCardId: string) => {
      if (!room || !playerToken || !room.match || room.phase !== 'playing' || room.match.over) return;
      if (!seat || room.match.activeSeat !== seat) return;
      if (attackInFlightRef.current) return;

      audioRef.current?.unlock();
      sfxRef.current?.unlock();
      setShowVsIntro(false);
      setSwitchPickerOpen(false);
      attackInFlightRef.current = true;
      setErrorBanner(null);
      const res = await sendMultiplayerAction(room.code, playerToken, {
        type: 'card_merge',
        sourceCardId,
        targetCardId,
        expectedTurn: room.match.turn,
        actionId: createActionId(`cm-${seat}-t${room.match.turn}`),
      });
      attackInFlightRef.current = false;
      if (res.ok) {
        setLocalCardQueue((prev) =>
          prev.filter((a) => a.type !== 'play_card' || (a.cardId !== sourceCardId && a.cardId !== targetCardId)),
        );
        applyRoomUpdate(res.room);
      } else if (res.code !== 'stale-turn' && res.code !== 'not-your-turn') {
        setErrorBanner(res.error);
      }
    },
    [room, playerToken, seat, applyRoomUpdate],
  );

  const triggerMpTagAssist = useCallback(
    async (benchIndex?: number) => {
      if (!room || !playerToken || !room.match || room.phase !== 'playing' || room.match.over) return;
      if (!seat || room.match.activeSeat !== seat) return;
      if (attackInFlightRef.current) return;

      audioRef.current?.unlock();
      sfxRef.current?.unlock();
      setShowVsIntro(false);
      attackInFlightRef.current = true;
      setErrorBanner(null);
      const res = await sendMultiplayerAction(room.code, playerToken, {
        type: 'tag_assist',
        benchIndex,
        expectedTurn: room.match.turn,
        actionId: createActionId(`ta-${seat}-t${room.match.turn}`),
      });
      attackInFlightRef.current = false;
      if (res.ok) {
        applyRoomUpdate(res.room);
      } else if (res.code !== 'stale-turn' && res.code !== 'not-your-turn') {
        setErrorBanner(res.error);
      }
    },
    [room, playerToken, seat, applyRoomUpdate],
  );

  // Modalità Auto tattica PvP: usa la mano a 6 carte + Catena Amici + Tag-Assist + Ultima!
  useEffect(() => {
    if (!isMyTurn || !myPlayer?.autoMode || !room?.match || !seat) return;
    const ccView = room.match.cardCombat;
    const baseDelay = speed === 2 ? 220 : 520;
    const waitMs = Math.max(baseDelay, animLockUntil - Date.now());
    const timer = setTimeout(() => {
      if (ccView && ccView.isMyTurn && ccView.hand.length > 0) {
        if (ccView.mySide.canTagAssist) {
          void triggerMpTagAssist();
          return;
        }
        const playable = ccView.hand.filter(
          (c) => !c.instance.isUltimate || ccView.mySide.ultOrbs >= MAX_ULT_ORBS,
        );
        const sorted = [...playable].sort((a, b) => {
          if (a.instance.isUltimate !== b.instance.isUltimate) return a.instance.isUltimate ? -1 : 1;
          if (b.instance.rank !== a.instance.rank) return b.instance.rank - a.instance.rank;
          return (b.rankSpec.damageMult + b.rankSpec.postureBreak / 100) - (a.rankSpec.damageMult + a.rankSpec.postureBreak / 100);
        });
        const chosen: QueuedCardAction[] = [];
        const usedSlots = new Set<string>();
        for (const c of sorted) {
          if (chosen.length >= ccView.actionsRemaining) break;
          if (chosen.length > 0 && usedSlots.has(c.instance.slot) && sorted.some((o) => !usedSlots.has(o.instance.slot))) {
            continue;
          }
          chosen.push({ type: 'play_card', cardId: c.instance.id });
          usedSlots.add(c.instance.slot);
        }
        if (chosen.length > 0) {
          void triggerCardTurn(chosen);
          return;
        }
      }
      void triggerAttack();
    }, waitMs);
    return () => clearTimeout(timer);
  }, [
    isMyTurn,
    myPlayer?.autoMode,
    room?.match?.turn,
    room?.match?.actionsRemaining,
    room?.match?.cardCombat,
    seat,
    speed,
    animLockUntil,
    triggerCardTurn,
    triggerMpTagAssist,
    triggerAttack,
  ]);

  const nameCooldownRemainingMs =
    game.fighterName && typeof game.fighterNameChangedAt === 'number'
      ? Math.max(0, FIGHTER_NAME_COOLDOWN_MS - (Math.max(nowTick, Date.now()) - game.fighterNameChangedAt))
      : 0;
  const effectiveFighterName = game.fighterName ?? (sanitizeFighterName(playerName) || '');

  function handleSaveFighterName(): boolean {
    const clean = sanitizeFighterName(playerName);
    if (clean.length < 2) {
      setNameFeedback('Inserisci almeno 2 caratteri per il tuo nome combattente.');
      return false;
    }
    const res = game.setFighterName(clean);
    if (!res.ok) {
      if (res.reason === 'cooldown' && res.remainingMs) {
        setNameFeedback(`Puoi cambiare nome tra ${formatCooldown(res.remainingMs)}.`);
      } else {
        setNameFeedback('Nome non valido o salvataggio non disponibile.');
      }
      return false;
    }
    writeStoredName(res.name);
    setPlayerName(res.name);
    setEditingName(false);
    setNameFeedback(null);
    setNowTick(Date.now());
    sfxRef.current?.playUiConfirm();
    setAnnouncement(`Nome combattente salvato: ${res.name}.`);
    return true;
  }

  async function handleCreateRoom() {
    audioRef.current?.unlock();
    sfxRef.current?.playUiConfirm();
    setBusy(true);
    setErrorBanner(null);
    const cleanedName = sanitizeFighterName(playerName);
    if (!game.fighterName && cleanedName.length >= 2) {
      game.setFighterName(cleanedName);
      writeStoredName(cleanedName);
    }
    const resolvedName = game.fighterName || cleanedName || 'Giocatore 1';
    const res = await createMultiplayerRoom({
      playerName: resolvedName,
      zoneId: createArena,
      normalizeStats: createNormalize,
      turnTimeoutMs: createTimeoutSec * 1000,
    });
    setBusy(false);
    if (!res.ok) {
      setErrorBanner(res.error);
      return;
    }
    saveRoomSession({
      code: res.room.code,
      playerToken: res.playerToken,
      seat: res.seat,
      playerName: res.room.players.p1.name,
      savedAt: Date.now(),
    });
    setPlayerToken(res.playerToken);
    setSeat(res.seat);
    roomVersionRef.current = 0;
    applyRoomUpdate(res.room);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', res.invitePath);
    }
    setAnnouncement(`Stanza ${res.room.code} creata. Condividi il link o il QR invito.`);
  }

  async function handleJoinRoom(rawCode?: string) {
    audioRef.current?.unlock();
    sfxRef.current?.playUiConfirm();
    const code = extractRoomCode(rawCode ?? joinCodeInput);
    if (code.length !== 6) {
      setErrorBanner('Inserisci un codice stanza valido di 6 caratteri o un link invito.');
      return;
    }
    setBusy(true);
    setErrorBanner(null);
    const cleanedName = sanitizeFighterName(playerName);
    if (!game.fighterName && cleanedName.length >= 2) {
      game.setFighterName(cleanedName);
      writeStoredName(cleanedName);
    }
    const saved = loadRoomSession(code);
    const res = await joinMultiplayerRoom(code, {
      playerName: game.fighterName || cleanedName || saved?.playerName || 'Giocatore 2',
      playerToken: saved?.playerToken ?? null,
    });
    setBusy(false);
    if (!res.ok) {
      setErrorBanner(res.error);
      return;
    }
    saveRoomSession({
      code: res.room.code,
      playerToken: res.playerToken,
      seat: res.seat,
      playerName: res.room.players[res.seat]?.name ?? 'Giocatore 2',
      savedAt: Date.now(),
    });
    setPlayerToken(res.playerToken);
    setSeat(res.seat);
    roomVersionRef.current = 0;
    applyRoomUpdate(res.room);
    const serverSquad = res.room.players[res.seat]?.squad ?? [];
    if (serverSquad.length > 0) setDraftSquad(serverSquad);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `/multiplayer?room=${res.room.code}`);
    }
    setAnnouncement(`Entrato nella stanza ${res.room.code}.`);
  }

  async function handleSquadChange(nextSquad: string[]) {
    setDraftSquad(nextSquad);
    setSquadServerError(null);
    if (!room || !playerToken || room.phase !== 'lobby') return;
    if (nextSquad.length === 0) return;
    const squadLevels: Record<string, number> = {};
    for (const cName of nextSquad) squadLevels[cName] = getCardLevel(game.collection, cName);
    const res = await sendMultiplayerAction(room.code, playerToken, {
      type: 'set_squad',
      squad: nextSquad,
      squadLevels,
      playerName: playerName.trim() || undefined,
    });
    if (res.ok) {
      applyRoomUpdate(res.room);
    } else {
      setSquadServerError(res.error);
    }
  }

  async function handleToggleReady() {
    if (!room || !playerToken || !myPlayer) return;
    audioRef.current?.unlock();
    sfxRef.current?.playUiConfirm();
    setSquadServerError(null);
    setErrorBanner(null);
    const nextReady = !myPlayer.ready;
    const squadLevels: Record<string, number> = {};
    for (const cName of draftSquad) squadLevels[cName] = getCardLevel(game.collection, cName);
    const res = await sendMultiplayerAction(room.code, playerToken, {
      type: 'set_ready',
      ready: nextReady,
      squad: nextReady ? draftSquad : undefined,
      squadLevels: nextReady ? squadLevels : undefined,
    });
    if (res.ok) {
      applyRoomUpdate(res.room);
      setAnnouncement(nextReady ? 'Squadra confermata e stato Pronto attivo.' : 'Stato Pronto annullato.');
    } else {
      setSquadServerError(res.error);
    }
  }

  async function handleSettingsChange(patch: { zoneId?: RoomArenaId; normalizeStats?: boolean; turnTimeoutMs?: number }) {
    if (!room || !playerToken || seat !== 'p1') return;
    const res = await sendMultiplayerAction(room.code, playerToken, {
      type: 'set_settings',
      ...patch,
    });
    if (res.ok) applyRoomUpdate(res.room);
    else setErrorBanner(res.error);
  }

  async function handleToggleAuto() {
    if (!room || !playerToken || !myPlayer) return;
    audioRef.current?.unlock();
    const res = await sendMultiplayerAction(room.code, playerToken, {
      type: 'set_auto',
      enabled: !myPlayer.autoMode,
    });
    if (res.ok) applyRoomUpdate(res.room);
  }

  function handleSkipAnimation() {
    setShowVsIntro(false);
    clearScheduledTimers();
    if (passiveTimerRef.current) clearTimeout(passiveTimerRef.current);
    if (passiveQueueTimerRef.current) clearTimeout(passiveQueueTimerRef.current);
    if (switchTimerRef.current) clearTimeout(switchTimerRef.current);
    setAnimLockUntil(0);
    setUltimateCutIn(null);
    setShaking(null);
    setKick(null);
    setFloatPopups([]);
    setSwitchBanner(null);
    setPassiveFeedback(null);
    setPassiveQueue([]);
  }

  async function handleRematch() {
    if (!room || !playerToken) return;
    audioRef.current?.unlock();
    const res = await sendMultiplayerAction(room.code, playerToken, { type: 'rematch' });
    if (res.ok) {
      applyRoomUpdate(res.room);
      setAnnouncement('Richiesta di rivincita inviata.');
    } else {
      setErrorBanner(res.error);
    }
  }

  async function handleSwapSquad() {
    if (!room || !playerToken) return;
    const res = await sendMultiplayerAction(room.code, playerToken, { type: 'swap_squad' });
    if (res.ok) {
      applyRoomUpdate(res.room);
      setAnnouncement('Ritorno in lobby per cambiare squadra.');
    } else {
      setErrorBanner(res.error);
    }
  }

  async function handleForfeit() {
    if (!room || !playerToken) return;
    const res = await sendMultiplayerAction(room.code, playerToken, { type: 'forfeit' });
    setConfirmForfeit(false);
    if (res.ok) applyRoomUpdate(res.room);
  }

  async function handleLeaveRoom() {
    if (room && playerToken) {
      await sendMultiplayerAction(room.code, playerToken, { type: 'leave' });
      clearRoomSession(room.code);
    }
    setRoom(null);
    setLandingMode('choose');
    setPlayerToken(null);
    setSeat(null);
    setErrorBanner(null);
    setSquadServerError(null);
    setConfirmForfeit(false);
    setShowVsIntro(false);
    setGodotActive(false);
    setQrModalOpen(false);
    setLogOpenMobile(false);
    setInspectedPassiveSeat(null);
    setSwitchPickerOpen(false);
    setSwitchBanner(null);
    setUltimateCutIn(null);
    setShaking(null);
    setKick(null);
    setFloatPopups([]);
    clearScheduledTimers();
    battleClockRef.current?.dispose();
    battleClockRef.current = null;
    setMusicSceneOverride(null);
    roomVersionRef.current = 0;
    lastSeenSeqRef.current = 0;
    lastMatchNumberRef.current = 0;
    introShownMatchRef.current = 0;
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '/multiplayer');
    }
  }

  async function copyText(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const tmp = document.createElement('input');
      tmp.value = text;
      document.body.appendChild(tmp);
      tmp.select();
      document.execCommand('copy');
      tmp.remove();
    }
  }

  async function handleCopyInvite() {
    if (!room || typeof window === 'undefined') return;
    const url = `${window.location.origin}/multiplayer?room=${room.code}`;
    await copyText(url);
    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 2200);
  }

  async function handleCopyCode() {
    if (!room || typeof window === 'undefined') return;
    await copyText(room.code);
    setCodeCopiedNotice(true);
    setTimeout(() => setCodeCopiedNotice(false), 2200);
  }

  async function handleNativeShare() {
    if (!room || typeof navigator === 'undefined' || typeof navigator.share !== 'function') return;
    const url = `${window.location.origin}/multiplayer?room=${room.code}`;
    try {
      await navigator.share({
        title: `CardGameAmici · Stanza ${room.code}`,
        text: `Unisciti al mio duello 1v1 su CardGameAmici! Codice stanza: ${room.code}`,
        url,
      });
    } catch {
      // Utente ha annullato la condivisione
    }
  }

  const inviteUrl = useMemo(() => {
    if (!room) return '';
    if (typeof window === 'undefined') return `/multiplayer?room=${room.code}`;
    return `${window.location.origin}/multiplayer?room=${room.code}`;
  }, [room]);

  const leftSeat: Seat = seat ?? 'p1';
  const rightSeat: Seat = leftSeat === 'p1' ? 'p2' : 'p1';
  const leftFighter = room?.match ? room.match.fighters[leftSeat] : null;
  const rightFighter = room?.match ? room.match.fighters[rightSeat] : null;

  const canUseGodot = Boolean(
    room?.phase === 'playing' &&
      room.match &&
      leftFighter &&
      rightFighter &&
      supportsGodotBattle(leftFighter.name, rightFighter.name, room.settings.zoneId),
  );

  // Se uno dei combattenti entra via staffetta senza sprite Godot, disattiva godotActive per tornare alle carte 2D
  useEffect(() => {
    if (!canUseGodot && godotActive) setGodotActive(false);
  }, [canUseGodot, godotActive]);

  const getLiveSnapshot = useCallback(() => {
    const curRoom = roomRef.current;
    const curSeat: Seat = curRoom?.you ?? seatRef.current ?? 'p1';
    const input = curRoom
      ? buildMultiplayerLiveInput({
          room: curRoom,
          viewerSeat: curSeat,
          cues: liveCuesRef.current,
          paused: false,
        })
      : null;
    if (!input) {
      return selectGodotSnapshot(
        {
          player: { name: 'Michele Castaldo', hp: 100, maxHp: 100, attack: 30, defense: 10, speed: 30 },
          enemy: { name: 'Michele Castaldo', hp: 100, maxHp: 100, attack: 30, defense: 10, speed: 30 },
          phase: 'normal',
          turn: 1,
          luck: 0,
          skill: { name: 'Attacco normale', cooldown: 0 },
          paused: true,
          outcome: '',
          cues: [],
        },
        0,
      );
    }
    return selectGodotSnapshot(input, getBattleNowMs());
  }, [getBattleNowMs]);

  const noopPauseChange = useCallback((_reason: 'godot-loading', _paused: boolean) => {}, []);

  const attackEstimate = useMemo(() => {
    if (!leftFighter || !rightFighter) return null;
    return damageRange(leftFighter.attack, rightFighter.defense);
  }, [leftFighter, rightFighter]);

  const inBattleView = Boolean(room && (room.phase === 'playing' || room.phase === 'finished') && room.match);

  // Blocca viewport a 100dvh in combattimento (identico a Battle.tsx)
  useEffect(() => {
    if (!inBattleView) return;
    document.body.classList.add('rs-battle-fullscreen');
    return () => {
      document.body.classList.remove('rs-battle-fullscreen');
    };
  }, [inBattleView]);

  // Musica adattiva di tensione: lobby = 0, scontro attivo = 1, low HP / sudden death / ultima pronta / ultimo amico = 2, fuori stanza = null (Hub Jazz)
  useEffect(() => {
    if (!room) {
      setMusicSceneOverride(null);
      return;
    }
    if (room.phase === 'lobby' || !room.match || room.phase === 'finished' || room.match.over) {
      setMusicSceneOverride('battle-tension', 0);
      return;
    }
    const leftF = room.match.fighters[leftSeat];
    const rightF = room.match.fighters[rightSeat];
    const leftLow = leftF.maxHp > 0 && leftF.hp / leftF.maxHp < 0.35;
    const rightLow = rightF.maxHp > 0 && rightF.hp / rightF.maxHp < 0.35;
    const leftFinal = leftF.benchDetails.length === 0 && (room.players[leftSeat]?.squadCount ?? 1) > 1;
    const rightFinal = rightF.benchDetails.length === 0 && (room.players[rightSeat]?.squadCount ?? 1) > 1;
    const intense =
      leftLow ||
      rightLow ||
      room.match.suddenDeath.active ||
      leftF.energy >= MAX_ENERGY ||
      rightF.energy >= MAX_ENERGY ||
      leftFinal ||
      rightFinal;
    setMusicSceneOverride('battle-tension', intense ? 2 : 1);
  }, [
    room,
    leftSeat,
    rightSeat,
  ]);

  return (
    <div
      className={`mp-shell${inBattleView ? ' is-battle-active' : ''}`}
      data-testid="mp-arena-root"
      data-phase={room?.phase ?? 'landing'}
    >
      <div className="mp-sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {/* VS CLASH INTRO OVERLAY (identico al combattimento principale, skip al click/Invio) */}
      {showVsIntro && room?.match && leftFighter && rightFighter && (
        <BattleIntroOverlay
          cardName={leftFighter.name}
          squadNames={[leftFighter.name, ...leftFighter.bench]}
          enemy={fighterToIntroEnemy(rightFighter)}
          isBoss={false}
          zone={zoneForArena(room.settings.zoneId)}
          tonicId="none"
          allyLabel={room.players[leftSeat]?.name ?? 'Tu'}
          allyStats={{
            health: leftFighter.maxHp,
            attack: leftFighter.attack,
            defense: leftFighter.defense,
            speed: leftFighter.speed,
          }}
          opponentLabel={room.players[rightSeat]?.name ?? 'Avversario'}
          opponentReserves={rightFighter.bench}
          multiplayerMode
          onComplete={() => setShowVsIntro(false)}
        />
      )}

      {/* QR INVITE MODAL (scansionabile a tutto schermo da un amico) */}
      {room && (
        <RoomQrModal
          open={qrModalOpen}
          roomCode={room.code}
          inviteUrl={inviteUrl}
          copiedNotice={copiedNotice}
          codeCopiedNotice={codeCopiedNotice}
          canNativeShare={canNativeShare}
          onCopyLink={() => void handleCopyInvite()}
          onCopyCode={() => void handleCopyCode()}
          onNativeShare={() => void handleNativeShare()}
          onClose={() => setQrModalOpen(false)}
        />
      )}

      {/* 1. LANDING MINIMAL ANIMATA: Nome combattente (salvato, cambio ogni 5m) + 2 Portali Crea / Unisciti con colori distinti */}
      {!room && (
        <div className="mp-landing-stage">
          {/* PICCOLO BAR MINIMAL ANIMATO: Scegli il tuo nome combattente */}
          <section
            className={`mp-name-banner${!game.fighterName || editingName ? ' is-editing' : ' is-locked'}`}
            aria-label="Nome combattente"
            data-testid="mp-fighter-name-bar"
          >
            {!game.fighterName || editingName ? (
              <div className="mp-name-form">
                <div className="mp-name-prompt">
                  <span className="mp-name-pulse" aria-hidden="true" />
                  <label htmlFor="mp-fighter-name-input" className="mp-name-label">
                    Scegli il tuo nome combattente
                  </label>
                </div>
                <div className="mp-name-controls">
                  <input
                    id="mp-fighter-name-input"
                    type="text"
                    className="mp-input mp-name-input"
                    maxLength={FIGHTER_NAME_MAX_LEN}
                    placeholder="Es. Michele, Stepan…"
                    value={playerName}
                    onChange={(e) => {
                      setPlayerName(e.target.value);
                      if (nameFeedback) setNameFeedback(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveFighterName();
                    }}
                    data-testid="mp-player-name"
                  />
                  <button
                    type="button"
                    className="mp-btn mp-btn-primary mp-btn-sm"
                    onClick={handleSaveFighterName}
                    data-testid="mp-save-name-btn"
                  >
                    Salva
                  </button>
                  {game.fighterName && (
                    <button
                      type="button"
                      className="mp-btn mp-btn-sm"
                      onClick={() => {
                        setPlayerName(game.fighterName ?? '');
                        setEditingName(false);
                        setNameFeedback(null);
                      }}
                    >
                      Annulla
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="mp-name-saved-row">
                <div className="mp-name-saved-copy">
                  <span className="mp-name-pulse is-ready" aria-hidden="true" />
                  <span className="mp-name-kicker">Combattente</span>
                  <strong className="mp-name-value" data-testid="mp-saved-fighter-name">
                    {game.fighterName}
                  </strong>
                </div>
                <div className="mp-name-saved-actions">
                  {nameCooldownRemainingMs > 0 ? (
                    <span className="mp-name-cooldown" data-testid="mp-name-cooldown">
                      Cambia tra {formatCooldown(nameCooldownRemainingMs)}
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="mp-btn mp-btn-sm"
                      onClick={() => {
                        setPlayerName(game.fighterName ?? '');
                        setEditingName(true);
                      }}
                      data-testid="mp-edit-name-btn"
                    >
                      Cambia nome
                    </button>
                  )}
                </div>
              </div>
            )}
            {nameFeedback && (
              <p className="mp-name-error" role="alert">
                {nameFeedback}
              </p>
            )}
          </section>

          {errorBanner && (
            <div className="mp-alert" role="alert" data-testid="mp-error-banner">
              {errorBanner}
            </div>
          )}

          {/* STEP 1 (SKETCH 1): SPLIT FULL-SCREEN A SAETTA CREA (ARANCIONE) vs UNISCITI (CIANO) CON SILHOUETTE SPRITE */}
          {landingMode === 'choose' && (
            <div
              className={`mp-lightning-split${hoveredPortal ? ` is-hover-${hoveredPortal}` : ''}`}
              data-testid="mp-portal-choice-grid"
              onMouseLeave={() => setHoveredPortal(null)}
            >
              {/* METÀ INFERIORE-SINISTRA: CREA (ARANCIONE / ORO) */}
              <button
                type="button"
                className="mp-split-half mp-split-create"
                onMouseEnter={() => {
                  setHoveredPortal('create');
                  sfxRef.current?.playUiHover();
                }}
                onFocus={() => setHoveredPortal('create')}
                onBlur={() => setHoveredPortal(null)}
                onClick={() => {
                  sfxRef.current?.playUiConfirm();
                  setErrorBanner(null);
                  setHoveredPortal(null);
                  setLandingMode('create');
                }}
                data-testid="mp-portal-create"
              >
                <span className="mp-split-bg-glow" aria-hidden="true" />
                <span className="mp-split-silhouettes" aria-hidden="true">
                  <img
                    src="/images/silhouettes/michele-ss3.png"
                    alt=""
                    className="mp-split-sil is-primary"
                    draggable={false}
                  />
                  <img
                    src="/images/silhouettes/ugo-stance.png"
                    alt=""
                    className="mp-split-sil is-secondary"
                    draggable={false}
                  />
                </span>
                <span className="mp-split-content">
                  <span className="mp-portal-badge is-gold">1v1 · Budget {DEFAULT_COST_CAP}</span>
                  <strong className="mp-portal-big-title mp-split-title-create">CREA</strong>
                  <span className="mp-split-sub">Apri una stanza privata con codice e QR Code</span>
                  <span className="mp-split-pill is-gold">
                    <span>Crea Stanza</span>
                    <Glyph name="arrow" size={18} />
                  </span>
                </span>
              </button>

              {/* METÀ SUPERIORE-DESTRA: UNISCITI (AZZURRO / CIANO) */}
              <button
                type="button"
                className="mp-split-half mp-split-join"
                onMouseEnter={() => {
                  setHoveredPortal('join');
                  sfxRef.current?.playUiHover();
                }}
                onFocus={() => setHoveredPortal('join')}
                onBlur={() => setHoveredPortal(null)}
                onClick={() => {
                  sfxRef.current?.playUiConfirm();
                  setErrorBanner(null);
                  setHoveredPortal(null);
                  setLandingMode('join');
                }}
                data-testid="mp-portal-join"
              >
                <span className="mp-split-bg-glow" aria-hidden="true" />
                <span className="mp-split-silhouettes" aria-hidden="true">
                  <img
                    src="/images/silhouettes/cesarini-stance.png"
                    alt=""
                    className="mp-split-sil is-primary"
                    draggable={false}
                  />
                  <img
                    src="/images/silhouettes/michele-base.png"
                    alt=""
                    className="mp-split-sil is-secondary"
                    draggable={false}
                  />
                </span>
                <span className="mp-split-content">
                  <span className="mp-portal-badge is-cyan">Codice · Link · QR</span>
                  <strong className="mp-portal-big-title mp-split-title-join">UNISCITI</strong>
                  <span className="mp-split-sub">Entra con le 6 lettere dell&apos;amico o incolla il link</span>
                  <span className="mp-split-pill is-cyan">
                    <span>Inserisci Codice</span>
                    <Glyph name="arrow" size={18} />
                  </span>
                </span>
              </button>

              {/* SAETTA LUMINOSA CENTRALE CHE SEPARA CREA E UNISCITI */}
              <svg
                className="mp-lightning-bolt"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <polyline
                  className="mp-bolt-bloom"
                  points="20,0 36,34 53,34 42,55 71,69 82,100"
                />
                <polyline
                  className="mp-bolt-glow"
                  points="20,0 36,34 53,34 42,55 71,69 82,100"
                />
                <polyline
                  className="mp-bolt-core"
                  points="20,0 36,34 53,34 42,55 71,69 82,100"
                />
              </svg>
            </div>
          )}

          {/* STEP 2A: LOBBY CONFIGURAZIONE CREA STANZA */}
          {landingMode === 'create' && (
            <section
              className="mp-card mp-portal mp-portal-create mp-portal-detail"
              aria-label="Crea una nuova stanza multiplayer"
              data-testid="mp-create-panel"
            >
              <div className="mp-portal-aura" aria-hidden="true" />
              <div className="mp-detail-nav">
                <button
                  type="button"
                  className="mp-btn mp-detail-back"
                  onClick={() => {
                    sfxRef.current?.playUiHover();
                    setErrorBanner(null);
                    setLandingMode('choose');
                  }}
                  data-testid="mp-portal-back"
                >
                  ← Indietro
                </button>
                <span className="mp-portal-badge is-gold">1v1 · Budget {DEFAULT_COST_CAP}</span>
              </div>

              <div className="mp-detail-header">
                <span className="mp-portal-kicker">Ospita un duello 1v1</span>
                <h2 className="mp-detail-title">Crea Stanza</h2>
                <p className="mp-detail-sub">
                  Scegli l&apos;arena, il ritmo dei turni e genera subito il QR Code per invitare il tuo amico.
                </p>
              </div>

              <div className="mp-portal-settings mp-detail-settings">
                <label className="mp-field">
                  <span>Arena e Terreno</span>
                  <select
                    className="mp-select mp-select-lg"
                    value={createArena}
                    onChange={(e) => setCreateArena(e.target.value as RoomArenaId)}
                    data-testid="mp-create-arena"
                  >
                    {MULTIPLAYER_ARENAS.map((id) => (
                      <option key={id} value={id}>
                        {ARENA_LABELS[id]}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="mp-field">
                  <span>Timer turno</span>
                  <div className="mp-seg-row" role="group" aria-label="Durata turno">
                    {[15, 25, 35].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        className={`mp-seg-btn${createTimeoutSec === sec ? ' is-active' : ''}`}
                        aria-pressed={createTimeoutSec === sec}
                        onClick={() => {
                          sfxRef.current?.playUiHover();
                          setCreateTimeoutSec(sec);
                        }}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mp-terrain-preview mp-terrain-preview-lg">
                <strong>{ZONE_TERRAINS[createArena]?.nome}:</strong>{' '}
                <span>{ZONE_TERRAINS[createArena]?.desc}</span>
              </div>

              <label className="mp-check-row mp-check-row-lg">
                <input
                  type="checkbox"
                  checked={createNormalize}
                  onChange={(e) => setCreateNormalize(e.target.checked)}
                  data-testid="mp-create-normalize"
                />
                <span>Equilibra statistiche PvP (livello e rarità bilanciati)</span>
              </label>

              <div className="mp-card-cta-foot">
                <button
                  type="button"
                  className="mp-btn mp-btn-primary mp-btn-xl"
                  disabled={busy}
                  onClick={() => void handleCreateRoom()}
                  data-testid="mp-create-room-btn"
                >
                  <Glyph name="sword" size={22} />
                  <span>{busy ? 'Creazione stanza…' : 'Crea Stanza e genera QR'}</span>
                </button>
              </div>
            </section>
          )}

          {/* STEP 2B: ACCESSO UNISCITI A UNA STANZA */}
          {landingMode === 'join' && (
            <section
              className="mp-card mp-portal mp-portal-join mp-portal-detail"
              aria-label="Unisciti a una stanza esistente"
              data-testid="mp-join-panel"
            >
              <div className="mp-portal-aura" aria-hidden="true" />
              <div className="mp-detail-nav">
                <button
                  type="button"
                  className="mp-btn mp-detail-back"
                  onClick={() => {
                    sfxRef.current?.playUiHover();
                    setErrorBanner(null);
                    setLandingMode('choose');
                  }}
                  data-testid="mp-portal-back"
                >
                  ← Indietro
                </button>
                <span className="mp-portal-badge is-cyan">
                  {extractRoomCode(joinCodeInput).length === 6 ? 'Codice completo 6/6' : 'Codice · Link · QR'}
                </span>
              </div>

              <div className="mp-detail-header">
                <span className="mp-portal-kicker">Accetta una sfida</span>
                <h2 className="mp-detail-title">Unisciti a una Stanza</h2>
                <p className="mp-detail-sub">
                  Digita le 6 lettere del tuo amico oppure incolla direttamente il link invito.
                </p>
              </div>

              <div className="mp-otp-block mp-otp-block-lg">
                <label className="mp-field" htmlFor="mp-join-code-field">
                  <span>Codice stanza o link invito</span>
                </label>
                <div className="mp-otp-wrap mp-otp-wrap-lg">
                  <input
                    id="mp-join-code-field"
                    type="text"
                    className="mp-otp-native-input"
                    placeholder="ABC234"
                    autoComplete="off"
                    autoFocus
                    spellCheck={false}
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleJoinRoom();
                    }}
                    data-testid="mp-join-code-input"
                  />
                  <div className="mp-otp-tiles mp-otp-tiles-lg" aria-hidden="true">
                    {Array.from({ length: 6 }).map((_, idx) => {
                      const clean = extractRoomCode(joinCodeInput);
                      const ch = clean[idx] ?? '';
                      const isCurrent = idx === Math.min(clean.length, 5) && clean.length < 6;
                      return (
                        <span
                          key={idx}
                          className={`mp-otp-tile${ch ? ' is-filled' : ''}${isCurrent ? ' is-next' : ''}`}
                        >
                          {ch || '·'}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="mp-join-hint-minimal mp-join-hint-lg">
                <span>
                  {effectiveFighterName
                    ? `Entrerai come ${effectiveFighterName} · 3 Amici segreti fino alla schermata VS.`
                    : 'Le squadre restano segrete in lobby e vengono rivelate alla schermata VS.'}
                </span>
              </div>

              <div className="mp-card-cta-foot">
                <button
                  type="button"
                  className={`mp-btn mp-btn-xl ${extractRoomCode(joinCodeInput).length === 6 ? 'mp-btn-cyan-ready' : 'mp-btn-cyan'}`}
                  disabled={busy || extractRoomCode(joinCodeInput).length !== 6}
                  onClick={() => void handleJoinRoom()}
                  data-testid="mp-join-room-btn"
                >
                  <span>{busy ? 'Connessione…' : 'Unisciti alla Stanza'}</span>
                  <Glyph name="arrow" size={20} />
                </button>
              </div>
            </section>
          )}
        </div>
      )}

      {/* 2. TOP COMMAND BAR MINIMAL CON QR CLICCABILE & SCANSIONABILE IN ALTO (solo in lobby) */}
      {room && !inBattleView && (
        <header className="mp-room-bar" role="region" aria-label="Barra stanza multiplayer">
          <div className="mp-room-code-box">
            <Link href="/hub" className="mp-btn mp-btn-sm mp-hub-back" aria-label="Torna all'Hub">
              ← <span className="mp-hide-xs">Hub</span>
            </Link>

            {room.phase === 'lobby' && (
              <button
                type="button"
                className="mp-top-qr-chip"
                onClick={() => setQrModalOpen(true)}
                data-testid="mp-qr-code"
                aria-label={`QR Code della stanza ${room.code}: inquadra o clicca per ingrandire`}
                title="Inquadra con la fotocamera o clicca per ingrandire il QR"
              >
                <RoomQrSvg value={inviteUrl} size={46} label={`QR Code stanza ${room.code}`} />
              </button>
            )}

            <div className="mp-room-code-stack">
              <span className="mp-room-label">Stanza</span>
              <span className="mp-room-code" data-testid="mp-room-code">
                {room.code}
              </span>
            </div>

            <button
              type="button"
              className="mp-btn mp-btn-sm mp-btn-qr"
              onClick={() => setQrModalOpen(true)}
              data-testid="mp-qr-modal-btn"
              aria-label="Mostra QR Code grande"
            >
              QR
            </button>
            <button
              type="button"
              className={`mp-btn mp-btn-sm${copiedNotice ? ' mp-btn-emerald' : ''}`}
              onClick={() => void handleCopyInvite()}
              data-testid="mp-copy-invite-btn"
            >
              {copiedNotice ? '✓ Copiato' : <>Copia<span className="mp-hide-xs"> link</span></>}
            </button>
            {canNativeShare && room.phase === 'lobby' && (
              <button
                type="button"
                className="mp-btn mp-btn-sm mp-hide-xs"
                onClick={() => void handleNativeShare()}
              >
                Condividi
              </button>
            )}
            <span className="mp-sr-only" data-testid="mp-invite-url">
              {inviteUrl}
            </span>
          </div>

          <div className="mp-pill-row">
            <span
              className={`mp-pill ${connectionMode === 'reconnecting' ? 'is-warn' : 'is-live'}`}
              data-testid="mp-connection-status"
            >
              {connectionMode === 'sse' ? 'Live' : connectionMode === 'poll' ? 'Sync' : '…'}
            </span>
            <span className="mp-pill mp-hide-md">{ARENA_LABELS[room.settings.zoneId]}</span>
            <button
              type="button"
              className="mp-btn mp-btn-sm"
              onClick={toggleAudioMute}
              aria-pressed={muted}
              aria-label={muted ? 'Attiva audio' : 'Disattiva audio'}
            >
              {muted ? '🔇' : '🔊'}
            </button>
            <button
              type="button"
              className="mp-btn mp-btn-sm mp-btn-danger"
              onClick={() => void handleLeaveRoom()}
              data-testid="mp-leave-room-btn"
            >
              Esci
            </button>
          </div>
        </header>
      )}

      {room && !inBattleView && errorBanner && (
        <div className="mp-alert" role="alert" data-testid="mp-error-banner">
          {errorBanner}
        </div>
      )}

      {/* 3. WAR-ROOM LOBBY MINIMAL & BLIND PICK (solo nomi + stato Pronto, personaggi nascosti fino al VS!) */}
      {room && room.phase === 'lobby' && (
        <section className="rs-scouting bp-warroom mp-warroom-lobby" aria-label="Preparazione scontro multiplayer">
          <div className="mp-lobby-layout">
            {/* SIDEBAR MINIMAL: GIOCATORE 1 & 2 (SOLO NOME + PRONTO, SQUADRE SEGRETE) + ARENA + CTA */}
            <aside className="bp-panel mp-lobby-side" aria-label="Stato sfidanti e regole">
              <div className="mp-lobby-players-head">
                <span>Sfidanti</span>
                <span className={`mp-pill ${room.players.p2 ? 'is-live' : 'is-gold'}`}>
                  {room.players.p2 ? '2/2 connessi' : 'In attesa 1/2'}
                </span>
              </div>

              <div className="mp-seats-stack">
                {(['p1', 'p2'] as const).map((s) => {
                  const p = room.players[s];
                  const isYou = s === seat;
                  return (
                    <article
                      key={s}
                      className={`mp-seat-card${isYou ? ' is-you' : ''}${p?.ready ? ' is-ready' : ''}`}
                      data-testid={`mp-seat-${s}`}
                    >
                      <div className="mp-seat-head">
                        <span className="mp-seat-name">
                          <span className={`mp-dot ${p ? (p.connected ? 'is-online' : 'is-offline') : ''}`} aria-hidden="true" />
                          {p ? `${p.name}${isYou ? ' (Tu)' : ''}` : 'In attesa dell’avversario…'}
                        </span>
                        <span className={`mp-pill ${p?.ready ? 'is-live' : ''}`}>
                          {!p ? 'Libero' : p.ready ? 'Pronto ✓' : 'In preparazione'}
                        </span>
                      </div>
                      {p && (
                        <div className="mp-blind-row" aria-label="Squadra coperta fino all'inizio dello scontro">
                          <span className="mp-blind-dots" aria-hidden="true">
                            {[0, 1, 2].map((idx) => (
                              <span
                                key={idx}
                                className={`mp-blind-dot${idx < p.squadCount ? ' is-picked' : ''}`}
                              >
                                ?
                              </span>
                            ))}
                          </span>
                          <span className="mp-blind-caption">
                            {isYou
                              ? `${p.squadCount}/3 Amici scelti · Nascosti all’avversario`
                              : 'Squadra segreta · Rivelata al VS'}
                          </span>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              {!room.players.p2 && (
                <div className="mp-lobby-invite-tip" data-testid="mp-invite-guide">
                  <span>
                    Inquadra il <strong>QR in alto</strong> oppure invia il codice{' '}
                    <strong>{room.code}</strong> per far entrare il tuo amico.
                  </span>
                  <div className="mp-pill-row">
                    <button
                      type="button"
                      className="mp-btn mp-btn-sm mp-btn-qr"
                      onClick={() => setQrModalOpen(true)}
                    >
                      QR Grande
                    </button>
                    <button
                      type="button"
                      className="mp-btn mp-btn-sm"
                      onClick={() => void handleCopyCode()}
                    >
                      {codeCopiedNotice ? '✓ Copiato' : 'Copia codice'}
                    </button>
                  </div>
                </div>
              )}

              <div className="mp-lobby-rules">
                <label className="mp-field">
                  <span>Arena e Terreno</span>
                  <select
                    className="mp-select"
                    value={room.settings.zoneId}
                    disabled={seat !== 'p1'}
                    onChange={(e) => void handleSettingsChange({ zoneId: e.target.value as RoomArenaId })}
                    data-testid="mp-lobby-arena"
                  >
                    {MULTIPLAYER_ARENAS.map((id) => (
                      <option key={id} value={id}>
                        {ARENA_LABELS[id]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="mp-field">
                  <span>Timer turno</span>
                  <select
                    className="mp-select"
                    value={Math.round(room.settings.turnTimeoutMs / 1000)}
                    disabled={seat !== 'p1'}
                    onChange={(e) => void handleSettingsChange({ turnTimeoutMs: Number(e.target.value) * 1000 })}
                    data-testid="mp-lobby-timeout"
                  >
                    <option value={15}>15s</option>
                    <option value={25}>25s</option>
                    <option value={35}>35s</option>
                  </select>
                </label>

                <label className="mp-check-row">
                  <input
                    type="checkbox"
                    checked={room.settings.normalizeStats}
                    disabled={seat !== 'p1'}
                    onChange={(e) => void handleSettingsChange({ normalizeStats: e.target.checked })}
                    data-testid="mp-lobby-normalize"
                  />
                  <span>Equilibra statistiche PvP</span>
                </label>

                <div className="bp-intent-box">
                  <strong>{ZONE_TERRAINS[room.settings.zoneId]?.nome}:</strong>{' '}
                  {ZONE_TERRAINS[room.settings.zoneId]?.desc}
                </div>
              </div>

              <div className="mp-lobby-cta-desktop">
                <button
                  type="button"
                  className={`rs-action mp-ready-cta${myPlayer?.ready ? ' is-locked' : ''}`}
                  disabled={draftSquad.length === 0}
                  onClick={() => void handleToggleReady()}
                  data-testid="mp-ready-btn"
                >
                  <Glyph name="sword" size={18} />
                  <span>{myPlayer?.ready ? 'Annulla Pronto' : 'Pronto al Duello'}</span>
                  <Glyph name="arrow" size={16} />
                </button>
              </div>
            </aside>

            {/* WAR-ROOM SQUAD BUILDER (4:5 carte, CardAura, drag-drop, PassiveText) */}
            <MultiplayerSquadBuilder
              collection={game.collection}
              squad={draftSquad}
              normalizeStats={room.settings.normalizeStats}
              disabled={Boolean(myPlayer?.ready)}
              onChangeSquad={(next) => void handleSquadChange(next)}
              serverError={squadServerError}
            />
          </div>

          {/* STICKY READY BAR SU TELEFONO VERTICALE */}
          <div className="mp-mobile-ready-dock">
            <button
              type="button"
              className={`rs-action mp-ready-cta${myPlayer?.ready ? ' is-locked' : ''}`}
              disabled={draftSquad.length === 0}
              onClick={() => void handleToggleReady()}
            >
              <Glyph name="sword" size={18} />
              <span>{myPlayer?.ready ? 'Annulla Pronto' : 'Conferma Squadra e Pronto'}</span>
            </button>
          </div>
        </section>
      )}

      {/* 4. COMBATTIMENTO LIVE 2D — 100% PARITÀ CON BATTLE.TSX (4-LAYER 100DVH) */}
      {inBattleView && room?.match && leftFighter && rightFighter && (() => {
        const showGodotLive = canUseGodot && godotActive;
        const stageUgoPhase: 'normal' | 'domain' | 'jackpot' =
          leftFighter.form === 'jackpot' || rightFighter.form === 'jackpot'
            ? 'jackpot'
            : leftFighter.form === 'domain' || rightFighter.form === 'domain'
              ? 'domain'
              : 'normal';
        const leftPct = leftFighter.maxHp > 0 ? Math.max(0, Math.min(100, (leftFighter.hp / leftFighter.maxHp) * 100)) : 0;
        const rightPct = rightFighter.maxHp > 0 ? Math.max(0, Math.min(100, (rightFighter.hp / rightFighter.maxHp) * 100)) : 0;
        const leftCard = findCard(leftFighter.name);
        const rightCard = findCard(rightFighter.name);
        const myGuardCooldown = leftFighter.guardCooldown ?? 0;
        const mySkillCooldown = leftFighter.skillCooldown ?? 0;
        const myEnergy = leftFighter.energy ?? 0;
        const oppEnergy = rightFighter.energy ?? 0;
        const mpKit = characterSkillKit(leftFighter.name);
        const canGuardMp = isMyTurn && canUseGuard(myGuardCooldown);
        const canSigMp = isMyTurn && mySkillCooldown <= 0;
        const canUltMp = isMyTurn && myEnergy >= MAX_ENERGY;
        const oppThreatening = oppEnergy >= MAX_ENERGY || rightFighter.form === 'rage';
        const mpCounterEst = computeGuardCounterDamage(leftFighter.attack, rightFighter.defense);
        const hasBench = leftFighter.benchDetails.length > 0;
        const leftUgoPhase: 'normal' | 'domain' | 'jackpot' =
          leftFighter.form === 'jackpot' ? 'jackpot' : leftFighter.form === 'domain' ? 'domain' : 'normal';
        const rightUgoPhase: 'normal' | 'domain' | 'jackpot' =
          rightFighter.form === 'jackpot' ? 'jackpot' : rightFighter.form === 'domain' ? 'domain' : 'normal';

        // Costruisce la vista live Card-Combo con coda locale interattiva + anteprima Catena Amici
        const serverCardView = room.match.cardCombat ?? null;
        const effectiveCardView: PublicCardCombatView | null = serverCardView
          ? (() => {
              const queuedMap = new Map<string, number>();
              localCardQueue.forEach((a, idx) => {
                if (a.type === 'play_card') queuedMap.set(a.cardId, idx);
              });
              const chain: TurnChainTracker = {
                playedSlots: [],
                playedCategories: [],
                cardsPlayedCount: 0,
                staggerPunished: false,
              };
              let highestCatena: 'none' | 'catena_x2' | 'catena_x3' = 'none';
              let catenaLabel: string | null = null;
              const steps: ComboQueueStepPreview[] = localCardQueue.map((act, idx) => {
                if (act.type !== 'play_card') {
                  return {
                    stepIndex: idx,
                    action: act,
                    valid: true,
                    catenaTier: 'none',
                    catenaLabel: null,
                    powerMult: 1,
                    postureMult: 1,
                    projectedDamage: 0,
                    projectedPostureBreak: 0,
                    projectedShield: 0,
                    projectedHeal: 0,
                    projectedOrbGain: 1,
                    willBreakPosture: false,
                    elementTier: 'neutral',
                    willMergeCount: 0,
                    connectorActive: false,
                  };
                }
                const found = serverCardView.hand.find((h) => h.instance.id === act.cardId);
                if (!found) {
                  return {
                    stepIndex: idx,
                    action: act,
                    valid: false,
                    catenaTier: 'none',
                    catenaLabel: null,
                    powerMult: 1,
                    postureMult: 1,
                    projectedDamage: 0,
                    projectedPostureBreak: 0,
                    projectedShield: 0,
                    projectedHeal: 0,
                    projectedOrbGain: 0,
                    willBreakPosture: false,
                    elementTier: 'neutral',
                    willMergeCount: 0,
                    connectorActive: false,
                  };
                }
                const cat = evaluateCatenaStep(
                  chain,
                  found.instance.slot,
                  found.definition.category,
                  serverCardView.opponentSide.staggeredTurns > 0,
                  found.rankSpec.damageMult > 0,
                );
                chain.playedSlots.push(found.instance.slot);
                chain.playedCategories.push(found.definition.category);
                chain.cardsPlayedCount += 1;
                if (cat.tier === 'catena_x3' || (cat.tier === 'catena_x2' && highestCatena === 'none')) {
                  highestCatena = cat.tier;
                  catenaLabel = cat.label;
                }
                return {
                  stepIndex: idx,
                  action: act,
                  valid: true,
                  card: found.instance,
                  definition: found.definition,
                  effectiveRank: found.instance.rank,
                  catenaTier: cat.tier,
                  catenaLabel: cat.label,
                  powerMult: cat.powerMult,
                  postureMult: cat.postureMult,
                  projectedDamage: 0,
                  projectedPostureBreak: found.rankSpec.postureBreak,
                  projectedShield: 0,
                  projectedHeal: 0,
                  projectedOrbGain: found.instance.rank === 3 ? 2 : 1,
                  willBreakPosture: false,
                  elementTier: 'neutral',
                  willMergeCount: 0,
                  connectorActive: cat.tier !== 'none',
                };
              });
              return {
                ...serverCardView,
                queue: localCardQueue,
                hand: serverCardView.hand.map((c) => ({
                  ...c,
                  queuedIndex: queuedMap.get(c.instance.id) ?? null,
                })),
                comboPreview: {
                  ...serverCardView.comboPreview,
                  steps,
                  highestCatenaTier: highestCatena,
                  catenaLabel,
                },
              };
            })()
          : null;

        const leftElement = effectiveCardView?.mySide.element ?? getCardElement(leftFighter.name);
        const rightElement = effectiveCardView?.opponentSide.element ?? getCardElement(rightFighter.name);
        const leftPosture = effectiveCardView?.mySide.posture ?? 100;
        const leftMaxPosture = Math.max(1, effectiveCardView?.mySide.maxPosture ?? 100);
        const leftPosturePct = Math.round((leftPosture / leftMaxPosture) * 100);
        const leftBroken = Boolean(effectiveCardView && effectiveCardView.mySide.staggeredTurns > 0);
        const rightPosture = effectiveCardView?.opponentSide.posture ?? 100;
        const rightMaxPosture = Math.max(1, effectiveCardView?.opponentSide.maxPosture ?? 100);
        const rightPosturePct = Math.round((rightPosture / rightMaxPosture) * 100);
        const rightBroken = Boolean(effectiveCardView && effectiveCardView.opponentSide.staggeredTurns > 0);
        const isDramaticCutIn = Boolean(
          ultimateCutIn && (ultimateCutIn.kind === 'ultimate' || ultimateCutIn.kind === 'overdrive' || ultimateCutIn.rank === 3),
        );

        return (
          <section
            className={`rs-combat-immersive rs-combat-scene rs-combat-stage${isDramaticCutIn ? ' is-special-active' : ''}`}
            aria-label="Arena di combattimento multiplayer"
            data-zone={room.settings.zoneId}
            data-boss={false}
            data-godot={showGodotLive}
            data-impact={shaking ?? 'none'}
            data-kick={kick ?? 'none'}
            data-ssj3={leftFighter.form === 'ssj3'}
            data-canine={leftFighter.form === 'canine'}
            data-player-guarding={leftFighter.guarding}
            data-ugo-phase={stageUgoPhase !== 'normal' ? stageUgoPhase : undefined}
          >
            {/* LAYER 0: Full-Viewport Arena Map (Godot 2D o Fallback Card Stage) */}
            <div className="rs-map-layer">
              {!showGodotLive && stageUgoPhase !== 'normal' && (
                <UgoJackpotAtmosphere
                  phase={stageUgoPhase}
                  over={room.phase === 'finished'}
                  getTime={getBattleNowMs}
                />
              )}
              {!showGodotLive && <BattleScenery zone={room.settings.zoneId} isBoss={false} />}
              {canUseGodot && (
                <div
                  data-testid="mp-godot-stage"
                  style={{ position: 'absolute', inset: 0 }}
                >
                  <GodotBattleView
                    key={`${room.code}-m${room.match.matchNumber}`}
                    immersive
                    session={`${room.code}-m${room.match.matchNumber}`}
                    cardName={leftFighter.name}
                    enemyName={rightFighter.name}
                    getSnapshot={getLiveSnapshot}
                    getNow={getBattleNowMs}
                    stateVersion={godotVersion}
                    onPauseChange={noopPauseChange}
                    onActiveChange={setGodotActive}
                  />
                </div>
              )}
              {!showGodotLive && (
                <div className="rs-fallback-arena" data-testid="mp-card-duel">
                  <div
                    className={`rs-fallback-fighter${shaking === 'player' ? ' is-hit' : ''}${kick === 'player' ? ' is-attacking' : ''}`}
                    data-testid={`mp-fighter-${leftSeat}`}
                  >
                    {leftUgoPhase !== 'normal' && (
                      <UgoHakariAura
                        phase={leftUgoPhase}
                        over={room.phase === 'finished'}
                        getTime={getBattleNowMs}
                      />
                    )}
                    {leftFighter.form === 'ssj3' && <MicheleKiAura />}
                    {leftFighter.form === 'canine' && <CanineAura />}
                    <SafeImg
                      src={fighterPortrait(leftFighter)}
                      alt={leftFighter.name}
                      fetchPriority="high"
                    />
                    {leftCard && leftFighter.form !== 'canine' && <CardAura card={leftCard} />}
                  </div>
                  <span className="rs-fallback-vs" aria-hidden="true">VS</span>
                  <div
                    className={`rs-fallback-fighter is-enemy${shaking === 'enemy' ? ' is-hit' : ''}${kick === 'enemy' ? ' is-attacking' : ''}`}
                    data-testid={`mp-fighter-${rightSeat}`}
                  >
                    {rightUgoPhase !== 'normal' && (
                      <UgoHakariAura
                        phase={rightUgoPhase}
                        over={room.phase === 'finished'}
                        getTime={getBattleNowMs}
                      />
                    )}
                    {rightFighter.form === 'ssj3' && <MicheleKiAura />}
                    {rightFighter.form === 'canine' && <CanineAura />}
                    <SafeImg
                      src={fighterPortrait(rightFighter)}
                      alt={rightFighter.name}
                      fetchPriority="high"
                    />
                    {rightCard && rightFighter.form !== 'canine' && <CardAura card={rightCard} />}
                  </div>
                </div>
              )}
            </div>

            {/* LAYER 1: Top Compact HUD Overlaid Inside Map (identico a Battle.tsx + Timer MP) */}
            <header className="rs-hud-top">
              <div className="rs-hud-bars-row">
                {/* Player Compact Bar */}
                <div
                  className="rs-hud-fighter is-player is-interactive"
                  role="button"
                  tabIndex={0}
                  onClick={() => setInspectedPassiveSeat(leftSeat)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setInspectedPassiveSeat(leftSeat);
                    }
                  }}
                  title={`Tocca per leggere le passive di ${leftFighter.name}`}
                  data-testid={`mp-passive-btn-${leftSeat}`}
                >
                  <div className="rs-hud-fighter-head">
                    <div className="cc-hud-identity">
                      <ElementSigil element={leftElement} size="xs" />
                      <span className="rs-hud-name">{leftFighter.name}</span>
                    </div>
                    <span className="rs-hud-lv">Lv. {leftFighter.level}</span>
                  </div>
                  <div className="rs-hud-hp-row">
                    <div
                      className="rs-hud-hp-track"
                      role="progressbar"
                      aria-label={`HP di ${leftFighter.name}`}
                      aria-valuemin={0}
                      aria-valuemax={leftFighter.maxHp}
                      aria-valuenow={Math.max(0, leftFighter.hp)}
                    >
                      <span
                        className={`rs-hud-hp-fill${leftPct < 30 ? ' is-low' : ''}`}
                        style={{ width: `${leftPct}%` }}
                      />
                    </div>
                    <span className="rs-hud-hp-num" data-testid={`mp-hp-${leftSeat}`}>
                      {Math.max(0, leftFighter.hp)}/{leftFighter.maxHp}
                    </span>
                  </div>
                  <div className="cc-posture-row" data-testid={`mp-posture-${leftSeat}`} aria-label={`Equilibrio ${leftPosture} su ${leftMaxPosture}`}>
                    <div className="cc-posture-track">
                      <span
                        className={`cc-posture-fill${leftBroken ? ' is-broken' : leftPosturePct <= 35 ? ' is-low' : ''}`}
                        style={{ width: `${leftBroken ? 100 : leftPosturePct}%` }}
                      />
                    </div>
                    {leftBroken ? (
                      <span className="cc-posture-broken-badge">ROTTO! +50% DMG</span>
                    ) : (
                      <span className="cc-posture-label">EQ {leftPosture}/{leftMaxPosture}</span>
                    )}
                  </div>
                  <div className="rs-hud-icons-row">
                    {leftFighter.guarding && (
                      <span className="rs-hud-icon-chip" data-tone="shield" title="Guardia">🛡️</span>
                    )}
                    {leftFighter.statusIcons.map((st) => (
                      <span key={st.id} className="rs-hud-icon-chip" data-tone={st.tone}>
                        {st.icon}{st.value ? st.value : ''}
                      </span>
                    ))}
                    <span className="rs-hud-pip-dots" aria-hidden="true">
                      {leftFighter.pips.slice(0, 3).map((pip, idx) => (
                        <i key={idx} className="rs-hud-pip-dot" data-state={pip.state} />
                      ))}
                    </span>
                  </div>
                </div>

                {/* Center Turn Pill + Compact MP Countdown + Quick Utils */}
                <div className="rs-hud-center-col">
                  <div
                    className="rs-hud-turn-pill"
                    role="status"
                    data-ready={isMyTurn}
                    data-testid="mp-turn-banner"
                  >
                    <span data-testid="mp-turn-indicator">
                      T.{room.match.turn} · {room.phase === 'finished' ? 'FINE' : isMyTurn ? 'A TE' : 'NEMICO'}
                    </span>
                    {room.phase === 'playing' && (
                      <span
                        className={`rs-hud-mp-timer${turnRemainingSec <= 6 ? ' is-urgent' : ''}`}
                        data-testid="mp-turn-timer"
                        aria-label={`Tempo rimanente: ${turnRemainingSec} secondi`}
                      >
                        {turnRemainingSec}s
                      </span>
                    )}
                    {room.match.suddenDeath.active ? ' · 🔥' : ''}
                  </div>
                  <div className="rs-hud-utils">
                    <button
                      type="button"
                      className="rs-hud-icon-btn"
                      aria-pressed={speed === 2}
                      onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
                      data-testid="mp-speed-btn"
                      title="Velocità"
                    >
                      ×{speed}
                    </button>
                    <button
                      type="button"
                      className="rs-hud-icon-btn"
                      aria-pressed={Boolean(myPlayer?.autoMode)}
                      onClick={() => void handleToggleAuto()}
                      data-testid="mp-auto-btn"
                      title="Auto-Battaglia"
                    >
                      AUTO
                    </button>
                    <button
                      type="button"
                      className="rs-hud-icon-btn"
                      aria-pressed={muted}
                      onClick={toggleAudioMute}
                      aria-label={muted ? 'Riattiva audio' : 'Silenzia audio'}
                      title={muted ? 'Riattiva audio' : 'Silenzia audio'}
                    >
                      {muted ? '🔇' : '🔊'}
                    </button>
                    <button
                      type="button"
                      className="rs-hud-icon-btn"
                      aria-pressed={logOpenMobile}
                      aria-expanded={logOpenMobile}
                      onClick={() => setLogOpenMobile((v) => !v)}
                      title="Registro scontro"
                    >
                      LOG
                    </button>
                    {room.phase === 'playing' ? (
                      !confirmForfeit ? (
                        <button
                          type="button"
                          className="rs-hud-icon-btn is-danger"
                          onClick={() => setConfirmForfeit(true)}
                          title="Ritirati dallo scontro"
                        >
                          ✕
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="rs-hud-icon-btn is-danger"
                          onClick={() => void handleForfeit()}
                          data-testid="mp-confirm-forfeit-btn"
                          title="Conferma ritiro"
                        >
                          ✓?
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        className="rs-hud-icon-btn is-danger"
                        onClick={() => void handleLeaveRoom()}
                        data-testid="mp-leave-room-btn"
                        title="Esci dalla stanza"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                  {effectiveCardView && (effectiveCardView.mySide.synergy.leaderAura || effectiveCardView.mySide.synergy.activeBonds.length > 0) && (
                    <div className="cc-hud-aura-strip" data-testid="mp-hud-aura-strip">
                      {effectiveCardView.mySide.synergy.leaderAura && (
                        <span className="cc-aura-chip" title={effectiveCardView.mySide.synergy.leaderAura.summary}>
                          {effectiveCardView.mySide.synergy.leaderAura.name}
                        </span>
                      )}
                      {effectiveCardView.mySide.synergy.activeBonds[0] && (
                        <span className="cc-aura-chip is-bond" title={effectiveCardView.mySide.synergy.activeBonds[0].summary}>
                          {effectiveCardView.mySide.synergy.activeBonds[0].name}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Opponent Compact Bar (with ElementSigil + Posture Bar!) */}
                <div
                  className="rs-hud-fighter is-enemy is-interactive"
                  role="button"
                  tabIndex={0}
                  onClick={() => setInspectedPassiveSeat(rightSeat)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setInspectedPassiveSeat(rightSeat);
                    }
                  }}
                  title={`Tocca per leggere le passive di ${rightFighter.name}`}
                  data-testid={`mp-passive-btn-${rightSeat}`}
                >
                  <div className="rs-hud-fighter-head">
                    <div className="cc-hud-identity">
                      <ElementSigil element={rightElement} size="xs" />
                      <span className="rs-hud-name">{rightFighter.name}</span>
                    </div>
                    <span className="rs-hud-lv">Lv. {rightFighter.level}</span>
                  </div>
                  <div className="rs-hud-hp-row">
                    <div
                      className="rs-hud-hp-track"
                      role="progressbar"
                      aria-label={`HP di ${rightFighter.name}`}
                      aria-valuemin={0}
                      aria-valuemax={rightFighter.maxHp}
                      aria-valuenow={Math.max(0, rightFighter.hp)}
                    >
                      <span
                        className={`rs-hud-hp-fill${rightPct < 30 ? ' is-low' : ''}`}
                        style={{ width: `${rightPct}%` }}
                      />
                    </div>
                    <span className="rs-hud-hp-num" data-testid={`mp-hp-${rightSeat}`}>
                      {Math.max(0, rightFighter.hp)}/{rightFighter.maxHp}
                    </span>
                  </div>
                  <div className="cc-posture-row" data-testid={`mp-posture-${rightSeat}`} aria-label={`Equilibrio avversario ${rightPosture} su ${rightMaxPosture}`}>
                    <div className="cc-posture-track">
                      <span
                        className={`cc-posture-fill${rightBroken ? ' is-broken' : rightPosturePct <= 35 ? ' is-low' : ''}`}
                        style={{ width: `${rightBroken ? 100 : rightPosturePct}%` }}
                      />
                    </div>
                    {rightBroken ? (
                      <span className="cc-posture-broken-badge">ROTTO! +50% DMG</span>
                    ) : (
                      <span className="cc-posture-label">EQ {rightPosture}/{rightMaxPosture}</span>
                    )}
                  </div>
                  <div className="rs-hud-icons-row">
                    {rightFighter.guarding && (
                      <span className="rs-hud-icon-chip" data-tone="shield" title="Guardia">🛡️</span>
                    )}
                    {rightFighter.statusIcons.map((st) => (
                      <span key={st.id} className="rs-hud-icon-chip" data-tone={st.tone}>
                        {st.icon}{st.value ? st.value : ''}
                      </span>
                    ))}
                    <span className="rs-hud-pip-dots" aria-hidden="true">
                      {rightFighter.pips.slice(0, 3).map((pip, idx) => (
                        <i key={idx} className="rs-hud-pip-dot" data-state={pip.state} />
                      ))}
                    </span>
                  </div>
                </div>
              </div>

              {errorBanner && (
                <div className="rs-mp-error-toast" role="alert" data-testid="mp-error-banner">
                  {errorBanner}
                </div>
              )}
            </header>

            {/* LAYER 2: Center Action Callouts, Floating Arcade Numbers & Special/Final Cut-In */}
            <div className="rs-hud-center-fx" aria-hidden="true">
              <PassiveCombatFeedback event={passiveFeedback} />
              {passiveQueue.length > 0 && (
                <div className="rs-callout-stack" data-testid="mp-passive-queue">
                  {passiveQueue.slice(-2).map((item) => (
                    <span key={item.id} className="rs-callout-pill">{item.label}</span>
                  ))}
                </div>
              )}
              <div className="rs-float-lane is-player">
                {floatPopups.filter((p) => p.side === 'player').map((p) => (
                  <div key={p.id} className={`rs-float-pop tone-${p.tone}`}>{p.text}</div>
                ))}
              </div>
              <div className="rs-float-lane is-enemy">
                {floatPopups.filter((p) => p.side === 'enemy').map((p) => (
                  <div key={p.id} className={`rs-float-pop tone-${p.tone}`}>{p.text}</div>
                ))}
              </div>
              <SpecialMoveCutIn cutIn={ultimateCutIn} muted={muted} />
              {switchBanner && (
                <div
                  className="mp-switch-banner"
                  role="status"
                  aria-live="assertive"
                  data-testid="mp-switch-banner"
                >
                  <div className="mp-switch-banner-avatar">
                    <SafeImg src={imageUrl(switchBanner.incomingName)} alt="" draggable={false} />
                  </div>
                  <div className="mp-switch-banner-copy">
                    <span className="mp-switch-banner-kicker">⇄ Cambio Amico</span>
                    <strong>Entra {switchBanner.incomingName}!</strong>
                  </div>
                </div>
              )}
            </div>

            {/* LAYER 3: Bottom Thumb-Zone 4-Move Arcade Action Deck (identico a Battle.tsx!) */}
            {room.phase === 'playing' && (
              <div className="rs-hud-bottom">
                {switchPickerOpen && hasBench && (
                  <div
                    className="rs-floating-switch-tray"
                    role="region"
                    aria-label="Cambia Amico"
                    data-testid="mp-switch-picker"
                  >
                    {leftFighter.benchDetails.map((b) => (
                      <button
                        key={`${b.name}-${b.benchIndex}`}
                        type="button"
                        className="rs-floating-switch-item"
                        disabled={!isMyTurn}
                        onClick={() => void triggerSwitchFighter(b.benchIndex)}
                        data-testid={`mp-switch-option-${b.benchIndex}`}
                      >
                        <SafeImg src={imageUrl(b.name)} alt={b.name} />
                        <span>
                          <strong>{b.name}</strong>
                          <small>{b.hp}/{b.maxHp} HP</small>
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {effectiveCardView ? (
                  <BattleCardTray
                    view={effectiveCardView}
                    disabled={!isMyTurn}
                    recentlyMergedIds={recentlyMergedIds}
                    onQueueCard={(cardId) => {
                      if (!isMyTurn || localCardQueue.length >= effectiveCardView.actionsRemaining) return;
                      sfxRef.current?.playUiHover();
                      setLocalCardQueue((prev) => [...prev, { type: 'play_card', cardId }]);
                    }}
                    onUnqueueAt={(queueIdx) => {
                      sfxRef.current?.playUiHover();
                      setLocalCardQueue((prev) => prev.slice(0, queueIdx));
                    }}
                    onMergeCards={(sourceCardId, targetCardId) => {
                      if (!isMyTurn || localCardQueue.length >= effectiveCardView.actionsRemaining) return;
                      void triggerCardMerge(sourceCardId, targetCardId);
                    }}
                    onExecute={() => void triggerCardTurn()}
                    onTagAssist={(bIdx) => void triggerMpTagAssist(bIdx)}
                    hasBench={hasBench}
                    benchCount={leftFighter.benchDetails.length}
                    switchPickerOpen={switchPickerOpen}
                    onToggleSwitchPicker={() => setSwitchPickerOpen((v) => !v)}
                    testIdPrefix="mp"
                  />
                ) : (
                  <div className="rs-arcade-row">
                    <div className="rs-arcade-deck" role="group" aria-label="Mosse di combattimento">
                      <button
                        type="button"
                        className="rs-arcade-btn rs-command-attack"
                        disabled={!isMyTurn}
                        onClick={() => void triggerAttack()}
                        data-testid="mp-attack-btn"
                      >
                        <span className="rs-arcade-btn-icon" aria-hidden="true">⚔️</span>
                        <span className="rs-arcade-btn-title">Attacca</span>
                        <span className="rs-arcade-btn-meta">
                          {attackEstimate ? `${attackEstimate.min}–${attackEstimate.max} · +25⚡` : '+25⚡'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* DRAWER REGISTRO EVENTI IN-MAP (zero backdrop-filter!) */}
            {logOpenMobile && room.phase === 'playing' && (
              <section
                className="rs-mp-log-drawer"
                aria-label="Registro eventi dello scontro"
              >
                <div className="mp-log-head">
                  <strong>Registro scontro ({room.match.events.length})</strong>
                  <div className="mp-pill-row">
                    <button
                      type="button"
                      className="mp-btn mp-btn-sm"
                      onClick={handleSkipAnimation}
                      data-testid="mp-skip-anim-btn"
                    >
                      Salta
                    </button>
                    <button
                      type="button"
                      className="mp-btn mp-btn-sm"
                      onClick={() => setLogOpenMobile(false)}
                      aria-label="Chiudi registro scontro"
                    >
                      ✕
                    </button>
                  </div>
                </div>
                <ol className="mp-log-list" data-testid="mp-event-log">
                  {[...room.match.events].reverse().slice(0, 40).map((ev) => (
                    <li
                      key={ev.seq}
                      className={`mp-log-item${ev.type === 'passive-trigger' ? ' is-passive' : ''}${ev.type === 'ko' || ev.type === 'outcome' ? ' is-ko' : ''}`}
                    >
                      <span className="mp-log-turn">T{ev.turn}</span>
                      {ev.label}
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {/* OVERLAY RISULTATO FINE SCONTRO (zero backdrop-filter!) */}
            {room.phase === 'finished' && (
              <div className="rs-mp-result-overlay">
                <section
                  className="mp-result-banner"
                  role="region"
                  aria-label="Esito dello scontro"
                  data-testid="mp-result-banner"
                >
                  <div className="mp-result-head">
                    <div>
                      <h2 className="mp-result-title" data-testid="mp-result-outcome">
                        {room.match.winnerSeat === 'draw'
                          ? 'Pareggio!'
                          : room.match.winnerSeat === seat
                            ? 'Vittoria!'
                            : 'Sconfitta'}
                      </h2>
                      <p className="mp-muted">
                        Match #{room.match.matchNumber} · {room.match.turn} turni
                        {room.match.timeoutTurns > 0 ? ` · ${room.match.timeoutTurns} auto-timeout` : ''}
                        {room.match.forfeitReason === 'disconnect-timeout'
                          ? ' · Disconnessione prolungata'
                          : room.match.forfeitReason === 'forfeit'
                            ? ' · Ritiro'
                            : ''}
                        {' '}· Seed <code data-testid="mp-match-seed">{room.match.seed}</code>
                      </p>
                    </div>

                    <div className="mp-pill-row">
                      <button
                        type="button"
                        className="mp-btn mp-btn-primary"
                        disabled={Boolean(myPlayer?.rematchRequested)}
                        onClick={() => void handleRematch()}
                        data-testid="mp-rematch-btn"
                      >
                        {myPlayer?.rematchRequested
                          ? 'Rivincita richiesta…'
                          : oppPlayer?.rematchRequested
                            ? 'Accetta Rivincita'
                            : 'Rivincita Rapida'}
                      </button>
                      <button
                        type="button"
                        className="mp-btn"
                        onClick={() => void handleSwapSquad()}
                        data-testid="mp-swap-squad-btn"
                      >
                        Cambia Squadra
                      </button>
                      <button
                        type="button"
                        className="mp-btn mp-btn-danger"
                        onClick={() => void handleLeaveRoom()}
                      >
                        Esci
                      </button>
                    </div>
                  </div>

                  <div className="mp-impact-grid">
                    {(['p1', 'p2'] as const).map((s) => {
                      const entries = Object.values(room.match!.impact[s]);
                      const pInfo = room.players[s];
                      return (
                        <div key={s} className="mp-impact-box">
                          <strong style={{ color: '#f6dc9c' }}>
                            Impatto passive · {pInfo?.name ?? s.toUpperCase()}
                          </strong>
                          {entries.length === 0 ? (
                            <div className="mp-muted">Nessuna passiva attivata.</div>
                          ) : (
                            <ul>
                              {entries.map((entry) => (
                                <li key={entry.source}>
                                  {entry.source} ({entry.triggers}×
                                  {entry.bonusDamage > 0 ? ` · +${entry.bonusDamage} danni` : ''}
                                  {entry.healing > 0 ? ` · +${entry.healing} HP` : ''}
                                  {entry.mitigated > 0 ? ` · −${entry.mitigated} subiti` : ''})
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <ol className="mp-log-list" data-testid="mp-event-log" style={{ marginTop: 12, maxHeight: 160 }}>
                    {[...room.match.events].reverse().slice(0, 20).map((ev) => (
                      <li
                        key={ev.seq}
                        className={`mp-log-item${ev.type === 'passive-trigger' ? ' is-passive' : ''}${ev.type === 'ko' || ev.type === 'outcome' ? ' is-ko' : ''}`}
                      >
                        <span className="mp-log-turn">T{ev.turn}</span>
                        {ev.label}
                      </li>
                    ))}
                  </ol>
                </section>
              </div>
            )}

            {/* SCHEDA PASSIVE LIVE IN COMBATTIMENTO (zero backdrop-filter!) */}
            {inspectedPassiveSeat && (() => {
              const targetFighter = room.match!.fighters[inspectedPassiveSeat];
              const targetPlayer = room.players[inspectedPassiveSeat];
              const targetCard = findCard(targetFighter.name);
              const targetPassives = characterPassives(targetFighter.name);
              const targetPres = targetCard ? rarityPresentation(targetCard) : null;
              return (
                <div
                  className="rs-mp-passive-overlay"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="mp-passive-sheet-title"
                  onClick={(e) => {
                    if (e.target === e.currentTarget) setInspectedPassiveSeat(null);
                  }}
                  data-testid="mp-passive-sheet"
                >
                  <div className="mp-passive-sheet">
                    <div className="mp-passive-sheet-head">
                      <div className="mp-passive-sheet-identity">
                        <SafeImg
                          src={fighterPortrait(targetFighter)}
                          alt={targetFighter.name}
                          className="mp-passive-sheet-avatar"
                          draggable={false}
                        />
                        <div>
                          <span className="mp-passive-sheet-owner">
                            {targetPlayer?.name ?? (inspectedPassiveSeat === leftSeat ? 'Tu' : 'Avversario')}
                            {targetPres ? ` · ${targetPres.label}` : ''}
                          </span>
                          <h2 id="mp-passive-sheet-title">{targetFighter.name}</h2>
                          <div className="mp-stat-row">
                            <span>HP <b>{targetFighter.hp}/{targetFighter.maxHp}</b></span>
                            <span>ATK <b>{targetFighter.attack}</b></span>
                            <span>DEF <b>{targetFighter.defense}</b></span>
                            <span>SPD <b>{targetFighter.speed}</b></span>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="mp-btn mp-btn-sm"
                        onClick={() => setInspectedPassiveSeat(null)}
                        data-testid="mp-passive-sheet-close"
                        aria-label="Chiudi scheda passive"
                      >
                        ✕
                      </button>
                    </div>

                    {targetFighter.pips.length > 0 && (
                      <div className="mp-passive-sheet-status">
                        <span className="mp-muted">Stato live:</span>
                        <div className="mp-pips">
                          {targetFighter.pips.map((pip) => (
                            <span key={pip.label} className={`mp-pip is-${pip.state}`}>
                              {pip.label}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <ul className="mp-passive-sheet-list">
                      {targetPassives.length === 0 ? (
                        <li className="mp-muted">Nessuna passiva registrata per questo personaggio.</li>
                      ) : (
                        targetPassives.map((p) => {
                          const meta = passiveVisualMeta(p);
                          return (
                            <li key={p.id} className="mp-passive-sheet-item" data-tone={meta.tone}>
                              <div className="mp-passive-sheet-item-head">
                                <strong>{p.name}</strong>
                                <span className="bp-inspector-passive-cat">{meta.category}</span>
                              </div>
                              <p className="mp-passive-sheet-item-effect">
                                <PassiveText text={p.effect} />
                              </p>
                            </li>
                          );
                        })
                      )}
                    </ul>
                  </div>
                </div>
              );
            })()}
          </section>
        );
      })()}
    </div>
  );
}
