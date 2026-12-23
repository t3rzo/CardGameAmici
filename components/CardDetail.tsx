'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getImageProps } from 'next/image';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Glyph } from './redesign/RisonanzaUI';
import { CardAura } from './redesign/CardAura';
import { rarityPresentation } from '@/lib/rarity-presentation';
import EquipModal from './EquipModal';
import { useGame } from './GameProvider';
import RarityCounter from './RarityCounter';
import SafeImg from './SafeImg';
import { hasCardSound, imageUrl, soundUrl } from '@/lib/assets';
import { publicMediaUrl } from '@/lib/battle2d-cdn';
import type { Card } from '@/lib/data/cards';
import { SLOT_LABELS, type EquipmentItem, type EquipSlot } from '@/lib/data/equipment';
import type { EquipmentReason } from '@/lib/game/equipment-ownership';
import { isOwned } from '@/lib/game/collection';
import { MAX_PRESTIGE_RANK, PRESTIGE_DUST_COSTS } from '@/lib/game/pity-and-duplicates';
import {
  cardLevelMultipliers,
  cardLevelUpCost,
  cardMasteryTitle,
  cardMasteryXpNeeded,
  getCardLevel,
  MAX_CARD_MASTERY_LEVEL,
} from '@/lib/game/card-mastery';
import { flash, pastaRain, playGlitchSound, spawnParticles } from '@/lib/fx';
import { RARITY_COLORS } from '@/lib/rarity';
import { sumStats } from '@/lib/game/stats';
import { HP_MULTIPLIER, playerBattleStats } from '@/lib/game/battle';
import { createCardAudio, type CardAudioController, type CardAudioState } from '@/lib/card-audio';
import { setExternalAudioActive } from '@/lib/audio/music-engine';
import { characterPassives } from '@/lib/data/passives';
import { passiveDensity, passiveVisualMeta } from '@/lib/passive-format';
import CharacterPassivesPanel from './CharacterPassivesPanel';
import CharacterKitPreview from './CharacterKitPreview';
import './redesign/passives.css';

const STAT_ROWS = [
  { key: 'attack', label: 'Attacco', cls: 'stat-forza' },
  { key: 'health', label: 'HP effettivi', cls: 'stat-mentalità' },
  { key: 'defense', label: 'Difesa', cls: 'stat-tecnica' },
  { key: 'speed', label: 'Velocità', cls: 'stat-velocità' },
] as const;

const SLOTS: EquipSlot[] = ['weapon', 'armor', 'accessory'];
const CYBER_CARD = 'Michele e Cesarini';
const EQUIPMENT_MESSAGES: Record<EquipmentReason, string> = {
  'card-unavailable': 'Devi possedere questa carta prima di equipaggiarla.',
  'unknown-item': 'Questo oggetto non è disponibile nel catalogo.',
  'wrong-slot': 'Questo oggetto non è adatto allo slot scelto.',
  'insufficient-copies': 'Non ci sono copie libere. Rimuovi un’assegnazione o trova un’altra copia.',
  'save-unavailable': 'Impossibile aggiornare il salvataggio. Ricarica e riprova.',
};

type Phase = 'normal' | 'glitch' | 'cyber';

