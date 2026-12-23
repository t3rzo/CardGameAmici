'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Enemy } from '@/lib/data/enemies';
import type { Zone } from '@/lib/data/zones';
import { findCard } from '@/lib/data/cards';
import { EQUIPMENT, SLOT_LABELS, type EquipSlot } from '@/lib/data/equipment';
import { enemyIntentForTurn, enemyPassivesFor } from '@/lib/data/enemy-passives';
import { characterPassives } from '@/lib/data/passives';
import { characterSkillKit, type SkillCardCategory } from '@/lib/data/character-skills';
import { imageUrl } from '@/lib/assets';
import { ELEMENT_META, getCardElement, getEnemyElement, getElementAdvantage } from '@/lib/data/elements';
import { computeSquadSynergy } from '@/lib/game/team-bonds';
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
import { SkillCardIcon } from './combat/SkillCardIcon';
import { CardAura } from './redesign/CardAura';
import { ElementSigil } from './redesign/ElementSigil';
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
const ROLE_LABELS = ['★ Titolare', 'Staffetta 2', 'Staffetta 3'] as const;

const SKILL_CAT_LABELS: Readonly<Record<SkillCardCategory, string>> = {
  attack: 'ATTACCO',
  stance: 'STANCE',
  defense: 'DIFESA',
  support: 'SUPPORTO',
  signature: 'FIRMA',
  ultimate: 'ULTIMA',
};

