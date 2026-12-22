'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { imageUrl } from '@/lib/assets';
import { findCard } from '@/lib/data/cards';
import { characterPassives } from '@/lib/data/passives';
import { characterSkillKit } from '@/lib/data/character-skills';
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
  selectGodotSnapshot,
  supportsGodotBattle,
  type LiveCue,
} from '@/lib/godot-battle';
import { rarityPresentation } from '@/lib/rarity-presentation';
import { passiveVisualMeta } from '@/lib/passive-format';
import { createSceneAudio } from '@/lib/scene-audio';
import { createCombatSfx, type CombatSfxEngine } from '@/lib/audio/combat-sfx';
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
import { BattleScenery } from './BattleScenery';
import { useGame } from './GameProvider';
import GodotBattleView from './GodotBattleView';
import MicheleKiAura from './MicheleKiAura';
import { CanineAura } from './AntonioReinforcements';
import { UgoHakariAura, UgoJackpotAtmosphere, UgoJackpotBanner } from './UgoHakariPresentation';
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
import './redesign/michele.css';
import './redesign/antonio.css';
import './redesign/ugo.css';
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

function hpTone(hp: number, maxHp: number): 'high' | 'mid' | 'low' {
  if (maxHp <= 0) return 'low';
  const ratio = hp / maxHp;
  if (ratio <= 0.3) return 'low';
  if (ratio <= 0.6) return 'mid';
  return 'high';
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
  const [taggedSeat, setTaggedSeat] = useState<Seat | null>(null);
  const [stageShake, setStageShake] = useState<'none' | 'hit' | 'crit'>('none');
  const [switchBanner, setSwitchBanner] = useState<{
    seat: Seat;
    incomingName: string;
    label: string;
  } | null>(null);

  // Controlli locali di ritmo e audio (non alterano mai lo stato server)
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [muted, setMuted] = useState<boolean>(false);
  const [animLockUntil, setAnimLockUntil] = useState<number>(0);
  const [hitSeat, setHitSeat] = useState<Seat | null>(null);
  const [attackSeat, setAttackSeat] = useState<Seat | null>(null);
  const [callouts, setCallouts] = useState<
    Partial<Record<Seat, { text: string; tone: 'damage' | 'crit' | 'heal' }>>
  >({});
  const [announcement, setAnnouncement] = useState<string>('');
  const [nowTick, setNowTick] = useState<number>(0);

  const roomRef = useRef<RoomView | null>(null);
  roomRef.current = room;
  const seatRef = useRef<Seat | null>(null);
  seatRef.current = seat;

  const roomVersionRef = useRef<number>(0);
  const serverClockOffsetRef = useRef<number>(0);
  const lastSeenSeqRef = useRef<number>(0);
  const lastMatchNumberRef = useRef<number>(0);
  const introShownMatchRef = useRef<number>(0);
  const matchStartClientMsRef = useRef<number>(0);
  const cueIdRef = useRef<number>(0);
  const liveCuesRef = useRef<LiveCue[]>([]);
  const attackInFlightRef = useRef<boolean>(false);
  const timeoutTickedTurnRef = useRef<string>('');
  const autoBootedCodeRef = useRef<string>('');
  const animTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const passiveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const passiveQueueTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const switchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioRef = useRef<ReturnType<typeof createSceneAudio<keyof typeof COMBAT_SOUNDS>> | null>(null);
  const sfxRef = useRef<CombatSfxEngine | null>(null);
  const prevTurnOwnerRef = useRef<string>('');
  const lastTimerTickSecRef = useRef<number>(-1);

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

  // Audio SFX (campioni + sintetizzatore polifonico procedurale) ripuliti allo smontaggio
  useEffect(() => {
    const audio = createSceneAudio(COMBAT_SOUNDS);
    const sfx = createCombatSfx({ initialVolume: 0.78 });
    audio.preload();
    audioRef.current = audio;
    sfxRef.current = sfx;
    return () => {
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

  // Inizializza la squadra bozza dalle carte possedute appena lo store è pronto
  useEffect(() => {
    if (!game.ready) return;
    setDraftSquad((prev) => (prev.length > 0 ? prev : buildDefaultSquad(game.collection)));
  }, [game.ready, game.collection]);

  const getBattleNowMs = useCallback(() => {
    if (matchStartClientMsRef.current === 0) return 0;
    return Math.max(0, Date.now() - matchStartClientMsRef.current);
  }, []);

  const applyRoomUpdate = useCallback(
    (next: RoomView) => {
      serverClockOffsetRef.current = next.serverNow - Date.now();
      if (next.version < roomVersionRef.current) return;
      roomVersionRef.current = next.version;

      const viewerSeat: Seat = next.you ?? seatRef.current ?? 'p1';

      if (next.match) {
        if (next.match.matchNumber !== lastMatchNumberRef.current) {
          lastMatchNumberRef.current = next.match.matchNumber;
          lastSeenSeqRef.current = 0;
          timeoutTickedTurnRef.current = '';
          liveCuesRef.current = [];
          matchStartClientMsRef.current = Date.now();
          setConfirmForfeit(false);
          setCallouts({});
          setHitSeat(null);
          setAttackSeat(null);
          setTaggedSeat(null);
          setStageShake('none');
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
        }

        const fresh = next.match.events.filter((ev) => ev.seq > lastSeenSeqRef.current);
        if (fresh.length > 0) {
          lastSeenSeqRef.current = fresh[fresh.length - 1].seq;
          const nowMs = getBattleNowMs();
          const { cues, passiveFeedback: nextPassive, passiveEvents } = buildMultiplayerLiveCues(
            fresh,
            viewerSeat,
            nowMs,
            () => ++cueIdRef.current,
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
              speed === 2 ? 850 : 1450,
            );
          }
          if (passiveEvents.length > 0) {
            setPassiveQueue((prev) => [...prev, ...passiveEvents].slice(-4));
            if (passiveQueueTimerRef.current) clearTimeout(passiveQueueTimerRef.current);
            passiveQueueTimerRef.current = setTimeout(
              () => setPassiveQueue([]),
              speed === 2 ? 1300 : 2100,
            );
          }

          const reduced =
            typeof window !== 'undefined' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          const duration = reduced ? 0 : speed === 2 ? 170 : 340;

          const lastAttack = [...fresh].reverse().find((e) => e.type === 'attack');
          const lastGuard = [...fresh].reverse().find((e) => e.type === 'guard');
          const lastCounter = [...fresh].reverse().find((e) => e.type === 'counter');
          const lastHeal = [...fresh]
            .reverse()
            .find((e) => e.type === 'heal' || (e.type === 'passive-trigger' && e.amount && e.label.includes('+')));
          const lastOutcome = [...fresh].reverse().find((e) => e.type === 'outcome');
          const lastTagIn = [...fresh].reverse().find((e) => e.type === 'tag-in');

          if (lastAttack && lastAttack.actor && lastAttack.target) {
            const aSeat: Seat = lastAttack.actor === 'player' ? 'p1' : 'p2';
            const tSeat: Seat = lastAttack.target === 'player' ? 'p1' : 'p2';
            if (duration > 0) {
              setAttackSeat(aSeat);
              setHitSeat(tSeat);
              setStageShake(lastAttack.critical ? 'crit' : 'hit');
              setAnimLockUntil(Date.now() + duration);
              if (animTimerRef.current) clearTimeout(animTimerRef.current);
              animTimerRef.current = setTimeout(() => {
                setAttackSeat(null);
                setHitSeat(null);
                setStageShake('none');
                setCallouts({});
              }, duration + 320);
            }
            setCallouts((prev) => ({
              ...prev,
              [tSeat]: {
                text: lastAttack.critical ? `CRIT! −${lastAttack.amount ?? 0}` : `−${lastAttack.amount ?? 0}`,
                tone: lastAttack.critical ? 'crit' : 'damage',
              },
              ...(lastCounter && lastCounter.target
                ? {
                    [lastCounter.target === 'player' ? 'p1' : 'p2']: {
                      text: `CTR −${lastCounter.amount ?? 0}`,
                      tone: 'crit' as const,
                    },
                  }
                : {}),
            }));
            sfxRef.current?.playAttack();
            sfxRef.current?.playHit(Boolean(lastAttack.critical || lastCounter));
            audioRef.current?.play(lastAttack.critical || lastCounter ? 'skill' : 'hit');
          } else if (lastGuard) {
            sfxRef.current?.playPassive('ward');
          } else if (lastHeal && lastHeal.actor && lastHeal.amount) {
            const hSeat: Seat = lastHeal.actor === 'player' ? 'p1' : 'p2';
            setCallouts((prev) => ({
              ...prev,
              [hSeat]: { text: `+${lastHeal.amount}`, tone: 'heal' },
            }));
            sfxRef.current?.playHeal();
          }

          if (lastTagIn && lastTagIn.actor) {
            const tagSeat: Seat = lastTagIn.actor === 'player' ? 'p1' : 'p2';
            const incomingName = next.match.fighters[tagSeat].name;
            const tagMs = reduced ? 300 : speed === 2 ? 460 : 780;
            setTaggedSeat(tagSeat);
            setSwitchBanner({
              seat: tagSeat,
              incomingName,
              label: lastTagIn.label,
            });
            setSwitchPickerOpen(false);
            sfxRef.current?.playSwitch();
            audioRef.current?.play('skill');
            if (switchTimerRef.current) clearTimeout(switchTimerRef.current);
            switchTimerRef.current = setTimeout(() => {
              setTaggedSeat(null);
              setSwitchBanner(null);
            }, tagMs);
          }

          if (lastOutcome) {
            const won = next.you && next.match.winnerSeat === next.you;
            if (won) sfxRef.current?.playVictory();
            else sfxRef.current?.playDefeat();
            audioRef.current?.play(won ? 'victory' : 'defeat');
          }

          const summaryParts: string[] = [];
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
      }

      setRoom(next);
      if (next.you) setSeat(next.you);
    },
    [speed, getBattleNowMs],
  );

  useEffect(
    () => () => {
      if (animTimerRef.current) clearTimeout(animTimerRef.current);
      if (passiveTimerRef.current) clearTimeout(passiveTimerRef.current);
      if (passiveQueueTimerRef.current) clearTimeout(passiveQueueTimerRef.current);
      if (switchTimerRef.current) clearTimeout(switchTimerRef.current);
    },
    [],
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

  // Modalità Auto per giocatore
  useEffect(() => {
    if (!isMyTurn || !myPlayer?.autoMode || !room?.match) return;
    const baseDelay = speed === 2 ? 220 : 520;
    const waitMs = Math.max(baseDelay, animLockUntil - Date.now());
    const timer = setTimeout(() => {
      void triggerAttack();
    }, waitMs);
    return () => clearTimeout(timer);
  }, [
    isMyTurn,
    myPlayer?.autoMode,
    room?.match?.turn,
    room?.match?.actionsRemaining,
    speed,
    animLockUntil,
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
    if (animTimerRef.current) clearTimeout(animTimerRef.current);
    if (passiveTimerRef.current) clearTimeout(passiveTimerRef.current);
    if (passiveQueueTimerRef.current) clearTimeout(passiveQueueTimerRef.current);
    if (switchTimerRef.current) clearTimeout(switchTimerRef.current);
    setAnimLockUntil(0);
    setAttackSeat(null);
    setHitSeat(null);
    setTaggedSeat(null);
    setStageShake('none');
    setSwitchBanner(null);
    setCallouts({});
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
    setTaggedSeat(null);
    setStageShake('none');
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

  const latestEvent = room?.match?.events[room.match.events.length - 1] ?? null;
  const inBattleView = Boolean(room && (room.phase === 'playing' || room.phase === 'finished') && room.match);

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

      {/* 2. TOP COMMAND BAR MINIMAL CON QR CLICCABILE & SCANSIONABILE IN ALTO */}
      {room && (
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
              onClick={() => setMuted((m) => !m)}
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

      {room && errorBanner && (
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

      {/* 4. COMBATTIMENTO LIVE 2D + PORTRAIT THUMB-ZONE UX */}
      {inBattleView && room?.match && leftFighter && rightFighter && (
        <div className="mp-battle-screen" data-godot={godotActive}>
          {/* TURN BANNER + COUNTDOWN TIMER */}
          {room.phase === 'playing' && (
            <div
              className={`mp-turn-banner ${isMyTurn ? 'is-your-turn' : 'is-opp-turn'}`}
              role="region"
              aria-label="Stato del turno"
              data-testid="mp-turn-banner"
            >
              <div className="mp-turn-copy">
                <div className="mp-turn-label" data-testid="mp-turn-indicator">
                  {isMyTurn ? 'Tocca a te' : 'Turno avversario'} · Turno {room.match.turn}
                </div>
                <div className="mp-turn-terrain">
                  {room.match.activeTerrainLabel}
                  {room.match.suddenDeath.active ? ` · ${room.match.suddenDeath.label}` : ''}
                </div>
              </div>

              <div className="mp-timer-wrap" aria-label={`Tempo rimanente: ${turnRemainingSec} secondi`}>
                <div className="mp-timer-bar" aria-hidden="true">
                  <div
                    className={`mp-timer-fill${turnRemainingSec <= 6 ? ' is-urgent' : ''}`}
                    style={{
                      width: `${Math.min(100, Math.max(0, (turnRemainingMs / room.settings.turnTimeoutMs) * 100))}%`,
                    }}
                  />
                </div>
                <strong className="mp-timer-sec" data-testid="mp-turn-timer">
                  {turnRemainingSec}s
                </strong>
              </div>
            </div>
          )}

          {/* RESULT BANNER */}
          {room.phase === 'finished' && (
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
            </section>
          )}

          {/* ARENA STAGE: GODOT 2D SPRITES (se disponibili) OPPURE COMBATTIMENTO CARTE IDENTICO AL NORMALE */}
          {(() => {
            const showGodotLive = canUseGodot && godotActive;
            const stageUgoPhase: 'normal' | 'domain' | 'jackpot' =
              leftFighter.form === 'jackpot' || rightFighter.form === 'jackpot'
                ? 'jackpot'
                : leftFighter.form === 'domain' || rightFighter.form === 'domain'
                  ? 'domain'
                  : 'normal';

            return (
              <div
                className={`rs-combat-stage mp-combat-stage${stageShake === 'crit' ? ' is-shake-crit' : stageShake === 'hit' ? ' is-shake-hit' : ''}`}
                data-godot={showGodotLive}
                data-ugo-phase={stageUgoPhase !== 'normal' ? stageUgoPhase : undefined}
              >
                <BattleScenery zone={room.settings.zoneId} isBoss={false} />
                {!showGodotLive && stageUgoPhase !== 'normal' && (
                  <UgoJackpotAtmosphere
                    phase={stageUgoPhase}
                    over={room.phase === 'finished'}
                    getTime={getBattleNowMs}
                  />
                )}
                <PassiveCombatFeedback event={passiveFeedback} />

                {/* CODA ATTIVAZIONI PASSIVE IDENTICA AL COMBATTIMENTO NORMALE */}
                {passiveQueue.length > 0 && (
                  <div className="rs-passive-queue mp-passive-queue" aria-live="polite" data-testid="mp-passive-queue">
                    {passiveQueue.map((item) => (
                      <span key={item.id} className="rs-passive-pop" data-kind={item.kind}>
                        {item.label}
                      </span>
                    ))}
                  </div>
                )}

                {!showGodotLive && stageUgoPhase === 'jackpot' && <UgoJackpotBanner turns={3} />}

                {/* ANIMAZIONE CAMBIO AMICO IN CAMPO */}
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

                {/* SPRITE 2D GODOT IN-GAME QUANDO ENTRAMBI I COMBATTENTI HANNO GLI SPRITE */}
                {canUseGodot && (
                  <div
                    className={`mp-godot-wrap${showGodotLive ? '' : ' is-booting'}`}
                    data-testid="mp-godot-stage"
                  >
                    <GodotBattleView
                      key={`${room.code}-m${room.match.matchNumber}`}
                      session={`${room.code}-m${room.match.matchNumber}`}
                      cardName={leftFighter.name}
                      enemyName={rightFighter.name}
                      ghostMode
                      eyebrowLabel="ARENA MULTIPLAYER · 1V1"
                      getSnapshot={getLiveSnapshot}
                      getNow={getBattleNowMs}
                      stateVersion={godotVersion}
                      onPauseChange={noopPauseChange}
                      onActiveChange={setGodotActive}
                    />
                  </div>
                )}

                {/* MODALITÀ CARTE: IDENTICA AL COMBATTIMENTO NORMALE (rs-duel + rs-fighter-card + CardAura + spark + popups + passive) */}
                {!showGodotLive ? (
                  <div className="rs-duel mp-card-duel" data-testid="mp-card-duel">
                    {([
                      { seatId: leftSeat, fighter: leftFighter, label: 'Tu', sideClass: 'rs-fighter-player', role: 'ally' },
                      { seatId: rightSeat, fighter: rightFighter, label: 'Avversario', sideClass: 'rs-fighter-enemy', role: 'enemy' },
                    ] as const).flatMap(({ seatId, fighter, label, sideClass, role }, colIdx) => {
                      const pInfo = room.players[seatId];
                      const fighterCard = findCard(fighter.name);
                      const fighterPassives = characterPassives(fighter.name);
                      const pres = fighterCard ? rarityPresentation(fighterCard) : null;
                      const isActive = room.phase === 'playing' && room.match!.activeSeat === seatId;
                      const isAllyCard = seatId === leftSeat;
                      const canSwitchNow = isAllyCard && isMyTurn && room.phase === 'playing';
                      const pct =
                        fighter.maxHp > 0 ? Math.max(0, Math.min(100, (fighter.hp / fighter.maxHp) * 100)) : 0;
                      const callout = callouts[seatId];
                      const primaryPassive = fighterPassives[0];
                      const ugoPhaseForCard: 'normal' | 'domain' | 'jackpot' =
                        fighter.form === 'jackpot' ? 'jackpot' : fighter.form === 'domain' ? 'domain' : 'normal';

                      const articleEl = (
                        <article
                          key={seatId}
                          className={`rs-fighter ${sideClass} mp-normal-fighter${isActive ? ' is-active-turn' : ''}${fighter.guarding ? ' is-guarding' : ''}${hitSeat === seatId ? ' is-hit' : ''}${attackSeat === seatId ? ' is-attacking' : ''}${taggedSeat === seatId ? ' is-tag-in' : ''}`}
                          style={pres ? ({ '--card-rarity': pres.color } as CSSProperties) : undefined}
                          data-healing={callout?.tone === 'heal'}
                          data-testid={`mp-fighter-${seatId}`}
                          aria-label={`${label}: ${fighter.name}, ${fighter.hp} su ${fighter.maxHp} HP`}
                        >
                          {ugoPhaseForCard !== 'normal' && (
                            <UgoHakariAura
                              phase={ugoPhaseForCard}
                              over={room.phase === 'finished'}
                              getTime={getBattleNowMs}
                            />
                          )}

                          {/* INTESTAZIONE GIOCATORE + PASSIVE (N) */}
                          <div className="mp-normal-owner-bar">
                            <span className="mp-seat-name">
                              <span className={`mp-dot ${pInfo?.connected ? 'is-online' : 'is-offline'}`} aria-hidden="true" />
                              <span>{pInfo?.name ?? label}</span>
                            </span>
                            <div className="mp-pill-row">
                              {fighterPassives.length > 0 && (
                                <button
                                  type="button"
                                  className="mp-passive-info-btn"
                                  onClick={() => setInspectedPassiveSeat(seatId)}
                                  data-testid={`mp-passive-btn-${seatId}`}
                                  aria-label={`Leggi le passive di ${fighter.name}`}
                                >
                                  Passive ({fighterPassives.length}) ⓘ
                                </button>
                              )}
                              {fighter.guarding && <span className="mp-pill is-guard">🛡️ Guardia</span>}
                              {pInfo?.autoMode && <span className="mp-pill">Auto</span>}
                              {isActive && <span className="mp-pill is-live">Turno</span>}
                            </div>
                          </div>

                          {/* CARTA COMBATTENTE IDENTICA A BATTLE.TSX */}
                          <div className="rs-michele-card-envelope mp-normal-card-envelope">
                            {fighter.form === 'ssj3' && <MicheleKiAura />}
                            {fighter.form === 'canine' && <CanineAura />}
                            <div className="rs-fighter-card mp-normal-card">
                              <div className="rs-fighter-portrait">
                                <SafeImg
                                  src={fighterPortrait(fighter)}
                                  alt={fighter.name}
                                  draggable={false}
                                />
                              </div>
                              {fighterCard && fighter.form !== 'canine' && <CardAura card={fighterCard} />}
                              <div className="rs-fighter-edition">
                                <Glyph name={role === 'ally' ? 'star' : 'sword'} size={14} />
                                <span>{pres ? pres.label : label}</span>
                              </div>
                              <div className="rs-fighter-copy">
                                <h2 className="mp-fighter-name">
                                  {fighter.name}
                                  {fighter.form === 'canine' && <small className="rs-canine-form">Rinforzi canini</small>}
                                  {fighter.form === 'ssj3' && <small className="rs-ssj3-form">Risveglio</small>}
                                  {fighter.form === 'domain' && <small className="rs-ssj3-form">Dominio</small>}
                                  {fighter.form === 'jackpot' && <small className="rs-ssj3-form">Jackpot</small>}
                                </h2>
                                <div className={`rs-combat-health${pct < 30 ? ' is-low' : ''}`}>
                                  <div>
                                    <span>HP</span>
                                    <span data-testid={`mp-hp-${seatId}`}>
                                      {fighter.hp} <small>/ {fighter.maxHp}</small>
                                    </span>
                                  </div>
                                  <div
                                    className="rs-combat-health-track"
                                    role="progressbar"
                                    aria-label={`Salute di ${fighter.name}`}
                                    aria-valuemin={0}
                                    aria-valuemax={fighter.maxHp}
                                    aria-valuenow={Math.max(0, fighter.hp)}
                                  >
                                    <span className="rs-hp-trail" style={{ width: `${pct}%` }} />
                                    <span className="rs-hp-current" style={{ width: `${pct}%` }} />
                                  </div>
                                </div>
                                {fighter.pips.length > 0 && (
                                  <div className="rs-passive-pips mp-card-pips" aria-label={`Stato passive di ${fighter.name}`}>
                                    {fighter.pips.map((pip, idx) => {
                                      const matched = fighterPassives[idx] ?? primaryPassive;
                                      return (
                                        <button
                                          key={pip.label}
                                          type="button"
                                          className="rs-passive-pip mp-card-pip-btn"
                                          data-state={pip.state}
                                          title={matched ? `${matched.name}: ${matched.effect}` : pip.label}
                                          onClick={() => setInspectedPassiveSeat(seatId)}
                                        >
                                          <i aria-hidden="true" />
                                          {pip.label}
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                              <span className="rs-hit-spark" aria-hidden="true" />
                            </div>
                          </div>

                          {/* POPUP DANNO / CRITICO / CURA IDENTICO AL COMBATTIMENTO NORMALE */}
                          {callout && (
                            <div
                              className={`rs-damage tone-${callout.tone === 'crit' ? 'crit' : callout.tone === 'heal' ? 'heal' : 'damage'}`}
                              aria-hidden="true"
                            >
                              <small>
                                {callout.tone === 'heal'
                                  ? 'Cura'
                                  : callout.tone === 'crit'
                                    ? 'Colpo potente'
                                    : 'Danno'}
                              </small>
                              {callout.text}
                            </div>
                          )}

                          {/* STATISTICHE + PASSIVA LIVE + AMICI IN PANCHINA */}
                          <dl className="rs-combat-stats mp-normal-stats" aria-label={`Statistiche di ${fighter.name}`}>
                            <div><dt>ATK</dt><dd>{fighter.attack}</dd></div>
                            <div><dt>DEF</dt><dd>{fighter.defense}</dd></div>
                            <div><dt>SPD</dt><dd>{fighter.speed}</dd></div>
                            <div><dt>CRIT</dt><dd>{Math.round(fighter.critChance * 100)}%</dd></div>
                          </dl>

                          {primaryPassive && (
                            <button
                              type="button"
                              className="mp-passive-spotlight mp-normal-spotlight"
                              onClick={() => setInspectedPassiveSeat(seatId)}
                              title="Tocca per leggere tutte le passive"
                            >
                              <strong>{primaryPassive.name}:</strong>{' '}
                              <span>
                                <PassiveText text={primaryPassive.effect} />
                              </span>
                            </button>
                          )}

                          <div className="mp-bench-row mp-normal-bench">
                            <span className="mp-bench-title">Amici:</span>
                            {(fighter.benchDetails ?? []).length > 0 ? (
                              fighter.benchDetails.map((b, idx) => {
                                const amicoLabel = `Amico ${idx + 2}`;
                                return canSwitchNow ? (
                                  <button
                                    key={`${b.name}-${b.benchIndex}`}
                                    type="button"
                                    className="mp-bench-chip is-switchable"
                                    onClick={() => void triggerSwitchFighter(b.benchIndex)}
                                    data-testid={`mp-switch-btn-${b.benchIndex}`}
                                    aria-label={`Cambia con ${amicoLabel}: ${b.name} (${b.hp}/${b.maxHp} HP)`}
                                  >
                                    <SafeImg src={imageUrl(b.name)} alt="" draggable={false} />
                                    <span className="mp-bench-chip-name">
                                      <b>{amicoLabel}</b> {b.name}
                                    </span>
                                    <span className="mp-bench-chip-hp">{b.hp} HP</span>
                                    <span className="mp-bench-switch-tag">⇄</span>
                                  </button>
                                ) : (
                                  <span key={`${b.name}-${b.benchIndex}`} className="mp-bench-chip">
                                    <SafeImg src={imageUrl(b.name)} alt="" draggable={false} />
                                    <span className="mp-bench-chip-name">
                                      <b>{amicoLabel}</b> {b.name}
                                    </span>
                                    <span className="mp-bench-chip-hp">{b.hp} HP</span>
                                  </span>
                                );
                              })
                            ) : (
                              <span className="mp-muted">Nessun altro Amico</span>
                            )}
                          </div>
                        </article>
                      );

                      if (colIdx === 0) {
                        return [
                          articleEl,
                          <div key="duel-center" className="rs-duel-center mp-duel-center" aria-hidden="true">
                            <span className="rs-duel-orbit" />
                            <span className="rs-duel-seal">
                              <Glyph name="sword" size={36} />
                            </span>
                          </div>,
                        ];
                      }
                      return [articleEl];
                    })}
                  </div>
                ) : (
                  /* MODALITÀ SPRITE 2D GODOT ATTIVA: HUD COMPATTO E LEGGIBILE SOTTO L'ARENA */
                  <div className="mp-arena-grid is-compact-hud">
                    {([
                      { seatId: leftSeat, fighter: leftFighter, label: 'Tu', role: 'ally' },
                      { seatId: rightSeat, fighter: rightFighter, label: 'Avversario', role: 'enemy' },
                    ] as const).map(({ seatId, fighter, label, role }) => {
                      const pInfo = room.players[seatId];
                      const fighterCard = findCard(fighter.name);
                      const fighterPassives = characterPassives(fighter.name);
                      const pres = fighterCard ? rarityPresentation(fighterCard) : null;
                      const isActive = room.phase === 'playing' && room.match!.activeSeat === seatId;
                      const isAllyCard = seatId === leftSeat;
                      const canSwitchNow = isAllyCard && isMyTurn && room.phase === 'playing';
                      const tone = hpTone(fighter.hp, fighter.maxHp);
                      const pct =
                        fighter.maxHp > 0 ? Math.max(0, Math.min(100, (fighter.hp / fighter.maxHp) * 100)) : 0;
                      const callout = callouts[seatId];
                      const primaryPassive = fighterPassives[0];

                      return (
                        <article
                          key={seatId}
                          className={`mp-fighter-card is-${role}${isActive ? ' is-active-turn' : ''}${fighter.guarding ? ' is-guarding' : ''}${hitSeat === seatId ? ' is-hit' : ''}${attackSeat === seatId ? ' is-attacking' : ''}${taggedSeat === seatId ? ' is-tag-in' : ''}`}
                          style={pres ? ({ '--card-rarity': pres.color } as CSSProperties) : undefined}
                          data-testid={`mp-fighter-${seatId}`}
                          aria-label={`${label}: ${fighter.name}, ${fighter.hp} su ${fighter.maxHp} HP`}
                        >
                          {fighter.form === 'ssj3' && <MicheleKiAura />}
                          {fighter.form === 'canine' && <CanineAura />}
                          {callout && (
                            <span
                              className={`mp-callout-pop${callout.tone === 'heal' ? ' is-heal' : ''}${callout.tone === 'crit' ? ' is-crit' : ''}`}
                            >
                              {callout.text}
                            </span>
                          )}

                          <div className="mp-seat-head">
                            <span className="mp-seat-name">
                              <span className={`mp-dot ${pInfo?.connected ? 'is-online' : 'is-offline'}`} aria-hidden="true" />
                              <span>{pInfo?.name ?? label}</span>
                            </span>
                            <div className="mp-pill-row">
                              {fighterPassives.length > 0 && (
                                <button
                                  type="button"
                                  className="mp-passive-info-btn"
                                  onClick={() => setInspectedPassiveSeat(seatId)}
                                  data-testid={`mp-passive-btn-${seatId}`}
                                  aria-label={`Leggi le passive di ${fighter.name}`}
                                >
                                  Passive ({fighterPassives.length}) ⓘ
                                </button>
                              )}
                              {fighter.guarding && <span className="mp-pill is-guard">🛡️ Guardia</span>}
                              {pInfo?.autoMode && <span className="mp-pill">Auto</span>}
                              {isActive && <span className="mp-pill is-live">Turno</span>}
                            </div>
                          </div>

                          <div className="mp-fighter-body">
                            <div className="mp-fighter-head">
                              <h3 className="mp-fighter-name">{fighter.name}</h3>
                              <div className="mp-hp-meta">
                                <span>HP</span>
                                <span data-testid={`mp-hp-${seatId}`}>
                                  {fighter.hp} / {fighter.maxHp}
                                </span>
                              </div>
                              <div
                                className="mp-hp-bar"
                                role="progressbar"
                                aria-valuenow={fighter.hp}
                                aria-valuemin={0}
                                aria-valuemax={fighter.maxHp}
                                aria-label={`Salute di ${fighter.name}`}
                              >
                                <div className="mp-hp-trail" style={{ width: `${pct}%` }} />
                                <div className={`mp-hp-fill is-${tone}`} style={{ width: `${pct}%` }} />
                              </div>
                              <div className="mp-stat-row">
                                <span>ATK <b>{fighter.attack}</b></span>
                                <span>DEF <b>{fighter.defense}</b></span>
                                <span>SPD <b>{fighter.speed}</b></span>
                                <span>CRIT <b>{Math.round(fighter.critChance * 100)}%</b></span>
                              </div>
                            </div>
                          </div>

                          {fighter.pips.length > 0 && (
                            <div className="mp-pips" aria-label={`Stato passive di ${fighter.name}`}>
                              {fighter.pips.map((pip, idx) => {
                                const matched = fighterPassives[idx] ?? primaryPassive;
                                return (
                                  <button
                                    key={pip.label}
                                    type="button"
                                    className={`mp-pip is-${pip.state}`}
                                    title={matched ? `${matched.name}: ${matched.effect}` : pip.label}
                                    onClick={() => setInspectedPassiveSeat(seatId)}
                                  >
                                    {pip.label}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {primaryPassive && (
                            <button
                              type="button"
                              className="mp-passive-spotlight"
                              onClick={() => setInspectedPassiveSeat(seatId)}
                              title="Tocca per leggere tutte le passive"
                            >
                              <strong>{primaryPassive.name}:</strong>{' '}
                              <span>
                                <PassiveText text={primaryPassive.effect} />
                              </span>
                            </button>
                          )}

                          <div className="mp-bench-row">
                            <span className="mp-bench-title">Amici pronti:</span>
                            {(fighter.benchDetails ?? []).length > 0 ? (
                              fighter.benchDetails.map((b, idx) => {
                                const amicoLabel = `Amico ${idx + 2}`;
                                return canSwitchNow ? (
                                  <button
                                    key={`${b.name}-${b.benchIndex}`}
                                    type="button"
                                    className="mp-bench-chip is-switchable"
                                    onClick={() => void triggerSwitchFighter(b.benchIndex)}
                                    data-testid={`mp-switch-btn-${b.benchIndex}`}
                                    aria-label={`Cambia con ${amicoLabel}: ${b.name} (${b.hp}/${b.maxHp} HP)`}
                                  >
                                    <SafeImg src={imageUrl(b.name)} alt="" draggable={false} />
                                    <span className="mp-bench-chip-name">
                                      <b>{amicoLabel}</b> {b.name}
                                    </span>
                                    <span className="mp-bench-chip-hp">{b.hp} HP</span>
                                    <span className="mp-bench-switch-tag">⇄</span>
                                  </button>
                                ) : (
                                  <span key={`${b.name}-${b.benchIndex}`} className="mp-bench-chip">
                                    <SafeImg src={imageUrl(b.name)} alt="" draggable={false} />
                                    <span className="mp-bench-chip-name">
                                      <b>{amicoLabel}</b> {b.name}
                                    </span>
                                    <span className="mp-bench-chip-hp">{b.hp} HP</span>
                                  </span>
                                );
                              })
                            ) : (
                              <span className="mp-muted">Nessun altro Amico</span>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {/* POPOVER RAPIDO CAMBIA AMICO (comodo col pollice su telefono verticale e desktop) */}
          {switchPickerOpen && room.phase === 'playing' && leftFighter.benchDetails.length > 0 && (
            <div
              className="mp-switch-picker"
              role="region"
              aria-label="Scegli l'Amico da mandare in campo"
              data-testid="mp-switch-picker"
            >
              <div className="mp-switch-picker-head">
                <strong>Scegli chi mandare in campo (consuma il turno)</strong>
                <button
                  type="button"
                  className="mp-btn mp-btn-sm"
                  onClick={() => setSwitchPickerOpen(false)}
                >
                  Chiudi
                </button>
              </div>
              <div className="mp-switch-picker-grid">
                {leftFighter.benchDetails.map((b, idx) => {
                  const bPassives = characterPassives(b.name);
                  const bPct = b.maxHp > 0 ? Math.round((b.hp / b.maxHp) * 100) : 0;
                  return (
                    <button
                      key={`${b.name}-${b.benchIndex}`}
                      type="button"
                      className="mp-switch-option"
                      disabled={!isMyTurn}
                      onClick={() => void triggerSwitchFighter(b.benchIndex)}
                      data-testid={`mp-switch-option-${b.benchIndex}`}
                    >
                      <SafeImg src={imageUrl(b.name)} alt={b.name} draggable={false} />
                      <div className="mp-switch-option-info">
                        <span className="mp-switch-option-role">Amico {idx + 2}</span>
                        <strong>{b.name}</strong>
                        <span className="mp-switch-option-hp">
                          HP {b.hp}/{b.maxHp} ({bPct}%)
                        </span>
                        {bPassives[0] && (
                          <span className="mp-switch-option-passive">{bPassives[0].name}</span>
                        )}
                      </div>
                      <span className="mp-switch-option-go">⇄ Entra</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* LATEST EVENT TICKER (1 riga compatta visibile anche su telefono verticale) */}
          {latestEvent && room.phase === 'playing' && (
            <div className="mp-latest-ticker" role="status" aria-live="polite">
              <span className="mp-ticker-turn">T{latestEvent.turn}</span>
              <span className="mp-ticker-text">{latestEvent.label}</span>
            </div>
          )}

          {/* STICKY THUMB-ZONE ACTION DOCK (4-MOSSE: ATTACCA + GUARDIA + SKILL FIRMA + ULTIMA + CAMBIA) */}
          {room.phase === 'playing' && (() => {
            const myGuardCooldown = leftFighter.guardCooldown ?? 0;
            const mySkillCooldown = leftFighter.skillCooldown ?? 0;
            const myEnergy = leftFighter.energy ?? 0;
            const mpKit = characterSkillKit(leftFighter.name);
            const canGuardMp = isMyTurn && canUseGuard(myGuardCooldown);
            const canSigMp = isMyTurn && mySkillCooldown <= 0;
            const canUltMp = isMyTurn && myEnergy >= 100;
            const mpCounterEst = computeGuardCounterDamage(leftFighter.attack, rightFighter.defense);
            const hasBench = leftFighter.benchDetails.length > 0;
            return (
            <div
              className={`mp-thumb-dock${isMyTurn ? ' is-my-turn' : ''}`}
              role="region"
              aria-label="Comandi combattimento"
            >
              <div className="mp-dock-primary-row">
                <button
                  type="button"
                  className={`mp-attack-cta${isMyTurn ? ' is-ready' : ''}`}
                  disabled={!isMyTurn}
                  onClick={() => void triggerAttack()}
                  data-testid="mp-attack-btn"
                >
                  <span className="mp-attack-cta-main">
                    <Glyph name="sword" size={20} />
                    <span>{isMyTurn ? 'ATTACCA' : 'ATTENDI'}</span>
                  </span>
                  <span className="mp-attack-cta-meta">
                    {isMyTurn && attackEstimate
                      ? `${attackEstimate.min}–${attackEstimate.max} · +25⚡`
                      : `${turnRemainingSec}s`}
                  </span>
                </button>

                <button
                  type="button"
                  className={`mp-guard-cta${canGuardMp ? ' is-ready' : ''}${myGuardCooldown > 0 ? ' is-cooldown' : ''}`}
                  disabled={!canGuardMp}
                  onClick={() => void triggerGuard()}
                  data-testid="mp-guard-btn"
                >
                  <span className="mp-guard-cta-main">
                    <span aria-hidden="true">🛡️</span>
                    <span>GUARDIA</span>
                    {myGuardCooldown > 0 && (
                      <span className="mp-guard-cd-badge" aria-hidden="true">{myGuardCooldown}</span>
                    )}
                  </span>
                  <span className="mp-guard-cta-meta">
                    {myGuardCooldown > 0 ? `CD ${myGuardCooldown}` : `−50% · +${mpCounterEst}`}
                  </span>
                </button>

                <button
                  type="button"
                  className={`mp-guard-cta${canSigMp ? ' is-ready' : ''}${mySkillCooldown > 0 ? ' is-cooldown' : ''}`}
                  disabled={!canSigMp}
                  onClick={() => void triggerActiveMove('signature_skill')}
                  data-testid="mp-skill-btn"
                  style={{ borderColor: mpKit.signature.accentColor }}
                >
                  <span className="mp-guard-cta-main">
                    <span aria-hidden="true">{mpKit.signature.icon}</span>
                    <span>{mpKit.signature.shortLabel}</span>
                    {mySkillCooldown > 0 && (
                      <span className="mp-guard-cd-badge" aria-hidden="true">{mySkillCooldown}</span>
                    )}
                  </span>
                  <span className="mp-guard-cta-meta">
                    {mySkillCooldown > 0 ? `CD ${mySkillCooldown}` : '+15⚡'}
                  </span>
                </button>

                <button
                  type="button"
                  className={`mp-attack-cta${canUltMp ? ' is-ready' : ''}`}
                  disabled={!canUltMp}
                  onClick={() => void triggerActiveMove('ultimate')}
                  data-testid="mp-ult-btn"
                  style={{ borderColor: mpKit.ultimate.accentColor }}
                >
                  <span className="mp-attack-cta-main">
                    <span aria-hidden="true">{mpKit.ultimate.icon}</span>
                    <span>{mpKit.ultimate.shortLabel}</span>
                  </span>
                  <span className="mp-attack-cta-meta">
                    {canUltMp ? 'ULTIMA!' : `${myEnergy}%⚡`}
                  </span>
                </button>

                {hasBench && (
                  <button
                    type="button"
                    className={`mp-switch-cta${isMyTurn ? ' is-ready' : ''}${switchPickerOpen ? ' is-open' : ''}`}
                    disabled={!isMyTurn}
                    onClick={() => setSwitchPickerOpen((v) => !v)}
                    aria-expanded={switchPickerOpen}
                    data-testid="mp-open-switch-btn"
                  >
                    <span className="mp-switch-cta-main">⇄</span>
                    <span className="mp-switch-cta-meta">{leftFighter.benchDetails.length}</span>
                  </button>
                )}
              </div>

              <div className="mp-dock-tools">
                <button
                  type="button"
                  className={`mp-btn mp-btn-sm mp-btn-toggle${myPlayer?.autoMode ? ' is-on' : ''}`}
                  aria-pressed={Boolean(myPlayer?.autoMode)}
                  onClick={() => void handleToggleAuto()}
                  data-testid="mp-auto-btn"
                >
                  Auto {myPlayer?.autoMode ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  className={`mp-btn mp-btn-sm mp-btn-toggle${speed === 2 ? ' is-on' : ''}`}
                  aria-pressed={speed === 2}
                  onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
                  data-testid="mp-speed-btn"
                >
                  ×{speed}
                </button>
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
                  className={`mp-btn mp-btn-sm mp-log-toggle-btn${logOpenMobile ? ' is-on' : ''}`}
                  aria-expanded={logOpenMobile}
                  onClick={() => setLogOpenMobile((v) => !v)}
                >
                  Log ({room.match.events.length})
                </button>
                {!confirmForfeit ? (
                  <button
                    type="button"
                    className="mp-btn mp-btn-sm mp-btn-danger"
                    onClick={() => setConfirmForfeit(true)}
                  >
                    Ritirati
                  </button>
                ) : (
                  <button
                    type="button"
                    className="mp-btn mp-btn-sm mp-btn-danger"
                    onClick={() => void handleForfeit()}
                    data-testid="mp-confirm-forfeit-btn"
                  >
                    Conferma
                  </button>
                )}
              </div>
            </div>
            );
          })()}

          {/* REGISTRO EVENTI (drawer pulito durante lo scontro su desktop e mobile; sempre aperto a fine scontro) */}
          {logOpenMobile && room.phase === 'playing' && (
            <div
              className="mp-log-backdrop"
              aria-hidden="true"
              onClick={() => setLogOpenMobile(false)}
            />
          )}
          <section
            className={`mp-log-card${logOpenMobile ? ' is-open-drawer' : ''}${room.phase === 'finished' ? ' is-finished-inline' : ''}`}
            aria-label="Registro eventi dello scontro"
          >
            <div className="mp-log-head">
              <strong>Registro scontro ({room.match.events.length} eventi)</strong>
              <div className="mp-pill-row">
                <span className="mp-muted">Deterministico · Seed {room.match.seed}</span>
                {room.phase === 'playing' && (
                  <button
                    type="button"
                    className="mp-btn mp-btn-sm"
                    onClick={() => setLogOpenMobile(false)}
                    aria-label="Chiudi registro scontro"
                  >
                    Chiudi
                  </button>
                )}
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

          {/* SCHEDA PASSIVE LIVE IN COMBATTIMENTO (per leggere in qualsiasi momento le passive tue o avversarie!) */}
          {inspectedPassiveSeat && (() => {
            const targetFighter = room.match!.fighters[inspectedPassiveSeat];
            const targetPlayer = room.players[inspectedPassiveSeat];
            const targetCard = findCard(targetFighter.name);
            const targetPassives = characterPassives(targetFighter.name);
            const targetPres = targetCard ? rarityPresentation(targetCard) : null;
            return (
              <div
                className="mp-qr-backdrop"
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
        </div>
      )}
    </div>
  );
}
