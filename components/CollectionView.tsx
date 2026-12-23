'use client';

import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getImageProps } from 'next/image';
import { useGame } from './GameProvider';
import SafeImg from './SafeImg';
import SaveTools from './SaveTools';
import CatalogFrame from './redesign/CatalogFrame';
import { Glyph } from './redesign/RisonanzaUI';
import { CardAura } from './redesign/CardAura';
import { rarityPresentation } from '@/lib/rarity-presentation';
import { imageUrl } from '@/lib/assets';
import { sfxConfirm, sfxHover } from '@/lib/audio/global-sfx';
import { CARDS } from '@/lib/data/cards';
import { EQUIPMENT, SLOT_LABELS } from '@/lib/data/equipment';
import { characterPassives } from '@/lib/data/passives';
import { ZONE_TERRAINS } from '@/lib/game/arena-rules';
import {
  ARCHETYPE_LABELS,
  cardArchetypes,
  collectionPoints,
  filterAndSortCollection,
  ownedCards,
  type CollectionSort,
  type PassiveArchetype,
} from '@/lib/game/collection';
import { passiveDensity, passiveVisualMeta, type PassiveTone } from '@/lib/passive-format';
import { RARITIES, RARITY_COLORS, type Rarity } from '@/lib/rarity';
import { cardMasteryTitle } from '@/lib/game/card-mastery';
import PassiveText from './PassiveText';
import './redesign/passives.css';
import './redesign/collection.css';

const ARCHETYPE_TONES: Readonly<Record<Exclude<PassiveArchetype, 'all'>, PassiveTone>> = {
  signature: 'gold',
  surge: 'ember',
  growth: 'gold',
  siphon: 'emerald',
  ward: 'azure',
  counter: 'amethyst',
};

const ARCHETYPE_OPTIONS: readonly PassiveArchetype[] = [
  'all',
  'signature',
  'surge',
  'growth',
  'siphon',
  'ward',
  'counter',
];

const SORT_OPTIONS: readonly { value: CollectionSort; label: string }[] = [
  { value: 'acquired', label: 'Ordine di raccolta' },
  { value: 'rarity', label: 'Rarità (alta → bassa)' },
  { value: 'power', label: 'Punti totali' },
  { value: 'attack', label: 'Attacco' },
  { value: 'copies', label: 'Numero copie' },
  { value: 'prestige', label: 'Prestigio' },
];

