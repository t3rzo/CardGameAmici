'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { CARDS, findCard, type Card } from '@/lib/data/cards';
import { characterPassives } from '@/lib/data/passives';
import { imageUrl } from '@/lib/assets';
import { getCardElement } from '@/lib/data/elements';
import { computeSquadSynergy } from '@/lib/game/team-bonds';
import { sfxConfirm, sfxError, sfxHover, sfxSwitch } from '@/lib/audio/global-sfx';
import { playerBattleStats } from '@/lib/game/battle';
import { ownedCards, type CollectionData } from '@/lib/game/collection';
import { projectedDropResult, removeSquadSlot } from '@/lib/game/battle-prep';
import { normalizePvpStats } from '@/lib/game/pvp-rules';
import { cardCost, DEFAULT_COST_CAP, SQUAD_MAX_SIZE, validateSquad } from '@/lib/game/squad';
import { passiveDensity, passiveVisualMeta } from '@/lib/passive-format';
import { rarityPresentation } from '@/lib/rarity-presentation';
import CharacterKitPreview from './CharacterKitPreview';
import PassiveText from './PassiveText';
import { CardAura } from './redesign/CardAura';
import { ElementSigil } from './redesign/ElementSigil';
import SafeImg from './SafeImg';
import './redesign/passives.css';
import './redesign/battle-prep.css';

export const GUEST_STARTER_SQUAD = ['Michele Castaldo', 'Antonio Marino', 'Marco Manna'] as const;

const ROLE_LABELS = ['★ Amico 1', 'Amico 2', 'Amico 3'] as const;

interface DragState {
  cardName: string;
  source: 'collection' | 'slot';
  sourceSlot: number | null;
  startX: number;
  startY: number;
  x: number;
  y: number;
  active: boolean;
  hoverSlot: number | null;
  hoverCollection: boolean;
}

export interface MultiplayerSquadBuilderProps {
  collection: CollectionData;
  squad: readonly string[];
  normalizeStats?: boolean;
  disabled?: boolean;
  onChangeSquad: (nextSquad: string[]) => void;
  serverError?: string | null;
}

