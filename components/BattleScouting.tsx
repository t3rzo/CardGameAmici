'use client';

import { useEffect, useRef, useState } from 'react';
import type { Enemy } from '@/lib/data/enemies';
import type { Zone } from '@/lib/data/zones';
import { findCard } from '@/lib/data/cards';
import { EQUIPMENT, SLOT_LABELS, type EquipSlot } from '@/lib/data/equipment';
import { enemyIntentForTurn, enemyPassivesFor } from '@/lib/data/enemy-passives';
import { characterPassives } from '@/lib/data/passives';
import { imageUrl } from '@/lib/assets';
import { terrainForZone } from '@/lib/game/arena-rules';
import { playerBattleStats } from '@/lib/game/battle';
import { getCardLevel } from '@/lib/game/card-mastery';
import { projectedDropResult, removeSquadSlot, resolveEnemyPhotoUrl } from '@/lib/game/battle-prep';
import { ownedCards } from '@/lib/game/collection';
import { equippedSynergies } from '@/lib/game/equipment';
import { cardCost, DEFAULT_COST_CAP, validateSquad } from '@/lib/game/squad';
import { GHOST_PVP_DECKS, PVP_COST_CAP, type GhostPvpDeck } from '@/lib/game/pvp-rules';
import { applyTonicToStats, TONICS, type TonicId } from '@/lib/game/tonics';
import {
  AUTO_FARM_PRESETS,
  type AutoFarmConfig,
  type AutoFarmZoneEfficiency,
} from '@/lib/game/auto-farm';
import { rarityPresentation } from '@/lib/rarity-presentation';
import { sfxConfirm, sfxError, sfxHover, sfxSwitch } from '@/lib/audio/global-sfx';
import { passiveDensity, passiveVisualMeta } from '@/lib/passive-format';
import { useGame } from './GameProvider';
import { EquipmentIllustration, TonicIllustration } from './BattlePrepArt';
import PassiveText from './PassiveText';
import CharacterKitPreview from './CharacterKitPreview';
import { CardAura } from './redesign/CardAura';
import { Glyph } from './redesign/RisonanzaUI';
import SafeImg from './SafeImg';
import './redesign/passives.css';
import './redesign/battle-prep.css';

export interface BattleScoutingProps {
  cardName: string;
  zone: Zone;
  enemy: Enemy;
  isBoss: boolean;
  dailyMode?: boolean;
  dailyTitle?: string;
  ghostMode?: boolean;
  ghostDeck?: GhostPvpDeck;
  onSelectGhostDeck?: (deckId: string) => void;
  skipScouting?: boolean;
  onToggleSkipScouting?: (skip: boolean) => void;
  selectedTonic: TonicId;
  onSelectTonic: (tonic: TonicId) => void;
  squadNames: readonly string[];
  costCapEnabled: boolean;
  onToggleCostCap: (enabled: boolean) => void;
  onChangeSquad: (names: string[]) => void;
  onChangeCard: (nextCard: string) => void;
  onStartBattle: () => void;
  autoFarmEligible?: boolean;
  autoFarmConfig?: AutoFarmConfig;
  autoFarmEfficiency?: AutoFarmZoneEfficiency;
  onChangeAutoFarmConfig?: (next: AutoFarmConfig) => void;
  onStartAutoFarm?: () => void;
  onSwitchZone?: (zoneId: string) => void;
}

const SLOTS: readonly EquipSlot[] = ['weapon', 'armor', 'accessory'];
const ROLE_LABELS = ['Titolare', 'Staffetta 2', 'Staffetta 3'] as const;

interface DragState {
  cardName: string;
  startX: number;
  startY: number;
  x: number;
  y: number;
  active: boolean;
  hoverSlot: number | null;
}