export default function CardDetail({ card, onCyber }: { card: Card; onCyber: () => void }) {
  const game = useGame();
  const router = useRouter();
  const [barsOn, setBarsOn] = useState(false);
  const [audioState, setAudioState] = useState<CardAudioState | 'waiting'>('waiting');
  const [audioMuted, setAudioMuted] = useState(false);
  const mutedRef = useRef(false);
  const [phase, setPhase] = useState<Phase>('normal');
  const [slot, setSlot] = useState<EquipSlot | null>(null);
  const [equipmentMessage, setEquipmentMessage] = useState('');
  const audioRef = useRef<CardAudioController | null>(null);
  const equipmentDialog = useRef<HTMLDialogElement>(null);
  const onCyberRef = useRef(onCyber);
  onCyberRef.current = onCyber;

  const isCyberCard = card.name === CYBER_CARD;
  const hasAudio = hasCardSound(card.name);
  const owned = isOwned(game.collection, card.name);
  const meta = game.cardMeta?.[card.name];
  const resonanceDust = game.resonanceDust ?? 0;
  const copies = owned ? (meta?.copies ?? 1) : 0;
  const prestige = owned ? (meta?.prestige ?? 0) : 0;
  const nextPrestigeCost = prestige < MAX_PRESTIGE_RANK ? (PRESTIGE_DUST_COSTS[prestige] ?? 250) : null;
  const canUpgradePrestige = owned && game.ready && game.saving !== false && nextPrestigeCost !== null && resonanceDust >= nextPrestigeCost;
  const cardLevel = owned ? getCardLevel(game.collection, card.name) : 1;
  const levelMult = cardLevelMultipliers(cardLevel);
  const levelUpCosts = owned ? cardLevelUpCost(cardLevel) : null;
  const stats = playerBattleStats(card, game.equipmentOwnership, cardLevel);
  const equipped = owned ? game.save.equipped[card.name] ?? {} : {};
  const assignments = game.equipmentOwnership.assignments.filter(a => a.cardName === card.name || a.status === 'pending');
  const selectedAssignment = slot ? game.equipmentOwnership.assignments.find(a => a.cardName === card.name && a.slot === slot) : undefined;

  useEffect(() => {
    const timers: number[] = [];
    const cleanups: Array<() => void> = [];
    const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));
    let activeAudio: CardAudioController | null = null;
    setAudioState('waiting');
    setAudioMuted(false);
    mutedRef.current = false;

    const startAudio = () => {
      if (!hasAudio) {
        setAudioState('idle');
        return;
      }
      activeAudio = createCardAudio(soundUrl(card.name), setAudioState);
      audioRef.current = activeAudio;
      activeAudio.setMuted(mutedRef.current);
      activeAudio.play();
    };

    flash();
    later(() => setBarsOn(true), 300);
    later(() => cleanups.push(spawnParticles(card.rarity, 20)), 2000);

    if (isCyberCard) {
      later(() => {
        setPhase('glitch');
        playGlitchSound();
        later(() => {
          setPhase('cyber');
          onCyberRef.current();
          document.body.classList.add('body-segreto');
          startAudio();
        }, 1300);
      }, 1500);
    } else {
      startAudio();
    }
    if (card.name === 'Michele e Stepan') cleanups.push(pastaRain());

    return () => {
      timers.forEach(clearTimeout);
      cleanups.forEach((fn) => fn());
      activeAudio?.dispose();
      if (audioRef.current === activeAudio) audioRef.current = null;
      document.body.classList.remove('body-segreto');
    };
  }, [card.name, card.rarity, hasAudio, isCyberCard]);

  function fight() {
    if (game.ready && isOwned(game.snapshot().collection, card.name)) router.push(`/battle?card=${encodeURIComponent(card.name)}`);
    else game.notify('Sblocca questa carta nelle evocazioni per usarla in combattimento.');
  }

  function equip(item: EquipmentItem) {
    if (!slot) return;
    const result = game.equip(card.name, slot, item.nome);
    const message = result.ok ? (result.changed ? `✓ ${item.nome} equipaggiato!` : 'Oggetto già assegnato.') : EQUIPMENT_MESSAGES[result.reason];
    setEquipmentMessage(message);
    if (result.ok) { game.notify(message); setSlot(null); }
  }

  function unequip(cardName: string, targetSlot: EquipSlot) {
    const result = game.unequip(cardName, targetSlot);
    const message = result.ok ? 'Assegnazione rimossa. Le copie nell’inventario sono conservate.' : EQUIPMENT_MESSAGES[result.reason];
    setEquipmentMessage(message);
    game.notify(message);
  }

  useEffect(() => {
    const voicePlaying = audioState === 'playing' && !audioMuted;
    setExternalAudioActive(voicePlaying);
    return () => {
      setExternalAudioActive(false);
    };
  }, [audioState, audioMuted]);

  useEffect(() => {
    const dialog = equipmentDialog.current;
    if (slot && dialog && !dialog.open) dialog.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, [slot]);

  const cyber = phase === 'cyber';
  const pausable = audioState === 'playing' || audioState === 'loading';
  const badgeText = cyber ? rarityPresentation(card).label : isCyberCard ? 'comune' : card.rarity;
  const passives = characterPassives(card.name);
  const passivesDensity = passiveDensity(passives.length);
  const { props: portrait } = getImageProps({ src: imageUrl(card.name), alt: card.name, width: 900, height: 1125, priority: true, sizes: '(max-width: 800px) 90vw, 40vw' });

  return (
    <article className="rs-detail" data-phase={phase} data-prestige={prestige > 0 ? prestige : undefined} style={{ '--card-rarity': RARITY_COLORS[card.rarity], '--portrait-position': card.name === 'Umberto Cesarini' ? '15% 50%' : undefined } as CSSProperties} aria-labelledby="rs-detail-name">
      <div className="rs-detail-visual">
        <div className="rs-detail-photo"><SafeImg {...portrait} fetchPriority="high" /><div className="rs-detail-photo-shade" /><CardAura card={isCyberCard && !cyber ? { name: card.name, rarity: 'comune' } : card} /></div>
        <span className="rs-detail-rarity"><Glyph name="star" size={17} />{badgeText}</span>
        {prestige > 0 && <span className="rs-detail-prestige-badge" aria-label={`Prestigio ${prestige}`}>{'★'.repeat(prestige)} Prestigio {prestige}</span>}
        <div className="rs-detail-photo-caption"><span>Una carta. Una storia.</span><strong>{owned ? `Nella collezione · livello ${game.collection[card.name].level}${copies > 1 ? ` · ×${copies} copie` : ''}` : 'Ancora da incontrare'}</strong></div>
        {isCyberCard && <span className="rs-detail-signal" role="status">{cyber ? 'Connessione stabilita' : 'Connessione in corso…'}</span>}
      </div>

      <div className="rs-detail-info">
        <div className="rs-detail-heading"><h1 id="rs-detail-name">{card.name}</h1><div className="rs-detail-score"><strong>{sumStats(stats)}</strong><span>totale effettivo</span></div></div>
        <p className="rs-detail-story">{isCyberCard && !cyber ? 'Analisi dati in corso…' : card.desc}</p>
        <div className="rs-detail-passives-bar" data-density={passivesDensity}>
          <div className="rs-detail-passives-bar-head">
            <span className="rs-detail-passives-bar-label">
              {passives.length > 0 ? `${passives.length === 1 ? '1 passiva' : `${passives.length} passive`} del personaggio` : 'Passive'}
            </span>
            <a className="rs-detail-passives-link" href="#rs-card-passives">
              Leggi le passive
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M12 4v16m-6-6 6 6 6-6" /></svg>
            </a>
          </div>
          {passives.length > 0 && (
            <div className="rs-detail-passive-chips" aria-label={`Elenco rapido passive di ${card.name}`}>
              {passives.map((passive) => {
                const passiveMeta = passiveVisualMeta(passive);
                return (
                  <a
                    key={passive.id}
                    href={`#rs-passive-${passive.id}`}
                    className="rs-detail-passive-chip"
                    data-tone={passiveMeta.tone}
                  >
                    {passive.name}
                  </a>
                );
              })}
            </div>
          )}
        </div>

        <section className="rs-detail-stats" aria-label="Statistiche della carta">
          <h2>Il suo carattere · Lv. {cardLevel}</h2>
          {STAT_ROWS.map((row) => <div key={row.key} className={`rs-detail-stat ${row.cls}`}>
            <span>{row.label}</span><strong>{stats[row.key]}</strong>
            <div className="rs-detail-stat-track" aria-hidden="true"><span style={{ width: `${barsOn ? Math.min(100, stats[row.key] / (row.key === 'health' ? HP_MULTIPLIER : 1)) : 0}%` }} /></div>
          </div>)}
          <p>Vita base: {card.stats.health} · Critico: {Math.round(stats.critChance * 100)}%. Valori con livello (Lv. {cardLevel}) ed equipaggiamenti.</p>
        </section>

        {owned && (() => {
          const entry = game.collection[card.name];
          const needed = cardMasteryXpNeeded(cardLevel);
          const atCap = cardLevel >= MAX_CARD_MASTERY_LEVEL;
          const xpPct = atCap ? 100 : Math.min(100, Math.round((entry.xp / Math.max(1, needed)) * 100));
          const atkPct = Math.round((levelMult.attack - 1) * 100);
          const defPct = Math.round((levelMult.health - 1) * 100);
          return (
            <section className="rs-detail-levelup" aria-label="Livello e potenziamento">
              <div className="rs-detail-levelup-head">
                <h2>Livello {cardLevel}/{MAX_CARD_MASTERY_LEVEL} · {cardMasteryTitle(cardLevel)}</h2>
                <span className="rs-detail-levelup-bonus">+{atkPct}% ATT · +{defPct}% HP/DIF</span>
              </div>
              <div className="rs-detail-levelup-bar" role="progressbar" aria-valuenow={xpPct} aria-valuemin={0} aria-valuemax={100}>
                <span style={{ width: `${xpPct}%` }} />
              </div>
              <p style={{ margin: 0, fontSize: 12, opacity: 0.85 }}>
                {atCap
                  ? 'Livello massimo raggiunto! Questo personaggio esprime il pieno potenziale in PvE e PvP.'
                  : `${entry.xp}/${needed} XP (guadagna XP combattendo o potenzia subito qui sotto).`}
              </p>
              {levelUpCosts && (
                <div className="rs-detail-levelup-actions">
                  <button
                    type="button"
                    className="rs-levelup-btn"
                    data-testid="rs-levelup-fragments"
                    disabled={!game.ready || game.saving === false || game.currency < levelUpCosts.fragments}
                    onClick={() => game.levelUpCard(card.name, 'fragments')}
                  >
                    ⬆️ +1 Livello · {levelUpCosts.fragments} Fragment
                  </button>
                  <button
                    type="button"
                    className="rs-levelup-btn is-dust"
                    data-testid="rs-levelup-dust"
                    disabled={!game.ready || game.saving === false || resonanceDust < levelUpCosts.dust}
                    onClick={() => game.levelUpCard(card.name, 'dust')}
                  >
                    ✨ +1 Livello · {levelUpCosts.dust} Polvere
                  </button>
                </div>
              )}
            </section>
          );
        })()}

        <CharacterKitPreview cardName={card.name} />

        <section className="rs-card-audio" aria-label="Audio della carta">
          {hasAudio ? <>
            <div className="rs-detail-audio">
              <button type="button" className="rs-audio-start" aria-describedby="rs-card-audio-status" disabled={audioState === 'waiting'} onClick={() => pausable ? audioRef.current?.pause() : audioRef.current?.play()}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d={pausable ? 'M8 4v16M16 4v16' : 'm8 4 12 8-12 8Z'} /></svg>
                {audioState === 'waiting' ? 'Audio in preparazione' : audioState === 'loading' ? 'Annulla avvio audio' : audioState === 'playing' ? 'Pausa audio' : audioState === 'paused' ? 'Riprendi audio' : audioState === 'ended' ? 'Riascolta audio' : audioState === 'error' ? 'Riprova audio' : 'Riproduci audio'}
              </button>
              <button type="button" className="rs-audio-start" aria-pressed={audioMuted} aria-describedby="rs-card-audio-status" onClick={() => {
                const muted = !mutedRef.current;
                mutedRef.current = muted;
                setAudioMuted(muted);
                audioRef.current?.setMuted(muted);
              }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M11 4 6 8H3v8h3l5 4Z" />{audioMuted ? <path d="m16 9 5 6m0-6-5 6" /> : <path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" />}</svg>
                Silenzia audio
              </button>
              {audioState === 'playing' && !audioMuted && <div className="audio-viz" aria-hidden="true">{Array.from({ length: 7 }, (_, i) => <div key={i} className="bar" />)}</div>}
            </div>
            <p id="rs-card-audio-status" role="status">{audioState === 'blocked' ? 'Il browser non ha avviato l’audio. Premi Riproduci audio per ascoltarlo.' : audioState === 'error' ? 'Audio non disponibile per questa carta. Puoi riprovare.' : audioState === 'ended' ? 'Riproduzione terminata.' : audioState === 'paused' ? 'Audio in pausa.' : audioState === 'playing' ? 'Riproduzione in corso.' : audioState === 'idle' ? 'Premi Riproduci audio per ascoltare la carta.' : ''}{audioMuted ? ' Audio silenziato.' : ''}</p>
          </> : <p id="rs-card-audio-status" role="status">Nessuna traccia audio associata a questa carta.</p>}
        </section>

        <div className="rs-detail-actions">
          <button type="button" className="rs-action" disabled={!game.ready || !owned} onClick={fight}><span><Glyph name="sword" size={19} />Combatti con {card.name}</span></button>
          {owned ? <span className="rs-detail-owned" role="status">✓ Nella Collezione</span> : <><p>Questa carta è consultabile. Sbloccala nelle evocazioni per usarla in combattimento.</p><Link className="rs-detail-collect" href="/summon">Vai alle evocazioni</Link></>}
        </div>

        <section className="rs-detail-equipment" aria-label="Equipaggiamento">
          <h2>Al suo fianco</h2>
          <div className="rs-detail-slots">{SLOTS.map((s) => {
            const item = equipped[s];
            return <button type="button" key={s} className="rs-detail-slot" disabled={!owned} aria-label={`Scegli ${SLOT_LABELS[s].singular.toLowerCase()}`} onClick={() => { setEquipmentMessage(''); setSlot(s); }}>
              <span aria-hidden="true">{SLOT_LABELS[s].icon}</span><span>{SLOT_LABELS[s].singular}<strong style={{ color: item ? RARITY_COLORS[item.rarity] : undefined }}>{item ? item.nome : 'Nessun oggetto'}</strong></span>
            </button>;
          })}</div>
          {!owned && <p>Possiedi questa carta per assegnarle nuovi oggetti.</p>}
          {!slot && equipmentMessage && <p role="status">{equipmentMessage}</p>}
          {assignments.length > 0 && <ul aria-label="Assegnazioni equipaggiamento">{assignments.map(a => (
            <li key={`${a.cardName}|${a.slot}`}>
              <p><strong>{a.itemName}</strong> · {a.cardName} · {SLOT_LABELS[a.slot].singular}</p>
              {a.status === 'pending' && <p><strong>Da regolarizzare</strong> — {a.reasons.map(reason => EQUIPMENT_MESSAGES[reason]).join(' ')}</p>}
              <button type="button" className="rs-detail-collect" aria-label={`Rimuovi ${a.itemName} da ${a.cardName}`} onClick={() => unequip(a.cardName, a.slot)}>Rimuovi assegnazione</button>
            </li>
          ))}</ul>}
        </section>

        <section className="rs-detail-prestige" aria-label="Maestria e Prestigio">
          <div className="rs-detail-prestige-head">
            <h2>Maestria e Prestigio</h2>
            <span className="rs-detail-prestige-dust">Polvere di Risonanza: <strong>{resonanceDust}</strong></span>
          </div>
          <div className="rs-detail-prestige-meta">
            <span>Grado: <strong>{prestige}/{MAX_PRESTIGE_RANK}</strong>{prestige > 0 ? ` ${'★'.repeat(prestige)}` : ''}</span>
            <span>{owned ? `Copie trovate: ×${copies}` : 'Sblocca la carta per potenziarne il Prestigio'}</span>
            {owned && (() => {
              const entry = game.collection[card.name];
              const needed = cardMasteryXpNeeded(entry.level);
              const atCap = entry.level >= MAX_CARD_MASTERY_LEVEL;
              return (
                <span className="rs-detail-mastery-xp">
                  Maestria: <strong>Lv. {entry.level} · {cardMasteryTitle(entry.level)}</strong> ({atCap ? 'Livello massimo' : `${entry.xp}/${needed} XP`})
                </span>
              );
            })()}
          </div>
          <p>Il Prestigio è puramente cosmetico: impreziosisce cornice e sigillo della carta senza alterare le statistiche di combattimento.</p>
          {owned && nextPrestigeCost !== null && (
            <div className="rs-detail-prestige-actions">
              <button
                type="button"
                className="rs-prestige-upgrade"
                disabled={!canUpgradePrestige}
                onClick={() => {
                  const ok = game.upgradePrestige?.(card.name);
                  if (!ok) game.notify('Polvere di Risonanza insufficiente o salvataggio non disponibile.');
                }}
              >
                ✦ Potenzia a Prestigio {prestige + 1} · {nextPrestigeCost} Polvere
              </button>
              {resonanceDust < nextPrestigeCost && (
                <p className="rs-prestige-hint">Servono altri {nextPrestigeCost - resonanceDust} Polvere (da duplicati, traguardi o Sfida del Giorno).</p>
              )}
            </div>
          )}
          {owned && nextPrestigeCost === null && (
            <p className="rs-prestige-max" role="status">★ Prestigio massimo raggiunto ({MAX_PRESTIGE_RANK}/{MAX_PRESTIGE_RANK}).</p>
          )}
        </section>
        {card.extraGif && <details className="rs-detail-scene"><summary>Il suo mondo</summary>{card.extraGif.endsWith('.mp4') ? <video src={publicMediaUrl(card.extraGif)} autoPlay loop muted playsInline preload="metadata" aria-label={`Scena di ${card.name}`} /> : <SafeImg src={publicMediaUrl(card.extraGif)} loading="lazy" alt={`Scena di ${card.name}`} />}<p className="rs-detail-motion-note">La scena animata è nascosta perché hai attivato la riduzione del movimento.</p></details>}
        <CharacterPassivesPanel name={card.name} id="rs-card-passives" />
        <section className="rs-detail-company" aria-label="La tua collezione per rarità"><h2>La tua compagnia, per rarità</h2><RarityCounter /></section>
      </div>

      <dialog className="rs-equipment-dialog" ref={equipmentDialog} aria-label={`Equipaggia ${card.name}`}
        onCancel={(event) => { event.preventDefault(); setSlot(null); }}
        onClick={(event) => { if (event.target === event.currentTarget) setSlot(null); }}>
        {slot && <EquipModal embedded slot={slot} cardName={card.name} stock={game.equipmentOwnership.stock} selectedItemName={selectedAssignment?.itemName} selectedUsable={selectedAssignment?.status === 'usable'} message={equipmentMessage} onPick={equip} onClose={() => setSlot(null)} />}
      </dialog>
    </article>
  );
}