export default function MultiplayerSquadBuilder({
  collection,
  squad,
  normalizeStats = true,
  disabled = false,
  onChangeSquad,
  serverError,
}: MultiplayerSquadBuilderProps) {
  const owned = ownedCards(collection).map((o) => o.card);
  const hasOwned = owned.length > 0;
  const [useGuestCatalog, setUseGuestCatalog] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<number>(0);
  const [snappedSlot, setSnappedSlot] = useState<number | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [inspectedName, setInspectedName] = useState<string>(squad[0] ?? owned[0]?.name ?? CARDS[0].name);
  const [kitModalOpen, setKitModalOpen] = useState(false);
  const [drag, setDrag] = useState<DragState | null>(null);

  const collectionDropRef = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dragRef = useRef<DragState | null>(null);
  dragRef.current = drag;

  const availableCards: readonly Card[] = hasOwned && !useGuestCatalog ? owned : CARDS;
  const check = validateSquad(squad, { costCap: DEFAULT_COST_CAP, maxSize: SQUAD_MAX_SIZE });
  const remainingBudget = Math.max(0, DEFAULT_COST_CAP - check.totalCost);
  const activeError = localError || serverError || (!check.ok && squad.length > 0 ? check.errors[0] : null);
  const squadSynergy = computeSquadSynergy(squad);

  function applyDrop(targetSlot: number, cardName: string) {
    if (disabled) return;
    setInspectedName(cardName);
    const projection = projectedDropResult(squad, targetSlot, cardName, {
      costCap: DEFAULT_COST_CAP,
      maxSize: SQUAD_MAX_SIZE,
    });
    if (!projection.ok) {
      sfxError();
      setLocalError(projection.error ?? `Budget ${DEFAULT_COST_CAP} superato.`);
      return;
    }
    sfxSwitch();
    setLocalError(null);
    setSnappedSlot(targetSlot);
    window.setTimeout(() => setSnappedSlot((cur) => (cur === targetSlot ? null : cur)), 280);
    onChangeSquad(projection.nextSquad);
    const nextOpen = projection.nextSquad.length < SQUAD_MAX_SIZE ? projection.nextSquad.length : targetSlot;
    setSelectedSlot(Math.min(SQUAD_MAX_SIZE - 1, nextOpen));
  }

  function handleCardTapOrClick(card: Card) {
    if (disabled) return;
    setInspectedName(card.name);
    const existingIndex = squad.indexOf(card.name);
    if (existingIndex !== -1) {
      if (existingIndex > 0) {
        setLocalError(null);
        onChangeSquad(removeSquadSlot(squad, existingIndex));
        setSelectedSlot(Math.min(SQUAD_MAX_SIZE - 1, existingIndex));
      } else {
        setSelectedSlot(0);
      }
      return;
    }
    const target =
      squad[selectedSlot] === undefined && squad.length < SQUAD_MAX_SIZE
        ? squad.length
        : selectedSlot;
    applyDrop(target, card.name);
  }

  function handleSlotRemove(slotIndex: number) {
    if (disabled) return;
    sfxHover();
    setLocalError(null);
    if (slotIndex === 0) {
      onChangeSquad(squad.slice(1));
      setSelectedSlot(0);
      return;
    }
    onChangeSquad(removeSquadSlot(squad, slotIndex));
    setSelectedSlot(slotIndex);
  }

  // Bidirectional Pointer Drag & Drop: Collection <-> Slots & Slot <-> Slot!
  useEffect(() => {
    if (!drag || disabled) return;

    function detectSlot(x: number, y: number): number | null {
      for (let i = 0; i < SQUAD_MAX_SIZE; i++) {
        const el = slotRefs.current[i];
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return i;
      }
      return null;
    }

    function detectCollection(x: number, y: number): boolean {
      const el = collectionDropRef.current;
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    }

    const onMove = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur) return;
      const dist = Math.hypot(e.clientX - cur.startX, e.clientY - cur.startY);
      const active = cur.active || dist >= 8;
      const hoverSlot = active ? detectSlot(e.clientX, e.clientY) : null;
      const hoverCollection = active && cur.source === 'slot' && hoverSlot === null ? detectCollection(e.clientX, e.clientY) : false;
      setDrag({ ...cur, x: e.clientX, y: e.clientY, active, hoverSlot, hoverCollection });
    };

    const onUp = (e: PointerEvent) => {
      const cur = dragRef.current;
      setDrag(null);
      if (!cur || !cur.active) return;
      const targetSlot = detectSlot(e.clientX, e.clientY);
      if (targetSlot !== null) {
        if (cur.source === 'slot' && cur.sourceSlot === targetSlot) return;
        applyDrop(targetSlot, cur.cardName);
        return;
      }
      if (cur.source === 'slot' && cur.sourceSlot !== null && detectCollection(e.clientX, e.clientY)) {
        handleSlotRemove(cur.sourceSlot);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  });

  const inspectedCard = findCard(inspectedName) ?? availableCards[0];
  const inspectedPassives = inspectedCard ? characterPassives(inspectedCard.name) : [];
  const inspectedDensity = passiveDensity(inspectedPassives.length);
  const inspectedCost = inspectedCard ? cardCost(inspectedCard) : 1;
  const inspectedInSquad = inspectedCard ? squad.includes(inspectedCard.name) : false;
  const inspectedStats = inspectedCard
    ? normalizeStats
      ? normalizePvpStats(inspectedCard)
      : playerBattleStats(inspectedCard)
    : null;
  const isDraggingFromSlot = Boolean(drag?.active && drag.source === 'slot');

  return (
    <section
      className="bp-panel bp-center-stage mp-warroom-builder bp-v2-mp-builder"
      aria-label="Composizione squadra multiplayer (Budget 10)"
    >
      <div className="bp-budget-row bp-v2-budget-bar">
        <h3 className="bp-panel-title" style={{ margin: 0 }}>
          <span>La tua Squadra · {squad.length}/{SQUAD_MAX_SIZE} carte</span>
        </h3>
        <div className="mp-budget-metrics">
          <div className="bp-budget-bar" aria-label={`Costo squadra ${check.totalCost} su ${DEFAULT_COST_CAP}`}>
            {Array.from({ length: DEFAULT_COST_CAP }).map((_, idx) => (
              <span
                key={idx}
                className={`bp-budget-pip${
                  idx < check.totalCost
                    ? check.totalCost > DEFAULT_COST_CAP
                      ? ' is-over'
                      : ' is-filled'
                    : ''
                }`}
              />
            ))}
          </div>
          <strong style={{ fontSize: 13 }} data-testid="mp-squad-cost" aria-live="polite">
            Costo {check.totalCost}/{DEFAULT_COST_CAP}
          </strong>
          <span className={`mp-budget-badge ${check.totalCost > DEFAULT_COST_CAP ? 'is-over' : 'is-ok'}`}>
            {check.totalCost > DEFAULT_COST_CAP ? 'Limite superato' : `${remainingBudget} rimasti`}
          </span>
        </div>
      </div>

      {!hasOwned && (
        <div className="mp-notice" role="status">
          <span>
            Il tuo salvataggio non ha ancora carte possedute. Puoi evocare nuovi Amici oppure usare la squadra ospite Budget 10 per duellare subito.
          </span>
          <div className="mp-pill-row">
            <button
              type="button"
              className="mp-btn mp-btn-primary mp-btn-sm"
              disabled={disabled}
              onClick={() => {
                setLocalError(null);
                onChangeSquad([...GUEST_STARTER_SQUAD]);
              }}
            >
              Usa squadra ospite (6/10)
            </button>
            <Link href="/summon" className="mp-btn mp-btn-sm">
              Vai a Evoca
            </Link>
          </div>
        </div>
      )}

      {hasOwned && owned.length < SQUAD_MAX_SIZE && (
        <div className="mp-notice" role="status">
          <span>
            Hai {owned.length} {owned.length === 1 ? 'carta posseduta' : 'carte possedute'} nel salvataggio: puoi duellare con 1–{owned.length} carte oppure attivare il catalogo ospite.
          </span>
          <div className="mp-pill-row">
            <button
              type="button"
              className="mp-btn mp-btn-sm"
              disabled={disabled}
              onClick={() => setUseGuestCatalog((v) => !v)}
            >
              {useGuestCatalog ? 'Torna alle mie carte' : 'Mostra catalogo ospite'}
            </button>
            <Link href="/summon" className="mp-btn mp-btn-sm">
              Evoca altri Amici
            </Link>
          </div>
        </div>
      )}

      {/* 3 BIG VERTICAL DRAGGABLE SQUAD SLOTS */}
      <div className="bp-squad-slots mp-warroom-slots bp-v2-squad-slots" role="group" aria-label="Squadra 3 Amici">
        {ROLE_LABELS.map((roleLabel, slotIdx) => {
          const memberName = squad[slotIdx];
          const memberCard = memberName ? findCard(memberName) : null;
          const isHover = drag?.active && drag.hoverSlot === slotIdx;
          const isBeingDragged = drag?.active && drag.source === 'slot' && drag.sourceSlot === slotIdx;
          const preview =
            isHover && drag && !(drag.source === 'slot' && drag.sourceSlot === slotIdx)
              ? projectedDropResult(squad, slotIdx, drag.cardName, {
                  costCap: DEFAULT_COST_CAP,
                  maxSize: SQUAD_MAX_SIZE,
                })
              : null;
          const pres = memberCard ? rarityPresentation(memberCard) : null;
          const elem = memberCard ? getCardElement(memberCard.name) : null;

          const slotClass = [
            'bp-slot',
            'mp-slot',
            'bp-v2-slot',
            slotIdx === 0 ? 'is-leader' : '',
            memberCard ? 'is-occupied' : 'is-empty',
            selectedSlot === slotIdx && !disabled ? 'is-selected' : '',
            isBeingDragged ? 'is-dragging-source' : '',
            preview ? (preview.ok ? 'is-drop-valid' : 'is-drop-invalid') : '',
            drag?.active && !isBeingDragged && !preview ? 'is-drop-guided' : '',
            snappedSlot === slotIdx ? 'is-snapped' : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <div
              key={roleLabel}
              ref={(el) => {
                slotRefs.current[slotIdx] = el;
              }}
              className={slotClass}
              data-squad-slot={slotIdx}
              data-slot-index={slotIdx}
              style={pres ? ({ '--card-rarity': pres.color } as CSSProperties) : undefined}
              onClick={() => {
                if (!disabled) setSelectedSlot(slotIdx);
                if (memberCard) setInspectedName(memberCard.name);
              }}
              onPointerDown={(e) => {
                if (disabled || !memberCard || e.button !== 0) return;
                if ((e.target as HTMLElement).closest('button')) return;
                e.preventDefault();
                setDrag({
                  cardName: memberCard.name,
                  source: 'slot',
                  sourceSlot: slotIdx,
                  startX: e.clientX,
                  startY: e.clientY,
                  x: e.clientX,
                  y: e.clientY,
                  active: false,
                  hoverSlot: null,
                  hoverCollection: false,
                });
              }}
            >
              <div className="bp-v2-slot-top">
                <span className="bp-slot-role">{roleLabel}</span>
                {memberCard && elem && (
                  <div className="bp-v2-slot-top-right">
                    <span className="bp-v2-cost-dot">{cardCost(memberCard)}</span>
                    <ElementSigil element={elem} size="xs" />
                    {!disabled && (
                      <button
                        type="button"
                        className="bp-v2-slot-x"
                        aria-label={`Rimuovi ${memberCard.name} da ${roleLabel}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSlotRemove(slotIdx);
                        }}
                      >
                        ×
                      </button>
                    )}
                  </div>
                )}
              </div>

              {memberCard && pres ? (
                <>
                  <div className="bp-v2-slot-art">
                    <SafeImg
                      src={imageUrl(memberCard.name)}
                      alt={memberCard.name}
                      draggable={false}
                      onDragStart={(e) => e.preventDefault()}
                    />
                    <CardAura card={memberCard} quiet />
                    <span className="bp-v2-rarity-strip" style={{ borderColor: pres.color, color: pres.color }}>
                      {pres.label}
                    </span>
                  </div>
                  <div className="bp-v2-slot-foot">
                    <span className="bp-slot-name">{memberCard.name}</span>
                  </div>
                </>
              ) : (
                <div className="bp-v2-slot-empty-body">
                  <span className="bp-v2-slot-plus">+</span>
                  <span className="bp-v2-slot-hint">Tocca o trascina</span>
                </div>
              )}

              {preview && (
                <span className={`bp-v2-drop-pill ${preview.ok ? 'is-ok' : 'is-bad'}`}>
                  {preview.ok ? (memberCard ? '⇄ Scambia' : '+ Assegna') : 'Budget pieno'}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {activeError && (
        <div className="bp-budget-alert" role="alert" data-testid="mp-squad-error">
          <span aria-hidden="true">⚠</span>
          <span>{activeError}</span>
        </div>
      )}

      {/* LIVE LEADER AURA & LEGAMI D'AMICIZIA SYNERGY STRIP */}
      {(squadSynergy.leaderAura || squadSynergy.activeBonds.length > 0) && (
        <div className="cc-prep-synergy-strip bp-v2-synergy" data-testid="mp-synergy-strip" aria-label="Aura Capitano e Legami d'Amicizia">
          {squadSynergy.leaderAura && (
            <span className="cc-prep-aura-pill" title={squadSynergy.leaderAura.summary}>
              <ElementSigil element={squadSynergy.leaderAura.element} size="xs" />
              <strong>Aura: {squadSynergy.leaderAura.name}</strong>
              <span>· {squadSynergy.leaderAura.shortTag}</span>
            </span>
          )}
          {squadSynergy.activeBonds.map((bond) => (
            <span key={bond.id} className="cc-prep-bond-pill" title={bond.summary}>
              <strong>Legame: {bond.name}</strong>
              <span>· {bond.shortTag}</span>
            </span>
          ))}
        </div>
      )}

      {/* VERTICAL COLLECTIBLE CARDS GRID WITH DRAG-BACK-TO-REMOVE */}
      <div
        ref={collectionDropRef}
        className={`bp-tray-section bp-v2-collection${isDraggingFromSlot ? ' is-remove-zone' : ''}${drag?.hoverCollection ? ' is-remove-hover' : ''}`}
      >
        <div className="bp-v2-collection-head">
          <span>
            {hasOwned && !useGuestCatalog
              ? `Carte raccolte (${availableCards.length})`
              : `Catalogo ospite (${availableCards.length})`}
          </span>
          <span className="bp-v2-drag-guide">
            {isDraggingFromSlot
              ? '↙ Rilascia qui per rimuovere'
              : 'Tocca o trascina · Trascina dagli slot qui per rimuovere'}
          </span>
        </div>

        {isDraggingFromSlot && (
          <div className={`bp-v2-remove-banner${drag?.hoverCollection ? ' is-hot' : ''}`} aria-live="polite">
            ↙ Rilascia qui per rimuovere <strong>{drag?.cardName}</strong> dalla squadra
          </div>
        )}

        <div className="bp-v2-card-grid rs-app-scroll-pane" role="list" aria-label="Carte disponibili per la squadra">
          {availableCards.map((card) => {
            const inSquadIdx = squad.indexOf(card.name);
            const inSquad = inSquadIdx !== -1;
            const inspected = inspectedCard?.name === card.name;
            const cost = cardCost(card);
            const targetSlot =
              squad[selectedSlot] === undefined && squad.length < SQUAD_MAX_SIZE
                ? squad.length
                : selectedSlot;
            const preview = !inSquad
              ? projectedDropResult(squad, targetSlot, card.name, {
                  costCap: DEFAULT_COST_CAP,
                  maxSize: SQUAD_MAX_SIZE,
                })
              : { ok: true };
            const overBudget = !inSquad && !preview.ok;
            const pres = rarityPresentation(card);
            const elem = getCardElement(card.name);

            return (
              <button
                key={card.name}
                type="button"
                role="listitem"
                disabled={disabled}
                className={`bp-v2-vcard${inspected ? ' is-inspected' : ''}${inSquad ? ' is-in-squad' : ''}${overBudget ? ' is-over-budget' : ''}`}
                data-card-name={card.name}
                data-card-cost={cost}
                aria-pressed={inSquad}
                aria-label={`${card.name}, rarità ${pres.label}, costo ${cost}${inSquad ? `, assegnato a Amico ${inSquadIdx + 1}` : ''}`}
                style={{ '--card-rarity': pres.color } as CSSProperties}
                draggable={false}
                onDragStart={(e) => e.preventDefault()}
                onPointerDown={(e) => {
                  if (disabled || e.button !== 0) return;
                  e.preventDefault();
                  setDrag({
                    cardName: card.name,
                    source: 'collection',
                    sourceSlot: null,
                    startX: e.clientX,
                    startY: e.clientY,
                    x: e.clientX,
                    y: e.clientY,
                    active: false,
                    hoverSlot: null,
                    hoverCollection: false,
                  });
                }}
                onMouseEnter={() => {
                  if (!drag?.active) setInspectedName(card.name);
                }}
                onFocus={() => setInspectedName(card.name)}
                onClick={() => handleCardTapOrClick(card)}
              >
                <div className="bp-v2-vcard-top">
                  <span className={`bp-v2-cost-dot${overBudget ? ' is-over' : ''}`}>{cost}</span>
                  <ElementSigil element={elem} size="xs" />
                </div>

                <div className="bp-v2-vcard-art">
                  <SafeImg
                    src={imageUrl(card.name)}
                    alt={card.name}
                    draggable={false}
                    onDragStart={(e) => e.preventDefault()}
                  />
                  <CardAura card={card} quiet />
                  {inSquad && <span className="bp-v2-squad-ribbon">AMICO {inSquadIdx + 1}</span>}
                </div>

                <div className="bp-v2-vcard-foot">
                  <span className="bp-v2-vcard-name">{card.name}</span>
                  <span className="bp-v2-vcard-rarity" style={{ color: pres.color }}>
                    {pres.label}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* QUICK INSPECTOR BAR + KIT/PASSIVE MODAL TRIGGER */}
      {inspectedCard && inspectedStats && (
        <div className="bp-quick-inspector" aria-label={`Dettagli ${inspectedCard.name}`}>
          <div className="bp-quick-inspector-main">
            <strong className="bp-quick-inspector-name">{inspectedCard.name}</strong>
            <span className="bp-inspector-meta" style={{ color: rarityPresentation(inspectedCard).color }}>
              {rarityPresentation(inspectedCard).label} · Costo {inspectedCost}
            </span>
            <div className="bp-quick-inspector-stats">
              <span>HP <b>{inspectedStats.health}</b></span>
              <span>ATK <b>{inspectedStats.attack}</b></span>
              <span>DEF <b>{inspectedStats.defense}</b></span>
              <span>SPD <b>{inspectedStats.speed}</b></span>
            </div>
          </div>

          <div className="bp-quick-inspector-actions">
            <button
              type="button"
              className="bp-inspect-kit-btn"
              data-action="open-kit-modal"
              onClick={() => {
                sfxConfirm();
                setKitModalOpen(true);
              }}
            >
              Kit &amp; Passive{inspectedPassives.length > 0 ? ` (${inspectedPassives.length})` : ''}
            </button>
            {!disabled && squad[0] !== inspectedCard.name && (
              <button
                type="button"
                className="bp-mini-btn"
                data-action="set-lead"
                onClick={() => applyDrop(0, inspectedCard.name)}
              >
                Amico 1
              </button>
            )}
            {!disabled && (
              <button
                type="button"
                className="bp-mini-btn"
                data-action="toggle-squad"
                disabled={!inspectedInSquad && squad.length >= SQUAD_MAX_SIZE}
                onClick={() => handleCardTapOrClick(inspectedCard)}
              >
                {inspectedInSquad ? 'Rimuovi' : '+ Aggiungi'}
              </button>
            )}
          </div>
        </div>
      )}

      {kitModalOpen && inspectedCard && (
        <div className="bp-modal-backdrop" onClick={() => setKitModalOpen(false)}>
          <div
            className="bp-kit-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Kit e Passive di ${inspectedCard.name}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bp-panel-title">
              <span>
                {inspectedCard.name} ·{' '}
                <small style={{ color: rarityPresentation(inspectedCard).color }}>
                  {rarityPresentation(inspectedCard).label}
                </small>
              </span>
              <button type="button" className="bp-mini-btn" onClick={() => setKitModalOpen(false)}>
                Chiudi
              </button>
            </div>
            <div className="bp-kit-modal-scroll rs-passive-scroll">
              <CharacterKitPreview cardName={inspectedCard.name} />
              {inspectedPassives.length > 0 && (
                <ul className="bp-inspector-passives" data-density={inspectedDensity} data-count={inspectedPassives.length}>
                  {inspectedPassives.map((p) => {
                    const pMeta = passiveVisualMeta(p);
                    return (
                      <li key={p.id} className="bp-inspector-passive" data-tone={pMeta.tone}>
                        <div className="bp-inspector-passive-head">
                          <strong className="bp-inspector-passive-name">{p.name}</strong>
                          <span className="bp-inspector-passive-cat">{pMeta.category}</span>
                        </div>
                        <p className="bp-inspector-passive-effect">
                          <PassiveText text={p.effect} />
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* FLOATING DRAG GHOST */}
      {drag?.active && (() => {
        const dragCard = findCard(drag.cardName);
        const dragColor = dragCard ? rarityPresentation(dragCard).color : '#f5ce87';
        return (
          <div
            className={`bp-drag-ghost bp-v2-drag-ghost${drag.hoverCollection ? ' is-removing' : ''}`}
            style={{ left: drag.x, top: drag.y, '--card-rarity': dragColor } as CSSProperties}
            aria-hidden="true"
          >
            <div className="bp-v2-drag-art">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imageUrl(drag.cardName)} alt="" />
              {dragCard && <span className="bp-v2-cost-dot">{cardCost(dragCard)}</span>}
            </div>
            <strong>{drag.hoverCollection ? '↙ Rimuovi' : drag.cardName}</strong>
          </div>
        );
      })()}
    </section>
  );
}
