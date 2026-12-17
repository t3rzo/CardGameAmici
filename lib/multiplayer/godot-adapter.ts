import type { CombatEvent } from '../game/engine';
import {
  GODOT_ACTION_MS,
  type LiveAttackPassive,
  type LiveBattleInput,
  type LiveCue,
} from '../godot-battle';
import { MARCO_IRA_IMPACT_MS, MARCO_IRA_MS } from '../game/roster-passives';
import type { PassiveFeedbackEvent, PassiveFeedbackKind } from '@/components/PassiveCombatFeedback';
import type { PublicFighterView, RoomView, Seat } from './types';

function eventSideForViewer(
  actor: 'player' | 'enemy' | undefined,
  viewerSeat: Seat,
): 'player' | 'enemy' {
  const eventSeat: Seat = actor === 'enemy' ? 'p2' : 'p1';
  return eventSeat === viewerSeat ? 'player' : 'enemy';
}

export function classifyPassiveFeedbackKind(label: string): PassiveFeedbackKind {
  const low = label.toLowerCase();
  if (low.includes('fondatore')) return 'founder';
  if (low.includes('brezza')) return 'breeze';
  if (low.includes('compiti')) return 'tasks';
  if (low.includes('popolano')) return 'popolano';
  if (low.includes('rimpatriata')) return 'reunion';
  if (low.includes('sanguinamento')) return 'bleed';
  if (low.includes('rifless') || low.includes('contrattacco')) return 'counter';
  if (low.includes('evitati') || low.includes('scudo') || low.includes('protezion')) return 'ward';
  if (low.includes('regen') || low.includes('+')) return 'siphon';
  if (low.includes('atk') || low.includes('dominio') || low.includes('jackpot')) return 'growth';
  return 'surge';
}

/** Converte gli eventi freschi del server in cue animati Godot (mappando sempre il viewer sul lato sinistro). */
export function buildMultiplayerLiveCues(
  freshEvents: readonly CombatEvent[],
  viewerSeat: Seat,
  nowMs: number,
  nextId: () => number,
): { cues: LiveCue[]; passiveFeedback: PassiveFeedbackEvent | null; passiveEvents: PassiveFeedbackEvent[] } {
  const cues: LiveCue[] = [];
  let passiveFeedback: PassiveFeedbackEvent | null = null;
  const passiveEvents: PassiveFeedbackEvent[] = [];

  const hasIlTerzo = freshEvents.some((e) => e.type === 'passive-trigger' && e.label.includes('Il Terzo'));
  const hasCanineActive = freshEvents.some((e) => e.type === 'passive-trigger' && e.label.includes('Rinforzi canini'));

  for (const ev of freshEvents) {
    if (ev.type === 'attack' && ev.actor && ev.target) {
      const atkSide = eventSideForViewer(ev.actor, viewerSeat);
      const tgtSide = eventSideForViewer(ev.target, viewerSeat);
      let passive: LiveAttackPassive | undefined;
      if (atkSide === 'player' && hasIlTerzo) passive = 'michele-il-terzo';
      else if (atkSide === 'player' && hasCanineActive) passive = 'rinforzi-canini';
      cues.push({
        id: nextId(),
        kind: 'attack',
        at: nowMs,
        duration: GODOT_ACTION_MS,
        side: atkSide,
        ...(passive ? { passive } : {}),
      });
      cues.push({
        id: nextId(),
        kind: 'impact',
        at: nowMs + 40,
        duration: 600,
        side: tgtSide,
      });
    } else if (ev.type === 'passive-trigger') {
      const side = eventSideForViewer(ev.actor, viewerSeat);
      if (ev.label.includes('Fondatore')) {
        cues.push({ id: nextId(), kind: 'founder', at: nowMs + 40, duration: 900, side });
      } else if (ev.label.includes('Risveglio')) {
        cues.push({ id: nextId(), kind: 'transformation', at: nowMs + 140, duration: 2400, side });
      } else if (ev.label.includes('Rinforzi canini attivi')) {
        cues.push({ id: nextId(), kind: 'canine-entry', at: nowMs + 140, duration: 1800, side });
      } else if (ev.label.includes('Ira del Murcia')) {
        const tgtSide: 'player' | 'enemy' = side === 'player' ? 'enemy' : 'player';
        const iraStart = nowMs + 600;
        cues.push({ id: nextId(), kind: 'marco-ira', at: iraStart, duration: MARCO_IRA_MS, side });
        cues.push({ id: nextId(), kind: 'impact', at: iraStart + MARCO_IRA_IMPACT_MS, duration: 600, side: tgtSide });
      }
      const nextEv: PassiveFeedbackEvent = {
        id: nextId(),
        kind: classifyPassiveFeedbackKind(ev.label),
        label: ev.label,
      };
      passiveFeedback = nextEv;
      passiveEvents.push(nextEv);
    } else if (ev.type === 'guard') {
      const side = eventSideForViewer(ev.actor, viewerSeat);
      cues.push({ id: nextId(), kind: 'guard', at: nowMs, duration: 900, side });
      const nextEv: PassiveFeedbackEvent = {
        id: nextId(),
        kind: 'ward',
        label: ev.label,
      };
      passiveFeedback = nextEv;
      passiveEvents.push(nextEv);
    } else if (ev.type === 'counter') {
      const side = eventSideForViewer(ev.actor, viewerSeat);
      const tgtSide = eventSideForViewer(ev.target, viewerSeat);
      cues.push({ id: nextId(), kind: 'counter', at: nowMs + 160, duration: 750, side });
      cues.push({ id: nextId(), kind: 'impact', at: nowMs + 220, duration: 600, side: tgtSide });
      const nextEv: PassiveFeedbackEvent = {
        id: nextId(),
        kind: 'counter',
        label: ev.label,
      };
      passiveFeedback = nextEv;
      passiveEvents.push(nextEv);
    } else if (ev.type === 'telegraph') {
      const side = eventSideForViewer(ev.actor, viewerSeat);
      cues.push({ id: nextId(), kind: 'telegraph', at: nowMs, duration: 900, side });
    } else if (ev.type === 'status-tick') {
      const nextEv: PassiveFeedbackEvent = {
        id: nextId(),
        kind: classifyPassiveFeedbackKind(ev.label),
        label: ev.label,
      };
      passiveFeedback = nextEv;
      passiveEvents.push(nextEv);
    }
  }

  return { cues, passiveFeedback, passiveEvents };
}

