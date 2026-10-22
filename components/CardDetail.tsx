'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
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

  const cyber = phase === 'cyber';
  const cardClass = cyber
    ? 'card rarity-cyberpunk'
    : `card ${isCyberCard ? 'rarity-comune' : `rarity-${card.rarity}`}${phase === 'glitch' ? ' glitch-active' : ''}`;
  const badgeClass = cyber ? 'rarity-badge' : `rarity-badge ${isCyberCard ? 'bg-comune' : `bg-${card.rarity}`}`;
  const badgeText = cyber ? 'NETRUNNER' : isCyberCard ? 'comune' : card.rarity;

  return (
    <div className={cardClass}>
      <div className="score-badge">
        <span className="score-label">PTS</span>
        <span className="score-val">{sumStats(card.stats)}</span>
      </div>

      {isCyberCard && (
        <>
          <div className="cyber-deco cd-corner-tl" />
          <div className="cyber-deco cd-corner-br" />
          <div className="cyber-deco cd-status">SYS.OP.ACTIVE // 99%</div>
          <div className="cyber-deco cd-lines" />
          <div className="cyber-deco cd-warning">CAUTION: VOLATILE</div>
        </>
      )}

      {card.extraGif && <SafeImg src={card.extraGif} className="card-bg-gif" />}

      <div className="card-content">
        <div className="media-box">
          <SafeImg src={imageUrl(card.name)} alt={card.name} />
        </div>
        <div className={badgeClass}>{badgeText}</div>
        <h1>{card.name}</h1>
        <div className="desc-box">
          {cyber ? (
            <>
              {card.desc} <br />
              <span style={{ fontSize: 10, opacity: 0.7 }}>ID: 0x9F2A // SECTOR 7</span>
            </>
          ) : isCyberCard ? (
            'ANALISI DATI IN CORSO...'
          ) : (
            card.desc
          )}
        </div>

        <div className="stats-grid">
          {STAT_ROWS.map((row) => (
            <div key={row.key} className={`stat-row ${row.cls}`}>
              <span className="stat-label">{row.label}</span>
              <div className="stat-bar-bg">
                <div className="stat-bar-fill" style={{ width: `${barsOn ? card.stats[row.key] : 0}%` }} />
              </div>
              <span className="stat-value">{card.stats[row.key]}</span>
            </div>
          ))}
        </div>

        {vizOn && (
          <div className="audio-viz">
            {Array.from({ length: 7 }, (_, i) => <div key={i} className="bar" />)}
          </div>
        )}

        <div className="card-actions">
          <button type="button" className={`collect-btn${owned ? ' collected' : ''}`} onClick={() => game.toggleCard(card)}>
            {owned ? '✓ Nella Collezione' : '+ Aggiungi alla Collezione'}
          </button>
          <button type="button" className="collect-btn fight-btn" onClick={fight}>⚔️ Combatti!</button>
        </div>

        <div className="equip-slots">
          {SLOTS.map((s) => {
            const item = equipped[s];
            return (
              <button type="button" key={s} className="equip-slot" onClick={() => setSlot(s)}>
                <div className="equip-slot-icon">{SLOT_LABELS[s].icon}</div>
                {SLOT_LABELS[s].singular}
                <div className="equip-slot-name" style={{ color: item ? RARITY_COLORS[item.rarity] : undefined }}>
                  {item ? item.nome : 'VUOTO'}
                </div>
              </button>
            );
          })}
        </div>

        <RarityCounter />
      </div>

      {slot && <EquipModal slot={slot} cardName={card.name} onPick={equip} onClose={() => setSlot(null)} />}
    </div>
  );
}
