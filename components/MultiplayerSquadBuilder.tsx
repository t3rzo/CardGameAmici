'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { CARDS, findCard, type Card } from '@/lib/data/cards';
import { characterPassives } from '@/lib/data/passives';
import { imageUrl } from '@/lib/assets';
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
import SafeImg from './SafeImg';
import './redesign/passives.css';
import './redesign/battle-prep.css';

export const GUEST_STARTER_SQUAD = ['Michele Castaldo', 'Antonio Marino', 'Marco Manna'] as const;

const ROLE_LABELS = ['Amico 1', 'Amico 2', 'Amico 3'] as const;

interface DragState {
  cardName: string;
  startX: number;
  startY: number;
  x: number;
  y: number;
  active: boolean;
  hoverSlot: number | null;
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

  const trayRef = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dragRef = useRef<DragState | null>(null);
  dragRef.current = drag;

  const availableCards: readonly Card[] = hasOwned && !useGuestCatalog ? owned : CARDS;
  const check = validateSquad(squad, { costCap: DEFAULT_COST_CAP, maxSize: SQUAD_MAX_SIZE });
  const remainingBudget = Math.max(0, DEFAULT_COST_CAP - check.totalCost);
  const activeError = localError || serverError || (!check.ok && squad.length > 0 ? check.errors[0] : null);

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
    window.setTimeout(() => setSnappedSlot((cur) => (cur === targetSlot ? null : cur)), 240);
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

  // Pointer drag-and-drop identico alla War-Room BattleScouting (mouse + touch)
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

