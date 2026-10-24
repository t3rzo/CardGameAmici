'use client';

import { useRouter } from 'next/navigation';
import { getImageProps } from 'next/image';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Glyph } from './redesign/RisonanzaUI';
import EquipModal from './EquipModal';
import { useGame } from './GameProvider';
import RarityCounter from './RarityCounter';
import SafeImg from './SafeImg';
import { imageUrl, soundUrl } from '@/lib/assets';
import type { Card } from '@/lib/data/cards';
import { SLOT_LABELS, type EquipmentItem, type EquipSlot } from '@/lib/data/equipment';
import { isOwned } from '@/lib/game/collection';
import { flash, pastaRain, playGlitchSound, spawnParticles } from '@/lib/fx';
import { RARITY_COLORS } from '@/lib/rarity';
import { sumStats } from '@/lib/game/stats';

const STAT_ROWS = [
  { key: 'attack', label: 'Attacco', cls: 'stat-forza' },
  { key: 'health', label: 'Vita', cls: 'stat-mentalità' },
  { key: 'defense', label: 'Difesa', cls: 'stat-tecnica' },
  { key: 'speed', label: 'Velocità', cls: 'stat-velocità' },
] as const;

const SLOTS: EquipSlot[] = ['weapon', 'armor', 'accessory'];
const CYBER_CARD = 'Michele e Cesarini';

type Phase = 'normal' | 'glitch' | 'cyber';

