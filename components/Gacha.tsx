'use client';

import { useEffect, useRef, useState } from 'react';
import { useGame } from './GameProvider';
import SafeImg from './SafeImg';
import { imageUrl } from '@/lib/assets';
import type { Card } from '@/lib/data/cards';
import { flash as pageFlash, playCardSound, prefersReducedMotion, spawnGachaParticles } from '@/lib/fx';
import { isOwned } from '@/lib/game/collection';
import { COST_SINGLE, COST_TEN, pullOne, pullTen } from '@/lib/game/gacha';
import { RARITIES, RARITY_COLORS, RARITY_WEIGHTS, rarityRank, type Rarity } from '@/lib/rarity';

const WAIT_MS: Record<Rarity, number> = {
  comune: 380, 'non-comune': 520, raro: 720, epico: 980,
  leggendario: 1180, esotico: 1280, mitico: 1480, segreto: 1680,
};
const PARTICLES: Record<Rarity, number> = {
  comune: 4, 'non-comune': 8, raro: 14, epico: 22,
  leggendario: 28, esotico: 32, mitico: 36, segreto: 40,
};

type Screen = 'intro' | 'pull' | 'result' | 'multi';
interface SingleResult { card: Card; wasNew: boolean; collected: boolean }
interface MultiResult { cards: Array<{ card: Card; isNew: boolean }>; collected: boolean }

const isEpicOrBetter = (r: Rarity) => rarityRank(r) >= rarityRank('epico');