    const onMove = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur) return;
      const dist = Math.hypot(e.clientX - cur.startX, e.clientY - cur.startY);
      const active = cur.active || dist >= 8;
      const hoverSlot = active ? detectSlot(e.clientX, e.clientY) : null;
      setDrag({ ...cur, x: e.clientX, y: e.clientY, active, hoverSlot });
    };

    const onUp = (e: PointerEvent) => {
      const cur = dragRef.current;
      setDrag(null);
      if (!cur) return;
      if (!cur.active) return;
      const targetSlot = detectSlot(e.clientX, e.clientY);
      if (targetSlot !== null) {
        applyDrop(targetSlot, cur.cardName);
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

  return (
    <section
      className="bp-panel bp-center-stage mp-warroom-builder"
      aria-label="Composizione squadra multiplayer (Budget 10)"
    >
      <div className="bp-budget-row">
        <h3 className="bp-panel-title" style={{ margin: 0 }}>
          <span>La tua Squadra · {squad.length}/{SQUAD_MAX_SIZE} carte</span>
        </h3>
        <div className="mp-budget-metrics">
          <div
            className="bp-budget-bar"
            aria-label={`Costo squadra ${check.totalCost} su ${DEFAULT_COST_CAP}`}
          >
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
          <span
            className={`mp-budget-badge ${check.totalCost > DEFAULT_COST_CAP ? 'is-over' : 'is-ok'}`}
          >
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

      {/* 3 MAGNETIC 4:5 WAR-ROOM SLOTS */}
      <div className="bp-squad-slots mp-warroom-slots" role="group" aria-label="Squadra 3 Amici">
        {ROLE_LABELS.map((roleLabel, slotIdx) => {
          const memberName = squad[slotIdx];
          const memberCard = memberName ? findCard(memberName) : null;
          const isHover = drag?.active && drag.hoverSlot === slotIdx;
          const preview =
            isHover && drag
              ? projectedDropResult(squad, slotIdx, drag.cardName, {
                  costCap: DEFAULT_COST_CAP,
                  maxSize: SQUAD_MAX_SIZE,
                })
              : null;
          const slotClass = [
            'bp-slot',
            'mp-slot',
            memberCard ? 'is-occupied' : '',
            selectedSlot === slotIdx && !disabled ? 'is-selected' : '',
            preview ? (preview.ok ? 'is-drop-valid' : 'is-drop-invalid') : '',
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
              onClick={() => !disabled && setSelectedSlot(slotIdx)}
            >
              <span className="bp-slot-role">
                {roleLabel}
                {slotIdx === 0 ? ' · In campo' : ''}
              </span>

              {memberCard ? (
                <>
                  <div
                    className="bp-gallery-portrait bp-slot-portrait"
                    style={{ '--card-rarity': rarityPresentation(memberCard).color } as CSSProperties}
                  >
                    <SafeImg
                      src={imageUrl(memberCard.name)}
                      alt={memberCard.name}
                      draggable={false}
                      onDragStart={(e) => e.preventDefault()}
                    />
                    <CardAura card={memberCard} quiet />
                    <span className="bp-cost-badge" title={`Costo ${cardCost(memberCard)}`}>
                      Costo {cardCost(memberCard)}
                    </span>
                    {!disabled && (
                      <button
                        type="button"
                        className="bp-slot-remove"
                        aria-label={`Rimuovi ${memberCard.name} da ${roleLabel}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSlotRemove(slotIdx);
                        }}
                      >
                        ×
                      </button>
                    )}
                    <span className="bp-gallery-rarity">
                      {rarityPresentation(memberCard).label}
                    </span>
                  </div>
                  <span className="bp-slot-name">{memberCard.name}</span>
                </>
              ) : (
                <span className="mp-slot-placeholder">
                  {slotIdx === 0 ? 'Scegli o trascina Amico 1' : `Tocca o trascina ${roleLabel}`}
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

      {/* SCROLLABLE GALLERY-MATCHED 4:5 CARDS TRAY */}
      <div className="bp-tray-section">
        <div className="bp-panel-title" style={{ marginBottom: 6 }}>
          <span>
            {hasOwned && !useGuestCatalog
              ? `Carte raccolte (${availableCards.length})`
              : `Catalogo ospite (${availableCards.length})`}
          </span>
          <span style={{ fontSize: 11, color: '#9ba8c7' }}>
            Tocca per assegnare · Tieni premuto e trascina
          </span>
        </div>

        <div className="bp-tray-wrap">
          <button
            type="button"
            className="bp-tray-nav"
            aria-label="Scorri carte a sinistra"
            onClick={() => trayRef.current?.scrollBy({ left: -240, behavior: 'smooth' })}
          >
            ‹
          </button>

          <div
            ref={trayRef}
            className="bp-tray-scroll"
            role="list"
            aria-label="Carte disponibili per la squadra"
            onWheel={(e) => {
              if (trayRef.current && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                trayRef.current.scrollLeft += e.deltaY;
              }
            }}
          >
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

              return (
                <button
                  key={card.name}
                  type="button"
                  role="listitem"
                  disabled={disabled}
                  className={`bp-tray-card bp-gallery-card${inspected ? ' is-inspected' : ''}${inSquad ? ' is-in-squad' : ''}`}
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
                      startX: e.clientX,
                      startY: e.clientY,
                      x: e.clientX,
                      y: e.clientY,
                      active: false,
                      hoverSlot: null,
                    });
                  }}
                  onMouseEnter={() => {
                    if (!drag?.active) setInspectedName(card.name);
                  }}
                  onFocus={() => setInspectedName(card.name)}
                  onClick={() => handleCardTapOrClick(card)}
                >
                  <div className="bp-gallery-portrait">
                    <SafeImg
                      src={imageUrl(card.name)}
                      alt={card.name}
                      draggable={false}
                      onDragStart={(e) => e.preventDefault()}
                    />
                    <CardAura card={card} quiet />
                    <span className={`bp-cost-badge${overBudget ? ' is-over-budget' : ''}`}>
                      Costo {cost}
                    </span>
                    {inSquad && (
                      <span className="bp-in-squad-pill">Amico {inSquadIdx + 1}</span>
                    )}
                    <span className="bp-gallery-rarity">{pres.label}</span>
                  </div>
                  <span className="bp-gallery-name">{card.name}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="bp-tray-nav"
            aria-label="Scorri carte a destra"
            onClick={() => trayRef.current?.scrollBy({ left: 240, behavior: 'smooth' })}
          >
            ›
          </button>
        </div>
      </div>

      {/* COMPACT WAR-ROOM QUICK INSPECTOR (Kit & Passives in framed modal) */}
      {inspectedCard && inspectedStats && (
        <div className="bp-quick-inspector" aria-label={`Dettagli ${inspectedCard.name}`}>
          <div className="bp-quick-inspector-main">
            <strong className="bp-quick-inspector-name">{inspectedCard.name}</strong>
            <span
              className="bp-inspector-meta"
              style={{ color: rarityPresentation(inspectedCard).color }}
            >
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
              onClick={() => { sfxConfirm(); setKitModalOpen(true); }}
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
                <ul
                  className="bp-inspector-passives"
                  data-density={inspectedDensity}
                  data-count={inspectedPassives.length}
                >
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

      {/* FLOATING DRAG GHOST (dimensione 4:5 fissa e controllata — mai immagine gigante!) */}
      {drag?.active && (() => {
        const dragCard = findCard(drag.cardName);
        const dragColor = dragCard ? rarityPresentation(dragCard).color : '#f5ce87';
        return (
          <div
            className="bp-drag-ghost mp-drag-ghost"
            style={{ left: drag.x, top: drag.y, '--card-rarity': dragColor } as CSSProperties}
            aria-hidden="true"
            data-testid="mp-drag-ghost"
          >
            <div className="mp-drag-ghost-frame">
              <SafeImg src={imageUrl(drag.cardName)} alt="" draggable={false} />
              {dragCard && <span className="bp-cost-badge">Costo {cardCost(dragCard)}</span>}
            </div>
            <strong>{drag.cardName}</strong>
          </div>
        );
      })()}
    </section>
  );
}