export default function CardDetail({ card, onCyber }: { card: Card; onCyber: () => void }) {
  const game = useGame();
  const router = useRouter();
  const [barsOn, setBarsOn] = useState(false);
  const [vizOn, setVizOn] = useState(false);
  const [phase, setPhase] = useState<Phase>('normal');
  const [slot, setSlot] = useState<EquipSlot | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const equipmentDialog = useRef<HTMLDialogElement>(null);
  const onCyberRef = useRef(onCyber);
  onCyberRef.current = onCyber;

  const isCyberCard = card.name === CYBER_CARD;
  const owned = isOwned(game.collection, card.name);
  const equipped = owned ? game.save.equipped[card.name] ?? {} : {};

  useEffect(() => {
    const timers: number[] = [];
    const cleanups: Array<() => void> = [];
    const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));

    const startAudio = () => {
      const audio = new Audio(soundUrl(card.name));
      audioRef.current = audio;
      audio.addEventListener('playing', () => setVizOn(true));
      audio.addEventListener('ended', () => setVizOn(false));
      // Il file può non esistere (asset rimossi dal repo) o l'autoplay essere bloccato: nessun visualizzatore.
      audio.play().catch(() => setVizOn(false));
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
      audioRef.current?.pause();
      document.body.classList.remove('body-segreto');
    };
  }, [card.name, card.rarity, isCyberCard]);

  function fight() {
    if (owned) router.push(`/battle?card=${encodeURIComponent(card.name)}`);
    else game.notify('Devi prima aggiungere questa carta alla collezione per combattere con lei!');
  }

  function equip(item: EquipmentItem) {
    game.updateSave((s) => ({
      ...s,
      equipped: { ...s.equipped, [card.name]: { ...s.equipped[card.name], [item.slot]: item } },
    }));
    game.notify(`✓ ${item.nome} equipaggiato!`);
    setSlot(null);
  }

  useEffect(() => {
    const dialog = equipmentDialog.current;
    if (slot && dialog && !dialog.open) dialog.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, [slot]);

  const cyber = phase === 'cyber';
  const badgeText = cyber ? 'NETRUNNER' : isCyberCard ? 'comune' : card.rarity;
  const { props: portrait } = getImageProps({ src: imageUrl(card.name), alt: card.name, width: 900, height: 1125, priority: true, sizes: '(max-width: 800px) 90vw, 40vw' });

  return (
    <article className="rs-detail" data-phase={phase} style={{ '--card-rarity': RARITY_COLORS[card.rarity], '--portrait-position': card.name === 'Umberto Cesarini' ? '15% 50%' : undefined } as CSSProperties} aria-labelledby="rs-detail-name">
      <div className="rs-detail-visual">
        <div className="rs-detail-photo"><SafeImg {...portrait} fetchPriority="high" /><div className="rs-detail-photo-shade" /></div>
        <span className="rs-detail-rarity"><Glyph name="star" size={17} />{badgeText}</span>
        <div className="rs-detail-photo-caption"><span>Una carta. Una storia.</span><strong>{owned ? `Nella collezione · livello ${game.collection[card.name].level}` : 'Ancora da incontrare'}</strong></div>
        {isCyberCard && <span className="rs-detail-signal" role="status">{cyber ? 'Connessione stabilita' : 'Connessione in corso…'}</span>}
      </div>

      <div className="rs-detail-info">
        <div className="rs-detail-heading"><h1 id="rs-detail-name">{card.name}</h1><div className="rs-detail-score"><strong>{sumStats(card.stats)}</strong><span>punti statistiche</span></div></div>
        <p className="rs-detail-story">{isCyberCard && !cyber ? 'Analisi dati in corso…' : card.desc}</p>

        <section className="rs-detail-stats" aria-label="Statistiche della carta">
          <h2>Il suo carattere</h2>
          {STAT_ROWS.map((row) => <div key={row.key} className={`rs-detail-stat ${row.cls}`}>
            <span>{row.label}</span><strong>{card.stats[row.key]}</strong>
            <div className="rs-detail-stat-track" aria-hidden="true"><span style={{ width: `${barsOn ? card.stats[row.key] : 0}%` }} /></div>
          </div>)}
        </section>

        {vizOn && <div className="rs-detail-audio" role="status"><div className="audio-viz" aria-hidden="true">{Array.from({ length: 7 }, (_, i) => <div key={i} className="bar" />)}</div><span>Audio in riproduzione</span></div>}

        <div className="rs-detail-actions">
          <button type="button" className="rs-action" onClick={fight}><span><Glyph name="sword" size={19} />Combatti con {card.name}</span></button>
          <button type="button" className="rs-detail-collect" onClick={() => game.toggleCard(card)}>{owned ? '✓ Nella Collezione' : '+ Aggiungi alla Collezione'}</button>
        </div>

        <section className="rs-detail-equipment" aria-label="Equipaggiamento">
          <h2>Al suo fianco</h2>
          <div className="rs-detail-slots">{SLOTS.map((s) => {
            const item = equipped[s];
            return <button type="button" key={s} className="rs-detail-slot" onClick={() => setSlot(s)}>
              <span aria-hidden="true">{SLOT_LABELS[s].icon}</span><span>{SLOT_LABELS[s].singular}<strong style={{ color: item ? RARITY_COLORS[item.rarity] : undefined }}>{item ? item.nome : 'Nessun oggetto'}</strong></span>
            </button>;
          })}</div>
        </section>
        {card.extraGif && <details className="rs-detail-scene"><summary>Il suo mondo</summary><SafeImg src={card.extraGif} loading="lazy" alt={`Scena di ${card.name}`} /><p className="rs-detail-motion-note">La scena animata è nascosta perché hai attivato la riduzione del movimento.</p></details>}
      </div>

      <section className="rs-detail-company" aria-label="La tua collezione per rarità"><h2>La tua compagnia, per rarità</h2><RarityCounter /></section>
      <dialog className="rs-equipment-dialog" ref={equipmentDialog} aria-label={`Equipaggia ${card.name}`}
        onCancel={(event) => { event.preventDefault(); setSlot(null); }}
        onClick={(event) => { if (event.target === event.currentTarget) setSlot(null); }}>
        {slot && <EquipModal embedded slot={slot} cardName={card.name} onPick={equip} onClose={() => setSlot(null)} />}
      </dialog>
    </article>
  );
}
