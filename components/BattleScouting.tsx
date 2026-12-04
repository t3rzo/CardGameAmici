'use client';

import type { Enemy } from '@/lib/data/enemies';
import type { Zone } from '@/lib/data/zones';
import { EQUIPMENT, SLOT_LABELS, type EquipSlot } from '@/lib/data/equipment';
import { enemyIntentForTurn, enemyPassivesFor } from '@/lib/data/enemy-passives';
import { terrainForZone } from '@/lib/game/arena-rules';
import { ownedCards } from '@/lib/game/collection';
import { equippedSynergies } from '@/lib/game/equipment';
import { cardCost, DEFAULT_COST_CAP, validateSquad } from '@/lib/game/squad';
import { GHOST_PVP_DECKS, PVP_COST_CAP, type GhostPvpDeck } from '@/lib/game/pvp-rules';
import { TONICS, type TonicId } from '@/lib/game/tonics';
import { useGame } from './GameProvider';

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
}

const SLOTS: readonly EquipSlot[] = ['weapon', 'armor', 'accessory'];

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

  function toggleReserve(name: string) {
    if (name === cardName) return;
    if (squadNames.includes(name)) {
      onChangeSquad(squadNames.filter((n) => n !== name));
    } else if (squadNames.length < 3) {
      onChangeSquad([...squadNames, name]);
    }
  }

  return (
    <section className="rs-scouting" aria-label="Preparazione scontro">
      <header>
        <h2>{ghostMode && ghostDeck ? `Arena Fantasma (1v1) · ${ghostDeck.title}` : dailyTitle ?? `Preparazione scontro · ${zone.nome}`}</h2>
        <p>
          {ghostMode && ghostDeck
            ? `PvP asincrono normalizzato · Rating ${ghostDeck.rating} · Premio vittoria: +${ghostDeck.rewardFragments} Fragment e +${ghostDeck.rewardDust} Polvere.`
            : <>Terreno <strong>{terrain.nome}</strong> — {terrain.desc}</>}
        </p>
      </header>

      <div className="rs-scouting-grid">
        <article className="rs-scouting-card">
          {ghostMode && ghostDeck && onSelectGhostDeck && (
            <div className="rs-scouting-controls" style={{ marginBottom: 12 }}>
              <label>
                Squadra fantasma avversaria
                <select value={ghostDeck.id} onChange={(e) => onSelectGhostDeck(e.target.value)}>
                  {GHOST_PVP_DECKS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title} (Rating {d.rating} · +{d.rewardFragments} FF / +{d.rewardDust} Polvere)
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          <h3>
            {ghostMode ? 'Titolare Fantasma · ' : isBoss ? 'BOSS · ' : ''}
            {enemy.nome} (Lv. {enemy.lvl})
          </h3>
          <p>
            HP {enemy.stats.health} · ATK {enemy.stats.attack} · DEF {enemy.stats.defense} · SPD {enemy.stats.speed}
          </p>
          {ghostMode && ghostDeck && (
            <p>
              <strong>Formazione fantasma (3):</strong> {ghostDeck.squad.join(' → ')}
            </p>
          )}
          <p>
            <strong>Intenzione iniziale:</strong> {firstIntent.label} — {firstIntent.detail}
          </p>
          {passives.length > 0 ? (
            <ul className="rs-scouting-list">
              {passives.map((p) => (
                <li key={p.id}>
                  <strong>{p.nome}</strong> — {p.desc}
                </li>
              ))}
            </ul>
          ) : (
            <p>{ghostMode ? 'Regole Arena Fantasma: statistiche normalizzate, solo attacchi normali e passive automatiche.' : 'Nessuna passiva speciale.'}</p>
          )}
        </article>

        <article className="rs-scouting-card rs-scouting-controls">
          <h3>Combattente e equipaggiamento</h3>
          <label>
            Carta titolare
            <select value={cardName} onChange={(e) => onChangeCard(e.target.value)}>
              {owned.map(({ card }) => (
                <option key={card.name} value={card.name}>
                  {card.name} ({card.rarity} · costo {cardCost(card)})
                </option>
              ))}
            </select>
          </label>

          {ghostMode ? (
            <p>Statistiche normalizzate: gli equipaggiamenti non applicano bonus in Arena Fantasma.</p>
          ) : SLOTS.map((slot) => {
            const current = game.save.equipped[cardName]?.[slot]?.nome ?? '';
            const available = EQUIPMENT.filter(
              (item) =>
                item.slot === slot &&
                (item.nome === current ||
                  game.equipmentOwnership.stock.some((s) => s.item.nome === item.nome && s.available > 0)),
            );
            return (
              <label key={slot}>
                {SLOT_LABELS[slot].icon} {SLOT_LABELS[slot].singular}
                <select
                  value={current}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (!value) game.unequip(cardName, slot);
                    else game.equip(cardName, slot, value);
                  }}
                >
                  <option value="">Nessuno</option>
                  {available.map((item) => (
                    <option key={item.nome} value={item.nome}>
                      {item.nome} ({item.rarity})
                    </option>
                  ))}
                </select>
              </label>
            );
          })}

          {activeSynergies.length > 0 && (
            <ul className="rs-scouting-list">
              {activeSynergies.map((s) => (
                <li key={s.id}>
                  <strong>{s.nome}</strong> — {s.desc}
                </li>
              ))}
            </ul>
          )}
        </article>

        <article className="rs-scouting-card rs-scouting-controls">
          {!ghostMode && <>
            <h3>Elisir pre-scontro ({potions} pozioni)</h3>
            <p>Consuma 1 pozione all’avvio per un bonus passivo automatico (nessun tasto in battaglia).</p>
            <div className="rs-tonic-options" role="radiogroup" aria-label="Elisir pre-scontro">
              <button
                type="button"
                className="rs-toggle-pill"
                aria-pressed={selectedTonic === 'none'}
                onClick={() => onSelectTonic('none')}
              >
                Nessuno
              </button>
              {TONICS.map((tonic) => (
                <button
                  key={tonic.id}
                  type="button"
                  className="rs-toggle-pill"
                  disabled={potions < 1}
                  aria-pressed={selectedTonic === tonic.id}
                  title={tonic.desc}
                  onClick={() => onSelectTonic(tonic.id)}
                >
                  {tonic.nome} · {tonic.summary}
                </button>
              ))}
            </div>
          </>}

          <h3>Squadra da 3 (Staffetta automatica)</h3>
          <p>
            Costo attuale: <strong>{squadCheck.totalCost}</strong>
            {effectiveCap !== null ? ` / ${effectiveCap}` : ''} · {squadNames.length}/3 carte
          </p>
          {!dailyMode && !ghostMode && (
            <button
              type="button"
              className="rs-toggle-pill"
              aria-pressed={costCapEnabled}
              onClick={() => onToggleCostCap(!costCapEnabled)}
            >
              Modalità Budget {DEFAULT_COST_CAP}: {costCapEnabled ? 'Attiva' : 'Disattiva'}
            </button>
          )}
          {owned.length > 1 && (
            <div className="rs-tonic-options rs-reserve-options">
              {owned
                .filter(({ card }) => card.name !== cardName)
                .sort((a, b) => Number(squadNames.includes(b.card.name)) - Number(squadNames.includes(a.card.name)))
                .map(({ card }) => {
                  const picked = squadNames.includes(card.name);
                  return (
                    <button
                      key={card.name}
                      type="button"
                      className="rs-toggle-pill"
                      aria-pressed={picked}
                      disabled={!picked && squadNames.length >= 3}
                      onClick={() => toggleReserve(card.name)}
                    >
                      {picked ? '✓ ' : '+ '}
                      {card.name} ({cardCost(card)})
                    </button>
                  );
                })}
            </div>
          )}
          {!squadCheck.ok && <p role="alert">{squadCheck.errors[0]}</p>}
        </article>
      </div>

      <div className="rs-scouting-actions">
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
          onClick={onStartBattle}
        >
          <span>Inizia scontro</span>
        </button>
      </div>
    </section>
  );
}
