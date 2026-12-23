'use client';

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { imageUrl } from '@/lib/assets';
import type { SkillCardCategory, SkillRankSpec } from '@/lib/data/character-skills';
import { ELEMENT_META } from '@/lib/data/elements';
import {
  ASSIST_GAUGE_MAX,
  MAX_ULT_ORBS,
  canCardsMerge,
  type EnrichedHandCard,
  type PublicCardCombatView,
} from '@/lib/game/card-combat';
import { SkillCardIcon } from './combat/SkillCardIcon';
import { ElementSigil } from './redesign/ElementSigil';
import SafeImg from './SafeImg';

export interface BattleCardTrayProps {
  view: PublicCardCombatView;
  disabled?: boolean;
  recentlyMergedIds?: ReadonlySet<string>;
  onQueueCard: (cardId: string) => void;
  onUnqueueAt: (queueIndex: number) => void;
  onMergeCards: (sourceCardId: string, targetCardId: string) => void;
  onExecute: () => void;
  onTagAssist: (benchIndex?: number) => void;
  hasBench?: boolean;
  benchCount?: number;
  switchPickerOpen?: boolean;
  onToggleSwitchPicker?: () => void;
  testIdPrefix?: string;
}

const CATEGORY_LABELS: Readonly<Record<SkillCardCategory, string>> = {
  attack: 'ATTACCO',
  stance: 'STANCE',
  defense: 'DIFESA',
  support: 'SUPPORTO',
  signature: 'FIRMA',
  ultimate: 'ULTIMA',
};

function conciseEffectChip(spec: SkillRankSpec, isUltimate: boolean): string {
  const parts: string[] = [];
  if (spec.damageMult > 0) {
    const pct = Math.round(spec.damageMult * 100);
    parts.push(`${pct}%${spec.hits && spec.hits > 1 ? `×${spec.hits}` : ''} ATT`);
  }
  if (spec.postureBreak > 0) {
    parts.push(`EQ ${spec.postureBreak}`);
  }
  if (spec.shieldPctMaxHp && spec.shieldPctMaxHp > 0) {
    parts.push(`Scudo ${Math.round(spec.shieldPctMaxHp * 100)}%`);
  }
  if (spec.healPctMaxHp && spec.healPctMaxHp > 0) {
    parts.push(`+${Math.round(spec.healPctMaxHp * 100)}% HP`);
  }
  if (spec.counterPct && spec.counterPct > 0) {
    parts.push(`Contr. ${Math.round(spec.counterPct * 100)}%`);
  }
  if (spec.atkBuffPct && spec.atkBuffPct > 0 && parts.length < 2) {
    parts.push(`+${Math.round(spec.atkBuffPct * 100)}% ATK`);
  }
  if (spec.ultOrbGain && spec.ultOrbGain > 0 && parts.length < 2) {
    parts.push(`+${spec.ultOrbGain} Sfera`);
  }
  if (spec.cardRankUp && spec.cardRankUp > 0 && parts.length < 2) {
    parts.push(`Rango +${spec.cardRankUp}`);
  }
  if (parts.length === 0) {
    return isUltimate ? 'FINAL ATT.!' : spec.summary.slice(0, 22);
  }
  return parts.slice(0, 2).join(' · ');
}

function rankLabel(rank: 1 | 2 | 3, isUltimate: boolean): string {
  if (isUltimate) return 'ULTIMA';
  if (rank === 3) return '★★★';
  if (rank === 2) return '★★';
  return '★';
}

function cardsCanDirectlyMerge(a: EnrichedHandCard | undefined, b: EnrichedHandCard | undefined): boolean {
  if (!a || !b) return false;
  if (a.queuedIndex !== null || b.queuedIndex !== null) return false;
  return canCardsMerge(a.instance, b.instance);
}

/**
 * Registro opt-in delle illustrazioni custom per le carte abilità (`/assets/skill-cards/<slug>/<slot>.webp`).
 * Aggiungi qui un percorso quando depositi l'immagine in `public/assets/skill-cards/...` per evitare 404 finché manca il file.
 */