export default function CollectionView() {
  const router = useRouter();
  const { collection, cardMeta, equipmentOwnership, resonanceDust = 0, ready } = useGame();
  const [rarityFilter, setRarityFilter] = useState<Rarity | 'all'>('all');
  const [archetypeFilter, setArchetypeFilter] = useState<PassiveArchetype>('all');
  const [sortBy, setSortBy] = useState<CollectionSort>('rarity');
  const [backupOpen, setBackupOpen] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.hash === '#save-tools') {
      setBackupOpen(true);
    }
  }, []);

  useEffect(() => {
    if (!backupOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBackupOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [backupOpen]);

  const owned = useMemo(() => ownedCards(collection), [collection]);
  const visible = useMemo(
    () =>
      filterAndSortCollection(owned, {
        rarity: rarityFilter,
        archetype: archetypeFilter,
        sort: sortBy,
        cardMeta,
      }),
    [owned, rarityFilter, archetypeFilter, sortBy, cardMeta],
  );

  const equippedCountByCard = useMemo(() => {
    const counts = new Map<string, number>();
    for (const assignment of equipmentOwnership.assignments) {
      if (assignment.status !== 'usable') continue;
      counts.set(assignment.cardName, (counts.get(assignment.cardName) ?? 0) + 1);
    }
    return counts;
  }, [equipmentOwnership]);

  const progress = CARDS.length ? Math.min(100, (owned.length / CARDS.length) * 100) : 0;
  const activeFilters = rarityFilter !== 'all' || archetypeFilter !== 'all';

  return (
    <CatalogFrame activePath="/collection">
      <div className="rs-collection-shell">
        <header className="rs-collection-topbar">
          <div className="rs-collection-topbar-left">
            <h1>Collezione</h1>
            <span className="rs-collection-stat-chip">
              <strong>{owned.length}<span>/{CARDS.length}</span></strong>
              <span className="rs-company-progress" role="progressbar" aria-label="Completamento collezione" aria-valuenow={owned.length} aria-valuemin={0} aria-valuemax={CARDS.length}><span style={{ width: `${progress}%` }} /></span>
            </span>
            <span className="rs-collection-stat-chip">
              <strong>{collectionPoints(collection)}</strong> pt · <strong className="rs-company-dust">{resonanceDust}</strong> Polvere di Risonanza
            </span>
          </div>

          <div className="rs-collection-topbar-right">
            {owned.length > 0 && (
              <div className="rs-collection-filters-inline" aria-label="Filtra e ordina collezione">
                <select aria-label="Filtra per rarità" value={rarityFilter} onChange={(e) => setRarityFilter(e.target.value as Rarity | 'all')}>
                  <option value="all">Tutte le rarità</option>
                  {RARITIES.map((r) => (
                    <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</option>
                  ))}
                </select>
                <select aria-label="Filtra per archetipo passive" value={archetypeFilter} onChange={(e) => setArchetypeFilter(e.target.value as PassiveArchetype)}>
                  {ARCHETYPE_OPTIONS.map((key) => (
                    <option key={key} value={key}>{ARCHETYPE_LABELS[key]}</option>
                  ))}
                </select>
                <select aria-label="Ordina collezione" value={sortBy} onChange={(e) => setSortBy(e.target.value as CollectionSort)}>
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
                {activeFilters && (
                  <button
                    type="button"
                    className="rs-company-reset"
                    onClick={() => { setRarityFilter('all'); setArchetypeFilter('all'); }}
                  >
                    Reset
                  </button>
                )}
              </div>
            )}
            <button
              type="button"
              className="rs-backup-trigger-btn"
              onClick={() => { sfxConfirm(); setBackupOpen(true); }}
            >
              Salvataggio
            </button>
          </div>
        </header>

        <div className="rs-app-scroll-pane" aria-label="Carte della collezione">
          {!ready && <p role="status" className="rs-company-loading">Caricamento della collezione…</p>}
          {ready && owned.length === 0 && <section className="rs-company-empty">
            <Glyph name="cards" size={44} /><h2>Il primo incontro ti aspetta.</h2><p>Le carte che raccogli appariranno qui, insieme ai loro livelli e alle statistiche.</p>
            <Link href="/summon" className="rs-action"><span>Entra nelle evocazioni <Glyph name="star" size={18} /></span></Link>
          </section>}

          {owned.length > 0 && visible.length === 0 && (
            <p role="status" className="rs-company-loading">Nessuna carta posseduta corrisponde ai filtri selezionati.</p>
          )}

          {visible.length > 0 && <div className="rs-company-grid">{visible.map(({ card, entry }, index) => {
        const meta = cardMeta?.[card.name];
        const copies = meta?.copies ?? 1;
        const prestige = meta?.prestige ?? 0;
        const equippedCount = equippedCountByCard.get(card.name) ?? 0;
        const archetypes = cardArchetypes(card.name);
        const passives = characterPassives(card.name);
        const density = passiveDensity(passives.length);
        const { props: portrait } = getImageProps({ src: imageUrl(card.name), alt: '', width: 360, height: 450, priority: index < 2, sizes: '(max-width: 580px) 90px, 122px' });
        return <article key={card.name} className="rs-company-card" data-prestige={prestige > 0 ? prestige : undefined} style={{ '--card-rarity': RARITY_COLORS[card.rarity], '--portrait-position': card.name === 'Umberto Cesarini' ? '15% 50%' : undefined, cursor: 'pointer' } as CSSProperties} onMouseEnter={() => sfxHover()} onClick={(e) => { if (!(e.target as HTMLElement).closest('a,button')) { sfxConfirm(); router.push(`/gallery?author=${encodeURIComponent(card.name)}`); } }}>
          <Link href={`/gallery?author=${encodeURIComponent(card.name)}`} className="rs-company-portrait" aria-label={`Apri scheda di ${card.name}`}>
            <SafeImg {...portrait} loading={index < 2 ? 'eager' : 'lazy'} /><CardAura card={card} />
          </Link>
          <div className="rs-company-card-heading">
            <span className="rs-company-rarity">{rarityPresentation(card).label}</span>
            <h2><Link href={`/gallery?author=${encodeURIComponent(card.name)}`}>{card.name}</Link></h2>
            <div className="rs-company-badges">
              <span className="rs-company-level">Livello {entry.level} · {cardMasteryTitle(entry.level)}</span>
              {copies > 1 && <span className="rs-company-copies">×{copies} copie</span>}
              {prestige > 0 && <span className="rs-company-prestige" aria-label={`Prestigio ${prestige}`}>★ Prestigio {prestige}</span>}
              {equippedCount > 0 && <span className="rs-company-equip" aria-label={`${equippedCount} equipaggiamenti su 3`}>Equip {equippedCount}/3</span>}
            </div>
            {archetypes.length > 0 && (
              <div className="rs-company-archetypes">
                {archetypes.map((a) => <span key={a} data-tone={ARCHETYPE_TONES[a]}>{ARCHETYPE_LABELS[a].split(' / ')[0]}</span>)}
              </div>
            )}
          </div>
          <dl className="rs-company-stats"><div><dt>Attacco</dt><dd>{card.stats.attack}</dd></div><div><dt>Vita</dt><dd>{card.stats.health}</dd></div><div><dt>Difesa</dt><dd>{card.stats.defense}</dd></div><div><dt>Velocità</dt><dd>{card.stats.speed}</dd></div></dl>
          {passives.length > 0 && (
            <div className="rs-company-passives" data-density={density} aria-label={`Passive di ${card.name}`}>
              <div className="rs-company-passives-head">
                <span className="rs-company-passives-label">Passive</span>
                <span className="rs-company-passives-count">{passives.length === 1 ? '1 passiva' : `${passives.length} passive`}</span>
              </div>
              <ul className="rs-company-passives-list">
                {passives.map((passive) => {
                  const pMeta = passiveVisualMeta(passive);
                  return (
                    <li key={passive.id} className="rs-company-passive-item" data-tone={pMeta.tone}>
                      <div className="rs-company-passive-title-row">
                        <strong className="rs-company-passive-name">{passive.name}</strong>
                        <span className="rs-company-passive-cat">{pMeta.category}</span>
                      </div>
                      <p className="rs-company-passive-effect" title={passive.effect}>
                        <PassiveText text={passive.effect} />
                      </p>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          <div className="rs-company-card-actions">
            <Link href={`/gallery?author=${encodeURIComponent(card.name)}`} className="rs-company-card-link">Scheda &amp; Equip <Glyph name="arrow" size={16} /></Link>
            <Link href={`/battle?card=${encodeURIComponent(card.name)}`} className="rs-company-card-fight"><Glyph name="sword" size={14} /> Combatti</Link>
          </div>
        </article>;
      })}</div>}

      <details className="rs-codex">
        <summary>Codice Sinergie &amp; Terreni<span>{EQUIPMENT.length} oggetti · {Object.keys(ZONE_TERRAINS).length} terreni</span></summary>
        <div className="rs-codex-body">
          <section aria-label="Terreni di zona">
            <h3>Terreni di zona (sospesi durante un Dominio)</h3>
            <ul className="rs-codex-list">
              {Object.values(ZONE_TERRAINS).map((t) => (
                <li key={t.id}><strong>{t.nome}</strong> ({t.zoneId}) — <PassiveText text={t.desc} /></li>
              ))}
            </ul>
          </section>
          <section aria-label="Sinergie equipaggiamento">
            <h3>Sinergie passive degli equipaggiamenti</h3>
            <ul className="rs-codex-list">
              {EQUIPMENT.filter((item) => item.synergy).map((item) => (
                <li key={item.nome}>
                  <span>{item.icon} <strong>{item.nome}</strong> ({SLOT_LABELS[item.slot].singular} · {item.rarity})</span>
                  <span> — <em>{item.synergy!.nome}</em>: <PassiveText text={item.synergy!.desc} /></span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </details>

          <div className="rs-company-gallery"><Link href="/gallery">Esplora tutti gli Amici</Link><Glyph name="arrow" size={16} /></div>
        </div>
      </div>

      {backupOpen && (
        <div className="rs-save-modal-backdrop" onClick={() => setBackupOpen(false)}>
          <div
            className="rs-save-modal-box"
            role="dialog"
            aria-modal="true"
            aria-label="Gestione del salvataggio"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="rs-save-modal-head">
              <h2>Backup &amp; Ripristino Salvataggio</h2>
              <button type="button" className="bp-mini-btn" onClick={() => setBackupOpen(false)}>
                Chiudi
              </button>
            </div>
            <div className="rs-save-modal-body rs-app-scroll-pane">
              <SaveTools appearance="risonanza" />
            </div>
          </div>
        </div>
      )}
    </CatalogFrame>
  );
}