type DossierTab = 'passives' | 'kit' | 'tonics';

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
  const effectiveCap = ghostMode ? PVP_COST_CAP : dailyMode || costCapEnabled ? DEFAULT_COST_CAP : null;
  const squadCheck = validateSquad(squadNames, { collection: game.collection, costCap: effectiveCap });

  const [inspectedName, setInspectedName] = useState<string>(cardName);
  const [dossierTab, setDossierTab] = useState<DossierTab>('passives');
  const [kitModalOpen, setKitModalOpen] = useState(false);
  const [autoFarmModalOpen, setAutoFarmModalOpen] = useState(false);
  const [equipModalSlot, setEquipModalSlot] = useState<EquipSlot | null>(null);
  const [dropError, setDropError] = useState<string | null>(null);
  const [snappedSlot, setSnappedSlot] = useState<number | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);

  const collectionDropRef = useRef<HTMLDivElement>(null);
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
    window.setTimeout(() => setSnappedSlot((cur) => (cur === targetSlot ? null : cur)), 280);
    onChangeSquad(res.nextSquad);
    if (res.nextSquad[0] && res.nextSquad[0] !== cardName) {
      onChangeCard(res.nextSquad[0]);
    }
  }

  function removeFromSlot(slotIdx: number) {
    if (squadNames.length <= 1) {
      sfxError();
      setDropError('Serve almeno 1 Amico titolare in squadra.');
      return;
    }
    sfxSwitch();
    setDropError(null);
    if (slotIdx === 0) {
      const next = squadNames.slice(1);
      onChangeSquad(next);
      if (next[0]) onChangeCard(next[0]);
      return;
    }
    onChangeSquad(removeSquadSlot(squadNames, slotIdx));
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
      const active = cur.active || dist >= 7;
      const hoverSlot = active ? detectSlot(e.clientX, e.clientY) : null;
      const hoverCollection = active && cur.source === 'slot' && hoverSlot === null ? detectCollection(e.clientX, e.clientY) : false;
      setDrag({ ...cur, x: e.clientX, y: e.clientY, active, hoverSlot, hoverCollection });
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
        if (cur.source === 'slot' && cur.sourceSlot === targetSlot) return;
        applyDrop(targetSlot, cur.cardName);
        return;
      }
      if (cur.source === 'slot' && cur.sourceSlot !== null && detectCollection(e.clientX, e.clientY)) {
        removeFromSlot(cur.sourceSlot);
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
    const existingIdx = squadNames.indexOf(name);
    if (existingIdx !== -1) {
      removeFromSlot(existingIdx);
      return;
    }
    const targetSlot = Math.min(2, squadNames.length);
    applyDrop(targetSlot, name);
  }

  const inspectedEntry = owned.find((o) => o.card.name === inspectedName) ?? owned[0];
  const inspectedCard = inspectedEntry?.card;
  const inspectedLevel = inspectedCard ? getCardLevel(game.collection, inspectedCard.name) : 1;
  const inspectedBaseStats = inspectedCard
    ? playerBattleStats(inspectedCard, game.equipmentOwnership, inspectedLevel)
    : null;
  const inspectedLiveStats = inspectedBaseStats
    ? ghostMode
      ? inspectedBaseStats
      : applyTonicToStats(inspectedBaseStats, selectedTonic)
    : null;
  const inspectedPassives = inspectedCard ? characterPassives(inspectedCard.name) : [];
  const inspectedDensity = passiveDensity(inspectedPassives.length);
  const inspectedCost = inspectedCard ? cardCost(inspectedCard) : 1;
  const inspectedInSquad = inspectedCard ? squadNames.includes(inspectedCard.name) : false;
  const inspectedElement = inspectedCard ? getCardElement(inspectedCard.name) : getCardElement(cardName);
  const inspectedKit = inspectedCard ? characterSkillKit(inspectedCard.name) : null;
  const activeSynergies = ghostMode || !inspectedCard ? [] : equippedSynergies(inspectedCard.name, game.equipmentOwnership);

  const equipTargetName = inspectedCard?.name ?? cardName;
  const capLimit = effectiveCap ?? 10;
  const remainingBudget = effectiveCap !== null ? Math.max(0, effectiveCap - squadCheck.totalCost) : null;
  const displayedAlert = dropError ?? (!squadCheck.ok ? squadCheck.errors[0] : null);
  const squadSynergy = computeSquadSynergy(squadNames);
  const enemyElement = getEnemyElement(enemy.nome);
  const leadElement = getCardElement(cardName);
  const matchup = getElementAdvantage(leadElement, enemyElement);
  const enemyMaxPosture = isBoss ? 140 : 100;

  const isDraggingFromSlot = Boolean(drag?.active && drag.source === 'slot');
  const activeTonicObj = TONICS.find((t) => t.id === selectedTonic) ?? null;

  return (
    <section className="rs-scouting bp-warroom bp-v2" aria-label="Preparazione scontro">
      <header className="bp-header">
        <div className="bp-header-title-wrap">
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

      <div className="bp-grid bp-v2-grid">
        {/* LEFT COLUMN: ENEMY TACTICAL DOSSIER (Filled cleanly top-to-bottom, zero dead space) */}
        <article className="bp-panel bp-enemy-panel bp-v2-enemy" aria-label="Dossier avversario">
          <div className="bp-v2-enemy-head">
            <div className="bp-v2-enemy-title-group">
              <span className="bp-v2-kicker">
                {ghostMode ? 'Titolare Fantasma' : isBoss ? 'Boss di Zona' : 'Avversario'}
              </span>
              <h3 className="bp-v2-enemy-name" title={enemy.nome}>
                <ElementSigil element={enemyElement} size="sm" />
                <span>{enemy.nome}</span>
              </h3>
            </div>
            <span className="bp-v2-lvl-pill">Lv. {enemy.lvl}</span>
          </div>

          {ghostMode && ghostDeck && onSelectGhostDeck && (
            <label className="bp-v2-ghost-select">
              <span>Squadra fantasma</span>
              <select value={ghostDeck.id} onChange={(e) => onSelectGhostDeck(e.target.value)}>
                {GHOST_PVP_DECKS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title} (Rating {d.rating})
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="bp-enemy-hero bp-v2-enemy-portrait">
            <SafeImg
              src={resolveEnemyPhotoUrl(enemy)}
              alt={enemy.nome}
              style={enemy.nome === 'Cesarini Shadow' ? { objectPosition: 'center top' } : undefined}
            />
            <div className="bp-enemy-badges">
              {isBoss ? <span className="bp-badge-boss">BOSS</span> : <span />}
              {matchup.tier !== 'neutral' && (
                <span
                  className={`bp-v2-matchup-chip ${matchup.isDisadvantage ? 'is-disadv' : 'is-adv'}`}
                  title={`Confronto Essenza: ${ELEMENT_META[leadElement].label} vs ${ELEMENT_META[enemyElement].label}`}
                >
                  {matchup.label}
                </span>
              )}
            </div>
          </div>

          <div className="bp-v2-stat-row" aria-label="Statistiche nemico">
            <div className="bp-stat-cell"><small>HP</small><strong>{enemy.stats.health}</strong></div>
            <div className="bp-stat-cell"><small>ATK</small><strong>{enemy.stats.attack}</strong></div>
            <div className="bp-stat-cell"><small>DEF</small><strong>{enemy.stats.defense}</strong></div>
            <div className="bp-stat-cell"><small>SPD</small><strong>{enemy.stats.speed}</strong></div>
            <div className="bp-stat-cell is-posture"><small>EQ</small><strong>{enemyMaxPosture}</strong></div>
          </div>

          <div className="bp-intent-box bp-v2-intent">
            <span className="bp-v2-intent-label">Intenzione turno 1</span>
            <strong>{firstIntent.label}</strong>
            <p>{firstIntent.detail}</p>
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

          <div className="bp-v2-enemy-passives-wrap">
            <div className="bp-v2-subhead">
              <span>Passive Nemico</span>
              <span className="bp-v2-count-pill">{passives.length}</span>
            </div>
            {passives.length > 0 ? (
              <div className="bp-v2-enemy-passives rs-passive-scroll" aria-label="Passive avversario">
                {passives.map((p) => (
                  <div key={p.id} className="bp-v2-passive-card is-enemy">
                    <strong>{p.nome}</strong>
                    <p><PassiveText text={p.desc} /></p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="bp-v2-empty-note">
                {ghostMode ? 'Solo attacchi normali e passive automatiche.' : 'Nessuna passiva speciale.'}
              </p>
            )}
          </div>
        </article>

        {/* CENTER COLUMN: 3 BIG VERTICAL SQUAD CARDS + BIDIRECTIONAL VERTICAL COLLECTION GRID */}
        <article className="bp-panel bp-center-stage bp-v2-center" aria-label="Squadra e carte raccolte">
          <div className="bp-budget-row bp-v2-budget-bar">
            <h3 className="bp-panel-title" style={{ margin: 0 }}>
              <span>La tua Squadra · {squadNames.length}/3</span>
            </h3>
            <div className="bp-v2-budget-right">
              <div className="bp-budget-bar" aria-label={`Costo squadra ${squadCheck.totalCost} su ${effectiveCap ?? 'illimitato'}`}>
                {Array.from({ length: capLimit }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`bp-budget-pip${idx < squadCheck.totalCost ? (effectiveCap !== null && squadCheck.totalCost > effectiveCap ? ' is-over' : ' is-filled') : ''}`}
                  />
                ))}
              </div>
              <strong className="bp-v2-cost-readout">
                {squadCheck.totalCost}{effectiveCap !== null ? `/${effectiveCap}` : ''}
              </strong>
              {remainingBudget !== null && (
                <span className={`bp-v2-budget-chip${squadCheck.totalCost > (effectiveCap ?? 10) ? ' is-over' : ''}`}>
                  {squadCheck.totalCost > (effectiveCap ?? 10) ? 'Oltre limite' : `${remainingBudget} liberi`}
                </span>
              )}
              {!dailyMode && !ghostMode && (
                <button
                  type="button"
                  className="rs-toggle-pill bp-v2-cap-pill"
                  aria-pressed={costCapEnabled}
                  onClick={() => {
                    setDropError(null);
                    onToggleCostCap(!costCapEnabled);
                  }}
                >
                  Budget {DEFAULT_COST_CAP}: {costCapEnabled ? 'On' : 'Off'}
                </button>
              )}
            </div>
          </div>

          {/* 3 BOLD VERTICAL SQUAD SLOTS (DRAGGABLE TO SWAP OR DRAG BACK TO COLLECTION!) */}
          <div className="bp-squad-slots bp-v2-squad-slots">
            {[0, 1, 2].map((slotIdx) => {
              const memberName = squadNames[slotIdx];
              const memberCard = memberName ? findCard(memberName) : null;
              const isHover = drag?.active && drag.hoverSlot === slotIdx;
              const isBeingDragged = drag?.active && drag.source === 'slot' && drag.sourceSlot === slotIdx;
              const isInspectedSlot = Boolean(memberCard && memberCard.name === inspectedCard?.name);
              const preview =
                isHover && drag && !(drag.source === 'slot' && drag.sourceSlot === slotIdx)
                  ? projectedDropResult(squadNames, slotIdx, drag.cardName, { costCap: effectiveCap })
                  : null;
              const pres = memberCard ? rarityPresentation(memberCard) : null;
              const elem = memberCard ? getCardElement(memberCard.name) : null;

              const slotClass = [
                'bp-slot',
                'bp-v2-slot',
                slotIdx === 0 ? 'is-leader' : '',
                memberCard ? 'is-occupied' : 'is-empty',
                isInspectedSlot ? 'is-inspected' : '',
                isBeingDragged ? 'is-dragging-source' : '',
                preview ? (preview.ok ? 'is-drop-valid' : 'is-drop-invalid') : '',
                drag?.active && !isBeingDragged && !preview ? 'is-drop-guided' : '',
                snappedSlot === slotIdx ? 'is-snapped' : '',
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <div
                  key={slotIdx}
                  ref={(el) => {
                    slotRefs.current[slotIdx] = el;
                  }}
                  className={slotClass}
                  data-squad-slot={slotIdx}
                  style={pres ? ({ '--card-rarity': pres.color } as CSSProperties) : undefined}
                  onClick={() => {
                    if (memberCard) setInspectedName(memberCard.name);
                  }}
                  onPointerDown={(e) => {
                    if (!memberCard || e.button !== 0) return;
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
                  {/* Clean Top Header Bar (NEVER overlaps face!) */}
                  <div className="bp-v2-slot-top">
                    <span className="bp-slot-role">{ROLE_LABELS[slotIdx]}</span>
                    {memberCard && elem && (
                      <div className="bp-v2-slot-top-right">
                        <span className="bp-v2-cost-dot" title={`Costo ${cardCost(memberCard)}`}>
                          {cardCost(memberCard)}
                        </span>
                        <ElementSigil element={elem} size="xs" />
                        {squadNames.length > 1 && (
                          <button
                            type="button"
                            className="bp-v2-slot-x"
                            aria-label={`Rimuovi ${memberCard.name}`}
                            title="Rimuovi dalla squadra (o trascina verso la collezione)"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeFromSlot(slotIdx);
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
                        <SafeImg src={imageUrl(memberCard.name)} alt={memberCard.name} draggable={false} />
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
                      <span className="bp-v2-slot-hint">Trascina qui una carta</span>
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

          {displayedAlert && (
            <div className="bp-budget-alert" role="alert">
              <span>⚠</span>
              <span>{displayedAlert}</span>
            </div>
          )}

          {/* LIVE LEADER AURA & LEGAMI D'AMICIZIA SYNERGY RIBBON */}
          {(squadSynergy.leaderAura || squadSynergy.activeBonds.length > 0) && (
            <div className="cc-prep-synergy-strip bp-v2-synergy" data-testid="bp-synergy-strip" aria-label="Aura Capitano e Legami d'Amicizia">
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

          {/* VERTICAL COLLECTIBLE CARD GRID (Fills all remaining height, supports DRAG-BACK-TO-REMOVE!) */}
          <div
            ref={collectionDropRef}
            className={`bp-tray-section bp-v2-collection${isDraggingFromSlot ? ' is-remove-zone' : ''}${drag?.hoverCollection ? ' is-remove-hover' : ''}`}
            data-testid="bp-collection-dropzone"
          >
            <div className="bp-v2-collection-head">
              <span>Carte raccolte ({owned.length})</span>
              <span className="bp-v2-drag-guide">
                {isDraggingFromSlot
                  ? '↙ Rilascia qui per rimuovere dalla squadra'
                  : 'Trascina negli slot · Trascina dagli slot qui per rimuovere'}
              </span>
            </div>

            {isDraggingFromSlot && (
              <div className={`bp-v2-remove-banner${drag?.hoverCollection ? ' is-hot' : ''}`} aria-live="polite">
                ↙ Rilascia qui per rimuovere <strong>{drag?.cardName}</strong> dalla squadra
              </div>
            )}

            <div className="bp-v2-card-grid rs-app-scroll-pane" role="list" aria-label="Collezione carte disponibili">
              {owned.map(({ card }) => {
                const slotIdx = squadNames.indexOf(card.name);
                const inSquad = slotIdx !== -1;
                const inspected = inspectedCard?.name === card.name;
                const cost = cardCost(card);
                const overBudget = !inSquad && remainingBudget !== null && cost > remainingBudget;
                const pres = rarityPresentation(card);
                const elem = getCardElement(card.name);
                const lvl = getCardLevel(game.collection, card.name);

                return (
                  <button
                    key={card.name}
                    type="button"
                    role="listitem"
                    className={`bp-v2-vcard${inspected ? ' is-inspected' : ''}${inSquad ? ' is-in-squad' : ''}${overBudget ? ' is-over-budget' : ''}`}
                    data-card-name={card.name}
                    style={{ '--card-rarity': pres.color } as CSSProperties}
                    onPointerDown={(e) => {
                      if (e.button !== 0) return;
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
                    onClick={() => setInspectedName(card.name)}
                    onDoubleClick={() => toggleReserve(card.name)}
                  >
                    {/* Clean Top Header Strip — NO overlapping text on faces! */}
                    <div className="bp-v2-vcard-top">
                      <span className={`bp-v2-cost-dot${overBudget ? ' is-over' : ''}`}>
                        {cost}
                      </span>
                      <span className="bp-v2-vcard-lvl">Lv.{lvl}</span>
                      <ElementSigil element={elem} size="xs" />
                    </div>

                    {/* Tall Vertical 2:3 Portrait Frame */}
                    <div className="bp-v2-vcard-art">
                      <SafeImg src={imageUrl(card.name)} alt={card.name} draggable={false} />
                      <CardAura card={card} quiet />
                      {inSquad && (
                        <span className="bp-v2-squad-ribbon">
                          {slotIdx === 0 ? '★ TITOLARE' : `STAFFETTA ${slotIdx + 1}`}
                        </span>
                      )}
                    </div>

                    {/* Clean Bottom Nameplate */}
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
        </article>

        {/* RIGHT COLUMN: ALLY TACTICAL DOSSIER (BIG READABLE PASSIVES + 4 CARDS + EQUIP + TONICS + LAUNCH) */}
        <article className="bp-panel bp-consumables-panel bp-v2-dossier" aria-label="Dossier alleato, elisir e avvio scontro">
          {inspectedCard && inspectedLiveStats && (
            <>
              {/* Ally Header + Quick Actions */}
              <div className="bp-v2-ally-head">
                <div className="bp-v2-ally-id">
                  <div
                    className="bp-v2-ally-thumb"
                    style={{ borderColor: rarityPresentation(inspectedCard).color }}
                  >
                    <SafeImg src={imageUrl(inspectedCard.name)} alt={inspectedCard.name} />
                  </div>
                  <div className="bp-v2-ally-copy">
                    <div className="bp-v2-ally-name-row">
                      <ElementSigil element={inspectedElement} size="xs" />
                      <strong>{inspectedCard.name}</strong>
                    </div>
                    <span className="bp-v2-ally-meta" style={{ color: rarityPresentation(inspectedCard).color }}>
                      {rarityPresentation(inspectedCard).label} · Lv. {inspectedLevel} · Costo {inspectedCost}
                    </span>
                  </div>
                </div>
                <div className="bp-v2-ally-btns">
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
                  <button
                    type="button"
                    className="bp-mini-btn"
                    data-action="toggle-squad"
                    disabled={(!inspectedInSquad && squadNames.length >= 3) || (inspectedInSquad && squadNames.length <= 1)}
                    onClick={() => toggleReserve(inspectedCard.name)}
                  >
                    {inspectedInSquad ? 'Rimuovi' : '+ Squadra'}
                  </button>
                </div>
              </div>

              {/* Live 5-Stat Strip */}
              <div className="bp-v2-stat-row is-ally" aria-label={`Statistiche ${inspectedCard.name}`}>
                <div className="bp-stat-cell">
                  <small>HP</small>
                  <strong>{inspectedLiveStats.health}</strong>
                  {inspectedLiveStats.health > inspectedCard.stats.health && (
                    <span className="bp-stat-delta">+{inspectedLiveStats.health - inspectedCard.stats.health}</span>
                  )}
                </div>
                <div className="bp-stat-cell">
                  <small>ATK</small>
                  <strong>{inspectedLiveStats.attack}</strong>
                  {inspectedLiveStats.attack > inspectedCard.stats.attack && (
                    <span className="bp-stat-delta">+{inspectedLiveStats.attack - inspectedCard.stats.attack}</span>
                  )}
                </div>
                <div className="bp-stat-cell">
                  <small>DEF</small>
                  <strong>{inspectedLiveStats.defense}</strong>
                  {inspectedLiveStats.defense > inspectedCard.stats.defense && (
                    <span className="bp-stat-delta">+{inspectedLiveStats.defense - inspectedCard.stats.defense}</span>
                  )}
                </div>
                <div className="bp-stat-cell">
                  <small>SPD</small>
                  <strong>{inspectedLiveStats.speed}</strong>
                  {inspectedLiveStats.speed > inspectedCard.stats.speed && (
                    <span className="bp-stat-delta">+{inspectedLiveStats.speed - inspectedCard.stats.speed}</span>
                  )}
                </div>
                <div className="bp-stat-cell">
                  <small>CRIT</small>
                  <strong>{Math.round(inspectedLiveStats.critChance * 100)}%</strong>
                </div>
              </div>

              {/* Compact 3-Slot Equipment Bar for Inspected Ally */}
              {!ghostMode && (
                <div className="bp-v2-equip-row" aria-label={`Equipaggiamento ${equipTargetName}`}>
                  {SLOTS.map((slot) => {
                    const eq = game.save.equipped[equipTargetName]?.[slot];
                    return (
                      <button
                        key={slot}
                        type="button"
                        className={`bp-v2-equip-chip${eq ? ' is-equipped' : ''}`}
                        data-equip-slot={slot}
                        onClick={() => setEquipModalSlot(slot)}
                        title={`${SLOT_LABELS[slot].singular}: ${eq ? eq.nome : 'Nessuno'}`}
                      >
                        <EquipmentIllustration slot={slot} itemName={eq?.nome} rarity={eq?.rarity} size={26} />
                        <span className="bp-v2-equip-copy">
                          <small>{SLOT_LABELS[slot].singular}</small>
                          <strong>{eq ? eq.nome : 'Vuoto'}</strong>
                        </span>
                      </button>
                    );
                  })}
                  {activeSynergies.length > 0 && (
                    <span className="bp-v2-syn-badge" title={`${activeSynergies.length} sinergie equipaggiamento attive`}>
                      +{activeSynergies.length}
                    </span>
                  )}
                </div>
              )}

              {/* 3-TAB TACTICAL DOSSIER (BIG READABLE PASSIVES / 4 SKILL CARDS / ELISIR — ZERO DEAD SPACE!) */}
              <div className="bp-v2-tabs" role="tablist" aria-label="Dettagli tattici alleato">
                <button
                  type="button"
                  role="tab"
                  aria-selected={dossierTab === 'passives'}
                  className={`bp-v2-tab${dossierTab === 'passives' ? ' is-active' : ''}`}
                  onClick={() => setDossierTab('passives')}
                >
                  Passive ({inspectedPassives.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={dossierTab === 'kit'}
                  className={`bp-v2-tab${dossierTab === 'kit' ? ' is-active' : ''}`}
                  onClick={() => setDossierTab('kit')}
                >
                  4 Carte
                </button>
                {!ghostMode && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={dossierTab === 'tonics'}
                    className={`bp-v2-tab${dossierTab === 'tonics' ? ' is-active' : ''}`}
                    onClick={() => setDossierTab('tonics')}
                  >
                    Elisir{activeTonicObj ? ' ✓' : ` (${potions})`}
                  </button>
                )}
                <button
                  type="button"
                  className="bp-v2-tab-expand"
                  data-action="open-kit-modal"
                  title="Apri scheda completa Kit & Passive"
                  onClick={() => {
                    sfxConfirm();
                    setKitModalOpen(true);
                  }}
                >
                  ⤢
                </button>
              </div>

              <div className="bp-v2-tab-body rs-passive-scroll">
                {dossierTab === 'passives' && (
                  <div className="bp-v2-passives-list" data-density={inspectedDensity}>
                    {inspectedPassives.length > 0 ? (
                      inspectedPassives.map((p) => {
                        const pMeta = passiveVisualMeta(p);
                        return (
                          <div key={p.id} className="bp-v2-passive-card" data-tone={pMeta.tone}>
                            <div className="bp-v2-passive-card-head">
                              <strong>{p.name}</strong>
                              <span className="bp-v2-passive-cat">{pMeta.category}</span>
                            </div>
                            <p><PassiveText text={p.effect} /></p>
                          </div>
                        );
                      })
                    ) : (
                      <p className="bp-v2-empty-note">Nessuna passiva automatica per questo personaggio.</p>
                    )}
                  </div>
                )}

                {dossierTab === 'kit' && inspectedKit && (
                  <div className="bp-v2-mini-kit-grid">
                    {inspectedKit.cards.map((skill) => (
                      <div key={skill.id} className="bp-v2-mini-skill">
                        <div className="bp-v2-mini-skill-icon">
                          <SkillCardIcon
                            archetype={skill.animationArchetype}
                            category={skill.category}
                            element={inspectedKit.element}
                            rank={2}
                          />
                        </div>
                        <div className="bp-v2-mini-skill-copy">
                          <small>{SKILL_CAT_LABELS[skill.category]}</small>
                          <strong>{skill.name}</strong>
                          <span>★1 {skill.ranks[1].summary}</span>
                        </div>
                      </div>
                    ))}
                    <div className="bp-v2-mini-skill is-ultimate">
                      <div className="bp-v2-mini-skill-icon">
                        <SkillCardIcon
                          archetype={inspectedKit.ultimateCard.animationArchetype}
                          category="ultimate"
                          element={inspectedKit.element}
                          rank={3}
                          isUltimate
                        />
                      </div>
                      <div className="bp-v2-mini-skill-copy">
                        <small>★ ULTIMA · 5 SFERE</small>
                        <strong>{inspectedKit.ultimateCard.name}</strong>
                        <span>{inspectedKit.ultimateCard.ranks[3].summary}</span>
                      </div>
                    </div>
                  </div>
                )}

                {dossierTab === 'tonics' && !ghostMode && (
                  <div className="bp-tonic-grid bp-v2-tonic-grid" role="radiogroup" aria-label="Elisir pre-scontro">
                    <button
                      type="button"
                      className="bp-tonic-tile"
                      aria-pressed={selectedTonic === 'none'}
                      onClick={() => onSelectTonic('none')}
                    >
                      <TonicIllustration tonicId="none" size={32} />
                      <span className="bp-tonic-copy">
                        <strong>Nessuno</strong>
                        <small>0 pozioni</small>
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
                        <TonicIllustration tonicId={tonic.id} size={32} />
                        <span className="bp-tonic-copy">
                          <strong>{tonic.nome}</strong>
                          <small>{tonic.summary}</small>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* PINNED LAUNCH DOCK */}
          <div className="rs-scouting-actions bp-v2-launch-dock">
            <button
              type="button"
              className="rs-action bp-v2-start-cta"
              disabled={!squadCheck.ok}
              onMouseEnter={() => sfxHover()}
              onClick={() => {
                sfxConfirm();
                onStartBattle();
              }}
            >
              <Glyph name="sword" size={18} />
              <span>Inizia scontro</span>
              <Glyph name="arrow" size={16} />
            </button>
            <div className="bp-v2-secondary-actions">
              {!dailyMode && onToggleSkipScouting && (
                <button
                  type="button"
                  className="rs-toggle-pill"
                  aria-pressed={!!skipScouting}
                  onClick={() => onToggleSkipScouting(!skipScouting)}
                >
                  Salta prep: {skipScouting ? 'On' : 'Off'}
                </button>
              )}
              {autoFarmEligible && autoFarmConfig && autoFarmEfficiency && onChangeAutoFarmConfig && onStartAutoFarm && (
                <button
                  type="button"
                  className="rs-toggle-pill bp-autofarm-cta"
                  disabled={!squadCheck.ok}
                  onMouseEnter={() => sfxHover()}
                  onClick={() => {
                    sfxConfirm();
                    setAutoFarmModalOpen(true);
                  }}
                >
                  AFK · {autoFarmEfficiency.isFrontier ? '100%' : `${Math.round(autoFarmEfficiency.ffFactor * 100)}%`}
                </button>
              )}
            </div>
          </div>
        </article>
      </div>

      {/* FRAMED KIT & PASSIVES MODAL (useful on compact mobile landscape or full expansion) */}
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
                onClick={() => {
                  onSwitchZone(autoFarmEfficiency.frontierZone.id);
                  setAutoFarmModalOpen(false);
                }}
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
              onClick={() => {
                sfxConfirm();
                setAutoFarmModalOpen(false);
                onStartAutoFarm();
              }}
            >
              <Glyph name="sword" size={18} />
              <span>Avvia Auto-Farm AFK</span>
            </button>
          </div>
        </div>
      )}

      {/* FLOATING VERTICAL DRAG GHOST */}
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
              <span>{SLOT_LABELS[equipModalSlot].singular} per {equipTargetName}</span>
              <button type="button" className="bp-mini-btn" onClick={() => setEquipModalSlot(null)}>
                Chiudi
              </button>
            </div>
            <div className="bp-modal-list">
              <button
                type="button"
                className={`bp-modal-item${!game.save.equipped[equipTargetName]?.[equipModalSlot] ? ' is-selected' : ''}`}
                onClick={() => {
                  sfxSwitch();
                  game.unequip(equipTargetName, equipModalSlot);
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
                  (game.save.equipped[equipTargetName]?.[equipModalSlot]?.nome === item.nome ||
                    game.equipmentOwnership.stock.some((s) => s.item.nome === item.nome && s.available > 0)),
              ).map((item) => {
                const isSelected = game.save.equipped[equipTargetName]?.[equipModalSlot]?.nome === item.nome;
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
                      game.equip(equipTargetName, equipModalSlot, item.nome);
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