function toGodotForm(f: PublicFighterView): 'base' | 'ssj3' | 'rage' {
  if (f.form === 'ssj3') return 'ssj3';
  if (f.form === 'rage') return 'rage';
  return 'base';
}

function toGodotPhase(f: PublicFighterView): 'normal' | 'domain' | 'jackpot' | 'rest' {
  if (f.form === 'jackpot') return 'jackpot';
  if (f.form === 'domain') return 'domain';
  return 'normal';
}

function extractLuck(f: PublicFighterView): number {
  const pip = f.pips.find((p) => p.label.startsWith('Fortuna '));
  if (!pip) return 0;
  const parsed = Number.parseInt(pip.label.replace(/[^\d]/g, ''), 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function buildMultiplayerLiveInput(params: {
  room: RoomView;
  viewerSeat: Seat;
  cues: readonly LiveCue[];
  paused: boolean;
}): LiveBattleInput | null {
  const { room, viewerSeat, cues, paused } = params;
  if (!room.match) return null;
  const oppSeat: Seat = viewerSeat === 'p1' ? 'p2' : 'p1';
  const left = room.match.fighters[viewerSeat];
  const right = room.match.fighters[oppSeat];
  const outcome: LiveBattleInput['outcome'] = !room.match.over
    ? ''
    : room.match.winnerSeat === viewerSeat
      ? 'victory'
      : 'defeat';

  return {
    playerForm: toGodotForm(left),
    enemyForm: toGodotForm(right),
    canineActive: left.form === 'canine',
    playerGuarding: left.guarding,
    enemyGuarding: right.guarding,
    enemyTelegraph: false,
    scene: { zoneId: room.settings.zoneId, isBoss: false },
    player: {
      name: left.name,
      hp: left.hp,
      maxHp: left.maxHp,
      attack: left.attack,
      defense: left.defense,
      speed: left.speed,
    },
    enemy: {
      name: right.name,
      hp: right.hp,
      maxHp: right.maxHp,
      attack: right.attack,
      defense: right.defense,
      speed: right.speed,
    },
    phase: toGodotPhase(left),
    turn: room.match.turn,
    luck: extractLuck(left),
    skill: { name: 'Attacco normale', cooldown: 0 },
    paused,
    outcome,
    cues,
  };
}