export const AVAILABLE_SKILL_CARD_ART: ReadonlySet<string> = new Set<string>([]);

function SkillCardArt({
  card,
  accentColor,
}: {
  card: EnrichedHandCard;
  accentColor: string;
}) {
  const [customArtFailed, setCustomArtFailed] = useState(false);
  const hasRegisteredArt =
    Boolean(card.definition.artPath) && AVAILABLE_SKILL_CARD_ART.has(card.definition.artPath);

  if (hasRegisteredArt && !customArtFailed) {
    return (
      <div className="cc-card-art" data-art-path={card.definition.artPath}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={card.definition.artPath}
          alt=""
          className="cc-card-art-img"
          draggable={false}
          onError={() => setCustomArtFailed(true)}
        />
        <span className="cc-card-art-cat-pill">{CATEGORY_LABELS[card.definition.category]}</span>
      </div>
    );
  }

  return (
    <div
      className={`cc-card-art cc-card-art-emblem-stage is-cat-${card.definition.category}`}
      data-art-path={card.definition.artPath}
      style={{ ['--art-accent' as string]: accentColor } as CSSProperties}
    >
      <div className="cc-card-art-rays" aria-hidden="true" />
      <SkillCardIcon
        archetype={card.definition.animationArchetype}
        category={card.definition.category}
        element={card.element}
        rank={card.instance.rank}
        isUltimate={card.instance.isUltimate}
      />
      <span className="cc-card-art-cat-pill">{CATEGORY_LABELS[card.definition.category]}</span>
    </div>
  );
}

interface TouchDragState {
  sourceCardId: string;
  startX: number;
  startY: number;
  x: number;
  y: number;
  active: boolean;
  hoverCardId: string | null;
}