export default function BattleScouting({
  cardName,
  zone,
  enemy,
  isBoss,
  dailyMode,
  dailyTitle,
  ghostMode,
  ghostDeck,
  onSelectGhostDeck,
  skipScouting,
  onToggleSkipScouting,
  selectedTonic,
  onSelectTonic,
  squadNames,
  costCapEnabled,
  onToggleCostCap,
  onChangeSquad,
  onChangeCard,
  onStartBattle,
  autoFarmEligible,
  autoFarmConfig,
  autoFarmEfficiency,
  onChangeAutoFarmConfig,
  onStartAutoFarm,
  onSwitchZone,
}: BattleScoutingProps) {
  const game = useGame();
  const owned = ownedCards(game.collection);
  const passives = ghostMode ? [] : enemyPassivesFor(enemy.nome);
  const firstIntent = ghostMode
    ? { label: 'Attacco normale + passive', detail: 'Statistiche PvP normalizzate, nessuna abilità attiva.' }
    : enemyIntentForTurn(enemy.nome, 1, enemy.stats.health, enemy.stats.health);
  const terrain = terrainForZone(zone.id);
  const potions = game.items.potions ?? 0;
  const activeSynergies = ghostMode ? [] : equippedSynergies(cardName, game.equipmentOwnership);
  const effectiveCap = ghostMode ? PVP_COST_CAP : dailyMode || costCapEnabled ? DEFAULT_COST_CAP : null;
  const squadCheck = validateSquad(squadNames, { collection: game.collection, costCap: effectiveCap });

  const [inspectedName, setInspectedName] = useState<string>(cardName);
  const [kitModalOpen, setKitModalOpen] = useState(false);
  const [autoFarmModalOpen, setAutoFarmModalOpen] = useState(false);
  const [expandedPassiveId, setExpandedPassiveId] = useState<string | null>(passives[0]?.id ?? null);
  const [equipModalSlot, setEquipModalSlot] = useState<EquipSlot | null>(null);
  const [dropError, setDropError] = useState<string | null>(null);
  const [snappedSlot, setSnappedSlot] = useState<number | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);

  const trayRef = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dragRef = useRef<DragState | null>(null);
  dragRef.current = drag;

  useEffect(() => {
    setInspectedName(cardName);
  }, [cardName]);

  useEffect(() => {
    if (!equipModalSlot && !kitModalOpen && !autoFarmModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEquipModalSlot(null);
        setKitModalOpen(false);
        setAutoFarmModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [equipModalSlot, kitModalOpen, autoFarmModalOpen]);

  function applyDrop(targetSlot: number, droppedName: string) {
    const res = projectedDropResult(squadNames, targetSlot, droppedName, { costCap: effectiveCap });
    if (!res.ok) {
      sfxError();
      setDropError(res.error ?? 'Budget superato.');
      return;
    }
    sfxSwitch();
    setDropError(null);
    setSnappedSlot(targetSlot);
    window.setTimeout(() => setSnappedSlot((cur) => (cur === targetSlot ? null : cur)), 240);
    onChangeSquad(res.nextSquad);
    if (res.nextSquad[0] && res.nextSquad[0] !== cardName) {
      onChangeCard(res.nextSquad[0]);
    }
  }

  useEffect(() => {
    if (!drag) return;

    function detectSlot(x: number, y: number): number | null {
      for (let i = 0; i < 3; i++) {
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
      const active = cur.active || dist >= 6;
      const hoverSlot = active ? detectSlot(e.clientX, e.clientY) : null;
      setDrag({ ...cur, x: e.clientX, y: e.clientY, active, hoverSlot });
    };

    const onUp = (e: PointerEvent) => {
      const cur = dragRef.current;
      setDrag(null);
      if (!cur) return;
      if (!cur.active) {
        setInspectedName(cur.cardName);
        return;
      }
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

  function toggleReserve(name: string) {
    if (name === cardName) return;
    if (squadNames.includes(name)) {
      setDropError(null);
      onChangeSquad(squadNames.filter((n) => n !== name));
      return;
    }
    const targetSlot = Math.min(2, squadNames.length);
    applyDrop(targetSlot, name);
  }

  const leadCard = findCard(cardName) ?? owned[0]?.card;
  const leadLevel = leadCard ? getCardLevel(game.collection, leadCard.name) : 1;
  const baseLeadStats = leadCard ? playerBattleStats(leadCard, game.equipmentOwnership, leadLevel) : null;
  const liveLeadStats = baseLeadStats
    ? ghostMode
      ? baseLeadStats
      : applyTonicToStats(baseLeadStats, selectedTonic)
    : null;

  const inspectedEntry = owned.find((o) => o.card.name === inspectedName) ?? owned[0];
  const inspectedCard = inspectedEntry?.card;
  const inspectedPassives = inspectedCard ? characterPassives(inspectedCard.name) : [];
  const inspectedDensity = passiveDensity(inspectedPassives.length);
  const inspectedCost = inspectedCard ? cardCost(inspectedCard) : 1;
  const inspectedInSquad = inspectedCard ? squadNames.includes(inspectedCard.name) : false;

  const capLimit = effectiveCap ?? 10;
  const remainingBudget = effectiveCap !== null ? Math.max(0, effectiveCap - squadCheck.totalCost) : null;
  const displayedAlert = dropError ?? (!squadCheck.ok ? squadCheck.errors[0] : null);

  return (
    <section className="rs-scouting bp-warroom" aria-label="Preparazione scontro">
      <header className="bp-header">
        <div>
          <h2>
            {ghostMode && ghostDeck
              ? `Arena Fantasma (1v1) · ${ghostDeck.title}`
              : dailyTitle ?? `Preparazione scontro · ${zone.nome}`}
          </h2>
        </div>
        <div className="bp-terrain-pill">
          {ghostMode && ghostDeck ? (
            <span>Rating {ghostDeck.rating} · +{ghostDeck.rewardFragments} FF / +{ghostDeck.rewardDust} Polvere</span>
          ) : (
            <span>Terreno <strong>{terrain.nome}</strong> — {terrain.desc}</span>
          )}
        </div>
      </header>

      <div className="bp-grid">
        {/* LEFT: ENEMY DOSSIER */}
        <article className="bp-panel bp-enemy-panel" aria-label="Dossier avversario">
          <h3 className="bp-panel-title">
            <span>{ghostMode ? 'Titolare Fantasma' : isBoss ? 'Boss di Zona' : 'Avversario'}</span>
            <span>{enemy.nome}</span>
          </h3>

          {ghostMode && ghostDeck && onSelectGhostDeck && (
            <label style={{ display: 'grid', gap: 4, fontSize: 12 }}>
              Squadra fantasma avversaria
              <select value={ghostDeck.id} onChange={(e) => onSelectGhostDeck(e.target.value)}>
                {GHOST_PVP_DECKS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title} (Rating {d.rating})
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="bp-enemy-hero">
            <SafeImg
              src={resolveEnemyPhotoUrl(enemy)}
              alt={enemy.nome}
              style={enemy.nome === 'Cesarini Shadow' ? { objectPosition: 'center top' } : undefined}
            />
            <div className="bp-enemy-badges">
              {isBoss ? <span className="bp-badge-boss">BOSS</span> : <span />}
              <span className="bp-badge-lvl">Lv. {enemy.lvl}</span>
            </div>
          </div>

          <div className="bp-stat-grid" aria-label="Statistiche nemico">
            <div className="bp-stat-cell"><small>HP</small><strong>{enemy.stats.health}</strong></div>
            <div className="bp-stat-cell"><small>ATK</small><strong>{enemy.stats.attack}</strong></div>
            <div className="bp-stat-cell"><small>DEF</small><strong>{enemy.stats.defense}</strong></div>
            <div className="bp-stat-cell"><small>SPD</small><strong>{enemy.stats.speed}</strong></div>
          </div>

          <div className="bp-intent-box">
            <strong>Intenzione iniziale:</strong> {firstIntent.label} — {firstIntent.detail}
          </div>

          {ghostMode && ghostDeck && (
            <div className="bp-ghost-squad-mini" aria-label="Formazione fantasma">
              {ghostDeck.squad.map((gName) => (
                <div key={gName} className="bp-ghost-chip">
                  <SafeImg src={imageUrl(gName)} alt={gName} />
                  <span>{gName}</span>
                </div>
              ))}
            </div>
          )}

          {passives.length > 0 ? (
            <div className="bp-enemy-passives-box rs-passive-scroll" aria-label="Passive avversario">
              {passives.map((p) => {
                const expanded = expandedPassiveId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    className="bp-passive-item"
                    aria-expanded={expanded}
                    onClick={() => setExpandedPassiveId(expanded ? null : p.id)}
                  >
                    <strong>{p.nome}</strong>
                    {expanded && <div className="bp-passive-item-desc"><PassiveText text={p.desc} /></div>}
                  </button>
                );
              })}
            </div>
          ) : (
            <p style={{ margin: 0, fontSize: 12, color: '#9ba8c7' }}>
              {ghostMode ? 'Solo attacchi normali e passive automatiche.' : 'Nessuna passiva speciale.'}
            </p>
          )}
        </article>

        {/* CENTER: SQUAD DROP BOX + ILLUSTRATED EQUIPMENT + SCROLLABLE TRAY */}
        <article className="bp-panel bp-center-stage" aria-label="Squadra, equipaggiamento e carte raccolte">
          <div className="bp-budget-row">
            <h3 className="bp-panel-title" style={{ margin: 0 }}>
              <span>La tua Squadra · {squadNames.length}/3 carte</span>
            </h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="bp-budget-bar" aria-label={`Costo squadra ${squadCheck.totalCost} su ${effectiveCap ?? 'illimitato'}`}>
                {Array.from({ length: capLimit }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`bp-budget-pip${idx < squadCheck.totalCost ? (effectiveCap !== null && squadCheck.totalCost > effectiveCap ? ' is-over' : ' is-filled') : ''}`}
                  />
                ))}
              </div>
              <strong style={{ fontSize: 13 }}>
                Costo: {squadCheck.totalCost}{effectiveCap !== null ? ` / ${effectiveCap}` : ''}
              </strong>
              {remainingBudget !== null && (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '3px 9px',
                    borderRadius: 999,
                    background: squadCheck.totalCost > (effectiveCap ?? 10) ? 'rgba(255,92,106,0.2)' : 'rgba(94,227,154,0.14)',
                    border: `1px solid ${squadCheck.totalCost > (effectiveCap ?? 10) ? 'rgba(255,92,106,0.55)' : 'rgba(94,227,154,0.4)'}`,
                    color: squadCheck.totalCost > (effectiveCap ?? 10) ? '#ffd4d9' : '#9ff5c7',
                  }}
                >
                  {squadCheck.totalCost > (effectiveCap ?? 10) ? 'Limite superato' : `${remainingBudget} rimasti`}
                </span>
              )}
              {!dailyMode && !ghostMode && (
                <button
                  type="button"
                  className="rs-toggle-pill"
                  aria-pressed={costCapEnabled}
                  onClick={() => {
                    setDropError(null);
                    onToggleCostCap(!costCapEnabled);
                  }}
                >
                  Budget {DEFAULT_COST_CAP}: {costCapEnabled ? 'Attivo' : 'Off'}
                </button>
              )}
            </div>
          </div>

          {/* 3 MAGNETIC DROP SLOTS */}
          <div className="bp-squad-slots">
            {[0, 1, 2].map((slotIdx) => {
              const memberName = squadNames[slotIdx];
              const memberCard = memberName ? findCard(memberName) : null;
              const isHover = drag?.active && drag.hoverSlot === slotIdx;
              const preview = isHover && drag
                ? projectedDropResult(squadNames, slotIdx, drag.cardName, { costCap: effectiveCap })
                : null;
              const slotClass = [
                'bp-slot',
                memberCard ? 'is-occupied' : '',
                preview ? (preview.ok ? 'is-drop-valid' : 'is-drop-invalid') : '',
                snappedSlot === slotIdx ? 'is-snapped' : '',
              ].filter(Boolean).join(' ');

              return (
                <div
                  key={slotIdx}
                  ref={(el) => { slotRefs.current[slotIdx] = el; }}
                  className={slotClass}
                  data-squad-slot={slotIdx}
                >
                  <span className="bp-slot-role">{ROLE_LABELS[slotIdx]}</span>
                  {memberCard ? (
                    <>
                      <div
                        className="bp-gallery-portrait bp-slot-portrait"
                        style={{ '--card-rarity': rarityPresentation(memberCard).color } as React.CSSProperties}
                      >
                        <SafeImg src={imageUrl(memberCard.name)} alt={memberCard.name} />
                        <CardAura card={memberCard} quiet />
                        <span className="bp-cost-badge" title={`Costo ${cardCost(memberCard)}`}>
                          Costo {cardCost(memberCard)}
                        </span>
                        {slotIdx > 0 && (
                          <button
                            type="button"
                            className="bp-slot-remove"
                            aria-label={`Rimuovi ${memberCard.name}`}
                            onClick={() => {
                              setDropError(null);
                              onChangeSquad(removeSquadSlot(squadNames, slotIdx));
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
                    <span style={{ fontSize: 11, color: '#8f9cbd', textAlign: 'center' }}>
                      Trascina o clicca una carta
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {displayedAlert && (
            <div className="bp-budget-alert" role="alert">
              <span>⚠️</span>
              <span>{displayedAlert}</span>
            </div>
          )}

          {/* ILLUSTRATED EQUIPMENT BAR */}
          <div>
            <h3 className="bp-panel-title" style={{ marginBottom: 8 }}>
              <span>Equipaggiamento · {cardName}</span>
              {activeSynergies.length > 0 && (
                <span style={{ fontSize: 11, color: '#5ee39a' }}>{activeSynergies.length} sinergie attive</span>
              )}
            </h3>
            {ghostMode ? (
              <p style={{ margin: 0, fontSize: 12, color: '#9ba8c7' }}>
                Statistiche normalizzate: gli equipaggiamenti non applicano bonus in Arena Fantasma.
              </p>
            ) : (
              <div className="bp-equip-grid">
                {SLOTS.map((slot) => {
                  const eq = game.save.equipped[cardName]?.[slot];
                  const eqDef = eq ? EQUIPMENT.find((i) => i.nome === eq.nome) : null;
                  const eqBonus = eqDef
                    ? Object.entries(eqDef.bonus)
                        .map(([k, v]) => `${v && v > 0 ? '+' : ''}${v} ${k.slice(0, 3).toUpperCase()}`)
                        .join(' · ')
                    : null;
                  return (
                    <button
                      key={slot}
                      type="button"
                      className="bp-equip-slot"
                      data-equip-slot={slot}
                      onClick={() => setEquipModalSlot(slot)}
                    >
                      <EquipmentIllustration slot={slot} itemName={eq?.nome} rarity={eq?.rarity} size={46} />
                      <span className="bp-equip-meta">
                        <small>{SLOT_LABELS[slot].singular}</small>
                        <strong>{eq ? eq.nome : 'Nessuno'}</strong>
                        {eqBonus && <small style={{ color: '#5ee39a' }}>{eqBonus}</small>}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* SCROLLABLE COLLECTED CARDS TRAY */}
          <div className="bp-tray-section">
            <div className="bp-panel-title" style={{ marginBottom: 6 }}>
              <span>Carte raccolte ({owned.length})</span>
              <span style={{ fontSize: 11, color: '#9ba8c7' }}>Scorri · Tieni premuto e trascina</span>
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
                onWheel={(e) => {
                  if (trayRef.current && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                    trayRef.current.scrollLeft += e.deltaY;
                  }
                }}
              >
                {owned.map(({ card }) => {
                  const inSquad = squadNames.includes(card.name);
                  const inspected = inspectedName === card.name;
                  const cost = cardCost(card);
                  const overBudget = !inSquad && remainingBudget !== null && cost > remainingBudget;
                  const pres = rarityPresentation(card);
                  return (
                    <button
                      key={card.name}
                      type="button"
                      className={`bp-tray-card bp-gallery-card${inspected ? ' is-inspected' : ''}${inSquad ? ' is-in-squad' : ''}`}
                      data-card-name={card.name}
                      style={{ '--card-rarity': pres.color } as React.CSSProperties}
                      onPointerDown={(e) => {
                        if (e.button !== 0) return;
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
                      onMouseEnter={() => { if (!drag?.active) setInspectedName(card.name); }}
                      onClick={() => setInspectedName(card.name)}
                    >
                      <div className="bp-gallery-portrait">
                        <SafeImg src={imageUrl(card.name)} alt={card.name} />
                        <CardAura card={card} quiet />
                        <span className={`bp-cost-badge${overBudget ? ' is-over-budget' : ''}`}>
                          Costo {cost}
                        </span>
                        {inSquad && <span className="bp-in-squad-pill">In squadra</span>}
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

          {/* COMPACT TACTICAL CARD INSPECTOR BAR (Kit & Passives in framed modal) */}
          {inspectedCard && (
            <div className="bp-quick-inspector" aria-label={`Dettagli ${inspectedCard.name}`}>
              <div className="bp-quick-inspector-main">
                <strong className="bp-quick-inspector-name">{inspectedCard.name}</strong>
                <span className="bp-inspector-meta" style={{ color: rarityPresentation(inspectedCard).color }}>
                  {rarityPresentation(inspectedCard).label} · Costo {inspectedCost}
                </span>
                <div className="bp-quick-inspector-stats">
                  <span>HP <b>{inspectedCard.stats.health}</b></span>
                  <span>ATK <b>{inspectedCard.stats.attack}</b></span>
                  <span>DEF <b>{inspectedCard.stats.defense}</b></span>
                  <span>SPD <b>{inspectedCard.stats.speed}</b></span>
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
                {inspectedCard.name !== cardName && (
                  <button
                    type="button"
                    className="bp-mini-btn"
                    data-action="set-lead"
                    onClick={() => applyDrop(0, inspectedCard.name)}
                  >
                    Titolare
                  </button>
                )}
                {inspectedCard.name !== cardName && (
                  <button
                    type="button"
                    className="bp-mini-btn"
                    data-action="toggle-squad"
                    disabled={!inspectedInSquad && squadNames.length >= 3}
                    onClick={() => toggleReserve(inspectedCard.name)}
                  >
                    {inspectedInSquad ? 'Rimuovi' : '+ Squadra'}
                  </button>
                )}
              </div>
            </div>
          )}
        </article>

        {/* RIGHT: CONSUMABLES & BATTLE LAUNCH */}
        <article className="bp-panel bp-consumables-panel" aria-label="Elisir e avvio scontro">
          {!ghostMode && (
            <>
              <h3 className="bp-panel-title">
                <span>Elisir pre-scontro</span>
                <span>{potions} pozioni</span>
              </h3>
              <div className="bp-tonic-grid" role="radiogroup" aria-label="Elisir pre-scontro">
                <button
                  type="button"
                  className="bp-tonic-tile"
                  aria-pressed={selectedTonic === 'none'}
                  onClick={() => onSelectTonic('none')}
                >
                  <TonicIllustration tonicId="none" size={38} />
                  <span className="bp-tonic-copy">
                    <strong>Nessuno</strong>
                    <small>Nessuna pozione consumata</small>
                  </span>
                </button>
                {TONICS.map((tonic) => (
                  <button
                    key={tonic.id}
                    type="button"
                    className="bp-tonic-tile"
                    disabled={potions < 1}
                    aria-pressed={selectedTonic === tonic.id}
                    title={tonic.desc}
                    onClick={() => onSelectTonic(tonic.id)}
                  >
                    <TonicIllustration tonicId={tonic.id} size={38} />
                    <span className="bp-tonic-copy">
                      <strong>{tonic.nome}</strong>
                      <small>{tonic.summary}</small>
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}

          {liveLeadStats && leadCard && (
            <div>
              <h3 className="bp-panel-title" style={{ marginBottom: 6 }}>
                <span>Statistiche Titolare</span>
                <span style={{ fontSize: 11, color: '#fff' }}>{cardName}</span>
              </h3>
              <div className="bp-stat-grid" style={{ gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' }}>
                <div className="bp-stat-cell">
                  <small>HP</small>
                  <strong>{liveLeadStats.health}</strong>
                  {liveLeadStats.health > leadCard.stats.health && <span className="bp-stat-delta">+{liveLeadStats.health - leadCard.stats.health}</span>}
                </div>
                <div className="bp-stat-cell">
                  <small>ATK</small>
                  <strong>{liveLeadStats.attack}</strong>
                  {liveLeadStats.attack > leadCard.stats.attack && <span className="bp-stat-delta">+{liveLeadStats.attack - leadCard.stats.attack}</span>}
                </div>
                <div className="bp-stat-cell">
                  <small>DEF</small>
                  <strong>{liveLeadStats.defense}</strong>
                  {liveLeadStats.defense > leadCard.stats.defense && <span className="bp-stat-delta">+{liveLeadStats.defense - leadCard.stats.defense}</span>}
                </div>
                <div className="bp-stat-cell">
                  <small>SPD</small>
                  <strong>{liveLeadStats.speed}</strong>
                  {liveLeadStats.speed > leadCard.stats.speed && <span className="bp-stat-delta">+{liveLeadStats.speed - leadCard.stats.speed}</span>}
                </div>
                <div className="bp-stat-cell">
                  <small>CRIT</small>
                  <strong>{Math.round(liveLeadStats.critChance * 100)}%</strong>
                </div>
              </div>
            </div>
          )}

          <div className="rs-scouting-actions" style={{ marginTop: 'auto', flexDirection: 'column', alignItems: 'stretch' }}>
            {!dailyMode && onToggleSkipScouting && (
              <button
                type="button"
                className="rs-toggle-pill"
                aria-pressed={!!skipScouting}
                onClick={() => onToggleSkipScouting(!skipScouting)}
              >
                Salta preparazione ai prossimi incontri: {skipScouting ? 'On' : 'Off'}
              </button>
            )}
            <button
              type="button"
              className="rs-action"
              disabled={!squadCheck.ok}
              onMouseEnter={() => sfxHover()}
              onClick={() => { sfxConfirm(); onStartBattle(); }}
            >
              <Glyph name="sword" size={18} />
              <span>Inizia scontro</span>
              <Glyph name="arrow" size={16} />
            </button>
            {autoFarmEligible && autoFarmConfig && autoFarmEfficiency && onChangeAutoFarmConfig && onStartAutoFarm && (
              <button
                type="button"
                className="rs-toggle-pill bp-autofarm-cta"
                disabled={!squadCheck.ok}
                onMouseEnter={() => sfxHover()}
                onClick={() => { sfxConfirm(); setAutoFarmModalOpen(true); }}
              >
                Auto-Farm AFK · {autoFarmEfficiency.isFrontier ? '100%' : `${Math.round(autoFarmEfficiency.ffFactor * 100)}%`}
              </button>
            )}
          </div>
        </article>
      </div>

      {/* FRAMED KIT & PASSIVES MODAL (only long passive text scrolls internally) */}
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

      {/* COMPACT AUTO-FARM MODAL */}
      {autoFarmModalOpen && autoFarmEligible && autoFarmConfig && autoFarmEfficiency && onChangeAutoFarmConfig && onStartAutoFarm && (
        <div className="bp-modal-backdrop" onClick={() => setAutoFarmModalOpen(false)}>
          <div
            className="bp-kit-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Auto-Farm AFK"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bp-panel-title">
              <span>Auto-Farm AFK</span>
              <button type="button" className="bp-mini-btn" onClick={() => setAutoFarmModalOpen(false)}>
                Chiudi
              </button>
            </div>
            <div className="bp-autofarm-head">
              <strong>{zone.nome}</strong>
              <span className={`bp-autofarm-eff ${autoFarmEfficiency.isFrontier ? 'is-frontier' : 'is-behind'}`}>
                {autoFarmEfficiency.isFrontier
                  ? 'Resa 100% · Frontiera'
                  : `Resa ${Math.round(autoFarmEfficiency.ffFactor * 100)}% FF · ${Math.round(autoFarmEfficiency.xpFactor * 100)}% XP`}
              </span>
            </div>
            {!autoFarmEfficiency.isFrontier && onSwitchZone && (
              <button
                type="button"
                className="bp-autofarm-advance"
                onClick={() => { onSwitchZone(autoFarmEfficiency.frontierZone.id); setAutoFarmModalOpen(false); }}
              >
                Vai a {autoFarmEfficiency.frontierZone.nome} (100% resa)
              </button>
            )}
            <div className="bp-autofarm-pills" role="group" aria-label="Numero scontri Auto-Farm">
              {AUTO_FARM_PRESETS.map((preset) => (
                <button
                  key={preset === null ? 'inf' : preset}
                  type="button"
                  className="bp-mini-btn"
                  aria-pressed={autoFarmConfig.maxRuns === preset}
                  onClick={() => onChangeAutoFarmConfig({ ...autoFarmConfig, maxRuns: preset })}
                >
                  {preset === null ? '∞' : `${preset}×`}
                </button>
              ))}
              <button
                type="button"
                className="bp-mini-btn"
                aria-pressed={autoFarmConfig.stopOnZoneUnlock}
                onClick={() =>
                  onChangeAutoFarmConfig({
                    ...autoFarmConfig,
                    stopOnZoneUnlock: !autoFarmConfig.stopOnZoneUnlock,
                  })
                }
              >
                Stop nuova zona
              </button>
            </div>
            <button
              type="button"
              className="rs-action"
              disabled={!squadCheck.ok}
              onClick={() => { sfxConfirm(); setAutoFarmModalOpen(false); onStartAutoFarm(); }}
            >
              <Glyph name="sword" size={18} />
              <span>Avvia Auto-Farm AFK</span>
            </button>
          </div>
        </div>
      )}

      {/* FLOATING DRAG GHOST */}
      {drag?.active && (() => {
        const dragCard = findCard(drag.cardName);
        const dragColor = dragCard ? rarityPresentation(dragCard).color : '#f5ce87';
        return (
          <div
            className="bp-drag-ghost"
            style={{ left: drag.x, top: drag.y, '--card-rarity': dragColor } as React.CSSProperties}
            aria-hidden="true"
          >
            <div className="bp-gallery-portrait">
              <img src={imageUrl(drag.cardName)} alt="" />
              {dragCard && <span className="bp-cost-badge">Costo {cardCost(dragCard)}</span>}
            </div>
            <strong>{drag.cardName}</strong>
          </div>
        );
      })()}

      {/* ILLUSTRATED EQUIPMENT PICKER MODAL */}
      {equipModalSlot && (
        <div className="bp-modal-backdrop" onClick={() => setEquipModalSlot(null)}>
          <div
            className="bp-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Scegli ${SLOT_LABELS[equipModalSlot].singular}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bp-panel-title">
              <span>{SLOT_LABELS[equipModalSlot].singular} per {cardName}</span>
              <button type="button" className="bp-mini-btn" onClick={() => setEquipModalSlot(null)}>
                Chiudi
              </button>
            </div>
            <div className="bp-modal-list">
              <button
                type="button"
                className={`bp-modal-item${!game.save.equipped[cardName]?.[equipModalSlot] ? ' is-selected' : ''}`}
                onClick={() => {
                  sfxSwitch();
                  game.unequip(cardName, equipModalSlot);
                  setEquipModalSlot(null);
                }}
              >
                <EquipmentIllustration slot={equipModalSlot} size={42} />
                <div style={{ display: 'grid', gap: 2 }}>
                  <strong>Nessuno</strong>
                  <small style={{ color: '#9ba8c7' }}>Rimuovi equipaggiamento</small>
                </div>
              </button>
              {EQUIPMENT.filter(
                (item) =>
                  item.slot === equipModalSlot &&
                  (game.save.equipped[cardName]?.[equipModalSlot]?.nome === item.nome ||
                    game.equipmentOwnership.stock.some((s) => s.item.nome === item.nome && s.available > 0)),
              ).map((item) => {
                const isSelected = game.save.equipped[cardName]?.[equipModalSlot]?.nome === item.nome;
                const bonusText = Object.entries(item.bonus)
                  .map(([k, v]) => `${v && v > 0 ? '+' : ''}${v} ${k.slice(0, 3).toUpperCase()}`)
                  .join(' · ');
                return (
                  <button
                    key={item.nome}
                    type="button"
                    className={`bp-modal-item${isSelected ? ' is-selected' : ''}`}
                    data-equip-item={item.nome}
                    onClick={() => {
                      game.equip(cardName, equipModalSlot, item.nome);
                      setEquipModalSlot(null);
                    }}
                  >
                    <EquipmentIllustration slot={equipModalSlot} itemName={item.nome} rarity={item.rarity} size={44} />
                    <div style={{ display: 'grid', gap: 3 }}>
                      <strong>{item.nome}</strong>
                      <small style={{ color: rarityPresentation({ name: item.nome, rarity: item.rarity }).color }}>
                        {item.rarity} · {bonusText}
                      </small>
                      {item.synergy && (
                        <small style={{ color: '#d4ddf2' }}>
                          <strong style={{ color: '#74e8be' }}>{item.synergy.nome}:</strong> <PassiveText text={item.synergy.desc} />
                        </small>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