export default function Gacha() {
  const game = useGame();
  const [screen, setScreen] = useState<Screen>('intro');
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState('');
  const [loadingText, setLoadingText] = useState('');
  const [loadingVisible, setLoadingVisible] = useState(true);
  const [silhouette, setSilhouette] = useState<{ card: Card; visible: boolean } | null>(null);
  const [single, setSingle] = useState<SingleResult | null>(null);
  const [multi, setMulti] = useState<MultiResult | null>(null);
  const [shown, setShown] = useState(0);

  const busyRef = useRef(false);
  const timers = useRef<number[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const fxRef = useRef<HTMLDivElement>(null);
  const flashRef = useRef<HTMLDivElement>(null);

  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));
  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  const showHint = (msg: string) => {
    setHint(msg);
    later(() => setHint(''), 3200);
  };

  const shake = () => {
    const box = containerRef.current;
    if (!box || prefersReducedMotion()) return;
    box.classList.remove('is-shaking');
    void box.offsetWidth;
    box.classList.add('is-shaking');
  };

  const fireFlash = () => {
    const el = flashRef.current;
    if (!el) return;
    el.classList.remove('is-firing');
    void el.offsetWidth;
    el.classList.add('is-firing');
  };

  const particles = (rarity: Rarity, count?: number) => {
    if (fxRef.current) spawnGachaParticles(fxRef.current, rarity, count ?? PARTICLES[rarity]);
  };

  function resetHome() {
    clearTimers();
    busyRef.current = false;
    setBusy(false);
    setSingle(null);
    setMulti(null);
    setSilhouette(null);
    setShown(0);
    fxRef.current?.replaceChildren();
    containerRef.current?.classList.remove('is-shaking');
    setScreen('intro');
  }

  function startSingle() {
    if (busyRef.current) return;
    if (!game.spend(COST_SINGLE)) {
      showHint('Non hai abbastanza Fragment. Completa avventure per guadagnarli.');
      return;
    }
    busyRef.current = true;
    setBusy(true);

    const card = pullOne();
    const wasNew = !isOwned(game.snapshot().collection, card.name);
    const reduced = prefersReducedMotion();
    const wait = reduced ? 200 : WAIT_MS[card.rarity];

    setScreen('pull');
    setLoadingVisible(true);
    setLoadingText('Sto tirando la carta...');
    setSilhouette({ card, visible: false });

    later(() => {
      setLoadingVisible(false);
      setLoadingText('Qualcosa sta per apparire...');
      setSilhouette({ card, visible: true });
    }, 700);
    later(() => {
      fireFlash();
      pageFlash();
      playCardSound(card.name);
      if (isEpicOrBetter(card.rarity)) shake();
    }, 700 + wait);
    later(() => {
      setSingle({ card, wasNew, collected: false });
      setScreen('result');
      particles(card.rarity);
    }, 700 + wait + 420);
  }

  function startTen() {
    if (busyRef.current) return;
    if (!game.spend(COST_TEN)) {
      showHint("Non hai abbastanza Fragment per un'evocazione x10.");
      return;
    }
    busyRef.current = true;
    setBusy(true);

    const owned = new Set(Object.keys(game.snapshot().collection));
    const cards = pullTen().map((card) => {
      const isNew = !owned.has(card.name);
      owned.add(card.name);
      return { card, isNew };
    });
    const top = cards.reduce((best, c) => (rarityRank(c.card.rarity) > rarityRank(best.card.rarity) ? c : best), cards[0]);
    const reduced = prefersReducedMotion();

    setScreen('pull');
    setSilhouette(null);
    setLoadingVisible(true);
    setLoadingText('Dieci evocazioni in corso...');

    later(() => {
      fireFlash();
      pageFlash();
      playCardSound(top.card.name);
      if (isEpicOrBetter(top.card.rarity)) shake();
    }, reduced ? 300 : 1100);

    later(() => {
      setMulti({ cards, collected: false });
      setShown(0);
      setScreen('multi');
      cards.forEach((c, i) => {
        later(() => {
          setShown((n) => Math.max(n, i + 1));
          if (i === cards.length - 1 || isEpicOrBetter(c.card.rarity)) {
            particles(c.card.rarity, Math.min(PARTICLES[c.card.rarity], 12));
          }
        }, (reduced ? 40 : 90) * i);
      });
    }, reduced ? 450 : 1600);
  }

  function collectSingle() {
    if (!single || single.collected) return;
    const added = game.addCards([single.card]);
    setSingle({ ...single, collected: true });
    showHint(added ? 'Carta aggiunta alla collezione.' : 'Duplicato: la carta era già tua.');
  }

  function collectMulti() {
    if (!multi || multi.collected) return;
    const added = game.addCards(multi.cards.filter((c) => c.isNew).map((c) => c.card));
    setMulti({ ...multi, collected: true });
    showHint(added ? 'Nuove carte aggiunte alla collezione.' : 'Nessuna carta nuova da aggiungere.');
  }

  const can1 = game.currency >= COST_SINGLE;
  const can10 = game.currency >= COST_TEN;
  const afford = !can1
    ? `Non puoi evocare: servono ${COST_SINGLE} Fragment (ti mancano ${COST_SINGLE - game.currency}).`
    : !can10
      ? `Puoi evocare x1. Per x10 servono ancora ${COST_TEN - game.currency} Fragment.`
      : 'Puoi evocare x1 e x10.';
  const newCount = multi ? multi.cards.filter((c) => c.isNew).length : 0;

  return (
    <div className="gacha-container" ref={containerRef}>
      {screen === 'intro' && (
        <div className="gacha-intro">
          <span className="gacha-kicker">Camera di evocazione</span>
          <h2 className="gacha-title">GACHAPON MAGICO</h2>
          <p className="gacha-lead">
            Evoca carte guerriere di rarità variabile. Una evocazione costa <strong>{COST_SINGLE} Fragment</strong>.
            x10 garantisce almeno una carta <strong>Rara</strong> o superiore.
          </p>

          <div className="gacha-wallet" aria-live="polite">
            <div>
              <div className="gacha-wallet-label">Saldo attuale</div>
              <div className="gacha-currency-display">
                <span aria-hidden="true">💎</span>
                <span>{game.currency}</span>
                <span className="gacha-ff-unit">Fragment</span>
              </div>
            </div>
            <div className="gacha-cost-stack">
              <div>x1 · <strong>{COST_SINGLE}</strong> 💎</div>
              <div>x10 · <strong>{COST_TEN}</strong> 💎</div>
            </div>
            <div className={`gacha-afford${can1 ? '' : ' is-short'}`}>{afford}</div>
          </div>

          <div className="gacha-guarantee" role="note">
            <span aria-hidden="true">🛡️</span>
            <span><strong>Garanzia x10:</strong> l&apos;ultima carta è <strong>Rara o superiore</strong>.</span>
          </div>

          <div className="gacha-rarity-strip" aria-label="Rarità ottenibili e peso relativo">
            {RARITIES.map((r) => (
              <span key={r} className={`gacha-rarity-chip ${r}`} title={`Peso gacha: ${RARITY_WEIGHTS[r]}`}>
                {r.replace('-', ' ')}
                <span className="chip-weight" aria-hidden="true">{RARITY_WEIGHTS[r].toFixed(1)}</span>
              </span>
            ))}
          </div>
          <p className="gacha-rarity-note">Numeri = peso relativo di ogni rarità (valori reali del config).</p>

          <div className="gacha-btns">
            <button type="button" className="gacha-btn single" disabled={busy || !can1} onClick={startSingle}>
              <span className="gacha-btn-label">EVOCA x1</span>
              <span className="gacha-btn-meta">{COST_SINGLE} Fragment</span>
            </button>
            <button type="button" className="gacha-btn multi" disabled={busy || !can10} onClick={startTen}>
              <span className="gacha-btn-label">EVOCA x10</span>
              <span className="gacha-btn-meta">{COST_TEN} Fragment · 1 Raro+ garantito</span>
            </button>
          </div>
          <div className={`gacha-hint${hint ? ' is-visible' : ''}`} role="status">{hint}</div>
        </div>
      )}

      {screen === 'pull' && (
        <div className="gacha-pull-screen is-active">
          {loadingVisible && (
            <div className="gacha-loading">
              <div className="spinner" aria-hidden="true" />
              <div className="loading-text">{loadingText}</div>
            </div>
          )}
          {silhouette && (
            <div className={`gacha-silhouette rarity-${silhouette.card.rarity}${silhouette.visible ? ' is-visible' : ''}`} aria-hidden="true">
              <SafeImg src={imageUrl(silhouette.card.name)} />
            </div>
          )}
          <div className="pull-flash" ref={flashRef} />
        </div>
      )}

      {screen === 'result' && single && (
        <div className="gacha-result is-active">
          <div className="result-stage">
            <div className={`result-card rarity-${single.card.rarity} is-flipping`}>
              <div className="result-rarity-bg" style={{ background: RARITY_COLORS[single.card.rarity] }} />
              <div className="result-info">
                <div className={`result-status ${single.wasNew ? 'is-new' : 'is-dupe'}`}>
                  {single.wasNew ? 'NUOVA CARTA' : 'DUPLICATO · già in collezione'}
                </div>
                <div className={`result-rarity-badge bg-${single.card.rarity}`}>{single.card.rarity.toUpperCase()}</div>
                <h3 className="result-card-name">{single.card.name}</h3>
                <SafeImg className="result-card-img" src={imageUrl(single.card.name)} alt={single.card.name} />
                <p className="result-desc">{single.card.desc}</p>
                <div className="result-stats">
                  <span>Attacco {single.card.stats.attack}</span>
                  <span>Vita {single.card.stats.health}</span>
                  <span>Difesa {single.card.stats.defense}</span>
                  <span>Velocità {single.card.stats.speed}</span>
                </div>
                <div className="result-actions">
                  <button type="button" className="result-collect-btn" disabled={!single.wasNew || single.collected} onClick={collectSingle}>
                    {!single.wasNew ? 'Già in collezione' : single.collected ? 'Aggiunta alla collezione' : 'Aggiungi alla Collezione'}
                  </button>
                  <button type="button" className="gacha-secondary-btn" onClick={resetHome}>Evoca di nuovo</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {screen === 'multi' && multi && (
        <div className="gacha-multi is-active">
          <h3 className="gacha-multi-title">Risultati evocazione x10</h3>
          <p className="gacha-multi-summary">
            {newCount} nuov{newCount === 1 ? 'a' : 'e'} · {multi.cards.length - newCount} duplicat{multi.cards.length - newCount === 1 ? 'o' : 'i'} · ultima carta: garanzia Raro+
          </p>
          <div className="gacha-multi-grid">
            {multi.cards.map(({ card, isNew }, i) => {
              const revealed = i < shown;
              return (
                <div
                  key={i}
                  className={`pull-result-card rarity-${card.rarity} ${revealed ? 'is-shown' : 'is-hidden-face'}`}
                  style={{ borderColor: RARITY_COLORS[card.rarity] }}
                >
                  <SafeImg src={imageUrl(card.name)} alt={card.name} />
                  <div className="prc-name">{card.name}</div>
                  <div className={`prc-rarity bg-${card.rarity}`}>{card.rarity}</div>
                  <span className={`prc-flag ${isNew ? 'is-new' : 'is-dupe'}`}>
                    {isNew ? (multi.collected ? 'in collezione' : 'nuova') : 'duplicato'}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="result-actions multi-actions">
            <button type="button" className="result-collect-btn" disabled={newCount === 0 || multi.collected} onClick={collectMulti}>
              {newCount === 0
                ? 'Nessuna carta nuova'
                : multi.collected
                  ? `Aggiunte ${newCount} carte`
                  : `Aggiungi ${newCount} ${newCount === 1 ? 'nuova carta' : 'nuove carte'}`}
            </button>
            <button type="button" className="gacha-secondary-btn" onClick={resetHome}>Torna al Gacha</button>
          </div>
        </div>
      )}

      <div className="gacha-fx-layer" ref={fxRef} aria-hidden="true" />
    </div>
  );
}