export default function BattleCardTray({
  view,
  disabled = false,
  recentlyMergedIds,
  onQueueCard,
  onUnqueueAt,
  onMergeCards,
  onExecute,
  onTagAssist,
  hasBench = false,
  benchCount = 0,
  switchPickerOpen = false,
  onToggleSwitchPicker,
  testIdPrefix = 'cc',
}: BattleCardTrayProps) {
  const [dragSourceId, setDragSourceId] = useState<string | null>(null);
  const [dragOverCardId, setDragOverCardId] = useState<string | null>(null);
  const [touchDrag, setTouchDrag] = useState<TouchDragState | null>(null);
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null);
  const [localMergedMap, setLocalMergedMap] = useState<Record<string, 2 | 3>>({});
  const suppressNextClickRef = useRef(false);

  // FLIP animation tracking: smoothly glide cards whenever hand shifts or fuses!
  const cardWrapRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const prevPositionsRef = useRef<Map<string, { left: number; rank: number }>>(new Map());
  const handOrderSignature = view.hand.map((c) => `${c.instance.id}:${c.instance.rank}`).join('|');

  useLayoutEffect(() => {
    const prevMap = prevPositionsRef.current;
    const nextMap = new Map<string, { left: number; rank: number }>();
    const newlyUpgraded: Record<string, 2 | 3> = {};

    for (const card of view.hand) {
      const el = cardWrapRefs.current.get(card.instance.id);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      nextMap.set(card.instance.id, { left: rect.left, rank: card.instance.rank });

      const prev = prevMap.get(card.instance.id);
      if (prev) {
        const dx = prev.left - rect.left;
        if (Math.abs(dx) > 3 && typeof el.animate === 'function') {
          el.animate(
            [
              { transform: `translate3d(${dx}px, -4px, 0) scale(1.03)` },
              { transform: 'translate3d(0, 0, 0) scale(1)' },
            ],
            {
              duration: 280,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            },
          );
        }
        if (card.instance.rank > prev.rank && (card.instance.rank === 2 || card.instance.rank === 3)) {
          newlyUpgraded[card.instance.id] = card.instance.rank;
          if (typeof el.animate === 'function') {
            el.animate(
              [
                { transform: 'translate3d(0, 10px, 0) scale(0.76)' },
                { transform: 'translate3d(0, -18px, 0) scale(1.14)', offset: 0.48 },
                { transform: 'translate3d(0, 0, 0) scale(1)' },
              ],
              {
                duration: 520,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              },
            );
          }
        }
      } else if (prevMap.size > 0 && typeof el.animate === 'function') {
        const isMerged = Boolean(recentlyMergedIds?.has(card.instance.id));
        if (isMerged && (card.instance.rank === 2 || card.instance.rank === 3)) {
          newlyUpgraded[card.instance.id] = card.instance.rank;
        }
        el.animate(
          isMerged
            ? [
                { transform: 'translate3d(0, 12px, 0) scale(0.76)', opacity: 0.45 },
                { transform: 'translate3d(0, -16px, 0) scale(1.13)', opacity: 1, offset: 0.5 },
                { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1 },
              ]
            : [
                { transform: 'translate3d(0, 22px, 0) scale(0.92)', opacity: 0 },
                { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1 },
              ],
          {
            duration: isMerged ? 500 : 240,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          },
        );
      }
    }

    prevPositionsRef.current = nextMap;

    if (Object.keys(newlyUpgraded).length > 0) {
      setLocalMergedMap((cur) => ({ ...cur, ...newlyUpgraded }));
    }
  }, [handOrderSignature, recentlyMergedIds, view.hand]);

  useEffect(() => {
    const keys = Object.keys(localMergedMap);
    if (keys.length === 0) return;
    const t = window.setTimeout(() => setLocalMergedMap({}), 980);
    return () => window.clearTimeout(t);
  }, [localMergedMap]);

  const canInteract = !disabled && view.isMyTurn && !view.over;
  const completedActions = view.completedTurnActions ?? [];
  const actionsBudget = Math.max(3, view.actionBudget);
  const remainingSlots = Math.max(0, view.actionsRemaining - view.queue.length);
  const canTakeMoreActions = canInteract && remainingSlots > 0;
  const canExecute = canInteract && view.queue.length > 0;
  const allSlotsUsed = canInteract && completedActions.length + view.queue.length >= actionsBudget && view.queue.length > 0;

  const { mySide, comboPreview } = view;
  const livingBench = mySide.bench.filter((b) => b.hp > 0);
  const bestAssist = mySide.tagAssistPreview
    ? livingBench.find((b) => b.name === mySide.tagAssistPreview!.benchName) ?? livingBench[0] ?? null
    : livingBench[0] ?? null;

  const activeDragCardId = dragSourceId ?? (touchDrag?.active ? touchDrag.sourceCardId : null);
  const activeDragCard = activeDragCardId
    ? view.hand.find((c) => c.instance.id === activeDragCardId) ?? null
    : null;
  const activeHoverTargetId = dragOverCardId ?? (touchDrag?.active ? touchDrag.hoverCardId : null);

  function findFirstMergePartner(card: EnrichedHandCard): EnrichedHandCard | null {
    if (!canTakeMoreActions || card.queuedIndex !== null) return null;
    for (const other of view.hand) {
      if (cardsCanDirectlyMerge(card, other)) return other;
    }
    return null;
  }

  function handleCardClick(card: EnrichedHandCard) {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    if (!canInteract) return;

    // Clicking an already-queued card unqueues it cleanly
    if (card.queuedIndex !== null) {
      onUnqueueAt(card.queuedIndex);
      return;
    }

    if (!canTakeMoreActions) return;
    if (card.instance.isUltimate && mySide.ultOrbs < MAX_ULT_ORBS) return;
    onQueueCard(card.instance.id);
  }

  // Desktop Mouse HTML5 Drag-and-Drop (ONLY merges onto an identical same-rank card!)
  function handleDragStart(e: DragEvent, card: EnrichedHandCard) {
    if (!canTakeMoreActions || card.queuedIndex !== null || card.instance.isUltimate || card.instance.rank >= 3) {
      e.preventDefault();
      return;
    }
    setHoveredCardId(null);
    setDragSourceId(card.instance.id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', card.instance.id);
  }

  function handleDragOver(e: DragEvent, target: EnrichedHandCard) {
    if (!activeDragCard || activeDragCard.instance.id === target.instance.id) return;
    if (!cardsCanDirectlyMerge(activeDragCard, target)) {
      if (dragOverCardId === target.instance.id) setDragOverCardId(null);
      return;
    }
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverCardId !== target.instance.id) setDragOverCardId(target.instance.id);
  }

  function handleDrop(e: DragEvent, target: EnrichedHandCard) {
    e.preventDefault();
    const srcId = dragSourceId ?? e.dataTransfer.getData('text/plain');
    setDragSourceId(null);
    setDragOverCardId(null);
    if (!srcId || srcId === target.instance.id || !canTakeMoreActions) return;
    const srcCard = view.hand.find((c) => c.instance.id === srcId);
    if (!cardsCanDirectlyMerge(srcCard, target)) return;
    // Direct on-the-spot merge!
    onMergeCards(srcId, target.instance.id);
  }

  function handleDragEnd() {
    setDragSourceId(null);
    setDragOverCardId(null);
  }

  // Mobile Touch Pointer Drag-and-Drop (smooth ghost card + drop directly onto identical twin!)
  function handlePointerDown(e: ReactPointerEvent<HTMLButtonElement>, card: EnrichedHandCard) {
    if (e.pointerType !== 'touch') return;
    if (!canTakeMoreActions || card.queuedIndex !== null || card.instance.isUltimate || card.instance.rank >= 3) return;
    if (!findFirstMergePartner(card)) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }
    setTouchDrag({
      sourceCardId: card.instance.id,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      active: false,
      hoverCardId: null,
    });
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLButtonElement>) {
    if (e.pointerType !== 'touch' || !touchDrag) return;
    const dx = e.clientX - touchDrag.startX;
    const dy = e.clientY - touchDrag.startY;
    const isNowActive = touchDrag.active || Math.hypot(dx, dy) > 14;
    if (!isNowActive) return;

    let foundCardId: string | null = null;
    if (typeof document !== 'undefined' && typeof document.elementsFromPoint === 'function') {
      const els = document.elementsFromPoint(e.clientX, e.clientY);
      for (const el of els) {
        const cardBtn = el.closest('[data-card-id]') as HTMLElement | null;
        if (cardBtn && cardBtn.dataset.cardId && cardBtn.dataset.cardId !== touchDrag.sourceCardId) {
          foundCardId = cardBtn.dataset.cardId;
          break;
        }
      }
    }

    setTouchDrag((cur) =>
      cur
        ? {
            ...cur,
            x: e.clientX,
            y: e.clientY,
            active: true,
            hoverCardId: foundCardId,
          }
        : null,
    );
  }

  function handlePointerUp(e: ReactPointerEvent<HTMLButtonElement>) {
    if (e.pointerType !== 'touch' || !touchDrag) return;
    const current = touchDrag;
    setTouchDrag(null);
    if (!current.active) return;

    suppressNextClickRef.current = true;
    window.setTimeout(() => {
      suppressNextClickRef.current = false;
    }, 120);

    if (!current.hoverCardId || !canTakeMoreActions) return;
    const srcCard = view.hand.find((c) => c.instance.id === current.sourceCardId);
    const tgtCard = view.hand.find((c) => c.instance.id === current.hoverCardId);
    if (cardsCanDirectlyMerge(srcCard, tgtCard)) {
      onMergeCards(current.sourceCardId, current.hoverCardId);
    }
  }

  const hoveredCard =
    hoveredCardId && !activeDragCardId
      ? view.hand.find((c) => c.instance.id === hoveredCardId) ?? null
      : null;

  const hasAnyMergeablePair =
    canTakeMoreActions &&
    view.hand.some((c) => c.queuedIndex === null && findFirstMergePartner(c) !== null);

  return (
    <div
      className="cc-tray-shell"
      data-testid={`${testIdPrefix}-card-tray`}
      data-my-turn={view.isMyTurn}
    >
      {/* Floating Touch Drag Ghost */}
      {touchDrag?.active && activeDragCard && (
        <div
          className="cc-touch-drag-ghost"
          style={{ left: touchDrag.x, top: touchDrag.y }}
          aria-hidden="true"
        >
          <span className="cc-touch-ghost-stars">
            {rankLabel(activeDragCard.instance.rank, activeDragCard.instance.isUltimate)}
          </span>
          <strong>{activeDragCard.definition.shortLabel}</strong>
        </div>
      )}

      {/* CONTEXTUAL CARD DETAIL TOOLTIP (Desktop hover, zero layout shift) */}
      {hoveredCard && (
        <div className="cc-card-hover-tip" role="status" aria-live="polite">
          <ElementSigil element={hoveredCard.element} size="xs" />
          <span className="cc-hover-tip-elem" style={{ color: ELEMENT_META[hoveredCard.element].color }}>
            {ELEMENT_META[hoveredCard.element].label}
          </span>
          <strong>{hoveredCard.definition.name}</strong>
          <span className="cc-hover-tip-rank">
            {rankLabel(hoveredCard.instance.rank, hoveredCard.instance.isUltimate)}
          </span>
          <span className="cc-hover-tip-desc">{hoveredCard.rankSpec.summary}</span>
        </div>
      )}

      {/* 3-SLOT ACTION BAR + ULTIMATE ORBS + TAG-ASSIST + ESEGUI */}
      <div className="cc-command-bar">
        {/* 5 Glowing Ultimate Orbs */}
        <div
          className="cc-ult-orbs"
          aria-label={`Sfere Ultima ${mySide.ultOrbs} su ${MAX_ULT_ORBS}`}
          data-testid={`${testIdPrefix}-ult-orbs`}
        >
          <span className="cc-ult-orbs-label">Sfere</span>
          <div className="cc-orb-row">
            {Array.from({ length: MAX_ULT_ORBS }).map((_, i) => {
              const filled = i < mySide.ultOrbs;
              const isMax = mySide.ultOrbs >= MAX_ULT_ORBS;
              return (
                <span
                  key={i}
                  className={`cc-orb${filled ? ' is-filled' : ''}${filled && isMax ? ' is-max' : ''}`}
                />
              );
            })}
          </div>
        </div>

        {/* 3 Full Turn Action Slots: Completed Instant Merges (✓) + Queued Card Plays + Remaining Open Slots */}
        <div
          className="cc-queue-group"
          role="group"
          aria-label="3 Slot Azione del Turno"
          data-testid={`${testIdPrefix}-combo-queue`}
        >
          {Array.from({ length: actionsBudget }).map((_, slotIdx) => {
            const doneMerge = completedActions[slotIdx];
            const queueIdx = slotIdx - completedActions.length;
            const action = !doneMerge && queueIdx >= 0 ? view.queue[queueIdx] : undefined;
            const stepPreview = !doneMerge && queueIdx >= 0 ? comboPreview.steps[queueIdx] : undefined;
            const isUlt = Boolean(stepPreview?.card?.isUltimate);

            if (doneMerge) {
              return (
                <div key={slotIdx} className="cc-slot-unit">
                  {slotIdx > 0 && (
                    <span className="cc-chain-link is-active" aria-hidden="true">
                      ✦
                    </span>
                  )}
                  <div
                    className="cc-queue-slot is-done-merge"
                    title={`Fusione completata: ${doneMerge.cardName} ★${doneMerge.toRank} (+${doneMerge.orbGain} Sfera)`}
                    data-testid={`${testIdPrefix}-queue-slot-${slotIdx}`}
                    data-slot-state="done-merge"
                  >
                    <span className="cc-queue-done-check" aria-hidden="true">✓</span>
                    <span className="cc-queue-slot-text">
                      {rankLabel(doneMerge.toRank, false)} {doneMerge.shortLabel}
                    </span>
                    <span className="cc-queue-orb-tag">+1⚡</span>
                  </div>
                </div>
              );
            }

            const label = !action
              ? `Azione ${slotIdx + 1}`
              : action.type === 'play_card'
                ? `${rankLabel(stepPreview?.effectiveRank ?? 1, isUlt)} ${stepPreview?.definition?.shortLabel ?? 'Carta'}`
                : 'Fusione';

            return (
              <div key={slotIdx} className="cc-slot-unit">
                {slotIdx > 0 && (
                  <span
                    className={`cc-chain-link${stepPreview?.connectorActive ? ' is-active' : ''}`}
                    aria-hidden="true"
                  >
                    ⚡
                  </span>
                )}
                <button
                  type="button"
                  className={`cc-queue-slot${action ? ' is-filled' : ''}${isUlt ? ' is-ultimate' : ''}`}
                  disabled={!action || !canInteract}
                  onClick={() => action && onUnqueueAt(queueIdx)}
                  title={
                    action
                      ? 'Tocca per rimuovere questa azione dallo slot'
                      : `Slot ${slotIdx + 1}: tocca una carta per attaccare o trascina su una carta identica per fondere`
                  }
                  data-testid={`${testIdPrefix}-queue-slot-${slotIdx}`}
                  data-slot-state={action ? 'queued' : 'empty'}
                >
                  <span className="cc-queue-slot-text">{label}</span>
                  {action && <span className="cc-queue-undo" aria-hidden="true">×</span>}
                </button>
              </div>
            );
          })}

          {comboPreview.catenaLabel && (
            <span className="cc-chain-badge" data-testid={`${testIdPrefix}-catena-badge`}>
              {comboPreview.catenaLabel}
            </span>
          )}
          {comboPreview.willTriggerPostureBreak && (
            <span className="cc-posture-broken-badge" data-testid={`${testIdPrefix}-break-preview`}>
              ROTTO!
            </span>
          )}
        </div>

        {/* Right Tactical Actions: Merge Hint + ATTACCO LEGATO! + ESEGUI */}
        <div className="cc-bar-actions">
          {hasAnyMergeablePair && completedActions.length === 0 && view.queue.length === 0 && (
            <span className="cc-merge-tip-pill" title="Trascina una carta sopra la sua copia identica per fonderla subito (+1 Sfera)">
              ✦ Trascina su identica = Fondi
            </span>
          )}

          {bestAssist && (
            <button
              type="button"
              className={`cc-assist-btn${mySide.canTagAssist && canInteract ? ' is-ready' : ''}${mySide.tagAssistPreview?.isLinked ? ' is-bonded' : ''}`}
              disabled={!canInteract || !mySide.canTagAssist}
              onClick={() => onTagAssist(bestAssist.benchIndex)}
              title={
                mySide.tagAssistPreview?.isLinked
                  ? `ATTACCO LEGATO! con ${bestAssist.name} (${mySide.tagAssistPreview.bondName ?? 'Legame'} · +25% DMG, +1 Sfera)`
                  : `Assist gratuito con ${bestAssist.name} (${mySide.assistGauge}/${ASSIST_GAUGE_MAX})`
              }
              data-testid={`${testIdPrefix}-tag-assist-btn`}
            >
              <SafeImg
                src={imageUrl(bestAssist.name)}
                alt={bestAssist.name}
                className="cc-assist-avatar"
              />
              <span className="cc-assist-meta">
                <span>{mySide.tagAssistPreview?.isLinked ? 'LEGATO!' : 'ASSIST'}</span>
                <span className="cc-assist-pips" aria-hidden="true">
                  {Array.from({ length: ASSIST_GAUGE_MAX }).map((_, i) => (
                    <i
                      key={i}
                      className={`cc-assist-pip${i < mySide.assistGauge ? ' is-on' : ''}`}
                    />
                  ))}
                </span>
              </span>
            </button>
          )}

          <button
            type="button"
            className={`cc-execute-btn${allSlotsUsed ? ' is-ready' : ''}`}
            disabled={!canExecute}
            onClick={onExecute}
            data-testid={`${testIdPrefix}-execute-btn`}
          >
            ESEGUI{view.queue.length > 0 ? ` (${view.queue.length})` : ''}
          </button>
        </div>
      </div>

      {/* 6-CARD LARGE VERTICAL TACTILE HAND TRAY + BENCH SWITCH BUTTON */}
      <div className="cc-hand-row">
        <div
          className={`cc-hand-grid${activeDragCardId ? ' is-dragging-card' : ''}`}
          role="group"
          aria-label="Mano di carte abilità"
          data-testid={`${testIdPrefix}-hand-grid`}
        >
          {view.hand.map((card) => {
            const { instance, definition, rankSpec } = card;
            const elemMeta = ELEMENT_META[card.element];
            const isQueued = card.queuedIndex !== null;
            const isUltLocked = instance.isUltimate && mySide.ultOrbs < MAX_ULT_ORBS;
            const isDragSrc = activeDragCardId === instance.id;
            const canAcceptActiveDrag =
              Boolean(activeDragCard) &&
              activeDragCard!.instance.id !== instance.id &&
              cardsCanDirectlyMerge(activeDragCard!, card);
            const isNonMatchDuringDrag =
              Boolean(activeDragCard) &&
              activeDragCard!.instance.id !== instance.id &&
              !canAcceptActiveDrag;
            const isHoveredMergeTarget = canAcceptActiveDrag && activeHoverTargetId === instance.id;

            const twinPartner = findFirstMergePartner(card);
            const canDirectDrag =
              canTakeMoreActions &&
              !isQueued &&
              !instance.isUltimate &&
              instance.rank < 3 &&
              twinPartner !== null;

            const mergeCelebrationRank =
              localMergedMap[instance.id] ??
              (recentlyMergedIds?.has(instance.id) && (instance.rank === 2 || instance.rank === 3)
                ? instance.rank
                : null);
            const isJustMerged = Boolean(mergeCelebrationRank);
            const nextMergeRank = Math.min(3, instance.rank + 1) as 2 | 3;

            const cardClass = [
              'cc-skill-card',
              instance.isUltimate ? 'is-ultimate' : `is-rank-${instance.rank}`,
              isQueued ? 'is-queued' : '',
              twinPartner && !activeDragCardId ? 'is-has-twin' : '',
              isDragSrc ? 'is-drag-source' : '',
              canAcceptActiveDrag ? 'is-merge-target' : '',
              isHoveredMergeTarget ? 'is-merge-target-hot' : '',
              isNonMatchDuringDrag ? 'is-non-match-dim' : '',
              isJustMerged ? 'is-just-merged' : '',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <div
                key={instance.id}
                ref={(el) => {
                  if (el) cardWrapRefs.current.set(instance.id, el);
                  else cardWrapRefs.current.delete(instance.id);
                }}
                className={`cc-skill-card-wrap${isQueued ? ' is-elevated' : ''}${isJustMerged ? ' is-merging' : ''}${canAcceptActiveDrag ? ' is-merge-candidate' : ''}`}
              >
                {/* Live magnetic drop-here guide ONLY on identical same-rank twin while dragging! */}
                {canAcceptActiveDrag && (
                  <span
                    className={`cc-merge-guide-pill${isHoveredMergeTarget ? ' is-hot' : ''}`}
                    aria-hidden="true"
                  >
                    {rankLabel(nextMergeRank, false)} FONDI QUI! +1⚡
                  </span>
                )}

                {/* Dramatic Dual-Ring On-the-Spot Merge Fusion VFX */}
                {isJustMerged && mergeCelebrationRank && (
                  <div
                    className={`cc-merge-vfx-layer is-rank-${mergeCelebrationRank}`}
                    aria-hidden="true"
                    data-testid={`${testIdPrefix}-merge-vfx`}
                  >
                    <span className="cc-merge-flash" />
                    <span className="cc-merge-ring" />
                    <span className="cc-merge-ring cc-merge-ring-2" />
                    <span className="cc-merge-burst-label">
                      {mergeCelebrationRank === 3 ? '★★★ ORO! +1⚡' : '★★ FUSIONE! +1⚡'}
                    </span>
                  </div>
                )}

                {isQueued && (
                  <span
                    className="cc-card-queue-badge"
                    aria-label={`In slot azione ${completedActions.length + card.queuedIndex! + 1}`}
                  >
                    {completedActions.length + card.queuedIndex! + 1}
                  </span>
                )}

                <button
                  type="button"
                  className={cardClass}
                  style={
                    {
                      ['--card-accent' as string]: definition.accentColor,
                      ['--card-elem' as string]: elemMeta.color,
                    } as CSSProperties
                  }
                  disabled={!canInteract || (!isQueued && (!canTakeMoreActions || isUltLocked))}
                  draggable={canDirectDrag}
                  onDragStart={(e) => handleDragStart(e, card)}
                  onDragOver={(e) => handleDragOver(e, card)}
                  onDrop={(e) => handleDrop(e, card)}
                  onDragEnd={handleDragEnd}
                  onPointerDown={(e) => handlePointerDown(e, card)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={() => setTouchDrag(null)}
                  onMouseEnter={() => setHoveredCardId(instance.id)}
                  onMouseLeave={() => setHoveredCardId((cur) => (cur === instance.id ? null : cur))}
                  onFocus={() => setHoveredCardId(instance.id)}
                  onBlur={() => setHoveredCardId((cur) => (cur === instance.id ? null : cur))}
                  onClick={() => handleCardClick(card)}
                  data-testid={`${testIdPrefix}-hand-card-${card.handIndex}`}
                  data-card-id={instance.id}
                  data-card-slot={instance.slot}
                  data-card-rank={instance.rank}
                  data-card-name={definition.name}
                  data-card-element={card.element}
                  data-card-ultimate={instance.isUltimate ? 'true' : 'false'}
                  data-mergeable={twinPartner ? 'true' : 'false'}
                  title={`${definition.name} (${rankLabel(instance.rank, instance.isUltimate)} · ${elemMeta.label}) — ${rankSpec.summary}`}
                >
                  <span className="cc-card-foil-sweep" aria-hidden="true" />

                  {/* Top Crest: Bold Rank Stars + Element Badge (Sigil + Element Name) */}
                  <div className="cc-card-head">
                    <span className="cc-card-stars">
                      {rankLabel(instance.rank, instance.isUltimate)}
                    </span>
                    <span className="cc-card-elem-pill" title={`Essenza ${elemMeta.label}`}>
                      <ElementSigil element={card.element} size="xs" />
                      <span className="cc-card-elem-name">{elemMeta.label}</span>
                    </span>
                  </div>

                  {/* Center Large Vertical Skill Emblem Art Window */}
                  <SkillCardArt card={card} accentColor={elemMeta.color} />

                  {/* Bottom Engraved Plate: Clear Full Skill Name + Effect Chip */}
                  <div className="cc-card-foot">
                    <span className="cc-card-name">{definition.name}</span>
                    <span className="cc-card-chip">
                      {conciseEffectChip(rankSpec, instance.isUltimate)}
                    </span>
                  </div>
                </button>

                {/* Direct 1-Tap Twin Fuse Pill (ONLY when an identical same-rank twin exists!) */}
                {twinPartner && !activeDragCardId && !isJustMerged && (
                  <div className="cc-card-swap-bar">
                    <button
                      type="button"
                      className="cc-swap-chip is-merge-hint"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMergeCards(instance.id, twinPartner.instance.id);
                      }}
                      title={`Fondi subito ${definition.name} ★${instance.rank} + ★${instance.rank} → ★${nextMergeRank} (+1 Sfera Ultima, 1 azione)`}
                      data-testid={`${testIdPrefix}-quick-merge-${card.handIndex}`}
                    >
                      <span className="cc-swap-chip-full">✦ Fondi ★{nextMergeRank}</span>
                      <span className="cc-swap-chip-short" aria-hidden="true">✦★{nextMergeRank}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {hasBench && onToggleSwitchPicker && (
          <button
            type="button"
            className="rs-arcade-switch-btn"
            disabled={!canInteract}
            aria-expanded={switchPickerOpen}
            onClick={onToggleSwitchPicker}
            data-testid={`${testIdPrefix}-switch-btn`}
            title="Cambia Amico"
          >
            <strong>⇄</strong>
            <small>{benchCount}</small>
          </button>
        )}
      </div>
    </div>
  );
}
