import type { CombatEvent } from '../game/engine';
import type { CardCombatEvent } from '../game/card-combat';
import {
  GODOT_ACTION_MS,
  type GodotAnimationArchetype,
  type GodotCombatElement,
  type GodotMoveSlot,
  type LiveAttackPassive,
  type LiveBattleInput,
  type LiveCue,
} from '../godot-battle';
import { characterSkillKit } from '../data/character-skills';
import { MARCO_IRA_IMPACT_MS, MARCO_IRA_MS } from '../game/roster-passives';
import { resolveSpecialPresentation } from '../special-cutscenes';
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
  speed: 1 | 2 = 1,
  fighterNames?: Partial<Record<Seat, string>>,
): { cues: LiveCue[]; passiveFeedback: PassiveFeedbackEvent | null; passiveEvents: PassiveFeedbackEvent[] } {
  const cues: LiveCue[] = [];
  let passiveFeedback: PassiveFeedbackEvent | null = null;
  const passiveEvents: PassiveFeedbackEvent[] = [];

  const hasIlTerzo = freshEvents.some((e) => e.type === 'passive-trigger' && e.label.includes('Il Terzo'));
  const hasCanineActive = freshEvents.some((e) => e.type === 'passive-trigger' && e.label.includes('Rinforzi canini'));
  let cursor = nowMs;

  for (const ev of freshEvents) {
    if ((ev.type === 'skill' || ev.type === 'ultimate') && ev.actor) {
      const eventSeat: Seat = ev.actor === 'enemy' ? 'p2' : 'p1';
      const atkSide = eventSideForViewer(ev.actor, viewerSeat);
      const tgtSide: 'player' | 'enemy' = ev.target
        ? eventSideForViewer(ev.target, viewerSeat)
        : atkSide === 'player'
          ? 'enemy'
          : 'player';
      const tier = ev.type === 'ultimate' ? 'ultimate' : 'signature';
      const actorName = fighterNames?.[eventSeat] ?? '';
      const pres = resolveSpecialPresentation(actorName, tier);
      const kitMove = characterSkillKit(actorName)[tier];
      const introMs = speed === 2 ? pres.fastIntroMs : pres.introMs;
      const strikeMs = pres.strikeMs;
      const vfx = ev.vfx ?? kitMove.vfx;
      const accentColor = ev.accentColor ?? kitMove.accentColor;
      const moveName = ev.moveName ?? kitMove.name;
      const hits = ev.hits ?? kitMove.hits ?? 1;

      cues.push({
        id: nextId(),
        kind: ev.type === 'ultimate' ? 'ultimate' : 'skill',
        at: cursor,
        duration: introMs + strikeMs,
        side: atkSide,
        introMs,
        vfx,
        accentColor,
        moveName,
        hits,
        ...(typeof ev.amount === 'number' ? { amount: ev.amount } : {}),
        ...(typeof ev.critical === 'boolean' ? { critical: ev.critical } : {}),
        ...(ev.callout ? { callout: ev.callout } : {}),
      });
      cues.push({
        id: nextId(),
        kind: 'impact',
        at: cursor + introMs,
        duration: 600,
        side: tgtSide,
        vfx,
        accentColor,
        hits,
        ...(typeof ev.amount === 'number' ? { amount: ev.amount } : {}),
        ...(typeof ev.critical === 'boolean' ? { critical: ev.critical } : {}),
      });
      cursor += introMs;
    } else if (ev.type === 'attack' && ev.actor && ev.target) {
      const atkSide = eventSideForViewer(ev.actor, viewerSeat);
      const tgtSide = eventSideForViewer(ev.target, viewerSeat);
      let passive: LiveAttackPassive | undefined;
      if (atkSide === 'player' && hasIlTerzo) passive = 'michele-il-terzo';
      else if (atkSide === 'player' && hasCanineActive) passive = 'rinforzi-canini';
      cues.push({
        id: nextId(),
        kind: 'attack',
        at: cursor,
        duration: GODOT_ACTION_MS,
        side: atkSide,
        ...(passive ? { passive } : {}),
      });
      cues.push({
        id: nextId(),
        kind: 'impact',
        at: cursor + 40,
        duration: 600,
        side: tgtSide,
      });
    } else if (ev.type === 'passive-trigger') {
      const side = eventSideForViewer(ev.actor, viewerSeat);
      if (ev.label.includes('Fondatore')) {
        cues.push({ id: nextId(), kind: 'founder', at: cursor + 40, duration: 900, side });
      } else if (ev.label.includes('Risveglio')) {
        cues.push({ id: nextId(), kind: 'transformation', at: cursor + 140, duration: 2400, side });
      } else if (ev.label.includes('Rinforzi canini attivi')) {
        cues.push({ id: nextId(), kind: 'canine-entry', at: cursor + 140, duration: 1800, side });
      } else if (ev.label.includes('Ira del Murcia')) {
        const tgtSide: 'player' | 'enemy' = side === 'player' ? 'enemy' : 'player';
        const iraStart = cursor + 600;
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
      cues.push({ id: nextId(), kind: 'guard', at: cursor, duration: 900, side });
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
      cues.push({ id: nextId(), kind: 'counter', at: cursor + 160, duration: 750, side });
      cues.push({ id: nextId(), kind: 'impact', at: cursor + 220, duration: 600, side: tgtSide });
      const nextEv: PassiveFeedbackEvent = {
        id: nextId(),
        kind: 'counter',
        label: ev.label,
      };
      passiveFeedback = nextEv;
      passiveEvents.push(nextEv);
    } else if (ev.type === 'telegraph') {
      const side = eventSideForViewer(ev.actor, viewerSeat);
      cues.push({ id: nextId(), kind: 'telegraph', at: cursor, duration: 900, side });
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

/** Converte i CardCombatEvent freschi del server PvP in cue ricchi Milestone 2 per Godot VFX. */
export function buildMultiplayerCardCues(
  freshCardEvents: readonly CardCombatEvent[],
  viewerSeat: Seat,
  nowMs: number,
  nextId: () => number,
  speed: 1 | 2 = 1,
): LiveCue[] {
  const cues: LiveCue[] = [];
  let cursor = nowMs;

  for (const ev of freshCardEvents) {
    if (ev.type === 'card_play' && ev.actor) {
      const atkSide = eventSideForViewer(ev.actor, viewerSeat);
      const tgtSide: 'player' | 'enemy' = ev.target
        ? eventSideForViewer(ev.target, viewerSeat)
        : atkSide === 'player'
          ? 'enemy'
          : 'player';
      const isUlt = ev.slot === 'ultimate';
      const isRank3 = ev.rank === 3;
      const isDramatic = isUlt || isRank3;
      const introMs = isDramatic
        ? speed === 2
          ? isUlt ? 950 : 750
          : isUlt ? 1550 : 1200
        : 0;
      const strikeMs = isUlt ? 1650 : 1150;
      const cueKind: 'ultimate' | 'guard' | 'attack' | 'skill' = isUlt
        ? 'ultimate'
        : ev.category === 'defense' || ev.category === 'stance'
          ? 'guard'
          : (ev.damage ?? 0) > 0 && (ev.rank ?? 1) === 1
            ? 'attack'
            : 'skill';

      cues.push({
        id: nextId(),
        kind: cueKind,
        at: cursor,
        duration: introMs + strikeMs,
        side: atkSide,
        introMs: introMs > 0 ? introMs : undefined,
        cardCast: true,
        rank: ev.rank ?? 1,
        animationArchetype: ev.animationArchetype as GodotAnimationArchetype | undefined,
        godotMoveSlot: ev.godotMoveSlot as GodotMoveSlot | undefined,
        element: ev.element as GodotCombatElement | undefined,
        comboChainStep: ev.comboChainStep,
        postureBroken: ev.postureBroken,
        ultimateOverdrive: isUlt || isRank3,
        vfx: ev.vfx,
        accentColor: ev.accentColor,
        moveName: ev.cardName,
        hits: ev.hits ?? 1,
        amount: ev.damage,
        critical: ev.isCrit,
        callout: ev.callout,
      });

      if (ev.damage && ev.damage > 0) {
        cues.push({
          id: nextId(),
          kind: 'impact',
          at: cursor + introMs + 40,
          duration: 600,
          side: tgtSide,
          vfx: ev.vfx,
          accentColor: ev.accentColor,
          element: ev.element as GodotCombatElement | undefined,
          rank: ev.rank ?? 1,
          hits: ev.hits ?? 1,
          amount: ev.damage,
          critical: ev.isCrit,
        });
      }
      cursor += introMs + (speed === 2 ? 560 : 980);
    } else if (ev.type === 'posture_break' && ev.target) {
      const tgtSide = eventSideForViewer(ev.target, viewerSeat);
      cues.push({
        id: nextId(),
        kind: 'posture-break',
        at: cursor,
        duration: 1100,
        side: tgtSide,
        postureBroken: true,
        element: ev.element as GodotCombatElement | undefined,
        callout: 'ROTTO! +50% DMG',
      });
    } else if (ev.type === 'tag_assist' && ev.actor) {
      const atkSide = eventSideForViewer(ev.actor, viewerSeat);
      const tgtSide: 'player' | 'enemy' = atkSide === 'player' ? 'enemy' : 'player';
      cues.push({
        id: nextId(),
        kind: 'tag-assist',
        at: cursor,
        duration: 1200,
        side: atkSide,
        tagAssist: true,
        allyName: ev.allyName,
        bonded: ev.bonded,
        element: ev.element as GodotCombatElement | undefined,
        accentColor: ev.accentColor,
        amount: ev.damage,
        critical: ev.isCrit,
        callout: ev.callout,
      });
      if (ev.damage && ev.damage > 0) {
        cues.push({
          id: nextId(),
          kind: 'impact',
          at: cursor + 80,
          duration: 600,
          side: tgtSide,
          element: ev.element as GodotCombatElement | undefined,
          amount: ev.damage,
          critical: ev.isCrit,
        });
      }
    }
  }

  return cues;
}

function toGodotForm(f: PublicFighterView): 'base' | 'charging' | 'ssj3' | 'rage' {
  const form = f.form as string;
  if (form === 'charging') return 'charging';
  if (form === 'ssj3') return 'ssj3';
  if (form === 'rage') return 'rage';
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
  const leftKit = characterSkillKit(left.name);
  const leftPhase = toGodotPhase(left);
  const rightPhase = toGodotPhase(right);
  const effectivePhase = leftPhase !== 'normal' ? leftPhase : rightPhase;
  const outcome: LiveBattleInput['outcome'] = !room.match.over
    ? ''
    : room.match.winnerSeat === viewerSeat
      ? 'victory'
      : 'defeat';
  const enemyTelegraph = !room.match.over && right.energy >= 100 && !right.guarding;
  const cc = room.match.cardCombat;

  return {
    playerForm: toGodotForm(left),
    enemyForm: toGodotForm(right),
    canineActive: left.form === 'canine',
    playerGuarding: left.guarding || Boolean(cc?.mySide.stanceActive),
    enemyGuarding: right.guarding || Boolean(cc?.opponentSide.stanceActive),
    playerPostureBroken: Boolean(cc && cc.mySide.staggeredTurns > 0),
    enemyPostureBroken: Boolean(cc && cc.opponentSide.staggeredTurns > 0),
    playerStanceActive: Boolean(cc?.mySide.stanceActive),
    enemyStanceActive: Boolean(cc?.opponentSide.stanceActive),
    enemyTelegraph,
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
    phase: effectivePhase,
    turn: room.match.turn,
    luck: leftPhase !== 'normal' ? extractLuck(left) : extractLuck(right),
    skill: { name: leftKit.signature.name, cooldown: left.skillCooldown },
    paused,
    outcome,
    cues,
  };
}
